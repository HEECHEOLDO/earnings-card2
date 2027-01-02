import fs from 'node:fs';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { timeline, series } from '../web/history.js';
import { yearChange, paint } from '../web/board.js';
import { prepare, previous, find } from '../web/model.js';
const { JSDOM } = createRequire(import.meta.url)('jsdom');
const read = (f) => JSON.parse(fs.readFileSync('web/db/' + f + '.json'));
const index = read('index').items;
const company = (id) => {
  const c = index.find((it) => it.id === id);
  return prepare({ ...c, ...read('co/' + c.k) });
};
const sam = company('KR-005930');
const helpers = { segment: (_, o) => o.map((i) => i[1]).join('|'), sel: () => '' };
const test = (c, histFreq, measure, histYears='0') =>
  timeline(c, { histFreq, measure, histYears }, helpers);
for (const [mode, count] of [['a',31],['q',126]]) {
  const [html, [plot]] = test(sam,mode,'cap');
  assert.match(html,/20년\|30년\|전체/);
  assert.match(html,/histPick:rev/);
  assert.equal(plot.data.length,count);
  for (const years of [3,5,10,20,30])
    assert.equal(test(sam,mode,'cap',String(years))[1][0].data.length,years*(mode==='q'?4:1));
  const { window } = new JSDOM(html);
  const q = (s) => window.document.querySelector(s);
  const box = q('.dual');
  Object.defineProperty(box,'clientWidth',{ value:302 });
  paint(box,sam,plot);
  const slider = q('.histScrub input');
  assert.equal(slider.value,String(count-1));
  assert.equal(box.dataset.stamp,plot.data.at(-1).t);
  assert.ok(q('.histChange').textContent.includes('대비'));
  const rateTitle = () => q('.horizons small').textContent;
  const endTitle = rateTitle();
  const endRates = q('.rates').textContent;
  slider.value = 0;
  slider.dispatchEvent(new window.Event('input'));
  assert.equal(box.dataset.stamp,plot.data[0].t);
  assert.ok(q('.histChange').textContent.includes('없음'));
  assert.notEqual(rateTitle(), endTitle);
  assert.doesNotMatch(q('.rates').textContent, /%/);
  assert.equal(q('.horizons').dataset.stamp, plot.data[0].t);
  q('.timeStep button:last-child').click();
  assert.equal(q('.horizons').dataset.stamp, plot.data[1].t);
  if (mode==='q') assert.doesNotMatch(q('.rates').textContent, /%/);
  assert.equal(slider.value,'1');
  box.dispatchEvent(new window.KeyboardEvent('keydown',{key:'End'}));
  assert.equal(slider.value,String(count-1));
  assert.equal(rateTitle(),endTitle);
  assert.equal(q('.rates').textContent,endRates);
  window.close();
}
// A ranking link selects a past reporting date, including before the first
// resize callback. Growth may not use newer observations from that chart.
const ghost = company('KR-950190');
ghost.a = ghost.a.filter(r => r.t >= '2022');
const [historyHtml, [historyPlot]] = timeline(ghost, {
  histFreq:'a', measure:'rev', histYears:'0', histAt:'2022',
}, helpers);
const dom = new JSDOM(historyHtml);
const panel = dom.window.document.querySelector('.horizons');
const chart = dom.window.document.querySelector('.timeline .dual');
const rates = () => [...panel.querySelectorAll('.rates b')].map(b => b.textContent);
assert.equal(panel.querySelector('small').textContent, '2022년 기준');
assert.ok(rates().every(rate => rate === '—'));
Object.defineProperty(chart, 'clientWidth', {value: Number(process.env.PLOT_WIDTH) || 320});
paint(chart, ghost, historyPlot);
const next = dom.window.document.querySelector('.timeStep button:last-child');
next.click();
assert.equal(chart.dataset.stamp, '2023');
assert.equal(panel.querySelector('small').textContent, '2023년 기준');
assert.equal(rates()[0], '+1.1%');
assert.equal(rates()[1], '—');
paint(chart, ghost, historyPlot);
assert.equal(rates()[0], '+1.1%');
next.click();
assert.equal(rates()[0], '-13.6%');
next.click();
assert.equal(panel.querySelector('small').textContent, '2025년 기준');
assert.deepEqual(rates().slice(0,2), ['+31.2%', '+4.6%']);
// Scrolling vertically or pinching must never change the selected fiscal year.
const touch = (type, x, y, id=1) => {
  const event = new dom.window.MouseEvent('pointer'+type,{clientX:x,clientY:y,bubbles:true});
  Object.defineProperties(event,{pointerType:{value:'touch'},pointerId:{value:id},isPrimary:{value:id===1}});
  chart['onpointer'+type]?.(event);
};
touch('down',10,100);
touch('move',20,128);
touch('up',22,160);
assert.equal(chart.dataset.stamp,'2025','세로 스크롤 중 선택 유지');
touch('down',10,100);
touch('cancel',10,101);
touch('up',10,101);
assert.equal(chart.dataset.stamp,'2025');
touch('down',10,100);
touch('down',60,150,2);
touch('up',10,100);
assert.equal(chart.dataset.stamp,'2025');
touch('down',10,100);
touch('up',10,101);
assert.equal(chart.dataset.stamp,'2022');
touch('down',10,100);
touch('move',chart.clientWidth-5,103);
touch('up',chart.clientWidth-5,103);
assert.equal(chart.dataset.stamp,'2025');
assert.ok(chart.querySelector('.cursorPoint'));
dom.window.close();
const edu = company('UL-00875875');
const catalog = index.map((c) => prepare({ ...c }));
for (const q of ['에듀윌','인강','학원','교육기업'])
  assert.equal(find(catalog,q).filter((c)=>c.id===edu.id).length,1);
const [markup,[plot]] = test(edu,'a','rev');
assert.match(markup,/2016–2025/);
assert.doesNotMatch(markup,/histScrub|20년\|30년/);
const r = plot.data.at(-1), old = previous(plot.data,r), item=plot.items[0];
assert.equal(yearChange(plot.data,r,item).diff,100*(r.rev-old.rev)/old.rev);
assert.equal(yearChange(plot.data.filter((v)=>v!==old),r,item),null);
assert.equal(yearChange([{...old,basis:'CFS'}],r,item),null);
assert.equal(yearChange([{...old,rev:0}],r,item),null);
assert.equal(yearChange([{...old,rev:-old.rev}],r,item),null);
const data=series(edu,'a').data;
assert.equal(yearChange(data,data.at(-1),{key:'margin',kind:'%'}).unit,'%p');
console.log('시점 조작·기간 및 전년 비교 검사 통과');
