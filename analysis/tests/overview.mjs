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
globalThis.ResizeObserver = class {
  constructor(cb) { this.cb = cb; }
  observe(node) {
    if (!node.matches('.plot,.dual')) return;
    Object.defineProperty(node, 'clientWidth', { value: 246, configurable: true });
    Object.defineProperty(node, 'clientHeight', { value: 220, configurable: true });
    this.cb([{ target: node }]);
  }
  disconnect() {}
};
globalThis.fetch = async (url) => {
  if (url === './account') return Response.json({ signed: false });
  const name = String(url).split('?')[0];
  if (name.startsWith('./db/') && !name.includes('..')) return new Response(fs.readFileSync('web/' + name));
  throw Error('unexpected request ' + url);
};

await import('../web/app.js');
await new Promise((resolve) => setTimeout(resolve, 50));
const $ = s => document.querySelector(s);
const action = key => {
  const el = $('[data-do="'+key+'"]');
  assert.ok(el,key);
  el.click();
};
const until = async test => {
  for(let i=0;i<100;i++){
    if(test()) return;
    await new Promise(resolve=>setTimeout(resolve,10));
  }
  assert.fail('화면 전환 실패 '+location.hash);
};
const go = async hash => {
  location.hash = '#'+hash;
  await new Promise(resolve=>setTimeout(resolve,90));
};
const input = (selector,text,type='input') => {
  const el = $(selector);
  el.value = text;
  el.dispatchEvent(new w.Event(type,{bubbles:true}));
};
action('board:q');
action('vs');
await until(()=>$('.pair'));
assert.equal($('[data-do="freq:q"]').getAttribute('aria-pressed'),'true','분기가 비교에도 유지돼야 함');
await go('company/KR-005930');
const cells = () => [...document.querySelectorAll('.headline strong')].map(e => e.textContent);
assert.deepEqual(cells(),['333.6조 원','43.6조 원','45.2조 원','13.1%']);
assert.equal($('.headlines').dataset.stamp, '2025');
input('[data-sel=boardAt]', '2024', 'change');
assert.equal($('.headlines').dataset.stamp,'2024');
assert.equal(cells()[0],'300.9조 원');
assert.equal($('.dual').dataset.stamp, '2024');
assert.match($('nav a[href^="#compare"]').href, /through=2024/);
for (const button of document.querySelectorAll('.headline')) {
  button.focus();
  button.click();
  assert.ok($('#chartView').open);
  assert.equal($('#chartView output').textContent, '2024년');
  $('.zoomClose').click();
  assert.equal(document.activeElement, button);
}
action('share');
assert.match($('.copylink').value, /boardAt=2024/);
action('close');
action('vs');
await until(()=>$('.pair'));
assert.equal($('.details tbody th').textContent,'2024년');
await go('company/KR-005930?view=board&board=q&boardAt=2026Q2');
assert.equal($('.headlines').dataset.stamp,'2026Q2');
assert.match($('nav a[href^="#compare"]').href,/freq=q/);
input('#findChart','자기자본이익률');
assert.equal([...document.querySelectorAll('.boardCard:not([hidden])')].some(p=>p.textContent.includes('ROE')),true);
input('#findChart','없는항목');
assert.match($('#chartMatches').textContent,/일치하는 차트가 없어요/);
action('resetCharts');
assert.equal($('.boardCard[hidden]'),null);
action('board:rolling');
assert.equal($('.headlines').dataset.stamp,'2026Q3');
assert.equal($('[data-do=vs]').textContent,'분기 비교');
action('board:q');
action('view:income');
assert.ok($('[data-do="freq:q"][aria-pressed=true]'));
await go('company/UL-01917211?board=q');
assert.equal($('[data-do="board:a"]').getAttribute('aria-pressed'),'true');
await go('company/US-AAPL');
assert.match(cells()[0],/달러/);
await go('rank?market=KR&freq=q&year=2026Q3&keys=rev');
await until(()=>$('#rankRows'));
const all = $('.statsHead').textContent;
for (const k of ['sales','turn']) action('test:'+k);
assert.ok($('.screenCaption').textContent.includes('전년 동기'));
assert.notEqual($('.statsHead').textContent,all);
assert.ok(location.hash.includes('tests=sales%2Cturn'));
const count = $('.statsHead').textContent;
const link = location.hash;
action('clearTests');
assert.equal($('.statsHead').textContent,all);
await go(link.slice(1));
assert.equal($('.statsHead').textContent,count);
action('clearTests');
action('test:profit');
action('test:margin');
input('#rankFind','삼성전자');
assert.ok($('#rankRows') && !$('.choice[hidden]'));
await go("company/KR-005930");
$("#search").click();
action("scope:KR");
input("#query","AAPL");
action("allResults");
assert.ok($('[data-do="choose:US-AAPL:"]'));
assert.equal($("#query").value,"AAPL");
action("close");
input("#findChart","재고자산");
action("findMetric");
assert.equal($("#measure").value,"재고자산");
await go("compare/KR-005930/UL-01917211?freq=q");
assert.ok($("main").textContent.includes("분기 자료가 없어"));
assert.match($(".trend h2").textContent,/^연간/);
console.log('종합 실적 기준 시점·확대·검색·기업 비교·공유·랭킹 조건 통과',count);
dom.window.close();
