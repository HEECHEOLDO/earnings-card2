// Reproduce the US corrections against the previous public release, using a separate memory bucket.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {value} from '../web/model.js';
const [bundle,base,latest] = process.argv.slice(2);
const {default: worker,refresh,mergeReport}=await import(path.resolve(bundle,'dist/server/index.js'));
const read=(repo,p)=>JSON.parse(fs.readFileSync(path.join(repo,p)));
const db=p=>read('web/db',p+'.json');
const index=db('index'), manifest=read(latest,'data/metadata/manifest.json');
const hash={};
for(const group of ['earnings_kr','earnings_us','unlisted','fundamentals']){
  Object.assign(hash,read(base,'data/metadata/files/'+group+'.json'));
}
const rules=read(latest,'config/reviewed_us.json');
const prev=t=>db('co/'+index.items.find(c=>c.id==='US-'+t).k);
const shc=read(latest,'data/us/SHC.json');
const before=prev('SHC');
assert.equal(before.a.find(r=>r.t==='2022').op,-243.1);
assert.equal(shc.annual.find(r=>r.p===2022).op,248.3);
const test=(d,rule=rules)=>mergeReport(before,d,'US-SHC',12,rule);
assert.throws(()=>test(shc,{}),/missing/);
const after=test(shc);
assert.equal(after.a.find(r=>r.t==='2022').op,248.3);
assert.equal(after.a.find(r=>r.t==='2025').op,undefined);
assert.equal(value(after.a.find(r=>r.t==='2025'),'margin'),null);
assert.ok(after.q.length>0 && after.q.every(r=>r.op===undefined));
for (const mutate of [
  d=>delete d.quarterly[0].op, d=>delete d.annual.find(r=>r.p===2025).op,
  d=>d.cik=[], d=>d.quarterly.pop(), d=>d.annual.find(r=>r.p===2024).op=null,
  d=>d.quarterly[1].rev=null,d=>d.annual.find(r=>r.p===2025).ni=null,
  d=>d.annual.find(r=>r.p===2025).op='bad',
]){
  const d=structuredClone(shc);
  mutate(d);
  assert.throws(()=>test(d));
}
assert.throws(()=>test(shc,{SHC:{...rules.SHC,quarterly:{op:'blank'}}}));
class Bucket {
  items=new Map();
  async get(key){const it=this.items.get(key);return it&&{etag:it.etag,json:async()=>JSON.parse(it.v)}}
  async put(key,v,opts={}){const old=this.items.get(key),h=opts.onlyIf||{};
    if((h.etagMatches&&old?.etag!==h.etagMatches)||(old&&h.etagDoesNotMatch==='*'))return null;
    const etag=crypto.randomUUID();this.items.set(key,{etag,v});return {etag};
  }
}
const run=async(failConfig=false)=>{
  const b=new Bucket();
  let configs=0;
  const fetchLocal=async (rev,p,digest)=>{
    assert.equal(rev,p.startsWith('data/metadata/')?'main':manifest.base_commit);
    if (p==='config/reviewed_us.json'){configs++;if(failConfig)throw Error('offline')}
    const bytes=fs.readFileSync(path.join(latest,p));
    if(digest)assert.equal(createHash('sha256').update(bytes).digest('hex'),digest);
    return JSON.parse(bytes);
  };
  const start=failConfig?{...hash}:hash;
  if(failConfig){
    for(const name of ['earnings_kr','earnings_us','unlisted','fundamentals'])
      Object.assign(start,read(latest,'data/metadata/files/'+name+'.json'));
    start['data/us/SHC.json']=hash['data/us/SHC.json'];
  }
  await Promise.all([refresh(b,index,start,fetchLocal),refresh(b,index,start,fetchLocal)]);
  const s=await (await b.get('facts/v8/state')).json();
  assert.equal(configs,1);
  if(failConfig){
    assert.equal(s.index.sync.held,1);
    assert.equal(s.index.rank,index.rank);
    assert.deepEqual(s.held,['data/us/SHC.json']);return;
  }
  const req=async p=>(await worker.fetch(new Request('https://finance.test/db/'+p+'.json'),{BUCKET:b},{})).json();
  const rank=await req('rank/'+s.index.rank);
  const names=new Set(rank.map(r=>r[0]+'|'+r[1]));
  assert.equal(names.size,rank.length);
  for(const id of ['US-SHC','US-DBVT']){
    const co=s.index.items.find(c=>c.id===id),v=await req('co/'+co.k);
    const d=read(latest,'data/us/'+id.slice(3)+'.json');
    assert.equal(v.updated,d.updated);
    for(const row of [...v.a,...v.q]){
      const r=row.t.includes('Q')?d.quarterly.find(r=>r.y+'Q'+r.q===row.t):d.annual.find(r=>String(r.p)===row.t);
      const expected=[r.rev,r.op,r.ni].map(x=>x??null);
      assert.deepEqual([row.rev,row.op,row.ni].map(x=>x??null),expected);
      if(r.rev>0)assert.deepEqual(rank.find(r=>r[0]===id&&r[1]===row.t).slice(2,5),expected);
    }
  }
  console.log('두 동기화 동시 실행 · 첫 묶음 정정 반영 · 상세와 랭킹 일치',s.index.sync);
};
await run();
await run(true);
console.log('공시 정정, 실제 결측, 자료 유실 방지, 정정표 장애 격리 통과');
