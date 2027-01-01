// Check historical chart selections independently of horizon() on the built filings.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { horizonPanel } from '../web/insights.js';
import { annualUnitPending, digits } from '../web/model.js';

const read = path => JSON.parse(fs.readFileSync('web/db/' + path + '.json'));
const index = read('index');
const counts = { issuers: 0, annual: 0, quarter: 0, shown: 0, missing: 0 };
function ordinal(t) {
  return Number(t.slice(0, 4)) * 4 + (t.length === 4 ? 4 : Number(t.at(-1)));
}
for (const {id, k} of index.items) {
  const report = read('co/' + k);
  counts.issuers++;
  for (const mode of ['a', 'q']) {
    const every = mode === 'q' ? 1 : 4;
    const source = report[mode].filter(r => !r.partial && !annualUnitPending(id, r.t));
    for (const key of ['rev', 'op', 'ni']) {
      const data = source.filter(r => Number.isFinite(r[key]));
      const steps = [1,3,5,10,15,20,30].filter(n => n * 4 / every < data.length);
      if (!steps.length) continue;
      for (const [i, r] of data.entries()) {
        const html = horizonPanel(data, key, mode, key, r.t);
        const at = id + '/' + key + '/' + r.t;
        assert.ok(html.includes('data-stamp="' + r.t + '"'), at);
        const rates = [...html.matchAll(/<span>(\d+)년<\/span><b [^>]*>(.*?)<\/b>/g)];
        assert.deepEqual(rates.map(m => +m[1]), steps, at);
        counts[mode === 'q' ? 'quarter' : 'annual']++;
        for (const [, years, rendered] of rates) {
          const start = i - Number(years) * 4 / every;
          let expected = '—';
          if (start >= 0 && r[key] > 0 && data[start][key] > 0 &&
            data.slice(start, i + 1).every((d,j) =>
              ordinal(d.t) === ordinal(r.t) - (+years * 4 - j * every) &&
              (d.basis || '') === (r.basis || ''))) {
            const pct = 100 * Math.expm1(Math.log(r[key] / data[start][key]) / Number(years));
            const shown = (pct > 0 ? '+' : '') + digits(pct) + '%';
            // Allow either last digit on exact decimal half-rounding boundaries.
            if (shown !== rendered && Math.abs(Math.abs(pct * 10 % 1) - 0.5) < 1e-8) {
              assert.ok(Math.abs(Number(rendered.replaceAll(',', '').replace('%', '')) - pct) <= 0.050000001, at);
              counts.shown++;
              continue;
            }
            expected = shown;
          }
          assert.equal(rendered, expected, at + '/' + years);
          counts[expected === '—' ? 'missing' : 'shown']++;
        }
      }
    }
  }
}
console.log(counts);
