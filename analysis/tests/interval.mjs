// Use stored reports for the numerical checks. No network or finance API calls.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { bounds, intervalDelta } from '../web/interval.js';
import { valid, consecutive, value, prepare } from '../web/model.js';
import { intervalBand } from '../web/charts.js';

const db = key => JSON.parse(fs.readFileSync('web/db/'+key+'.json'));
const counts = { companies:0, total:0, blocked:0, zero:0, negative:0, pct:0, rates:0, gaps:0, zeroEnd:0 };
const close = (v,w) => assert.ok(valid(v) && Math.abs(v-w) < 1e-8 * Math.max(1, Math.abs(w)));
for (const c of db('index').items) {
  const company = prepare({...c,...db('co/'+c.k)});
  counts.companies++;
  for (const freq of ['a','q']) {
    for (const k of ['rev','op','ni','margin','assets','equity','debtRatio']) {
      const seq = company[freq].filter(r => !r.partial && valid(value(r,k)))
        .map(r => ({ t:r.t, amount:value(r,k), basis:r.basis }));
      if (seq.length < 2) continue;
      const kind = ['margin','debtRatio'].includes(k) ? '%' : 'money';
      const times = seq.map(r=>r.t);
      assert.deepEqual(bounds(times,times[0]+'_'+times.at(-1)), [0,times.length-1]);
      assert.equal(bounds(times,times.at(-1)+'_'+times[0]), null);
      for (let i=1;i<seq.length;i++) {
        const rows = seq.slice(0,i+1), a = rows[0], b = rows.at(-1);
        const out = intervalDelta(rows,kind);
        counts.total++;
        if (rows.some(r => (r.basis || '') !== (a.basis || ''))) {
          counts.blocked++;
          assert.equal(out.delta,undefined);
          assert.equal(out.rate,undefined);
          continue;
        }
        assert.ok(!out.reason);
        close(out.delta,b.amount-a.amount);
        const holes = rows.some((r,j)=>j>0 && !consecutive(rows[j-1].t,r.t));
        assert.equal(out.gaps,holes);
        if (holes) counts.gaps++;
        if (b.amount===0) counts.zeroEnd++;
        if (kind==='%') counts.pct++;
        else if (a.amount===0) counts.zero++;
        else if (a.amount<0) counts.negative++;
        else counts.rates++;
        if (kind==='%' || a.amount<=0) assert.equal(out.rate,null);
        else close(out.rate,100*(b.amount / a.amount - 1));
      }
      assert.ok(intervalDelta([seq[0],{...seq[1],amount:null}],kind).reason);
      assert.ok(intervalDelta([seq[0],{...seq[1],partial:true}],kind).reason);
      assert.ok(intervalDelta([seq[1],seq[0]],kind).reason);
    }
  }
}
for (const n of ['zero','zeroEnd','negative','pct','rates','gaps','blocked']) assert.ok(counts[n]>0,n);
assert.equal(bounds(['2022','2023'],'2022_2023#'),null);
assert.equal(intervalBand(null,i=>i,0,10),'');
assert.equal(intervalBand([2,1],i=>i,0,10),'');
console.log(JSON.stringify(counts));
