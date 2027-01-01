// Exercise delayed and failed delivery with the actual published-format index data.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { mountMarket, indexYears } from '../web/market.js';
const { JSDOM } = createRequire(import.meta.url)('jsdom');
const dom = new JSDOM('<main></main>');
const doc = dom.window.document;
const source = readFileSync('web/db/market.json');
const book = JSON.parse(source);
const years = indexYears(book);
const year = years[1];
const wait = async condition => {
  for (let i=0; i<100; i++) {
    if (condition()) return;
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  throw Error('지수 응답 대기 초과');
};
const makeBox = (selected = year) => {
  const el = doc.createElement('details');
  el.innerHTML = '<summary>시장 지수</summary><div></div>';
  doc.querySelector('main').replaceChildren(el);
  const updates = [];
  mountMarket(el, selected, y => updates.push(y));
  return { el, updates };
};
let pending;
let requests = 0;
globalThis.fetch = async url => {
  if (String(url).endsWith('/data/metadata/manifest.json')) throw Error('offline');
  assert.equal(url, './db/market.json');
  requests++;
  return new Promise(resolve => { pending = resolve; });
};
const delayed = makeBox();
await wait(()=>requests===1);
delayed.el.open=false;
await wait(()=>delayed.updates.at(-1)==='');
pending(new Response(source));
await wait(()=>delayed.el.querySelector('select'));
assert.deepEqual(delayed.updates,['']);
delayed.el.open=true;
await wait(()=>delayed.updates.at(-1)===year);
assert.equal(requests,1);
assert.match(delayed.el.textContent,/배포 당시 자료/);
const stale = makeBox();
await wait(()=>requests===2);
const staleReply = pending;
const active = makeBox(years[0]);
await wait(()=>requests===3);
pending(new Response(source));
await wait(()=>active.updates.length);
staleReply(new Response(source));
await new Promise(resolve=>setTimeout(resolve,25));
assert.deepEqual(stale.updates,[]);
assert.deepEqual(active.updates,[years[0]]);
const failed=makeBox();
await wait(()=>requests===4);
pending(new Response(null,{status:503}));
await wait(()=>failed.el.textContent.includes('다시 열어'));
assert.equal(failed.el.querySelector('li'),null);
failed.el.open=false;
await wait(()=>failed.updates.at(-1)==='');
failed.el.open=true;
await wait(()=>requests===5);
pending(new Response(source));
await wait(()=>failed.updates.at(-1)===year);
const picker=failed.el.querySelector('select');
for (const y of years) {
  picker.value=y;
  picker.dispatchEvent(new dom.window.Event('change'));
  assert.equal(failed.updates.at(-1),y);
  const list=failed.el.querySelectorAll('li');
  const expected=Object.values(book.items).filter(r=>Number.isFinite(r.years[y]))
    .sort((a,b)=>b.years[y]-a.years[y]);
  assert.equal(list.length,expected.length);
  for (const [i,r] of expected.entries()) {
    const n=r.years[y];
    assert.equal(list[i].firstElementChild.textContent,r.name);
    // A negative change rounded to -0 in the source has no visible sign.
    const formatted=n===0 ? '0.00%' : (n>0?'+':'')+n.toFixed(2)+'%';
    assert.equal(list[i].querySelector('b').textContent,formatted);
  }
}
assert.equal(requests,5);
console.log('응답 지연·닫기·이동·실패 후 복구·표시 순서 통과',years.length,'개 연도');
dom.window.close();
