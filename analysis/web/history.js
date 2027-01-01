import { horizonPanel, issuer } from './insights.js';
import { fileIndex } from './dataset.js';
import { bar, line, chartCard, enrich } from './board.js';
import { label, pretax, valid, consecutive, unit, annualUnitPending } from './model.js';
import { esc, pt } from './charts.js';
import { groups } from './explore.js';
import { read } from './official.js';

const labels = {
  rev: '매출액',
  op: '영업이익',
  ni: '순이익',
  assets: '자산',
  liab: '부채',
  equity: '자본',
  ...Object.fromEntries(groups.flatMap((row) => row[2].map((pair) => pair.split(':')))),
  fcf: '잉여현금흐름',
  cap: '시가총액',
  remaining: '수주잔고',
  issued: '발행주식 수',
  treasury: '자기주식 수',
};
const shares = new Set(['issued', 'treasury', 'weighted_shares']);
const perShare = new Set(['eps', 'diluted_eps', 'dps_adj']);
const pct = new Set([
  'margin',
  'netMargin',
  'roe',
  'roa',
  'debtRatio',
  'equityRatio',
  'currentRatio',
  'payout',
  'yield',
]);
const cf = new Set(
  'cfo cfi cff ppe_buy intangibles_buy ppe_sale intangibles_sale depreciation amortisation div_paid interest_paid operating_before interest_in_op interest_in_inv dividends_in_op dividends_in_inv lease_paid cash_fx tax_paid_net'.split(
    ' ',
  ),
);
const bs = new Set(
  'assets liab equity current_assets current_liabilities cash goodwill inventory receivables payables ppe long_debt'.split(
    ' ',
  ),
);
const kind = (k) => (shares.has(k) ? '주' : perShare.has(k) ? 'share' : pct.has(k) ? '%' : 'money');
const qkey = (t) => t.slice(0, 4) + 'Q' + (t[4] === 'Y' ? 4 : t[4]);
const values = (o, div) =>
  Object.fromEntries(
    Object.entries(o || {})
      .filter(([k, v]) => Object.hasOwn(labels, k) && Number.isSafeInteger(v))
      .map(([k, v]) => [k, perShare.has(k) || shares.has(k) ? v : v / div]),
  );
const safeDate = (s) => /^\d{4}-\d\d-\d\d$/.test(s) && Number.isFinite(Date.parse(s));
const dates = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
const diff = (full, prev) =>
  Object.fromEntries(
    Object.entries(full)
      .filter(([k, x]) => !shares.has(k) && !perShare.has(k) && valid(prev[k]) && valid(x))
      .map(([k, x]) => [k, x - prev[k]]),
  );
function sourceDocs(c) {
  const docs = new Map();
  for (const r of c.reports || []) {
    if (!/^20\d\d[Y123]$/.test(r.t)) continue;
    docs.set(r.t, {
      t: r.t,
      basis: r.basis,
      ref: r.receipt,
      end: r.end,
      stock: values(r.instant, 1e8),
      quarter: values(r.quarter, 1e8),
      total: values(r.t.endsWith('Y') ? r.annual : r.ytd, 1e8),
    });
  }
  const us = c.market === 'US';
  const order = (v) => [v.basis === 'OFS' ? 0 : 1, -(v.compared || 0), v.filed || '', v.ref].join(':');
  const ordered = [...(c.extraDocs || [])].sort((a, b) => order(a).localeCompare(order(b)));
  for (const r of ordered) {
    if (!/^(19|20)\d\d[123Y]$/.test(r.t)) continue;
    const basis = us ? 'US-GAAP' : r.basis === 'CFS' ? '연결' : '별도';
    const value = {
      t: r.t,
      basis,
      ref: r.ref,
      end: r.end,
      start: r.start,
      filed: r.filed,
      stock: {},
      quarter: {},
      total: {},
      compared: r.compared || 0,
    };
    for (const [k, x] of Object.entries(values(r.values, us ? 1e6 : 1e8))) {
      const field = bs.has(k) ? 'stock' : r.t.endsWith('Y') || cf.has(k) ? 'total' : 'quarter';
      value[field][k] = x;
    }
    const old = docs.get(r.t);
    if (old && !us) {
      if ((old.basis === '연결' && basis === '별도') || (old.compared === undefined && r.compared > 0))
        continue;
      if (old.ref === r.ref && old.basis === basis) {
        Object.assign(old.stock, value.stock);
        continue;
      }
      if (old.compared === undefined) continue;
    }
    docs.set(r.t, value);
  }
  return [...docs.values()].sort((a, b) => a.t.localeCompare(b.t));
}

// Stocks are point-in-time. A quarter of flows must be a direct reporting period or a valid within-year difference.
export function discrete(c) {
  const docs = sourceDocs(c),
    out = { a: [], q: [] };
  for (const r of docs) {
    const y = r.t.slice(0, 4),
      n = r.t[4] === 'Y' ? 4 : Number(r.t[4]);
    const prev = docs.find((p) => p.t === y + (n - 1));
    const ok =
      prev &&
      prev.basis === r.basis &&
      !r.compared &&
      !prev.compared &&
      (c.market === 'US'
        ? safeDate(r.filed) && safeDate(prev.filed) && r.filed >= prev.filed
        : r.ref >= prev.ref) &&
      (c.market !== 'US' ||
        (prev.start &&
          prev.start === r.start &&
          dates(prev.end, r.end) >= 75 &&
          dates(prev.end, r.end) <= 105)) &&
      (!(r.end && prev.end) || (dates(prev.end, r.end) >= 75 && dates(prev.end, r.end) <= 105));
    if (n === 4) out.a.push({ t: y, basis: r.basis, ref: r.ref, ...r.stock, ...r.total });
    const parts = n === 1 ? r.total : ok ? diff(r.total, prev.total) : {};
    const q = { ...parts, ...r.quarter, ...r.stock, t: qkey(r.t), basis: r.basis, ref: r.ref };
    if (c.market === 'US' && n === 4) {
      for (const key of Object.keys(r.total)) {
        if (cf.has(key) || shares.has(key) || perShare.has(key)) continue;
        const all = docs.filter((d) => d.t.startsWith(y) && d.t !== r.t && d.basis === r.basis);
        if (
          ok &&
          all.length === 3 &&
          all.every((d) => valid(d.quarter[key]) && d.start === r.start && d.filed <= r.filed) &&
          all.every(
            (d, i) => i === 0 || (dates(all[i - 1].end, d.end) >= 75 && dates(all[i - 1].end, d.end) <= 105),
          )
        ) {
          const v = r.total[key] - all.reduce((a, d) => a + d.quarter[key], 0);
          if (key !== 'rev' || v >= 0) q[key] = v;
        }
      }
    }
    out.q.push(q);
  }
  return out;
}
const period = (d, mode) => d.slice(0, 4) + (mode === 'q' ? 'Q' + Math.ceil(Number(d.slice(5, 7)) / 3) : '');
function supplement(c, mode, map, names) {
  const insert = (t, fields) => {
    if (!map.has(t)) map.set(t, { t });
    Object.assign(map.get(t), fields);
  };
  for (const item of c.products || []) {
    for (const r of item[mode] || []) {
      if (!valid(r.rev)) continue;
      const id = 'product_' + item.id;
      names[id] = item.name + ' 매출';
      insert(r.t, { [id]: r.rev });
      if (valid(r.op)) {
        names[id + '_op'] = item.name + ' 영업이익';
        insert(r.t, { [id + '_op']: r.op });
      }
    }
  }
  for (const [d, x] of c.quarterCap || []) {
    if (!safeDate(d) || !valid(x) || x <= 0 || (mode === 'a' && d.slice(5, 7) !== '12')) continue;
    insert(period(d, mode), { cap: x, capDate: d });
  }
  if (c.market === 'KR' && c.fy === 12) {
    for (const h of [
      ...(c.business || []),
      ...(c.ownership ? [{ ...c.ownership, end: c.ownership.date }] : []),
    ]) {
      if (
        !h.issued ||
        !safeDate(h.end) ||
        ![3, 6, 9, 12].includes(+h.end.slice(5, 7)) ||
        (mode === 'a' && h.end.slice(5, 7) !== '12')
      )
        continue;
      insert(period(h.end, mode), { issued: h.issued, treasury: h.treasury });
    }
  }
  const f = c.flow;
  const business = [
    ...(c.business || []),
    ...(f ? [{ ...f, remaining: f.orders?.remaining / (f.orders?.unit === '백만원' ? 100 : 1) }] : []),
  ];
  for (const b of business) {
    if (!safeDate(b.start) || !safeDate(b.end) || !valid(b.rev) || b.rev <= 0 || !c.fy) continue;
    const days = dates(b.start, b.end) + 1;
    const row = c[mode].find((r) => {
      const month = +b.end.slice(5, 7),
        y = +b.end.slice(0, 4);
      const t =
        String(y + Number(month > c.fy)) +
        (mode === 'q' ? 'Q' + (Math.floor(((month - c.fy + 11) % 12) / 3) + 1) : '');
      return r.t === t && Math.abs(r.rev - b.rev) <= Math.max(0.11, b.rev * 0.00001);
    });
    if (!row || !(mode === 'a' ? days >= 350 && days <= 380 : days >= 75 && days <= 105)) continue;
    const fields = {};
    if (valid(b.remaining) && b.remaining >= 0) fields.remaining = b.remaining;
    for (const k of ['cogs', 'sga']) if (valid(b[k]) && !valid(map.get(row.t)?.[k])) fields[k] = b[k];
    for (const section of ['parts', 'regions']) {
      if (
        !Array.isArray(b[section]) ||
        Math.abs(b[section].reduce((s, x) => s + x[1], 0) - b.rev) > Math.max(0.11, b.rev * 0.00001)
      )
        continue;
      for (const [n, v] of b[section]) {
        if (!valid(v) || v < 0 || n === '나머지' || n === '기타') continue;
        const id = 'part_' + section + '_' + n;
        names[id] = n + ' 매출';
        fields[id] = v;
      }
    }
    insert(row.t, fields);
  }
}
export function series(c, mode) {
  const map = new Map(),
    names = { ...labels, op: label(c,'op'), margin: label(c,'margin') },
    docs = discrete(c)[mode];
  for (const r of docs) map.set(r.t, r);
  // Standalone annual filings never enter individual-quarter subtraction.
  if (mode==='a' && c.a.length && !c.native) {
    const us=c.market==='US';
    const key=us?issuer(c):c.corp;
    if(key && typeof key==='string' && key===c.early?.[0]) {
      for (const d of c.early[1]) {
        const t=d.t.slice(0,4);
        if (t>=c.a[0].t || !/^(19|20)\d\dY$/.test(d.t))continue;
        const basis=us?'US-GAAP':d.basis==='CFS'?'연결':'별도';
        const old=map.get(t);
        const facts=values(d.values,us?1e6:1e8);
        if(old && (old.basis!==basis || old.ref!==d.ref || Object.entries(facts).some(([k,v])=>valid(old[k]) && old[k]!==v))) continue;
        map.set(t,{t,basis,ref:d.ref,compared:d.compared,...facts,...old});
      }
    }
  }
  // Historical OperatingIncomeLoss is never a proxy for pretax income.
  if (pretax(c)) {
    names.filedOperating = '영업이익 (과거 공시)';
    for (const row of map.values()) {
      if (valid(row.op)) row.filedOperating = row.op;
      delete row.op;
    }
  }
  for (const r of c[mode]) {
    if (r.partial) continue;
    const old = map.get(r.t);
    const conflict = old && r.basis && old.basis && r.basis !== old.basis;
    const merged = conflict ? { ...r } : { ...old, ...r };
    // A reviewed blank in the regular series overrides older filing values (e.g. SHC).
    if (c.market === 'US' && !valid(r.op)) delete merged.op;
    if (
      old &&
      !conflict &&
      ['rev', 'ni', 'op'].some(
        (k) =>
          valid(r[k]) && valid(old[k]) && Math.abs(r[k] - old[k]) > Math.max(0.11, Math.abs(r[k]) * 1e-5),
      )
    )
      map.set(r.t, { ...r });
    else map.set(r.t, merged);
  }
  // An older archive must not silently reintroduce a held annual comparison.
  if (mode === 'a') for (const t of map.keys()) if (annualUnitPending(c.id, t)) map.delete(t);
  const all = [...map.values()].sort((a, b) => a.t.localeCompare(b.t));
  for (const r of enrich(all)) {
    if (valid(r.om)) r.margin = r.om;
    if (valid(r.nm)) r.netMargin = r.nm;
    if (valid(r.deb)) r.debtRatio = r.deb;
    if (mode === 'q') {
      delete r.roe;
      delete r.roa;
    }
    if (valid(r.cfo) && valid(r.ppe_buy)) r.fcf = r.cfo - Math.abs(r.ppe_buy);
    if (valid(r.current_assets) && valid(r.current_liabilities)) {
      r.workingCapital = r.current_assets - r.current_liabilities;
      if (r.current_liabilities > 0) r.currentRatio = (100 * r.current_assets) / r.current_liabilities;
    }
    if (valid(r.equity) && r.assets > 0) r.equityRatio = (100 * r.equity) / r.assets;
    map.set(r.t, r);
  }
  supplement(c, mode, map, names);
  return { names, data: [...map.values()].sort((a, b) => a.t.localeCompare(b.t)) };
}
const sequence = (t) => 4 * Number(t.slice(0, 4)) + (t.includes('Q') ? +t.at(-1) : 4);
export function timeline(c, s, { segment, sel }) {
  const mode = s.histFreq;
  const { data, names } = series(c, mode);
  // 기준이 바뀌기 전 값은 현재 기준의 관측 개수에서도 제외한다.
  const history = new Map();
  for (const k of Object.keys(names)) {
    const rows = data.filter((r) => valid(r[k]));
    if (!rows.length) continue;
    const basis = k === 'cap' || k.startsWith('product_') ? null : rows.at(-1).basis;
    history.set(k, basis ? rows.filter((r) => !r.basis || r.basis === basis) : rows);
  }
  const keys = [...history.keys()];
  const available = keys.sort((a, b) => history.get(b).length - history.get(a).length);
  const selected = available.includes(s.measure)
    ? s.measure
    : available.includes('rev')
      ? 'rev'
      : available[0];
  const options = available.map((k) => [k, names[k] + ' · ' + history.get(k).length + '개']);
  let html =
    '<div class="row timelineTitle"><h2>장기 추이</h2>' +
    segment(
      'histFreq',
      [
        ['a', '연간'],
        ['q', '분기'],
      ],
      mode,
    ) +
    '</div>';
  if (!keys.length)
    return [html + '<p class="blank">확인된 자료가 없습니다. 다른 기간을 선택해 주세요.</p>', []];
  const quick = ['rev', 'op', 'ni', 'cap', 'cfo', 'assets', 'dps_adj', 'fcf'].filter((k) => history.has(k));
  const longest = Math.max(...available.map((k) => {
    const a = history.get(k);
    return sequence(a.at(-1).t) - sequence(a[0].t);
  }));
  if (quick.length > 1) html += '<div class="historyKeys" role="group" aria-label="지표별 전체 자료 기간">' +
    quick.map((k) => {
      const rows = history.get(k), a = rows[0].t, b = rows.at(-1).t;
      const span = a === b ? a : a + '–' + b;
      return '<button type="button" data-do="histPick:' + k + '" aria-pressed="' + (selected === k) +
        '"><b>' + esc(names[k]) + '</b><small>' + esc(span) + '</small></button>';
    }).join('') + '</div>';
  html +=
    '<div class="histTools">' +
    sel('measure', options, selected, '차트 지표') +
    segment(
      'histYears',
      [
        ['3', '3년'],
        ['5', '5년'],
        ['10', '10년'],
        ...[20, 30].filter((n) => longest >= 4 * (n - 1) || +s.histYears === n)
          .map((n) => [String(n), n + '년']),
        ['0', '전체'],
      ],
      s.histYears,
    ) +
    '</div>';
  if (selected !== s.measure && s.measure)
    html +=
      '<p class="notice">이 기간에는 선택한 지표가 없어 ' + esc(names[selected]) + ' 지표를 표시합니다.</p>';
  const plots = [];
  const make = (title, items, note = '') => {
    const main = items[0].key;
    const base = history.get(main);
    if (!base?.length) return;
    const window = base.filter(
      (r) => !Number(s.histYears) || sequence(base.at(-1).t) - sequence(r.t) < Number(s.histYears) * 4,
    );
    const lines = items.filter((k) => window.some((r) => valid(r[k.key])));
    const first = window[0],
      last = window.at(-1);
    const info =
      main === 'cap'
        ? '국내 시총 순위 자료 · 같은 종목코드와 기업명이 확인된 분기 말만 표시합니다.'
        : lines.some((v) => v.key === 'fcf')
          ? '영업현금흐름에서 유형자산 취득액의 절댓값을 차감했습니다.'
          : note;
    const full = (t) => (t.includes('Q') ? t.slice(0, 4) + '년 ' + t.at(-1) + '분기' : pt(t));
    const gaps = (sequence(last.t) - sequence(first.t)) / (mode === 'a' ? 4 : 1) + 1 - window.length;
    const summary =
      full(first.t) + (first.t === last.t ? '' : ' – ' + full(last.t)) + ' · ' + window.length + '개' +
      (gaps > 0 ? ' · 빈 구간 ' + gaps + (mode === 'a' ? '년' : '분기') : '');
    if (lines.length < items.length && !main.startsWith('product_'))
      title = lines.map((k) => names[k.key]).join(' · ');
    if (plots.some((p) => p.items.length === lines.length && p.items.every((x, i) => x.key === lines[i].key)))
      return;
    const rows = window.map((r) => ({ ...r, label: main === 'cap' ? r.capDate : full(r.t) }));
    const plot = { sourceRows: !['cap','issued','treasury','remaining'].includes(main) && !main.startsWith('product_') && !main.startsWith('part_'), title: esc(title), items: lines, data: rows, note: esc(info), caption: summary };
    if (!plots.length) plot.compareRows = base;
    plots.push(plot);
  };
  const chosen = selected;
  make(names[chosen], [
    s.histLine ? line(chosen, names[chosen], kind(chosen), 0) : bar(chosen, names[chosen], 0, kind(chosen)),
  ]);
  if (selected !== 'cap')
    make(mode === 'q' ? '분기 말 시가총액' : '연말 시가총액', [line('cap', '시가총액', 'money', 0)]);
  make(
    '영업·투자·재무 현금흐름',
    [bar('cfo', '영업'), bar('cfi', '투자', 1), bar('cff', '재무', 2)],
    '분기는 같은 회계연도·기준의 누적 차이 또는 개별 공시값입니다.',
  );
  if (keys.includes('fcf'))
    make('영업현금과 잉여현금', [bar('cfo', '영업현금'), line('fcf', '잉여현금', 'money', 3)]);
  if (!plots.at(-1)?.items.some((v) => v.key === 'fcf') && plots.at(-1)?.title === '영업현금과 잉여현금')
    plots.pop();
  make('유동비율과 자기자본비율',[line('currentRatio','유동비율','%',0),line('equityRatio','자기자본비율','%',1)]);
  make('현금과 차입금', [
    bar('cash', '현금'),
    line('short_debt', '단기차입금', 'money', 3),
    line('long_debt', '장기차입금', 'money', 2),
  ]);
  make('재고와 매출채권', [bar('inventory', '재고'), line('receivables', '매출채권', 'money', 1)]);
  make('매출원가와 판매관리비', [bar('cogs', '매출원가'), bar('sga', '판매관리비', 1)]);
  make('연구개발비', [bar('rnd', '연구개발비', 1)]);
  make('발행주식과 자기주식', [line('issued', '발행주식', '주', 1), line('treasury', '자기주식', '주', 2)]);
  make('수주잔고', [bar('remaining', '수주잔고', 0)]);
  for (const k of keys.filter((k) => k.startsWith('product_') && !k.endsWith('_op')))
    make(names[k], [bar(k, names[k]), line(k + '_op', '영업이익', 'money', 3)]);
  html +=
    '<div class="row histInfo"><small id="syncState">' +
    esc(c.archiveStatus || '저장 자료 기준') +
    '</small>' +
    segment(
      'histGraph',
      [
        ['bar', '막대'],
        ['line', '선'],
      ],
      s.histLine ? 'line' : 'bar',
    ) +
    '</div>';
  const unique = plots.filter((p, i) => !i || p.items.length !== 1 || p.items[0].key !== selected);
  if (s.histAt && unique[0] && (!s.measure || unique[0].items[0].key === s.measure)) {
    if (unique[0].data.some((d) => d.t === s.histAt)) unique[0].initial = s.histAt;
    else html += '<p class="notice">지정한 시점의 값이 이 범위에 없어 마지막으로 확인된 값을 표시합니다.</p>';
  }
  return [
    html + horizonPanel(unique[0]?.data || [], selected, mode, names[selected], unique[0]?.initial) +
      '<div class="boardGrid timeline" data-freq="' +
      mode +
      '">' +
      unique.map((b, i) => chartCard(c, b, i)).join('') +
      '</div><p class="notice">최근 확인된 기간부터 선택한 범위만 표시합니다. 결측 구간은 선을 잇지 않습니다. 한 번만 확인된 자료는 해당 시점의 값입니다.</p>',
    unique,
  ];
}
async function sha(s) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((v) => v.toString(16).padStart(2, '0')).join('');
}
const digest = (d) => /^[a-f0-9]{64}$/.test(d);
export async function extend(c, get = read) {
  const changes = {};
  const tasks = [];
  if (c.market === 'KR' || c.products?.length)
    tasks.push(
      (async () => {
        const manifest = await get('main', 'data/metadata/manifest.json');
        const rev = manifest.base_commit;
        if (!digestVersion(rev)) throw Error('commit');
        if (c.market === 'KR') {
          const dataset = manifest.datasets.find((r) => r.path === 'data/rank_monthly.json');
          if (!digest(dataset?.sha256) || dataset.error === true || dataset.success === false)
            throw Error('rank');
          const source = await get(rev, dataset.path, dataset.sha256);
          if (source.unit !== '억원') throw Error('unit');
          const points = [];
          const current = new Date().toISOString().slice(0, 7);
          for (const [month, d] of Object.entries(source.months).sort(([a], [b]) => a.localeCompare(b))) {
            if (
              !/^(?:19|20)\d\d-(03|06|09|12)$/.test(month) ||
              month >= current ||
              !safeDate(d.date) ||
              !d.date.startsWith(month + '-') ||
              +d.date.slice(8) < 24
            )
              continue;
            const matches = [...(d.kospi || []), ...(d.kosdaq || [])].filter(
              (r) => r[0] === c.code && [c.n, c.l].includes(r[1]) && Number.isSafeInteger(r[2]) && r[2] > 0,
            );
            if (matches.length === 1) points.push([d.date, matches[0][2]]);
          }
          if (points.length && (c.quarterCap || []).every(([d]) => points.some((p) => p[0] === d)))
            changes.quarterCap = points;
        } else {
          const hashes = await fileIndex(manifest, 'seg', get);
          const products = await Promise.all(
            c.products.map(async (prod) => {
              const path = 'data/seg/' + prod.id + '.json';
              if (!digest(hashes[path])) throw Error('index');
              const d = await get(rev, path, hashes[path]);
              if (
                !d.seg ||
                d.code !== prod.id ||
                d.parent !== c.code ||
                d.unit !== '백만달러' ||
                d.currency !== 'USD' ||
                d.fye !== c.fy
              )
                throw Error('business');
              const next = { ...prod };
              for (const [mode, k] of [
                ['q', 'quarterly'],
                ['a', 'annual'],
              ]) {
                const list = d[k].map((r) => ({
                  t: mode === 'a' ? String(r.p) : r.y + 'Q' + r.q,
                  rev: r.rev,
                  op: r.op,
                }));
                if (
                  list.some(
                    (r, i) =>
                      !(mode === 'a' ? /^20\d\d$/ : /^20\d\dQ[1-4]$/).test(r.t) ||
                      r.t <= list[i - 1]?.t ||
                      !valid(r.rev) ||
                      r.rev < 0 ||
                      (r.op != null && !valid(r.op)),
                  )
                )
                  throw Error('period');
                if (prod[mode].every((r) => list.some((v) => v.t === r.t))) next[mode] = list;
              }
              return next;
            }),
          );
          changes.products = products;
        }
      })(),
    );
  if (['US', 'KR'].includes(c.market) && !c.native)
    tasks.push(
      (async () => {
        const path = 'data/metadata/history/',
          meta = await get('main', path + 'index.json');
        if (meta.schema !== 1 || !meta.files) throw Error('archive');
        async function records(file, source) {
          const sum = meta.files[file];
          if (!sum) return [];
          if (!digest(sum)) throw Error('digest');
          const obj = await get('main', path + file, sum);
          if (obj.schema !== 1 || obj.source !== source) throw Error('identity');
          return Object.entries(obj.versions).map(([k, v]) => [k, v.at(-1).data]);
        }
        const us = c.market === 'US',
          id = us ? issuer(c) : c.corp || c.archiveCorp;
        if ((us ? /^\d{10}$/ : /^\d{8}$/).test(id) && Number(id) > 0) {
          const entries = await records(
            c.market + '/' + id + '.json',
            us ? 'SEC Companyfacts USD' : 'OpenDART KRW',
          );
          changes.extraDocs = entries
            .filter(
              ([k, r]) =>
                k === [r.t, r.basis, r.ref].join(':') &&
                (us
                  ? r.basis === 'US-GAAP' &&
                    /^\d{10}-\d{2}-\d{6}$/.test(r.ref) &&
                    safeDate(r.filed) &&
                    safeDate(r.end) &&
                    r.end <= r.filed
                  : ['CFS', 'OFS'].includes(r.basis) && /^\d{14}$/.test(r.ref)) &&
                r.values &&
                Object.values(r.values).every(Number.isSafeInteger),
            )
            .map((x) => x[1]);
        }
        const entries = await records(
          'business/' + (await sha(c.id)).slice(0, 2) + '.json',
          'DART KRW 1e8 / SEC USD 1e6 / shares',
        );
        changes.business = entries
          .filter(
            ([k, r]) => k.startsWith(c.id + ':') && k.endsWith(':' + r.end + ':' + r.ref) && safeDate(r.end),
          )
          .map((e) => e[1]);
      })(),
    );
  const results = await Promise.allSettled(tasks);
  changes.archiveStatus = results.some((v) => v.status === 'rejected')
    ? '저장 자료 표시 · 추가 이력 확인 대기'
    : tasks.length
      ? '저장 자료와 공개 이력 대조'
      : '저장 자료 기준';
  return changes;
}
function digestVersion(s) {
  return /^[a-f0-9]{40}$/.test(s);
}
