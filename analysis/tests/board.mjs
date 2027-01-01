import assert from 'node:assert/strict';
import fs from 'node:fs';
import { boards, rolling, enrich, cashSeries, multiples } from '../web/board.js';
import { matchDay } from '../web/official.js';
import { prepare, valid } from '../web/model.js';
const read = (p) => JSON.parse(fs.readFileSync(p));
const stats = {};
const add = (k, n = 1) => (stats[k] = (stats[k] || 0) + n);
const src = (process.argv[2] || '../dg-logo-release') + '/data/';
const dates = fs
  .readdirSync(src + 'ohlcv/2026')
  .filter((s) => s.endsWith('.json'))
  .sort()
  .map((f) => {
    const day = read(src + 'ohlcv/2026/' + f);
    return [day, read(src + '../' + day.close_path), f.slice(0, -5)];
  });
for (const it of read('web/db/index.json').items) {
  const c = { ...it, ...read('web/db/co/' + it.k + '.json') };
  prepare(c);
  add('companies');
  for (const mode of ['a', 'q', 'rolling']) {
    const series = boards(c, mode);
    if (series.length) add('board_' + mode);
    if (mode === (c.a.length ? 'a' : 'q')) {
      assert.ok(series.length, '종합 첫 화면 확인 ' + it.id);
      add('first_' + mode);
    }
    for (const b of series) {
      if (b.band) {
        const vals = b.data
          .map((v) => v[b.items[0].key])
          .filter(Number.isFinite)
          .sort((a, b) => a - b);
        const { low, mid, high, count } = b.band;
        assert.ok(
          count === vals.length &&
            count >= 4 &&
            low <= mid &&
            mid <= high &&
            low >= vals[0] &&
            high <= vals.at(-1),
        );
        assert.ok(
          Math.abs(mid - (vals[Math.floor((count - 1) / 2)] + vals[Math.floor(count / 2)]) / 2) < 1e-8,
        );
        if (mode === 'a') add('band_' + b.items[0].key);
      }
      assert.ok(b.data.length > 0 && b.items.length > 0);
      for (const v of b.items) assert.ok(b.data.some((r) => Number.isFinite(r[v.key])));
      for (const r of b.data)
        for (const v of b.items) if (r[v.key] != null) assert.ok(Number.isFinite(r[v.key]));
    }
  }
  for (const r of rolling(c.q)) {
    const i = c.q.findIndex((a) => a.t === r.t);
    assert.ok(i >= 3);
    const w = c.q.slice(i - 3, i + 1);
    assert.equal(w.filter((a) => a.partial).length, 0);
    for (const k of ['rev', 'op', 'ni'])
      if (valid(r[k]))
        assert.equal(
          r[k],
          w.reduce((sum, v) => sum + v[k], 0),
        );
    add('rollingRows');
  }
  const du = enrich(c.a).filter((r) => valid(r.roe));
  if (du.length) add('dupont');
  for (const r of du) assert.ok(Math.abs(r.roe - r.nm * r.turn * r.leverage) < 1e-7);
  const cf = cashSeries(c);
  if (cf.some((r) => valid(r.fcf))) add('fcf');
  for (const r of cf) if (valid(r.fcf)) assert.equal(r.fcf, r.cfo - r.capex);
  if (c.ownership) add('ownership');
  if (c.flow?.orders) add('orders');
  if (multiples(c).some((r) => valid(r.per) || valid(r.pbr))) add('yearEnd');
  if (c.market === 'KR' && c.fy === 12 && !c.native) {
    const a = c.a.find((r) => r.t === '2025' && !r.partial);
    const marks = dates.map(([d, z, t]) => matchDay(d, z, c, t, a)).filter(Boolean);
    if (marks.length) add('matchedPrice');
    if (marks.length === dates.length) add('matchedAll');
    for (const r of marks) assert.ok(r.close > 0 && r.year === '2025');
    if (it.id === 'KR-005930') {
      assert.ok(marks.length >= 3);
      const [d, z, t] = dates[0];
      assert.equal(matchDay({ ...d, official: false }, z, c, t, a), null);
      assert.equal(matchDay(d, { ...z, c: { ...z.c, [c.code]: z.c[c.code] + 1 } }, c, t, a), null);
      assert.equal(matchDay(d, z, c, '1900-01-01', a), null);
    }
  }
}
console.log(stats);
