// 저장소의 실적과 로고로 기업 재무 카드 전부를 개별 생성한다. 네 비율 검사는 line_sweep.js로 별도 수행.
'use strict';
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const file = (name) => path.resolve(root, name);
const read = (name) => JSON.parse(fs.readFileSync(file(name), 'utf8'));
const image = (name) => (fs.existsSync(file(name)) ? { width: 600, height: 500 } : null);
const windowMock = {
  __vc: { grainOnly() {} },
  __vcTitle() {},
  __vcFoot() {},
  CardTheme: { isDark: () => true, raw: (fn) => fn },
};
for (const part of ['finance', 'finance-draw']) {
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
  assert.equal(seen.size, 153);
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
  console.log('기업 재무', seen.size, '장, 결측·중복·단위·결산 기간 및 갱신 검사 통과');
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
