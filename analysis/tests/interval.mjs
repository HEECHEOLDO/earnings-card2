// Use stored reports for the numerical checks. No network or finance API calls.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { bounds, intervalDelta } from '../web/interval.js';
import { valid, consecutive, value, prepare } from '../web/model.js';
import { intervalBand } from '../web/charts.js';

const db = key => JSON.parse(fs.readFileSync('web/db/'+key+'.json'));
const counts = { companies:0, total:0, blocked:0, missingBasis:0, zero:0, negative:0, pct:0, rates:0, gaps:0, zeroEnd:0 };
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
          const known = new Set(rows.map(r=>r.basis).filter(Boolean));
          if (known.size === 1) counts.missingBasis++;
          assert.equal(out.reason, known.size === 1 ? '기준 일부 미확인' : '회계 기준 차이');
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

// An older comparative in a later filing must not overwrite a different original receipt.
const {series,timeline} = await import('../web/history.js');
const early = db('early');
const archive = { otherReceipt:0, matchedFields:0, extendedSales:0, unclear:0, comparable:0 };
for (const c of db('index').items) {
  if (!early[c.id]) continue;
  const firm = prepare({...c,...db('co/'+c.k),early:early[c.id]});
  const history = series(firm,'a').data;
  const records = new Map(history.map(r=>[r.t,r]));
  for (const row of early[c.id][1]) {
    const rec = records.get(row.t.slice(0,4));
    assert.ok(rec && rec.t<firm.a[0].t);
    if (row.ref !== rec.ref) {
      const original = series({...firm,early:undefined},'a').data.find(r=>r.t===rec.t);
      assert.equal(original?.ref,rec.ref);
      for (const key of Object.keys(row.values)) assert.equal(rec[key],original[key]);
      archive.otherReceipt++;
      continue;
    }
    for (const [k,v] of Object.entries(row.values)) {
      const tag = k==='op' && c.op_kind==='pretax' ? 'filedOperating' : k;
      close(rec[tag],v/(firm.market==='US'?1e6:1e8));
      archive.matchedFields++;
    }
  }
  const [,plots] = timeline(firm,{histFreq:'a',histYears:'0',measure:'rev'},{sel:()=>'',segment:()=>''});
  const plot = plots[0];
  if (plot?.items[0].key!=='rev' || plot.data[0].t>=firm.a[0].t || plot.data.length<2) continue;
  archive.extendedSales++;
  const out = intervalDelta(plot.data.map(r=>({...r,amount:r.rev})),'money');
  const known = new Set(plot.data.map(r=>r.basis||''));
  if (known.size>1) {
    assert.ok(out.reason && out.delta===undefined && out.rate===undefined);
    archive.unclear++;
  } else {
    close(out.delta,plot.data.at(-1).rev - plot.data[0].rev);
    archive.comparable++;
  }
}
console.log(JSON.stringify(archive));
