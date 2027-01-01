import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  prepare,
  num,
  rankGrowth,
  find,
  scale,
  metrics,
  value,
  change,
  previous,
  consecutive,
  shareParts,
} from '../web/model.js';
import { spark } from '../web/charts.js';
assert.equal(num(-0), '0');
const read = (p) => JSON.parse(fs.readFileSync('web/db/' + p + '.json'));
const { items, rank } = read('index');
const rows = items.map(prepare);
const dict = Object.fromEntries(rows.map((c) => [c.id, c]));
assert.equal(Object.keys(dict).length, items.length);
for (const [q, id] of Object.entries({
  삼전: 'KR-005930',
  5930: 'KR-005930',
  현대차: 'KR-005380',
  현대차증권: 'KR-001500',
  '엘지 화학': 'KR-051910',
  삼성에스디아이: 'KR-006400',
  에스케이하이닉스: 'KR-000660',
  'SK ㅎㅇㄴㅅ': 'KR-000660',
  SKT: 'US-SKT',
  에스케이텔레콤: 'KR-017670',
  포스코홀딩스: 'KR-005490',
  'BRK.B': 'US-BRK-B',
  마소: 'US-MSFT',
  삼바: 'KR-207940',
  '비타민C 고려은단': 'UL-00102973',
  ㅅㅅㅈㅈ: 'KR-005930',
  애플: 'US-AAPL',
  AAPL: 'US-AAPL',
  요아정: 'UL-01917211',
  유니클로: 'UL-00553399',
  '메가 커피': 'UL-01450239',
  '스타벅스 코리아': 'UL-00359386',
}))
  assert.equal(find(rows, q)[0]?.id, id, q);
assert.equal(find(rows, 'SKT')[1]?.id, 'KR-017670');
assert.equal(find(rows, 'zzzzzzzzzzzzz').length, 0);
const rankExpected = new Map();
let annual = 0,
  quarter = 0,
  parts = 0;
for (const c of rows) {
  const d = read('co/' + c.k);
  annual += d.a.length;
  quarter += d.q.length;
  if (c.img) assert.ok(fs.statSync('web/db/logo/' + c.img + '.png').size > 0);
  for (const list of [d.a, d.q]) {
    assert.equal(new Set(list.map((r) => r.t)).size, list.length);
    for (const k of metrics) {
      const values = list.map((r) => value(r, k)).filter(Number.isFinite);
      const ticks = scale(values);
      assert.ok(ticks.length >= 2 && ticks.every(Number.isFinite));
      assert.ok(values.every((v) => v >= ticks.at(-1) - 1e-6 && v <= ticks[0] + 1e-6));
      assert.doesNotMatch(spark(list, k, 1), /NaN|Infinity/);
    }
    for (const r of list) {
      if (r.rev > 0 && Number.isFinite(r.op))
        assert.ok(Math.abs(value(r, 'margin') / 100 - r.op / r.rev) < 1e-7);
      else assert.equal(value(r, 'margin'), null);
      const month = r.t.includes('Q') ? +r.t.at(-1) * 3 : 12;
      const date = new Date(Date.UTC(+r.t.slice(0, 4), month, 0)).toISOString().slice(0, 10);
      if (c.fy === 12 && !r.partial && r.rev > 0 && date <= d.updated) rankExpected.set(c.id + '@' + r.t, r);
      if (!previous(list, r)) assert.equal(change(list, r, 'rev')[0], '비교 불가');
    }
  }
  if (d.flow?.parts) {
    const partsList = shareParts(d.flow.parts, d.flow.rev);
    assert.ok(partsList.length >= 2 && partsList.length <= 5);
    assert.ok(Math.abs(partsList.reduce((s, v) => s + v.p, 0) - 100) <= 0.01001);
    parts++;
  }
}
const ranks = read('rank/' + rank);
for (const [id, t, rev] of ranks) assert.ok(dict[id].fy === 12 && rev > 0 && /^\d{4}(Q[1-4])?$/.test(t));
const unique = new Set();
const mixed = new Set();
let excluded = 0;
for (const [id, t, rev, op, ni, basis] of ranks) {
  const key = id + '@' + t;
  assert.ok(!unique.has(key));
  unique.add(key);
  const r = rankExpected.get(key);
  assert.ok(r, key);
  assert.deepEqual([rev, op, ni, basis], [r.rev, r.op ?? null, r.ni ?? null, r.basis ?? null]);
  const prev = rankExpected.get(id + '@' + String(+t.slice(0, 4) - 1) + t.slice(4));
  if (prev?.basis && r.basis && prev.basis !== r.basis) {
    mixed.add(id);
    excluded++;
  }
  for (const k of metrics) {
    const current = { basis, x: value(r, k) };
    const before = prev ? { basis: prev.basis, x: value(prev, k) } : null;
    const v = rankGrowth(current, before, k === 'margin');
    if (
      !prev ||
      current.x === null ||
      before.x === null ||
      (basis && prev.basis && basis !== prev.basis) ||
      (k !== 'margin' && before.x <= 0)
    )
      assert.equal(v, null);
    else
      assert.ok(
        Math.abs(v - (k === 'margin' ? current.x - before.x : (100 * (current.x - before.x)) / before.x)) <
          1e-6,
      );
  }
}
assert.equal(unique.size, rankExpected.size);
console.log('기준 변경 제외', excluded, '기업', mixed.size);
assert.equal(consecutive('2024Q4', '2025Q1'), true);
assert.equal(consecutive('2023', '2025'), false);
assert.equal(consecutive('2024Q2', '2024Q4'), false);
console.log({ companies: items.length, annual, quarter, parts, ranking: ranks.length });
