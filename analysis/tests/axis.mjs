import fs from 'node:fs';
import { groupSeries } from '../web/finance.js';
import { plot } from '../web/charts.js';
import { prepare } from '../web/model.js';
const db = (k) => JSON.parse(fs.readFileSync('web/db/' + k + '.json'));
const companies = new Map(db('index').items.map((c) => [c.id, c]));
function get(id) {
  const c = companies.get(id);
  return prepare({ ...c, ...db('co/' + c.k) });
}
const pairs = [
  ['KR-005930', 'KR-000660'],
  ['KR-005930','KR-000660','KR-005380','KR-035420','KR-000270'],
  ['KR-005930', 'KR-005380'],
  ['US-AAPL', 'US-MSFT'],
  ['UL-00102973', 'UL-01917211'],
  ['KR-058820', 'KR-015590'],
];
let results = [];
for (const ids of pairs)
  for (const freq of ['a', 'q'])
    for (const k of ['rev', 'op', 'ni', 'margin'])
      for (const growth of [false, true]) {
        const all = ids.map(get); const a = all[0];
        let m = groupSeries(all,k,freq,0,growth);
        if (!m.times.length || (growth && !m.indexed)) continue;
        for (const w of [246, 316, 680, 1000])
          for (const line of [false, true]) {
            const el = { clientWidth: w, clientHeight: 220, lastElementChild: {}, querySelector: () => null };
            plot(el, { c: a, times: m.times, series: m.lines, kind: m.indexed ? 'growth' : k, line });
            if (!el.innerHTML || /NaN|Infinity/.test(el.innerHTML)) throw Error('geometry');
            results.push([
              ids.join('/'),
              k,
              w,
              Array.from(
                el.innerHTML.matchAll(
                  /<text x="([^"]+)" y="([^"]+)" text-anchor="(middle|end)">([^<]+)<\/text>/g,
                ),
                (r) => [+r[1], +r[2], r[3], r[4]],
              ),
            ]);
          }
      }
process.stdout.write(JSON.stringify(results));
