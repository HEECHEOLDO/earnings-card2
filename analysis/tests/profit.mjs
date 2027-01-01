import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { prepare, value, label, pretax, compatibleKey } from '../web/model.js';
import { series } from '../web/history.js';
import { boards } from '../web/board.js';
import { seriesFor } from '../web/explore.js';
import { groupFigures, groupSeries } from '../web/finance.js';
import { marketRows, indexYears } from '../web/market.js';
const root = process.argv[2] || '..';
const read = p => JSON.parse(fs.readFileSync(p));
const db = file => read('web/db/'+file+'.json');
const rows = db('index').items;
const co = r => prepare({...r, ...db('co/'+r.k)});
const get = id => co(rows.find(r=>r.id===id));
let count=0, periods=0, gaps=0;
for (const entry of rows.filter(r=>r.id.startsWith('US-'))) {
  const c=co(entry), raw=read(path.join(root,'data/us/'+c.code+'.json'));
  assert.equal(entry.op_kind,raw.op_kind);
  assert.equal(db('co/'+entry.k).op_kind,raw.op_kind);
  if (pretax(c)) count++;
  const name=pretax(c)?'세전이익':'영업이익';
  assert.equal(label(c,'op'),name);
  assert.equal(label(c,'margin'),name+'률');
  for(const [mode,source] of [['a','annual'],['q','quarterly']]) {
    const timeline=series(c,mode);
    assert.equal(timeline.names.op,name);
    const history = new Map(timeline.data.map(r=>[r.t,r]));
    for(const [i,r] of c[mode].entries()){
      const original=raw[source][i];
      assert.equal(r.op??null,original.op??null);
      if(r.partial)continue;
      assert.equal(history.get(r.t)?.op??null,original.op??null,c.id+' '+r.t);
      if(original.op==null) {
        assert.equal(value(r,'margin'),null);
        assert.equal(history.get(r.t)?.margin??null,null);
        gaps++;
      }
      periods++;
    }
    const panel=boards(c,mode).find(p=>p.items[0].key==='op');
    if(panel) assert.equal(panel.items[0].name,name);
  }
  for (const item of seriesFor(c).filter(x=>x.key==='margin'))assert.equal(item.name,name+'률');
}
const shc=get('US-SHC'), jpm=get('US-JPM'), apple=get('US-AAPL');
assert.ok(pretax(jpm) && !pretax(apple));
assert.equal(shc.a.find(r=>r.t==='2022').op,248.3);
assert.equal(shc.a.find(r=>r.t==='2025').op,undefined);
assert.ok(shc.q.length && shc.q.every(r=>r.op===undefined));
const empty=boards(shc,'a').find(b=>b.items[0].key==='op').data.find(r=>r.t==='2025');
assert.ok(empty && empty.op==null && empty.om==null);
const fee=read(path.join(root,'config/reviewed_kr.json'))['119500']['2025'];
const year=get('KR-119500').a.find(r=>r.t==='2025');
assert.equal(year.rev,fee.rev);assert.equal(year.op,fee.op);
for(const k of ['op','margin']) {
  assert.equal(compatibleKey([jpm,apple],k),false);
  assert.equal(groupSeries([jpm,apple],k,'a',0,false).times.length,0);
  assert.ok(!groupFigures([jpm,apple],'a','2025').some(r=>r.k===k));
}
const book=db('market');
assert.deepEqual(book,read(path.join(root,'data/returns_idx.json')));
const years=indexYears(book);
assert.ok(marketRows(book,years[0]).includes('코스피'));
for (const change of [i=>i.sources=[],i=>i.checks={},i=>delete i.ends[Object.keys(i.years)[0]]]) {
  const broken=structuredClone(book);
  change(broken.items.KOSPI);
  assert.throws(()=>indexYears(broken));
}
console.log({count,periods,gaps,shcQuarter:shc.q.length,foremetal:year.rev,indices:Object.keys(book.items).length,
  annualReturns:Object.values(book.items).reduce((n,r)=>n+Object.keys(r.years).length,0)});
