// node tools/check_investment_cards.js — 네트워크 없이 36개 카드의 실자료와 경계 조건 검사.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { InvestmentCards: cards } = require('../assets/scripts/infographic-invest.js');
const load = (k) => JSON.parse(fs.readFileSync(path.join(__dirname, '../data', k + '.json'), 'utf8'));
const market = { kr: load('mcap'), us: load('mcap_us') };
async function check() {
  assert.equal(new Set(cards.definitions.map((r) => r[0])).size, 36);
  const built = [];
  for (let n = 1; n <= 36; n++) {
    const a = await cards.build(n, load, market);
    assert(n === 18 ? !a.src : a.src.endsWith('기준'));
    assert(!/NaN|undefined|Infinity/.test(a.s.join(' ')));
    built[n] = a;
  }
  assert.equal(
    built[1].sequence.reduce((s, d) => s + d.b - d.a + 1, 0),
    built[1].year - 1999
  );
  assert.equal(
    built[13].s.reduce((n, row, j) => n + (j % 2 ? parseInt(row) : 0), 0),
    240
  );
  assert.equal(
    built[17].s.filter((_, j) => j % 3 === 1).reduce((n, row) => n + parseInt(row.split('/')[1]), 0),
    239
  );
  assert.equal(built[18].s[9], '+100.0%');
  assert.equal(
    built[21].s.filter((_, i) => i % 2).reduce((n, v) => n + parseInt(v), built[21].flat),
    built[21].days
  );
  assert.equal(built[31].s.length, 36);
  assert.equal(built[35].s.length, 36);
  assert.equal(built[36].s.length, 18);
  assert.deepEqual(cards.drawdowns([100, 60, 65, 100, 105, 100, 84]), [
    [0, 1, 3, -40],
    [4, 6, null, (84 / 105 - 1) * 100],
  ]);
  // 순위표 이탈은 누락이 아니다. 두 표에서 모두 빠지거나 서로 다르면 그리지 않는다.
  for (const [i, code] of [[9, 'LRCX'], [10, 'TSLA']]) {
    const us = structuredClone(market.us);
    us.us = us.us.filter((row) => row.code !== code);
    assert.deepEqual((await cards.build(i, load, { us })).s, built[i].s);
    us.us.push({ code, cap: us.stocks[code].c + 1 });
    await assert.rejects(cards.build(i, load, { us }), /시가총액 불일치/);
    us.us.pop();
    delete us.stocks[code];
    await assert.rejects(cards.build(i, load, { us }), /시가총액 누락/);
  }
  // 원금 회복 구간을 월간 자료에서 다시 추적한다.
  for (const [hi, lo, recovered, fall, rise, drop] of built[15].events) {
    const idx = (d) => Number(d.slice(0, 4)) * 12 + Number(d.slice(5));
    assert.equal(idx(lo) - idx(hi), fall);
    if (recovered !== '미회복') assert.equal(idx(recovered) - idx(lo), rise);
    assert(drop < 0);
  }
  // 월말 자료가 일부 비어 있을 때 0원으로 투자하거나 구간을 건너뛰지 않는다.
  const monthly = load('monthly_us');
  monthly.items.SPY.v[monthly.items.SPY.v.length - 15] = null;
  await assert.rejects(
    cards.build(13, () => monthly, market),
    /월말 종가 누락/
  );
  // 평탄한 가상 경로는 가격 변동이 없고 환율만 변한다.
  const series = { s: '2005-12', v: Array(241).fill(100) };
  const db = { updated: '2026-01-02', items: { SPY: series, TLT: series } };
  const rates = Object.fromEntries(Array.from({ length: 9 }, (_, k) => [2017 + k + '-12', 1000]));
  rates['2025-12'] = 1100;
  const fixture = (k) => (k === 'fx_monthly' ? { rates } : db);
  assert.deepEqual((await cards.build(31, fixture)).s.slice(-3), ['0.0%', '+10.0%', '+10.0%p']);
  assert.deepEqual((await cards.build(35, fixture)).s.slice(-3), ['0.0%', '0.0%', '동률']);
  assert.deepEqual((await cards.build(36, fixture)).s.slice(-2), ['0.0%', '0.0%']);
  // 1월의 직전 달, 윤년과 주말에 시작하는 달을 포함해 12개 달력을 점검한다.
  for (let m = 1; m <= 12; m++) {
    const d = [];
    for (
      let t = new Date(Date.UTC(2024, m - 2, 1));
      t <= new Date(Date.UTC(2024, m, 7));
      t.setUTCDate(t.getUTCDate() + 1)
    ) {
      if ([0, 6].includes(t.getUTCDay())) continue;
      d.push([+t.toISOString().slice(0, 10).replaceAll('-', ''), 100]);
    }
    const calendar = await cards.build(24, () => ({ d }));
    assert.equal(calendar.month, m);
    assert.equal(calendar.year, 2024);
    assert.equal(calendar.calendar.length, d.filter((r) => Math.floor(r[0] / 100) === 202400 + m).length);
    assert(calendar.calendar.every(([col, row]) => col >= 0 && col < 5 && row >= 0 && row < 5));
  }
  console.log('투자 인포그래픽 36개 및 월말·환산·낙폭·달력 검사 통과');
}
check().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
