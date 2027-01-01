// Offline reconciliation with the source snapshot. Does not request external data.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {highlights, matchesCriteria} from '../web/overview.js';
import {prepare, money} from '../web/model.js';

const read = path => JSON.parse(fs.readFileSync('web/db/'+path+'.json'));
const index = read('index');
let count = 0, figures = 0, skipped = 0, changed = 0;
const hist = new Map();
const combos = {sales:0,profit:0,turn:0,net:0,margin:0};
for (const item of index.items) {
  const c = prepare({...item,...read('co/'+item.k)});
  const mode = c.a.length ? 'a' : 'q';
  const list = c[mode];
  const r = list.slice(-12).findLast(r=>[r.rev,r.op,r.ni].some(Number.isFinite));
  const summary = highlights(c,mode,list,'',[]);
  if (r) {
    assert.equal(summary.stamp,r.t);
    assert.ok(!/NaN|Infinity|undefined/.test(summary.html));
    const displayed = [...summary.html.matchAll(/<strong>(.*?)<\/strong>/g)].map(m=>m[1].replaceAll('&lt;','<'));
    const expected = [r.rev,r.op,r.ni,Number.isFinite(r.op)&&r.rev>0?100*r.op/r.rev:null]
      .map((v,i) => Number.isFinite(v) ? money(c,v,i===3?'margin':'rev') : '—');
    assert.deepEqual(displayed,expected,c.id);
    count++; figures+=displayed.filter(s=>s!=='—').length;
  } else {
    assert.equal(summary.html,''); skipped++;
  }
  for (const row of [...c.a,...c.q]) hist.set(c.id+'#'+row.t,row);
}
const rows = read('rank/'+index.rank);
let common = 0, double = 0;
for (const [id,t,rev,op,ni,basis] of rows) {
  const past = String(+t.slice(0,4)-1)+t.slice(4);
  const r = hist.get(id+'#'+t), prev = hist.get(id+'#'+past);
  assert.ok(r);
  assert.deepEqual([rev,op,ni],[r.rev??null,r.op??null,r.ni??null]);
  const change = prev && prev.basis && basis && prev.basis!==basis;
  if(change)changed++;
  const prior = prev && !prev.partial && prev.rev>0 && !change;
  const check = {
    sales:!!prior && r.rev>prev.rev, profit:r.op>0, net:r.ni>0,
    turn:!!prior && prev.op<0 && r.op>0,
    margin:!!prior && Number.isFinite(r.op)&&Number.isFinite(prev.op)&&r.op/r.rev>prev.op/prev.rev
  };
  const before = prev && !prev.partial && prev.rev>0 ? prev : null;
  for (const k of Object.keys(check)) {
    const match = matchesCriteria([k],{rev,op,ni,basis},before);
    assert.equal(match,check[k],id+' '+t+' '+k);
    if(match) combos[k]++;
  }
  if (id.startsWith('KR-') && t==='2026Q3') {
    common++;
    if(matchesCriteria(['sales','turn'],r,before)) double++;
  }
}
assert.ok(count+skipped===index.items.length);
console.log({count,figures,skipped, rank:rows.length,changed,combos,common,double});
