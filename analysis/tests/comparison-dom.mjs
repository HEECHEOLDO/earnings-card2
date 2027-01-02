// Run with jsdom 26 available to Node (test-only). Reads built JSON. No browser or external calls.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const { JSDOM } = createRequire(import.meta.url)('jsdom');
const dom = new JSDOM(fs.readFileSync('web/index.html', 'utf8'), {
  url: 'https://finance.test/#rank?freq=q&year=2026Q2&keys=op',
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
  constructor(cb) {
    this.cb = cb;
  }
  observe(node) {
    if (node.classList.contains('plot') || node.classList.contains('dual')) {
      Object.defineProperty(node, 'clientWidth', {
        value: Number(process.env.PLOT_WIDTH) || 246,
        configurable: true,
      });
      Object.defineProperty(node, 'clientHeight', { value: 220, configurable: true });
      this.cb([{ target: node }]);
    }
  }
  disconnect() {}
};
const errors = [];
w.addEventListener('error', (e) => errors.push(e.message));
globalThis.fetch = async (url) => {
  if (url === './account') return Response.json({ signed: false });
  const name = String(url).split('?')[0];
  if (name.startsWith('./db/') && !name.includes('..')) return new Response(fs.readFileSync('web/' + name));
  if (name.startsWith('https://raw.githubusercontent.com/HEECHEOLDO/earnings-card2/')) {
    const path = name.split('/').slice(6).join('/');
    if (!path.startsWith('data/') || path.includes('..')) throw Error('path');
    return new Response(fs.readFileSync((process.argv[2] || '../dg-analysis-31') + '/' + path));
  }
  throw Error('unexpected request');
};
const $ = (s) => document.querySelector(s);
const action = (k) => {
  const button = $('[data-do="' + k + '"]');
  assert.ok(button, 'missing ' + k);
  button.click();
};
const set = (s, v, e = 'change') => {
  const node = $(s);
  assert.ok(node, s);
  node.value = v;
  assert.equal(node.value, v);
  node.dispatchEvent(new w.Event(e, { bubbles: true }));
};
const pause = () => new Promise((r) => setTimeout(r, 25));
const until = async (condition) => {
  for (let i = 0; i < 80; i++) {
    await pause();
    if (condition()) return;
  }
  throw Error('navigation failed ' + location.hash + ' ' + $('main').textContent.slice(0, 100));
};
const go = async (hash) => {
  location.hash = hash;
  await pause();
  await until(() => !$('main[aria-busy]'));
};
localStorage.setItem('dongul.stars', JSON.stringify(['KR-005930', 'KR-000660', 'US-AAPL']));
await import('../web/app.js');
assert.ok($('.rankVal'));
action('picking');
const lookup = (q) => set('#rankFind', q, 'input');
lookup('삼전');
action('pick:KR-005930');
assert.equal($('.pickChip').textContent.includes('삼성전자'), true);
assert.ok($('[data-do=openPair]').disabled);
lookup('하닉');
action('pick:KR-000660');
assert.equal($('[data-do=openPair]').disabled, false);
assert.equal(document.querySelectorAll('.pickChip').length, 2);
action('openPair');
await until(() => $('.factsCompare'));
assert.match(location.hash, /through=2026Q2/);
assert.equal($('[data-sel=field]').value, 'op');
assert.equal($('.details tbody th').textContent, '26년 2분기');
assert.equal(document.querySelectorAll('.factsCompare button').length, 4);
assert.ok($('.trend svg'));
const inspect = '[data-sel=inspect]';
assert.equal($(inspect).value, '2026Q2');
for (const key of ['ArrowLeft', 'Enter'])
  $('.plot').dispatchEvent(new w.KeyboardEvent('keydown', { key, bubbles: true }));
assert.equal($(inspect).value, '2026Q1');
assert.match(location.hash, /inspect=2026Q1/);
assert.equal($('.currentPoint').dataset.compPeriod, '2026Q1');
set(inspect, '2025Q4');
assert.equal($('.currentPoint').dataset.compPeriod, '2025Q4');
$('.plot').dispatchEvent(
  new w.MouseEvent('click', { clientX: Number(process.env.PLOT_WIDTH) || 246, detail: 1, bubbles: true }),
);
assert.equal($(inspect).value, '2026Q2');
set(inspect, '2026Q1');
action('fact:margin');
assert.equal($('[data-sel=field]').value, 'margin');
action('graph:line');
set('[data-sel=range]', '4');
action('swap:1');
await pause();
set('#query', '현대차', 'input');
action('choose:KR-005380:1');
await until(() => $('.pair:nth-child(2) strong')?.textContent.includes('현대자동차'));
assert.equal($('[data-sel=field]').value, 'margin');
assert.equal($('[data-sel=range]').value, '4');
assert.equal($('.details tbody th').textContent, '26년 2분기');
assert.equal(document.querySelectorAll('.plot polyline').length, 2);
$('#search').focus();
action('share');
const link = $('.copylink').value;
assert.match(link, /through=2026Q2/);
assert.match(link, /inspect=2026Q1/);
assert.match(link, /keys=margin/);
action('close');
assert.equal(document.activeElement, $('#search'));
action('clearCutoff');
assert.equal($('.details tbody th').textContent, '26년 3분기');
action('freq:a');
assert.ok($('.factsCompare'));
await go('saved');
action('picking');
action('pick:KR-005930');
action('pick:US-AAPL');
action('openPair');
await until(() => $('.pair'));
assert.ok($('.notice'));
assert.ok(!$('.plot'));
action('metric:margin');
assert.ok($('.plot svg'));
// Use the same comparison that a shared URL opens. Only common periods are selectable.
const fivePeers = 'compare/KR-005930/KR-000660/KR-005380/KR-035420/KR-035720?freq=q&keys=rev&range=8&inspect=2026Q2';
// The two pinned endpoints are independent of the point cursor and the growth chart's own base.
await go('compare/KR-005930/KR-000660?freq=a&keys=rev&range=5');
assert.ok($('.spanToggle'),'구간 비교 열기');
$('.spanToggle').click();
const openSpan = () => $('.spanToggle').getAttribute('aria-expanded')==='true';
assert.ok(openSpan());
assert.equal(document.querySelectorAll('.spanRow').length,2);
set('.spanFrom','2023');
assert.equal($('.spanTo').value,'2025');
assert.match($('.spanRow').textContent,/\+28\.8%/);
assert.ok(location.hash.includes('span=2023_2025'));
assert.equal($('.spanTo option[value="2022"]').disabled,true);
assert.ok($('.plot .intervalBand'));
$('.spanTo').focus();
set('.spanTo','2024');
assert.equal(document.activeElement,$('.spanTo'));
assert.match($('.spanRow').textContent,/\+16\.2%/);
assert.equal($('.spanFrom option[value="2024"]').disabled,true);
assert.equal($('.spanTo').value,'2024');
action('share');
assert.match($('.copylink').value,/span=2023_2024/);
action('close');
action('periodStep:-1');
assert.equal($('.spanFrom').value,'2023');
const intervalURL=location.hash.slice(1);
action('growth:on');
assert.equal($('.spanFrom').value,'2023');
assert.match($('.spanRow').textContent,/\+16\.2%/);
$('.spanToggle').click();
assert.ok(!location.hash.includes('span='));
assert.equal($('.plot .intervalBand'),null);
await go(intervalURL);
assert.ok(openSpan());
assert.equal($('.spanTo').value,'2024');
await go('compare/KR-005930/KR-000660?freq=a&keys=rev&range=5&span=2024_2021');
assert.ok(!openSpan());
await go('compare/KR-005930/US-AAPL?freq=a&keys=rev&growth=1&range=5&span=2022_2024');
assert.match($('.spanRows').textContent,/조 원/);
assert.match($('.spanRows').textContent,/억 달러/);
assert.match($('.spanRows').textContent,/-0\.8%/);
await go('company/KR-005930?view=history&measure=rev&hf=a&hy=5&span=2023_2025');
await until(()=>$('.timeline .spanRow'));
assert.match($('.spanRow').textContent,/\+28\.8%/);
assert.ok($('.timeline .intervalBand'));
action('histGraph:line');
assert.equal($('.spanFrom').value,'2023');
assert.ok($('.timeline .intervalBand'));
action('histPick:op');
assert.ok(!openSpan());
assert.ok(!location.hash.includes('span='));
$('.spanToggle').click();
assert.ok(openSpan());
action('histFreq:q');
assert.ok(!openSpan());
assert.ok(!location.hash.includes('span='));
await go(fivePeers+'&span=2025Q2_2026Q2');
assert.ok(openSpan());
assert.equal(document.querySelectorAll('.spanRow').length,5);
assert.ok($('.spanFrom').value==='2025Q2');
assert.equal($('.periodReadout').dataset.at,'2026Q2');
$('.spanToggle').click();

const checkPeriod = t => {
  assert.equal($('.periodReadout').dataset.at, t);
  assert.equal($(inspect).value, t);
  assert.equal($('.currentPoint').dataset.compPeriod, t);
  assert.equal($('[data-do="period:'+t+'"]').getAttribute('aria-pressed'), 'true');
  assert.equal(document.querySelectorAll('.periodLine').length, 5);
  assert.equal(document.querySelectorAll('.periodLine .periodBar').length, 5);
  assert.match(location.hash,new RegExp('inspect='+t));
};
checkPeriod('2026Q2');
assert.match($('.periodReadout').textContent,/전년 동기 대비/);
const firstAmount=$('.periodLine .periodValue').textContent;
action('periodStep:-1');
checkPeriod('2026Q1');
assert.notEqual($('.periodLine .periodValue').textContent,firstAmount);
action('periodStep:1');
checkPeriod('2026Q2');
assert.equal($('.periodLine .periodValue').textContent,firstAmount);
action('period:2026Q3');
checkPeriod('2026Q3');
assert.ok($('[data-do="periodStep:1"]').disabled);
const oldest = $(inspect).lastElementChild.value;
set(inspect, oldest);
checkPeriod(oldest);
assert.ok($('[data-do="periodStep:-1"]').disabled);
action('growth:on');
checkPeriod(oldest);
assert.ok([...document.querySelectorAll('.periodValue')].every(b=>b.textContent==='0%'));
assert.ok([...document.querySelectorAll('.periodBar')].every(b=>b.style.width==='0%'));
action('graph:line');
checkPeriod(oldest);
action('periodStep:1');
const selected = $(inspect).value;
const savedURL=location.hash.slice(1);
await go('compare/KR-005930/US-AAPL?freq=a&keys=rev');
assert.ok(!$('.periodReadout') && !$('.plot'));
action('metric:margin');
assert.ok($('.periodReadout'));
await go(savedURL);
checkPeriod(selected);
await go('rank?freq=q&year=2026Q2&keys=op');
action('picking');
action('pick:KR-005930');
action('pick:KR-000660');
action('openPair');
await until(() => $('.pair'));
w.history.back();
await until(() => $('#rankFind'));
assert.equal($('[data-sel=year]').value, '2026Q2');
assert.equal($('[data-sel=field]').value, 'op');
await go('rank?year=2023&keys=rev');
lookup('058820');
assert.match($('.rankVal strong').textContent, /939.1/);
assert.equal($('.rankVal small').textContent, '기준 변경');
action('sort:yoy');
assert.equal($('.rankVal'), null);
assert.match($('#rankRows').textContent, /기준 변경/);
action('sort:high');
lookup('005930');
set('[data-sel=year]', '2018');
assert.equal($('[data-sel=year]').value, '2018');
assert.match($('.rankVal small').textContent, /%/);
action('market:UL');
await until(() => $('.filters [data-do="market:UL"]')?.getAttribute('aria-pressed') === 'true');
assert.equal($('[data-sel=year]').value, '2018');
action('market:KR');
await until(() => $('.filters [data-do="market:KR"]')?.getAttribute('aria-pressed') === 'true');
assert.ok($('.rankVal'));
$('#search').click();
set('#query', '고려은단 비타민C', 'input');
assert.ok($('[data-do="choose:UL-00102973:"]'));
action('choose:UL-00102973:');
await until(() => $('.identity'));
assert.match($('h1').textContent, /고려은단/);
await go('compare/UL-00102973/UL-01917211?freq=a&keys=rev&inspect=2025');
await until(() => $('.filing'));
assert.equal(document.querySelectorAll('.filing').length, 2);
assert.equal($('.filing').href, 'https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20260410003424');
set(inspect, '2024');
assert.equal(document.querySelectorAll('.filing').length, 1);
assert.equal($('.filing').href, 'https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20250411002542');
// Search tray is local to the dialog. Ordinary navigation, swap, and saved lists stay independent.
const savedBefore=localStorage.getItem('dongul.stars');
const query = term => set('#query',term,'input');
const hit = id => action('lookupPick:'+id);
const keyPress = (key, isComposing=false) =>
  $('#query').dispatchEvent(new w.KeyboardEvent('keydown',{key,isComposing,bubbles:true}));
$('#search').click();
query('공인중개사');
assert.match($('.hits .choice').textContent,/에듀윌/);
assert.match($('.hits .choice').textContent,/공인중개사/);
action('lookupCompare');
assert.equal($('#query').value,'공인중개사');
assert.ok($('[data-do="lookupGo"]').disabled);
query('삼성ㅈㅈ');
keyPress('Enter',true);
assert.equal($('.lookupTray .pickChip'),null);
keyPress('ArrowDown');
keyPress('Enter');
assert.equal($('.lookupTray .pickChip').dataset.do,'lookupPick:KR-005930');
assert.equal($('#query').value,'');
assert.equal(document.activeElement,$('#query'));
action('scope:US');
query('KRX:000660');
assert.ok($('[data-do=allResults]'));
action('allResults');
hit('KR-000660');
assert.ok(!$('[data-do=lookupGo]').disabled);
for (const code of ['005380','035420','035720']) {
  query(code);
  hit('KR-'+code);
}
assert.equal(document.querySelectorAll('.lookupTray .pickChip').length,5);
query('000270');
assert.ok($('.hits .choice').disabled);
hit('KR-005380');
assert.ok(!$('.hits .choice').disabled);
hit('KR-000270');
action('lookupGo');
await until(()=>$('.compareMany') && !$('#modal').open && location.hash.includes('KR-000270'));
assert.equal(document.querySelectorAll('.companySlot').length,5);
assert.ok(location.hash.startsWith('#compare/KR-005930/KR-000660/KR-035420/KR-035720/KR-000270?'));
assert.equal(localStorage.getItem('dongul.stars'),savedBefore);
action('swap:0');
assert.equal($('[data-do=lookupCompare]'),null);
query('KR-000660');
assert.equal($('.hits .choice'),null);
action('close');
$('#search').click();
action('lookupCompare');
assert.equal($('.lookupTray .pickChip'),null);
query('삼전');
hit('KR-005930');
query('NASDAQ:AAPL');
hit('US-AAPL');
action('lookupGo');
await until(()=>$('.pair') && location.hash.includes('US-AAPL') && !$('#modal').open && $('.periodReadout'));
assert.equal($('[data-do="growth:on"]')?.getAttribute('aria-pressed'),'true');
$('#search').click();
action('lookupCompare');
query('마소 MSFT');
hit('US-MSFT');
action('lookupCompare');
assert.equal($('.lookupTray .pickChip'),null);
query('005930.KS');
assert.ok($('[data-do="choose:KR-005930:"]'));
action('close');
await go('company/US-JPM?view=income');
await until(()=>$('.identity'));
assert.match($('main').textContent,/세전이익/);
assert.doesNotMatch($('main').textContent,/영업이익률/);
await go('company/US-SHC?view=income&freq=a');
await until(()=>$('.identity'));
assert.match($('main').textContent,/영업이익/);
assert.doesNotMatch($('main').textContent,/세전이익/);
await go('compare/US-JPM/US-AAPL?keys=op');
await until(()=>$('main').textContent.includes('기준이 달라'));
assert.equal($('[data-sel=field] option[value="op"]'),null);
await go('rank?market=US&keys=op');
await until(()=>$('#marketBook'));
$('#marketBook').open=true;
await until(()=>$('#marketBook select'));
assert.ok($('#marketBook li') && $('#marketBook').textContent.includes('코스피'));
set('#marketBook select','2025');
assert.ok($('#marketBook li'));
const indexYear = () => new URLSearchParams(location.hash.split('?')[1]).get('indexYear');
const reportYear = () => new URLSearchParams(location.hash.split('?')[1]).get('year');
const selectedIndex = () => $('#marketBook select')?.value;
const chart = $('#marketBook');
const prices2025 = $('#marketBook ol').textContent;
assert.equal(indexYear(), '2025');
lookup('JPM');
action('sort:low');
assert.equal($('#marketBook'),chart);
assert.ok(chart.open);
assert.equal(selectedIndex(),'2025');
assert.equal($('#marketBook ol').textContent,prices2025);
assert.doesNotMatch(location.hash,/JPM/);
action('freq:q');
assert.equal(reportYear(),$('[data-sel=year]').value);
assert.match(reportYear(),/Q[1-4]$/);
assert.equal(indexYear(),'2025');
const rankLink=location.hash.slice(1);
action('market:KR');
await until(() => $('.filters [data-do="market:KR"]')?.getAttribute('aria-pressed') === 'true' && selectedIndex()==='2025');
assert.equal($('#marketBook ol').textContent,prices2025);
history.back();
await until(() => $('.filters [data-do="market:US"]')?.getAttribute('aria-pressed') === 'true' && selectedIndex()==='2025');
assert.equal(location.hash.slice(1),rankLink);
action('market:UL');
await until(()=>$('.filters [data-do="market:UL"]')?.getAttribute('aria-pressed')==='true' && selectedIndex()==='2025');
assert.match(reportYear(),/^\d{4}$/);
assert.equal(new URLSearchParams(location.hash.split('?')[1]).get('freq'),'a');
await go('rank?year=2024&indexYear=2025');
await until(()=>selectedIndex()==='2025');
assert.equal(reportYear(),'2024');
assert.equal($('[data-sel=year]').value,'2024');
assert.equal($('#marketBook ol').textContent,prices2025);
$('#marketBook').open=false;
await until(()=>indexYear()===null);
$('#marketBook').open=true;
await until(()=>indexYear()==='2025');
await go('rank?indexYear=1900');
await until(()=>!!$('#marketBook select'));
assert.equal(selectedIndex(),'');
assert.equal($('#marketBook li'),null);
assert.match($('#marketBook select').selectedOptions[0].textContent,/1900년 자료 없음/);
set('#marketBook select','2025');
assert.equal(indexYear(),'2025');
assert.equal($('#marketBook ol').textContent,prices2025);
await go('rank?indexYear=2025Q2&year=2024');
assert.ok(!$('#marketBook').open);
assert.equal(indexYear(),null);
// Before review these two unverified baselines created +20,433.3% and +15,242.2%.
for (const [code, start, end, amount] of [
  ['900070', '2016', '2023', '1,232억 원'],
  ['950190', '2020', '2021', '981.9억 원'],
]) {
  const first = String(Number(end) + 1);
  await go('rank?market=KR&year=' + first + '&keys=rev');
  lookup(code);
  assert.equal($('.rankVal strong').textContent, amount);
  assert.equal($('.rankVal small').textContent, '전년 단위 확인 중');
  action('sort:yoy');
  assert.equal($('.rankVal'), null);
  assert.ok($('#rankRows .reviewNotice').textContent.includes(start + '~' + end));
  action('sort:high');
  set('[data-sel=year]', end);
  assert.equal($('.rankVal'), null);
  assert.ok($('#rankRows .reviewNotice'));
  set('[data-sel=year]', String(Number(first) + 1));
  assert.match($('.rankVal small').textContent, /%$/);
  assert.equal($('#rankRows .reviewNotice'), null);
  await go('company/KR-' + code + '?view=income&freq=a');
  assert.ok($('.reviewNotice').textContent.includes(start + '~' + end));
  assert.ok($('.details').textContent.includes(first + '년'));
  assert.ok(!$('.details').textContent.includes(end + '년'));
  await go('compare/KR-' + code + '/KR-005930?freq=a&keys=rev');
  assert.ok($('main').textContent.includes(start + '~' + end));
  assert.ok($('main table').textContent.includes(amount));
  assert.ok(!$('main table').textContent.includes(end + '년'));
  await go('compare/KR-' + code + '/KR-005930?freq=q&keys=rev');
  assert.ok($('main table'));
  assert.ok(!$('main').textContent.includes(start + '~' + end));
}
assert.deepEqual(errors, []);
console.log('DOM 통과 · 검색, 선택, 분기와 지표 유지, 교체, 공유, 혼합통화, 뒤로 가기, 관심 기업, 신규 기업');
dom.window.close();
