import fs from 'node:fs';
import assert from 'node:assert/strict';
import {industry,peerStats,bridge,bridgeAmount,horizon,reference} from '../web/insights.js';
import {prepare, valid, unit, digits, money} from '../web/model.js';
import {groupSeries} from '../web/finance.js';
import {series,extend} from '../web/history.js';
import {createHash} from 'node:crypto';
const db=f=>JSON.parse(fs.readFileSync('web/db/'+f+'.json'));
const index=db('index'), early=db('early'), book=db('industry');
const cs=index.items.map(prepare);
const byId=Object.fromEntries(cs.map(c=>[c.id,c]));
const ranks=new Map();
for(const [id,t,rev,op,ni,basis] of db('rank/'+index.rank)) {
  if(!ranks.has(t))ranks.set(t,[]);
  ranks.get(t).push({id,rev,op,ni,basis});
}
const checked={bridges:0,bridgeAmounts:0,full:0,companies:0,matchedKR:0,peerKR:0,peerUL:0,early:0,years:0,sales20:0,cap20:0,cap30:0};
const get=c=>({...c,...db('co/'+c.k)});
for(const o of cs){
  const c=get(o);
  if(o.market==='KR' && industry(o,book))checked.matchedKR++;
  const r=c.a.at(-1);
  if(r && industry(c,book)) {
    const e=peerStats(c,r,ranks.get(r.t)||[],byId,book);
    if(e){
      checked['peer'+c.market]++;
      assert.ok(e.group.length>=3);
      const margins=e.group.map(row=>{
        const p=byId[row.id];
        assert.ok(p.id!==o.id && p.fy===12 && p.market===c.market);
        if(o.market==='KR')assert.equal(book.codes[o.corp][1],book.codes[p.corp][1]);
        else assert.equal(p.sector,c.sector);
        const v=get(p).a.find(u=>u.t===r.t);
        assert.ok(!v.partial && v.rev>0 && valid(v.op));
        assert.equal(v.basis||'',r.basis||'');
        return v.op/v.rev*100;
      });
      assert.ok(Math.abs(margins.reduce((a,b)=>a+b,0)/margins.length-e.average)<.000001);
    }
  }
  let shown=0;
  for(const mode of ['a','q'])for(const row of c[mode]){
    const x=bridge(c,row,mode);
    if(!x)continue;
    checked.bridges++;
    shown++;
    const bars=x.bars;
    assert.equal(bars.at(-1)[2],row.ni);
    const spots=bars.flatMap(b=>b.slice(1,3)), [u,f]=unit(c,spots,'rev');
    for(const [,a,b] of bars){
      const v=+(b-a).toFixed(7), shown=bridgeAmount(c,v,spots);
      if(v && !digits(v/f,1).includes('<'))assert.ok(shown.endsWith(u), c.id+' '+row.t+' '+shown+' '+u);
      else assert.equal(shown,money(c,v,'rev'));
      checked.bridgeAmounts++;
    }
    assert.ok(Math.abs(bars.filter(b=>['change','cost','base'].includes(b[3])).reduce((v,b)=>v+b[2]-b[1],0)-row.ni)<=.310001);
    if(x.exact){
      checked.full++;
      assert.ok(reference(c,x.ref));
      assert.ok(Math.abs(c.flow.rev-row.rev)<Math.max(.12,row.rev*.000011));
      assert.ok(Math.abs(c.flow.op-row.op)<Math.max(.12,Math.abs(row.op)*.000011));
    }
  }
  if(shown)checked.companies++;
  if(early[c.id]){
    const n=early[c.id][1];
    const data=series({...c,early:early[c.id]},'a').data;
    checked.early++;
    checked.years+=n.length;
    assert.ok(reference(c,n[0].ref));
    for(const row of n){
      const actual=data.find(x=>x.t===row.t.slice(0,4));
      assert.ok(actual && actual.t<c.a[0].t);
      for (const [key,x] of Object.entries(row.values)) if(actual.ref===row.ref) {
        const separate = c.op_kind === 'pretax' && key === 'op';
        if (separate) assert.equal(actual.op, undefined);
        assert.equal(actual[separate ? 'filedOperating' : key],x/(o.market==='US'?1e6:1e8),c.id+key);
      }
    }
    if(data.filter(r=>valid(r.rev)).length>=20) checked.sales20++;
  }
  if(c.quarterCap){
    const records=series(c,'a').data.filter(r=>valid(r.cap));
    if(records.length>=20)checked.cap20++;
    if(records.length>=30)checked.cap30++;
    if(o.id==='KR-005930'){
      const full=horizon(records,'cap','a');
      assert.ok(full.some(d=>d.n===30));
      assert.ok(!horizon(records.filter((r,i)=>i!==3),'cap','a').some(d=>d.n===30));
    }
  }
}
// 같은 도표에서 조 원과 억 원을 섞지 않는다 (삼성전자 2025년 영업외·세금 등 순증감 16,057.5억 원 → 1.6조 원)
assert.equal(bridgeAmount({market:'KR'},16057.5,[0,3336000,436000,452000]),'1.6조 원');
assert.equal(bridgeAmount({market:'KR'},-2900000,[0,3336000,436000,452000]),'-290조 원');
assert.equal(bridgeAmount({market:'KR'},30,[0,3336000,436000,452000]),'30억 원');
assert.equal(bridgeAmount({market:'KR'},0,[0,3336000]),'0억 원');
assert.equal(bridgeAmount({market:'US'},57.4,[0,182450,72600]),'0.6억 달러');
assert.equal(bridgeAmount({market:'KR'},620.4,[0,5120,620]),'620.4억 원');
console.log(checked);
const five=['005930','000660','005380','035420','000270'].map(code=>get(byId['KR-'+code]));
for(const mode of ['a','q'])for(const n of [2,3,4,5])for(const k of ['rev','op','ni','margin']){
 const members=five.slice(0,n);
 const g=groupSeries(members,k,mode,0,false);
 assert.ok(g.times.length);
 for(const [i,l] of g.lines.entries())for(const [j,x] of l.vals.entries()){
   const r=members[i][mode].find(v=>v.t===g.times[j]);
   assert.equal(x,k==='margin'?100*r.op/r.rev:r[k]);
 }
}
const apple=get(byId['US-AAPL']);
if(process.argv[2]) {
 const res=await extend(apple,async(rev,path,sha)=>{
   const b=fs.readFileSync((path.includes('metadata/history/')?process.argv[2]:process.argv[3])+'/'+path);
   if(sha)assert.equal(createHash('sha256').update(b).digest('hex'),sha);
   return JSON.parse(b);
 });
 const data=series({...apple,...res,early:early[apple.id]},'a').data;
 assert.equal(data.filter(x=>valid(x.rev)).at(0).t,'2009');
 assert.equal(data.at(-1).rev,apple.a.at(-1).rev);
 console.log('Apple',data.filter(r=>valid(r.rev)).length,res.archiveStatus,data.filter(r=>reference(apple,r.ref)).length);
}
