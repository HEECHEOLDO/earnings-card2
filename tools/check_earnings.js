// 연간·분기·분할 배당·누적·결측과 음수 축의 회귀 점검. 아래 숫자는 시험 전용 입력이다.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const path = require('node:path');
const fs = require('node:fs');
const api = {};
for (const moduleName of ['earnings-series', 'earnings-charts']) {
  const src = fs.readFileSync(path.join(__dirname, '../assets/scripts', moduleName + '.js'), 'utf8');
  vm.runInNewContext(src, {window:api});
}
const kr = api.createEarningsSeries('kr').buildSeries;
const us = api.createEarningsSeries('us', v => v * 12).buildSeries;
const ul = api.createEarningsSeries('unlisted').buildSeries;
const a = {p:2024,rev:100,op:8,ni:-1,dps:20,dps_adj:10,payout:null};
const q = {y:2025,q:1,rev:50,op:0,ni:2};
const company = {annual:[a],quarterly:[q]};
assert.equal(kr(company,'annual')[0].margin,8);
assert.equal(kr(company,'annual')[1].op,0);
assert.equal(kr(company,'dividend')[0].line,null);
assert.equal(kr(company,'dividend')[0].bar1,10);
assert.equal(kr({...company,quarterly:[{...q,q:2}]},'annual').length,1);
assert.equal(kr({...company,noRev:true},'quarterly')[0].line,null);
assert.equal(us(company,'annual')[0].rev,1200);
assert.equal(us(company,'dividend')[0].bar1,10);
assert.equal(us(company,'quarterly')[0].netMargin,4);
assert.equal(ul(company,'annual').length,1);
const quarters = [1,2,3,4].map(i => ({...q,q:i}));
assert.equal(us({...company,quarterly:quarters.concat({...q,y:2026})},'annual')[1].rev,2400);
const {axisFor} = api.createEarningsCharts({}, String, {});
for (const values of [[0],[-5,0,8],[-9,-2],[0.01,0.02]]) {
  const axis = axisFor(values,4);
  assert(axis.min<=Math.min(...values) && axis.max>=Math.max(...values));
  assert(axis.step>0 && axis.ticks.length>=3 && axis.ticks.every(Number.isFinite));
}
console.log('실적 계산과 눈금 검사 통과');
