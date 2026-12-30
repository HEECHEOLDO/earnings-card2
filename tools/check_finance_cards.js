// 저장소의 실적과 로고로 기업 재무 카드 전부를 개별 생성한다. 네 비율 검사는 line_sweep.js로 별도 수행.
'use strict';
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const file = (name) => path.resolve(root, name);
function read(name) {
  const archived = /^https:\/\/raw\.githubusercontent\.com\/HEECHEOLDO\/earnings-card2\/([a-f0-9]{40})\/(data\/[A-Za-z0-9/]+\.json)$/.exec(name);
  if (archived) {
    const {execFileSync} = require('node:child_process');
    return JSON.parse(execFileSync('git',['show',archived[1]+':'+archived[2]],{cwd:root,encoding:'utf8'}));
  }
  return JSON.parse(fs.readFileSync(file(name), 'utf8'));
}
const image = (name) => (fs.existsSync(file(name)) ? { width: 600, height: 500 } : null);
const windowMock = {
  __vc: { grainOnly() {} },
  __vcTitle() {},
  __vcFoot() {},
  CardTheme: { isDark: () => true, raw: (fn) => fn },
};
for (const part of ['stories', 'stories-draw', 'series', 'series-draw', 'finance', 'finance-draw']) {
  const src = fs.readFileSync(file('assets/scripts/infographic-' + part + '.js'), 'utf8');
  require('node:vm').runInNewContext(src, { window: windowMock });
}
function setup(fn = read) {
  const cards = [];
  windowMock.FinanceCards.install({ cards, menu: [], read: fn, img: image });
  return cards[0];
}
async function run() {
  const card = setup(),
    seen = new Set();
  const text = [];
  const ctx = new Proxy(
    { measureText: (s) => ({ width: String(s).length * 20 }), fillText: (s) => text.push(String(s)) },
    {
      get: (obj, key) =>
        obj[key] ??
        ((...args) => {
          for (const arg of args) if (typeof arg === 'number') assert(Number.isFinite(arg), key);
        }),
    },
  );
  for (const [id] of card.opts) {
    assert(!seen.has(id));
    seen.add(id);
    const res = await card.build(id);
    text.length = 0;
    windowMock.__vc[res.fn](ctx, res.o);
    assert(text.length > 1 && !text.some((t) => /undefined|null|Infinity|NaN|\d\.\d\d/.test(t)), id);
  }
  assert.equal(seen.size, 399);
  const series = windowMock.FinanceSeries.list;
  assert.equal(series.length, 216);
  assert.equal(new Set(series.map(r => r.draft)).size, 216);
  // 교차검증에서 종가 차이가 있던 두 지수는 월말 비교에만 쓴다.
  for (const spec of series) {
    assert(!spec.keys.includes('KOSPI200'));
    if (spec.keys.some(c => c === 'SOX' || c === 'RUT')) assert([13,19].includes(spec.kind));
  }
  const record = async (draft, file, edit) => {
    const spec = series.find(r => r.draft === draft);
    const out = await setup(name => {
      const d = read(name);
      if (name === './data/' + file + '.json') edit(d);
      return d;
    }).build(spec.code);
    return out.o.series;
  };
  const latest = d => d.annual.find(r=>r.p===2025);
  for (const [draft,file,mutate] of [
    [1,'unlisted/01917211',d=>latest(d)._cfs=true],
    [1,'unlisted/01917211',d=>latest(d).op=null],
    [1,'unlisted/01917211',d=>delete d.reports['2025']],
    [49,'005930',d=>d.quarterly.find(r=>r.y===2025).op+=10],
    [73,'005930',d=>latest(d).dps_adj=null],
    [85,'cash',d=>d.items['005930'].fs='OFS'],
    [97,'flow/AAPL',d=>d.rev+=100],
    [109,'us/AMZN',d=>d.currency='KRW'],
    [145,'chart/idx/KOSPI',d=>d.d.splice(-45,0,d.d.at(-45))],
    [169,'chart/idx/KOSDAQ',d=>d.d.splice(-45,1)]
  ]) await assert.rejects(record(draft,file,mutate));
  const changed = await record(1,'unlisted/01917211',d=>latest(d).op+=1);
  assert.equal(changed.v[1][0],latest(read('data/unlisted/01917211.json')).op+1);
  const zero = await record(73,'005930',d=>latest(d).dps_adj=0);
  assert.equal(zero.v.at(-1),0);
  const {quote, won} = windowMock.FinanceCards;
  const ref = Date.parse('2026-12-23T01:00:00Z');
  const fx = quote({rates:{'2026-12-22': 1300, '2026-12-24': 1400}}, ref);
  assert.equal(fx.rate,1300);
  assert.equal(won(1000,fx),'1조 원');
  assert.equal(won(1200,fx),'2조 원');
  assert.equal(won(.2,fx),'2억 6,000만 원');
  assert.equal(won(-.2,fx),'-2억 6,000만 원');
  assert.equal(won(.1,{rate:1000},true),'+1억 원');
  assert.equal(won(.999999,{rate:1000}),'10억 원');
  assert.equal(won(402836,{rate:1339.4}),'540조 원');
  assert.equal(won(-10,fx),'-130억 원');
  for (const r of [0, null, -1, '1300', NaN]) assert.throws(() => quote({rates:{'2026-12-23':r}},ref));
  assert.throws(() => quote({rates:{'2026-12-01':1300}}, ref));
  // 같은 결산 자료에 바뀐 환율을 적용해도 이익률은 유지한다.
  for (const rate of [1200, 1400]) {
    const res = await card.build('028', quote({rates:{'2026-12-23':rate}},ref));
    text.length = 0;
    windowMock.__vc[res.fn](ctx, res.o);
    for (const code of res.o.keys) {
      const [revenue, , profit] = res.o.D[code][1];
      assert(text.includes((revenue * rate / 1e6).toLocaleString('ko-KR', {maximumFractionDigits:0}) + '조 원'));
      assert(text.includes((profit / revenue * 100).toFixed(1) + '%'));
    }
  }
  const withoutFX = setup(name => name.includes('fx_kr') ? {} : read(name));
  await assert.rejects(withoutFX.build('028'));
  assert.equal((await withoutFX.build('001')).o.fx, null);
  const change = (mutate) =>
    setup((name) => {
      const d = read(name);
      if (d.code) mutate(d);
      return d;
    });
  for (const mutate of [
    (d) => (d.fye = 9),
    (d) => (d.currency = 'EUR'),
    (d) => (d.annual.find((r) => r.p === 2025).ni = null),
    (d) => d.annual.push({ ...d.annual.find((r) => r.p === 2025) }),
  ]) {
    await assert.rejects(change(mutate).build('001'));
  }
  await assert.rejects(
    change((d) => (d.quarterly = d.quarterly.filter((r) => r.y !== 2026 || r.q !== 3))).build('002'),
  );
  // 한쪽에만 다음 결산이 있을 때는 같은 해끼리 비교한다.
  const future = (d) => {
    d.annual = d.annual.filter((r) => r.p <= 2025);
    const row = d.annual.find((r) => r.p === 2025);
    d.annual.push({ ...row, p: 2026, rev: row.rev + 1 });
  };
  const current = await change((d) => {
    d.annual = d.annual.filter((r) => r.p <= 2025);
    if (d.code === 'KO') future(d);
  }).build('001');
  assert.equal(current.o.year, 2025);
  const next = await change(future).build('001');
  assert.equal(next.o.year, 2026);
  assert.equal(next.o.D.KO[1][0], current.o.D.KO[1][0] + 1);
  assert.equal((await change(future).build('129')).o.year, 2025);
  for (const id of ['137', '138', '139', '140', '141', '142', '145', '146', '147', '148', '149', '150', '151', '152', '153']) {
    assert.equal((await change(future).build(id)).o.year, 2026);
    await assert.rejects(change((d) => (d.unit = '달러')).build(id));
  }
  const q4 = (d) => {
    d.quarterly = d.quarterly.filter((r) => r.y < 2026 || (r.y === 2026 && r.q <= 3));
    const prior = d.quarterly.find((r) => r.y === 2025 && r.q === 4);
    d.quarterly.push({ ...prior, y: 2026, op: 1234 });
  };
  for (const id of ['143', '144']) {
    const single = await change((d) => {
      q4(d);
      if (d.code === '000660') d.quarterly.pop();
    }).build(id);
    assert.equal(single.src, '2026년 3분기 기준');
    const both = await change(q4).build(id);
    assert.equal(both.src, '2026년 4분기 기준');
    assert.equal(both.o.D['005930'][1][1], 1234);
    for (const mutate of [
      (d) => (d.fy_end = 9),
      (d) => (d.quarterly.at(-1).op = null),
      (d) => (d.quarterly.at(-1).end_month = 9),
      (d) => d.quarterly.push({ ...d.quarterly.at(-1) }),
      (d) => (d.quarterly = d.quarterly.filter((r) => r.y !== 2025 || r.q !== 4)),
    ]) await assert.rejects(change((d) => { q4(d); mutate(d); }).build(id));
  }
  // 결산 특집은 환율이 없어도 열리며, 지표·단위·기간이 섞이면 저장할 수 없다.
  const story = async id => (await withoutFX.build(String(id))).o.story.vals;
  assert.equal((await story(156)).filter(Boolean).length, 8);
  assert.equal((await story(158))[0][1], '1,382,580원');
  assert.equal((await story(166)).length, 5);
  for (const [id, target] of [[168, 100], [169, 300]]) {
    for (const [percent, principal] of await story(id)) {
      assert(Math.abs(principal * 10000 * parseFloat(percent) / 100 / 12 - target) < 1e-6);
    }
  }
  for (const [percent, years] of await story(170)) assert(Math.abs(parseFloat(percent)*years-100)<1e-6);
  assert.equal((await story(171)).reduce((a, r) => a + r[1], 0), 416161);
  assert.equal((await story(172))[1][1], 45606 / 79975);
  for (const [id, fn] of [
    ['154', d => (d.quarterly = d.quarterly.filter(q => q.y !== 2025 || q.q !== 2))],
    ['174', d => {d.quarterly.find(q => q.y === 2025).op += 10;}],
    ['164', d => {d.annual.find(a => a.p === 2024).op = null;}],
    ['156', d => d.annual.push(d.annual.find(a => a.p === 2025))],
    ['171', d => {if (d.seg) d.parent = 'MSFT';}],
    ['172', d => {if (d.seg) d.unit = '억원';}],
  ]) await assert.rejects(change(fn).build(id));
  assert.equal((await story(175))[1][1], -5.94);
  assert.equal(new Set(Array.from(await story(176), ([,a,b])=>Math.sign(a)*2+Math.sign(b))).size,4);
  assert.equal((await story(177)).length,5);
  assert.deepEqual(Array.from(await story(178), r=>r[1]),[1650,955,274]);
  assert.equal((await story(179))[0][2],750);
  assert.equal((await story(180))[0][2],'+6.6%');
  assert.equal((await story(181))[0][2],'12.9%');
  assert.equal((await story(182))[0][2],'6.9%');
  assert.equal((await story(183))[0][1].length,3);
  // 동일 사분면에 두 회사가 놓이거나, 배당·종가·상승/하락 전제가 어긋나면 저장 불가.
  for (const [id, fileName, mutate] of [
    ['175','returns',d=>delete d.items['000100'].years['2025']],
    ['176','returns',d=>d.items['003490'].years['2025']=1],
    ['177','005930',d=>d.annual.find(r=>r.p===2023).op=0],
    ['178','market/breadth',d=>d.days.find(r=>r[0]===20261216)[1]=2000],
    ['179','009450',d=>d.annual.find(r=>r.p===2024).dps_adj=500],
    ['180','us/JNJ',d=>d.annual.find(r=>r.p===2020).dps_adj=null],
    ['181','chart/kr/005930',d=>d.u='USD'],
    ['182','us_divstreak',d=>delete d.kings.PG],
    ['183','005380',d=>d.annual.find(r=>r.p===2024).op=null],
  ]) {
    await assert.rejects(setup(name=>{
      const d=read(name);
      if(name==='./data/'+fileName+'.json') mutate(d);
      return d;
    }).build(id));
  }
  // 보관 범위를 넘긴 경우와 파일 훼손을 구분한다. 검증본은 로컬 Git에서만 읽는다.
  for (const [id,target,roll] of [
    ['156','us/KO',d=>d.annual=Array.from({length:10},(_,i)=>({p:2026+i}))],
    ['154','005930',d=>d.quarterly=Array.from({length:10},(_,i)=>({y:2026+Math.floor(i/4),q:i%4+1}))],
    ['178','chart/idx/KOSPI',d=>d.d=Array.from({length:210},(_,i)=>[20270101+i,1])],
    ['181','chart/kr/005930',d=>d.w=d.w.filter(r=>r[0]>20151230)],
  ]) {
    let used=false;
    const rolled=setup(name=>{
      if(name.startsWith('https://') && name.endsWith('/'+target+'.json')) used=true;
      const d=read(name);
      if(name==='./data/'+target+'.json') roll(d);
      return d;
    });
    assert.deepEqual((await rolled.build(id)).o.story.vals,await story(id));
    assert(used,id);
  }
  await assert.rejects(setup(name=>{
    if (name.startsWith('https://')) return null;
    const d=read(name);
    if(name.endsWith('chart/kr/005930.json')) d.w=d.w.slice(-500);
    return d;
  }).build('181'));
  console.log('기업 재무', seen.size, '장, 결측·중복·단위·결산 기간 및 갱신 검사 통과');
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
