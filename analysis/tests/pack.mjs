// Run only on the locally built Worker. A second module exposes the private decoder to this test.
import {readFileSync,writeFileSync,mkdtempSync,unlinkSync,rmdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const file=join(process.argv[2],'dist/server/index.js');
const dir=mkdtempSync(join(tmpdir(),'dongul-bundle-'));
const entry=join(dir,'test.mjs');
const db=k=>JSON.parse(readFileSync('web/db/'+k+'.json'));
try {
  writeFileSync(entry,readFileSync(file,'utf8')+'\nexport {unpack, locations};');
  const {unpack,locations} = await import(entry);
  const index=db('index');
  assert.deepEqual(await unpack('index'),{...index,hosted:true});
  assert.deepEqual(await unpack('rank'),db('rank/'+index.rank));
  let verified=0;
  for(const offset of new Set(Object.values(locations))) {
    const batch=await unpack('set'+offset);
    for (const [key,d] of Object.entries(batch)) {
      assert.equal(locations[key],offset);
      assert.deepEqual(d,db('co/'+key));
      verified++;
    }
  }
  assert.equal(verified,new Set(index.items.map(x=>x.k)).size);
  console.log('배포용 목록·순위 및 기업 파일 복원 대조 통과',verified);
} finally {unlinkSync(entry);rmdirSync(dir);}
