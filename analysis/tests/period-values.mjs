// Check the readout against actual periods, including the year before the visible window.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {periodChange, periodValues, groupSeries, compareFields} from '../web/finance.js';
import {annualUnitPending, prepare, valid, value, unit, digits} from '../web/model.js';
const read = name => JSON.parse(fs.readFileSync('web/db/' + name + '.json'));
const catalog = read('index').items;
const selected = new Map();
const stats = {checked:0, unavailable:0, points:0, turns:0, zeroBase:0, signed:0, bars:0};
const picks = ['KR-005930','KR-000660','KR-005380','KR-035420','KR-035720','US-JPM','US-BAC','US-AAPL'];
for (const entry of catalog) {
  const c=prepare({...entry, ...read('co/'+entry.k)});
  c.a=c.a.filter(r=>!annualUnitPending(c.id,r.t));
  if (picks.includes(c.id)) selected.set(c.id,c);
  for (const freq of ['a','q']) {
    const rows=c[freq];
    const byPeriod=new Map(rows.map(r=>[r.t,r]));
    for (const r of rows) {
      const prior=byPeriod.get((parseInt(r.t,10)-1)+r.t.slice(4));
      for (const key of freq==='a' ? compareFields : compareFields.slice(0,4)) {
        const a=value(r,key), b=value(prior,key);
        if (!valid(a)) continue;
        const [text,tone]=periodChange(rows,r,key);
        stats.checked++;
        if (!valid(b) || prior.partial || r.partial || prior.basis!==r.basis) {
          assert.equal(text,'—');
          stats.unavailable++;
        } else if (key==='margin' || key==='debtRatio') {
          assert.ok(text.endsWith('%p'));
          assert.equal(tone,a===b?'':a>b?'up':'down');
          stats.points++;
        } else if (['op','ni'].includes(key) && b<0 && a>0) {
          assert.equal(text,'흑자 전환');
          stats.turns++;
        } else if (['op','ni'].includes(key) && b===0) {
          assert.equal(text,'기준값 0');
          stats.zeroBase++;
        } else if (a>=0 && b>0) {
          assert.equal(text,(a===b?'':a>b?'+':'−')+digits(100*Math.abs(a-b)/b)+'%');
        }
        assert.doesNotMatch(text,/NaN|Infinity|undefined/);
      }
    }
  }
}
for (const ids of [picks.slice(0,5),picks.slice(5,7),[picks[0],picks[7]]]) {
  const companies=ids.map(id=>selected.get(id));
  for (const freq of ['a','q']) for (const key of compareFields) for (const growth of [true,false]) {
    const s=groupSeries(companies,key,freq,0,growth);
    if (companies.at(-1).market!==companies[0].market && !s.indexed && !['margin','debtRatio'].includes(key)) continue;
    const [u,f]=unit(companies[0],s.lines.flatMap(l=>l.vals),s.indexed?'growth':key);
    let pivot;
    for(const [i,t] of s.times.entries()) {
      const rows=periodValues(companies,freq,key,s,t);
      assert.equal(rows.length,companies.length);
      for(const [j,r] of rows.entries()) {
        const n=s.lines[j].vals[i];
        assert.equal(r.amount,(s.indexed && n>0?'+':'')+digits(n/f,2)+u);
        assert.equal(Math.sign(r.offset),Math.sign(n));
        assert.ok(r.zero+r.offset>=-1e-9 && r.zero+r.offset<=100+1e-9);
        pivot ??= r.zero;
        assert.equal(r.zero,pivot);
        if(n<0) stats.signed++;
        stats.bars++;
      }
    }
  }
}
assert.ok(Object.values(stats).every(n=>n>0));
console.log(stats);
