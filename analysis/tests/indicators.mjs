import { seriesFor } from '../web/explore.js';
import { prepare, money, scale, unit } from '../web/model.js';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const read = (f) => JSON.parse(fs.readFileSync('web/db/' + f + '.json'));
const { items } = read('index');
const keys = new Set(),
  groups = new Set(),
  enabled = {};
let reports = 0,
  issuers = 0,
  series = 0,
  points = 0,
  history = 0,
  sam = 0,
  max = 0;
for (const item of items) {
  const c = { ...item, ...read('co/' + item.k) };
  prepare(c);
  const all = seriesFor(c);
  const count = new Set(all.map((r) => r.key)).size;
  if (count) enabled[c.market] = (enabled[c.market] || 0) + 1;
  max = Math.max(max, count);
  if (item.id === 'KR-005930') sam = count;
  if (c.reports?.length) {
    reports += c.reports.length;
    issuers++;
  }
  assert.equal(new Set(all.map((r) => r.id)).size, all.length);
  for (const r of all) {
    keys.add(r.key);
    groups.add(r.group);
    series++;
    assert.ok(Number.isFinite(r.last.x));
    const dates = r.rows.map((d) => d.t);
    assert.equal(new Set(dates).size, dates.length);
    assert.deepEqual([...dates].sort(), dates);
    const vals = r.rows.map((d) => d.x).filter(Number.isFinite);
    const ticks = scale(vals.map((v) => v / unit(c, vals, r.kind)[1]));
    assert.ok(ticks.length >= 2 && ticks.every(Number.isFinite));
    assert.doesNotMatch(money(c, r.last.x, r.kind), /NaN|undefined|Infinity/);
    if (vals.length > 1) history++;
    points += vals.length;
    if (r.mode !== 'a') {
      assert.equal(new Set(r.rows.map((x) => x.basis)).size, 1);
      for (const d of r.rows) {
        assert.match(d.receipt, /^\d{14}$/);
        const doc = c.reports.find((e) => e.receipt === d.receipt);
        assert.ok(doc);
        if (r.key === 'currentRatio')
          assert.equal(d.x, (doc.instant.current_assets / doc.instant.current_liabilities) * 100);
        else if (r.key === 'workingCapital')
          assert.equal(d.x, (doc.instant.current_assets - doc.instant.current_liabilities) / 1e8);
        else assert.equal(d.x, doc[r.mode][r.key] / (r.kind === 'rev' ? 1e8 : 1));
      }
    }
  }
}
console.log({
  companies: items.length,
  enabled,
  issuers,
  reports,
  metrics: keys.size,
  groups: groups.size,
  series,
  points,
  history,
  max,
  sam,
});
