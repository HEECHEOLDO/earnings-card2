import assert from 'node:assert/strict';
import fs from 'node:fs';
import { webcrypto } from 'node:crypto';
import { discrete, series, timeline, extend } from '../web/history.js';
import { prepare, valid, annualUnitPending } from '../web/model.js';
import { createHash } from 'node:crypto';
if (!globalThis.crypto) globalThis.crypto = webcrypto;
const read = (f) => JSON.parse(fs.readFileSync(f));
const index = read('web/db/index.json');
const count = {};
const add = (k, n = 1) => (count[k] = (count[k] || 0) + n);
const companies = {};
for (const it of index.items) {
  const c = prepare({ ...it, ...read('web/db/co/' + it.k + '.json') });
  add('companies');
  if (['KR-005930', 'US-AAPL', 'KR-329180'].includes(c.id)) companies[c.id] = c;
  for (const mode of ['a', 'q']) {
    const { data, names } = series(c, mode);
    for (const period of c[mode]) {
      if (period.partial) continue;
      const held = (c.id === 'KR-900070' && /^20(1[6-9]|2[0-3])$/.test(period.t)) ||
        (c.id === 'KR-950190' && /^202[01]$/.test(period.t));
      assert.equal(annualUnitPending(c.id, period.t), held, c.id + period.t);
      assert.equal(data.some(r => r.t === period.t), !held, c.id + period.t);
      add(held ? 'unitReview' : mode + 'Kept');
    }
    let prev = '';
    for (const r of data) {
      assert.ok(r.t > prev && (mode === 'q' ? /^\d{4}Q[1-4]$/ : /^\d{4}$/).test(r.t), c.id + r.t);
      prev = r.t;
      for (const k of Object.keys(names))
        if (r[k] != null) assert.ok(valid(r[k]), c.id + ' ' + k + ' ' + r.t);
      if (valid(r.fcf)) {
        assert.equal(r.fcf, r.cfo - Math.abs(r.ppe_buy));
        add(mode + 'FCF');
      }
      if (valid(r.cap)) {
        assert.ok(r.cap > 0);
        assert.ok(c.quarterCap.some(([d, v]) => r.capDate === d && v === r.cap));
        add(mode + 'Cap');
      }
      if (valid(r.cfo)) add(mode + 'CFO');
    }
    for (const prod of c.products || []) {
      for (const r of prod[mode]) {
        assert.equal(data.find((d) => d.t === r.t)['product_' + prod.id], r.rev);
        add(mode + 'Products');
      }
    }
    const [, plots] = timeline(
      c,
      { histFreq: mode, histYears: '0', measure: 'rev' },
      { segment: () => '', sel: () => '' },
    );
    if (plots.length) add(mode + 'Firms');
    for (const plot of plots) {
      assert.ok(plot.data.length > 0);
      assert.ok(plot.items.every((s) => plot.data.some((r) => valid(r[s.key]))));
      add(mode + 'Charts');
    }
  }
  const docs = c.reports || [];
  const disc = discrete(c);
  for (const r of docs) {
    let n = r.t[4] === 'Y' ? 4 : +r.t[4];
    if (n === 1) continue;
    const entry = disc.q.find((k) => k.t === r.t.slice(0, 4) + 'Q' + n);
    if (!valid(entry?.cfo)) continue;
    const prev = docs.find((p) => p.t === r.t.slice(0, 4) + (n - 1) && p.basis === r.basis);
    assert.ok(prev && valid(prev.ytd?.cfo));
    assert.ok(Math.abs(entry.cfo - ((r.annual || r.ytd).cfo - prev.ytd.cfo) / 1e8) < 1e-6);
    if (n === 4) assert.equal(entry.eps, undefined);
    add('difference');
  }
}
const sam = companies['KR-005930'],
  hd = companies['KR-329180'];
assert.equal(sam.quarterCap[0][0], '1995-06-30');
assert.equal(series(sam, 'q').data.filter((d) => d.cap).length, 126);
const short = hd.reports.slice(-2);
assert.equal(short.length, 2);
assert.ok(discrete({ ...hd, reports: short }).q.at(-1).cfo != null);
assert.equal(discrete({ ...hd, reports: [short[1]] }).q.at(-1).cfo, undefined);
assert.equal(
  discrete({ ...hd, reports: [{ ...short[0], basis: '별도' }, short[1]] }).q.at(-1).cfo,
  undefined,
);
if (process.argv[2] && process.argv[3]) {
  const local = async (rev, path, digest) => {
    const bytes = fs.readFileSync(
      (path.includes('metadata/history/') ? process.argv[3] : process.argv[2]) + '/' + path,
    );
    if (digest) assert.equal(createHash('sha256').update(bytes).digest('hex'), digest);
    return JSON.parse(bytes);
  };
  for (const c of Object.values(companies)) {
    const x = await extend(c, local);
    assert.equal(x.archiveStatus, '저장 자료와 공개 이력 대조', c.id + ' ' + x.archiveStatus);
    if (c.quarterCap) assert.deepEqual(x.quarterCap, c.quarterCap);
    if (c.products)
      assert.deepEqual(
        x.products.map((x) => x.q.map((y) => y.rev)),
        c.products.map((x) => x.q.map((y) => y.rev)),
      );
    add('merged', x.business.length);
    series({ ...c, ...x }, 'q');
    const rejected = await extend(c, async () => {
      throw Error('offline');
    });
    assert.equal(Object.keys(rejected).length, 1);
  }
}
console.log(count);
