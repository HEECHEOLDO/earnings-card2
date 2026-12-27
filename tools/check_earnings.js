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
const held = kr({annual:[{...a,dps:-213,dps_adj:-213,yield:-10.54,payout:-24.94}],quarterly:[]},'annual')[0];
assert.deepEqual([held.dps,held.dpsRaw,held.line,held.yield,held.payout],[null,null,null,null,-24.94]);
assert.equal(kr({annual:[{...a,dps:0,dps_adj:0}],quarterly:[]},'annual')[0].dps,0);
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
const firstPeriod = ul({fy_end:12,annual:[{...a,period_start:'2024-11-01'}]},'annual')[0];
assert.equal(firstPeriod.periodLabel, '2024 (11.01~12.31)');
assert.equal(firstPeriod.yearMark, '첫 결산');
// 비상장 공시의 빈칸, 실제 0, 매출이 없어 정의되지 않는 이익률을 구분한다.
const missing = {...a, ni:null, dps:null, dps_adj:null, rev:0};
const zero = {...missing, ni:0, dps:0, rev:100, op:0};
const [blankRow, zeroRow] = ul({annual:[missing,zero]},'annual');
assert.deepEqual([blankRow.ni,blankRow.dps,blankRow.line,blankRow.margin],[null,null,null,null]);
assert.deepEqual([zeroRow.ni,zeroRow.dps,zeroRow.line,zeroRow.margin],[0,0,0,0]);
const noSales = ul({quarterly:[{...q, ni:null, rev:0}]},'quarterly')[0];
assert.deepEqual([noSales.ni,noSales.line],[null,null]);
assert.equal(ul({annual:[a,missing]},'dividend')[1].bar1,null);
const quarters = [1,2,3,4].map(i => ({...q,q:i}));
assert.equal(us({...company,quarterly:quarters.concat({...q,y:2026})},'annual')[1].rev,2400);
// 공시 누적과 단독 분기 합은 다를 수 있다. 원본 분기와 배당은 바꾸지 않는다.
const ytd = {src:'20261130001517',rev:133,op:0,ni:-4};
const half = {...company,quarterly:[q,{...q,q:2,ytd,fs:'OFS'}]};
const reported = kr(half,'annual').at(-1);
assert.deepEqual([reported.bar1,reported.bar2,reported.ni,reported.fs,reported.summed],[133,0,-4,'OFS',false]);
assert.equal(kr(half,'quarterly').at(-1).bar1,50);
assert.equal(kr(half,'dividend')[0].bar1,10);
assert.equal(kr({...half,fy_end:6},'annual').at(-1).summed,true);
assert.equal(kr({...half,fy_end:2},'annual').length,1);
for(const bad of [{...ytd,ni:null},{...ytd,src:''},{...ytd,rev:35}]) {
  const fallback=kr({...company,quarterly:[q,{...q,q:2,ytd:bad}]},'annual').at(-1);
  assert.equal(fallback.summed,true);
  assert.equal(fallback.rev,100);
}
assert.equal(kr({...company,quarterly:[{...q,end_month:2}]},'quarterly')[0].short,'2월');
const {axisFor} = api.createEarningsCharts({}, String, {});
for (const values of [[0],[-5,0,8],[-9,-2],[0.01,0.02]]) {
  const axis = axisFor(values,4);
  assert(axis.min<=Math.min(...values) && axis.max>=Math.max(...values));
  assert(axis.step>0 && axis.ticks.length>=3 && axis.ticks.every(Number.isFinite));
}
// 전체 검색에서 비상장 브랜드를 띄어 쓰거나 붙여 써도 같은 법인을 찾아야 한다.
const allSource = fs.readFileSync(path.join(__dirname, '../allsearch.js'), 'utf8');
function loadSearch(pathname, query) {
  const scope = {window: {US_KO: {}}, URLSearchParams, location: {pathname, search: query},
    fetch: async () => ({ok: false}),
    document: {readyState: 'loading', addEventListener() {}, querySelector() {return null;}, getElementById() {return null;}}};
  vm.runInNewContext(allSource, scope);
  return scope.window.AllSearch;
}
assert.equal(loadSearch('/', '').on, true);
assert.equal(loadSearch('/index.html', '').on, true);
assert.equal(loadSearch('/index.html', '?code=005930').on, true);
for (const page of ['/us.html', '/unlisted.html']) {
  assert.equal(loadSearch(page, '').on, false);
  assert.equal(loadSearch(page, '?code=example&all=1').on, true);
}
const search = loadSearch('/index.html', '?all=0');
assert.equal(search.on, false);
assert.equal(search.detail('요아정', '요거트 아이스크림의 정석, 요거트 아이스크림, 초코쉘'), '요거트 아이스크림의 정석, 초코쉘');
assert.equal(search.detail('폴햄', '폴햄, 폴햄키즈, 프로젝트엠, 프로젝트엠'), '폴햄키즈, 프로젝트엠');
search.list = [
  {m: 'ul', code: '01917211', name: '요아정', alt: '요거트 아이스크림의 정석, 초코쉘, 요아정'},
  {m: 'ul', code: '01833201', name: '매머드커피', alt: '매머드 익스프레스, 매머드커피랩'}
];
for (const term of ['요아정', '요아 정', '요거트아이스크림의정석', '초코쉘']) {
  assert.equal(search.search(term)[0].code, '01917211');
}
assert.equal(search.search('매머드익스프레스')[0].code, '01833201');
assert.equal(search.search('초코쉘요아정').length, 0);
console.log('실적 계산과 눈금·비상장 검색 검사 통과');
