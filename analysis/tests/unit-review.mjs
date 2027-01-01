// Local build audit. A large change may be legitimate, so new outliers
// require a filing review and never change the inclusion policy on their own.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { annualUnitPending, previous, valid } from '../web/model.js';

const read = key => JSON.parse(fs.readFileSync('web/db/' + key + '.json'));
const index = read('index');
const rank = read('rank/' + index.rank);
const sources = new Map();
let checked = 0, held = 0;
const flagged = [], inspect = [];
for (const {id, k} of index.items) {
  const {a, q} = read('co/' + k);
  sources.set(id, new Map([...a, ...q].map(row => [row.t, row])));
  for (const r of a) {
    const p = previous(a, r);
    if (![p, r].every(row => row && !row.partial &&
      ['rev', 'assets'].every(key => valid(row[key]) && row[key] > 0))) continue;
    checked++;
    const sales = r.rev / p.rev, assets = r.assets / p.assets;
    if (Math.min(sales, assets) < 50 && Math.max(sales, assets) > 1 / 50) continue;
    const label = id + ' ' + p.t + '→' + r.t;
    flagged.push(label);
    if (![p,r].some(row => annualUnitPending(id, row.t))) inspect.push(label);
  }
}
const seen = new Set();
for (const [id, t, rev, op, ni, basis] of rank) {
  const key = id + '/' + t;
  assert.ok(!seen.has(key), '랭킹 중복 ' + key);
  seen.add(key);
  const row = sources.get(id)?.get(t);
  assert.ok(row && !row.partial, '원천 누락 또는 불완전 기간 ' + key);
  assert.deepEqual([rev, op, ni, basis], [row.rev, row.op ?? null, row.ni ?? null, row.basis ?? null], key);
  if (annualUnitPending(id, t)) held++;
}
console.log({checked, flagged, rankRows: rank.length, held, inspect});
if (inspect.length) console.warn('매출과 자산이 같은 방향으로 50배 이상 변동. 공시 단위와 합병 이력 검토 필요', inspect);
