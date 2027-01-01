import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const { JSDOM } = createRequire(import.meta.url)('jsdom');

const dom = new JSDOM(fs.readFileSync('web/index.html', 'utf8'), {
  url: 'https://finance.test/#company/KR-005930',
});
const w = dom.window;
for (const key of ['window', 'document', 'history', 'location', 'sessionStorage', 'localStorage'])
  globalThis[key] = w[key];
w.scrollTo = () => {};
w.HTMLElement.prototype.scrollIntoView = () => {};
w.HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
w.HTMLDialogElement.prototype.close = function () {
  if (this.open) {
    this.open = false;
    this.dispatchEvent(new w.Event('close'));
  }
};
globalThis.CSS = { escape: (s) => s };
// jsdom has no layout engine. Supply panel sizes, exercise real SVG generation,
// and export exact label coordinates for measurement by axis.py.
let width = 390, height = 844;
const observers = new Map();
const sizes = [
  [320, 568], [390, 844], [760, 1024], [768, 1024], [820, 1180], [930, 1250],
  [931, 720], [1024, 768], [1180, 820], [1280, 720], [1366, 768], [1440, 900], [1920, 1080],
];
const clamp = (min,x,max) => Math.max(min,Math.min(x,max));
function slot(el) {
  if (el.closest('#chartView')) {
    const shell = width <= 760 ? width : Math.min(width*.96,1640)-2;
    return Math.round(shell - 2 * clamp(16,width*.03,44));
  }
  const wrap = Math.min(width * (width > 760 && width <= 1080 ? .94 : .92),1440);
  return Math.round((width > 930 ? (wrap-16)/2 : wrap) - (width > 930 ? 44 : width > 370 ? 34 : 26));
}
globalThis.ResizeObserver = class {
  constructor(cb) { this.cb = cb; }
  observe(node) {
    observers.set(node, this);
    if (node.closest('.zoomScroll')) {
      Object.defineProperty(node.parentNode, 'clientWidth', { get: () => slot(node), configurable:true });
    }
    Object.defineProperty(node, 'clientWidth', { get() {
      return Math.round(slot(node)*(parseFloat(node.style.width)||100)/100);
    }, configurable: true });
    Object.defineProperty(node, 'clientHeight', { get() {
      if (!node.closest('#chartView')) {
        if (node.matches('.dual'))
          return width >= 600 && width <= 930 ? 300 : Math.round(clamp(232,width*.2,300));
        return width <= 760 ? 220 : Math.round(clamp(298,width*.26,400));
      }
      return Math.round(width <= 760 ? clamp(200,height*.4,440) : clamp(210,height*.48,730));
    }, configurable: true });
    this.cb([{target:node}]);
  }
  disconnect() { for (const [node,obj] of observers) if (obj === this) observers.delete(node); }
};
globalThis.fetch = async (url) => {
  if (url === './account') return Response.json({ signed: false });
  const name = String(url).split('?')[0];
  if (name.startsWith('./db/') && !name.includes('..')) return new Response(fs.readFileSync('web/' + name));
  const file = name.match(/^https:\/\/raw\.githubusercontent\.com\/HEECHEOLDO\/earnings-card2\/(?:main|[a-f0-9]{40})\/(data\/[a-z0-9_./-]+\.json)$/i);
  if (process.argv[2] && file && !file[1].includes('..'))
    return new Response(fs.readFileSync(process.argv[2]+'/'+file[1]));
  throw Error('unexpected request ' + url);
};
const $ = s => document.querySelector(s);
const wait = () => new Promise(resolve=>setTimeout(resolve,65));
const log = [];
function measure(node) {
  const svg = node.querySelector('svg');
  assert.ok(svg && !/NaN|Infinity|undefined/.test(svg.outerHTML));
  const labels = [...svg.querySelectorAll('text')].map(t =>
    [+t.getAttribute('x'), +t.getAttribute('y'), t.getAttribute('text-anchor'),t.textContent]);
  const font = +svg.getAttribute('font-size') || parseFloat(node.style.getPropertyValue('--axis'));
  assert.ok(font >= 13 && labels.length);
  assert.equal(+svg.getAttribute('width'),node.clientWidth);
  log.push([width, $('#chartTitle')?.textContent || node.className,node.clientWidth,labels,font,node.clientHeight]);
}
async function go(hash) {
  location.hash = hash;
  await wait();
  assert.ok(!$('dialog[open]'));
}
const { colors, pngColor } = await import('../web/charts.js');
assert.deepEqual(colors.map(pngColor),['#37d8b0', '#639aff', '#b192ff', '#ffb25b', '#758399']);
await import('../web/app.js');
await wait();
const active = () => $('.tabs [aria-pressed="true"]')?.textContent;
assert.equal(active(),'종합');
assert.equal(document.documentElement.dataset.theme,'dark');
$('#theme').click();
assert.equal(JSON.parse(localStorage.getItem('dongul.theme')),'light');
assert.equal(document.documentElement.dataset.theme,'light');
$('#theme').click();
assert.equal(document.documentElement.dataset.theme,'dark');
let opened = 0;
function check(button,allSizes) {
  const hash = location.hash;
  const dialog = $('#chartView');
  button.focus();
  button.click();
  assert.ok(dialog.open && $('#chartTitle').textContent);
  const box = $('.zoomScroll > div');
  opened++;
  if (box) {
    const slider = $('.zoomReadout input');
    const before = slider.value;
    const data = $('.zoomBody .boardStats').textContent;
    assert.ok(data);
    for (const size of (allSizes ? sizes : [[390,844]])) {
      [width,height] = size;
      for (const n of (allSizes ? [1,1.5,2,3,1] : [2])) {
        const btn = $('[data-scale="'+n+'"]');
        btn.click();
        observers.get(box).cb([{target:box}]);
        assert.equal(btn.getAttribute('aria-pressed'),'true');
        assert.equal(box.clientWidth, Math.round(slot(box)*n));
        const scales = [...document.querySelectorAll('.fixedScale')];
        assert.equal(scales.length, n === 1 ? 0 : box.bounds[1] ? 2 : 1);
        for (const scale of scales) {
          assert.ok(scale.querySelector('text'));
          assert.equal(scale.getAttribute('aria-hidden'), 'true');
        }
        assert.equal(slider.value,before);
        assert.equal($('.zoomBody .boardStats').textContent,data);
        measure(box);
      }
    }
    if (+slider.max > 0) {
      slider.value = '0';
      slider.dispatchEvent(new w.Event('input'));
      assert.ok($('.zoomReadout button').disabled);
      $('.zoomReadout button:last-child').click();
      assert.equal(slider.value,'1');
      box.dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowLeft'}));
      assert.equal(slider.value,'0');
      assert.ok($('.zoomReadout output').textContent);
    }
  } else assert.ok($('.zoomSnapshot .ring, .zoomSnapshot .alt, .zoomSnapshot .amountRow, .zoomSnapshot .bridgeBody'));
  $('.zoomClose').click();
  assert.ok(!dialog.open && !observers.has(box));
  assert.equal(document.activeElement,button);
  assert.equal(location.hash,hash);
}
const firstCharts = [...document.querySelectorAll('main .dual')];
for (const size of sizes) {
  [width,height] = size;
  for (const el of firstCharts) {
    observers.get(el).cb([{target:el}]);
    measure(el);
  }
}
console.error({baseCharts:firstCharts.length,normal:log.length});
for (const btn of document.querySelectorAll('main .chartExpand')) check(btn,false);
assert.ok(opened > 5);
assert.ok($('.boardCard .lineLegend small'));
if (process.argv[2]) {
  $('[data-do="marketChart"]').click();
  for(let i=0; i<30 && !$('#priceLab .chartExpand');i++) await wait();
  assert.ok($('#priceLab .chartExpand'), $('#priceLab').textContent);
  check($('#priceLab .chartExpand'),true);
}
for (const path of ['board&board=q','board&board=rolling','income','income&freq=q&line=1',
                    'cash','balance','history&measure=cap&hf=q','explore']) {
  const company = path === 'cash' ? 'KR-024890' : 'KR-005930';
  await go('#company/'+company+'?view='+path+(path === 'cash' ? '&at=2025Y' : ''));
  assert.equal($('.tabs [aria-pressed=true]').dataset.do,'view:'+path.split('&')[0]);
  const button = $('.panel:has(.plot) .chartExpand, .panel:has(.dual) .chartExpand');
  assert.ok(button,path);
  check(button,true);
  if ($('.snapshots .chartExpand')) check($('.snapshots .chartExpand'),false);
}
await go('#company/KR-005930?view=cash');
assert.ok(!$('.plot'));
check($('.snapshots .chartExpand'),false);
await go('#compare/KR-005930/KR-000660');
check($('.trend .chartExpand'),true);
await go('#company/US-AAPL?view=invalid');
assert.equal(active(),'종합');
check($('.boardCard .chartExpand'),true);
await go('#company/UL-01917211');
assert.equal(active(),'종합');
check($('.chartExpand'),false);
await go('#company/KR-005930?view=income');
assert.equal(active(),'손익');
$('#search').click();
$('#query').value='AAPL';
$('#query').dispatchEvent(new w.Event('input'));
$('[data-do="choose:US-AAPL:"]').click();
await wait();
assert.equal(active(),'종합');
assert.match(location.hash,/US-AAPL/);
$('.chartExpand').click();
await go('#company/KR-005930');
assert.equal(active(),'종합');
console.error({ opened, widths:sizes.length, svgs: log.length });
process.stdout.write(JSON.stringify(log));
dom.window.close();
