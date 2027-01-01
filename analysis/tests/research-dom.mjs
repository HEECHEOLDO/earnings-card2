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
  if(name==='./db/index.json')return Response.json({...JSON.parse(fs.readFileSync('web/db/index.json')),hosted:true});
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
// Five-company controls, keyboard periods, shared URL, removing, annual fallback.
action('board:q');
assert.ok($('.bridge .original'));
assert.equal(document.querySelectorAll('.walk').length,6);
$('.bridge .chartExpand').click();
assert.equal(document.querySelectorAll('#chartView .walk').length,6);
$('.zoomClose').click();
for(const key of ['op','rev']) $('.boardCard[data-key="'+key+'"] [data-layout="pin"]').click();
const inOrder=()=>[...document.querySelectorAll('#pinned article')].map(e=>e.dataset.key);
assert.deepEqual(inOrder(),['rev','op']);
$('#pinned [data-layout="later"]').click();
assert.deepEqual(inOrder(),['op','rev']);
input('#findChart','ROE');
assert.ok($('#pinned').hidden);
action('resetCharts');
action('board:a');
assert.deepEqual(inOrder(),['op','rev']);
action('board:q');
action('vs');
await until(()=>$('.pair'));
const n=()=>document.querySelectorAll('.pair').length;
for (const [i,id] of ['005380','035420','000270'].entries()) {
 action('swap:add');
 input('#query','005930');
 assert.ok(!$('[data-do="choose:KR-005930:add"]'));
 input('#query',id);
 action('choose:KR-'+id+':add');
 await until(()=>n()===3+i);
}
assert.ok(!$('[data-do="swap:add"]'));
assert.equal(document.querySelectorAll('.factLabels b').length,5);
assert.equal($('.selectionMean'),null,'연결·미확인 혼합 평균 제외');
action('graph:line');
assert.equal(document.querySelectorAll('.plot polyline').length,5);
action('fact:margin');
$('.trend .chartExpand').click();
assert.ok($('#chartView small').textContent.includes('기아'));
$('.zoomClose').click();
action('share');
const hash=$('.copylink').value.split('#')[1];
assert.match(hash,/005930\/KR-000660\/KR-005380\/KR-035420\/KR-000270/);
action('close');
action('removeCompany:1');
await until(()=>n()===4);
assert.ok(!$('main').textContent.includes('SK하이닉스'));
await go(hash);
assert.equal(n(),5);
assert.ok($('[data-do="freq:q"][aria-pressed="true"]'));
assert.equal($('[data-sel="field"]').value,'margin');
await go('company/KR-195940');
await until(()=>$('.peerStats'));
assert.match($('.peerStats').textContent,/평균/);
$('.peerFoot a.btn').click();
await until(()=>n()===5);
assert.match($('.selectionMean').textContent,/5곳 영업이익률/);
assert.equal($('[data-sel="field"]').value,'margin');
// HK이노엔 switched to a separate basis in 2022. Only 2021 is mixed in this group.
assert.match($('.basisNotice')?.textContent || '',/2021년.*연결·별도/);
assert.match($('.selectionMean').textContent,/별도/);
assert.equal(document.querySelectorAll('.pairTools').length,1);
assert.equal(document.querySelectorAll('.companySlot .removePeer').length,5);
assert.ok($('.compareEdit .cutoff'));
input('[data-sel="inspect"]','2021','change');
await until(()=>!$('.selectionMean'));
input('[data-sel="range"]','3','change');
await until(()=>!$('.basisNotice') && $('.selectionMean'));
assert.equal(document.querySelectorAll('.pair').length,5);
assert.equal(document.querySelectorAll('.trend .plot polyline').length,5);
// The first visit has no explicit measure. Switching styles and sharing
// must preserve the selected fiscal period, including its growth panel.
await go('company/KR-950190?view=history');
await until(()=>$('.timeStep button:first-child'));
const focusYear = () => $('.timeline .dual').dataset.stamp;
$('.timeStep button:first-child').click();
const selectedYear = focusYear();
const selectedRates = $('.horizons').textContent;
action('histGraph:line');
assert.equal(focusYear(), selectedYear);
assert.equal($('.horizons').textContent, selectedRates);
action('share');
const savedPeriod = new URL($('.copylink').value).hash;
assert.ok(savedPeriod.includes('period=' + selectedYear));
action('close');
await go('company/KR-950190?view=history&period=2022');
assert.equal(focusYear(), '2022');
assert.ok(!$('.rates').textContent.includes('%'));
await go(savedPeriod.slice(1));
assert.equal(focusYear(), selectedYear);
assert.equal($('.horizons').textContent, selectedRates);
await go('company/KR-005930?view=history&measure=cap');
assert.match($('.horizons').textContent,/30년/);
await go('company/US-AAPL?view=history&measure=rev');
await until(()=>$('.histCaption')?.textContent.includes('2009'));
assert.ok($('.timeline .original').href.startsWith('https://www.sec.gov/Archives/edgar/data/320193/'));
await go('company/UL-00359386');
await until(()=>$('.peerStats'));
assert.match($('.peerStats').textContent,/카페·외식/);
await go('rank?market=KR&year=2025');
action('picking');
for(const k of ['005930','000660','005380','035420','000270']){
 input('#rankFind',k);
 action('pick:KR-'+k);
}
action('openPair');
await until(()=>n()===5);
assert.match(location.hash,/through=2025/);
await go('compare/KR-005930/KR-000660/KR-005930');
assert.match($('main').textContent,/찾을 수 없어요/);
console.log('손익 다리·확대·내 차트 순서·5개 비교·필터·공유·업종·장기 공시·랭킹 통과');
dom.window.close();
