import { compatibleKey, fields, valid, money, unit, value, consecutive, previous, change, digits } from './model.js';
import { colors, esc, pt, dot } from './charts.js';

export const glossary = {
  rev: '상품이나 서비스를 팔아 거둔 금액입니다. 금융회사는 영업수익 등 기준이 다를 수 있습니다.',
  op: '영업활동에서 벌어들인 이익입니다. 매출원가와 판매관리비 등을 차감한 값입니다.',
  ni: '영업 외 손익과 세금 등까지 반영한 이익입니다.',
  margin: '매출액 중 영업이익이 차지하는 비중입니다. 매출액이 0 이하이면 계산하지 않습니다.',
  assets: '결산 시점에 보유한 자산의 합계입니다. 부채와 자본의 합과 일치해야 합니다.',
  liab: '회사가 갚거나 이행할 의무가 있는 금액입니다. 이자가 붙는 차입금 외의 항목도 포함합니다.',
  equity: '자산에서 부채를 뺀 잔여 지분입니다. 자본이 음수이면 자본잠식 여부를 공시에서 확인하세요.',
  debtRatio: '부채 ÷ 자본 × 100입니다. 자본이 0 이하이면 계산하지 않습니다. 업종별 차이가 큽니다.',
  cfo: '영업에서 들어오거나 나간 현금입니다. 외상거래와 감가상각 등의 영향으로 순이익과 다를 수 있습니다.',
  cfi: '설비·금융자산을 사고팔며 이동한 현금입니다. 설비 투자가 많으면 음수가 될 수 있습니다.',
  cff: '차입, 상환, 증자, 배당 등 자금 조달과 반환에서 발생한 현금 흐름입니다.',
  dps_adj: '주식분할 등을 반영한 1주당 배당금입니다. 원화는 원, 미국은 달러 단위입니다.',
};
export const cfLabel = (t) =>
  t.slice(0, 4) + '년 ' + { Y: '연간', 1: '1분기 누적', 2: '반기 누적', 3: '3분기 누적' }[t[4]];
export const balanceKeys = ['assets', 'liab', 'equity'];
const cfKeys = ['cfo', 'cfi', 'cff'];
export const compareFields = ['rev', 'op', 'ni', 'margin', ...balanceKeys, 'debtRatio'];
export const sheet = (c) =>
  c.a.filter((r) => balanceKeys.every((k) => valid(r[k])) && r.assets >= 0 && r.liab >= 0);
export const definitions = () =>
  Object.entries(glossary)
    .map(([k, v]) => '<h3>' + fields[k] + '</h3><p>' + v + '</p>')
    .join('') + '<h3>세전이익</h3><p>법인세 차감 전 이익입니다. 세전이익률은 세전이익을 매출액으로 나눠 계산합니다.</p>';
export function comparison(a, b, k, freq, range, growth, through = '') {
  return groupSeries([a,b], k, freq, range, growth, through);
}
export function groupSeries(companies, k, freq, range, growth, through = '') {
  if (!compatibleKey(companies, k))
    return {allowed:false, indexed:false, times:[], lines:[], gap:false, missingEnd:false};
  const maps = companies.map(c => new Map(c[freq].filter(r => !r.partial && valid(value(r,k)) &&
    (!through || r.t <= through)).map(r => [r.t,r])));
  const times = [...maps[0].keys()].filter(t=>maps.every(m=>m.has(t))).slice(-range);
  const rows = times.map(t=>maps.map(m=>m.get(t)));
  const allowed =
    rows.length >= 2 &&
    !['margin', 'debtRatio'].includes(k) &&
    rows[0].every((r) => value(r, k) > 0) &&
    companies.every((_, i) => new Set(rows.map((pair) => pair[i].basis).filter(Boolean)).size <= 1);
  const indexed = allowed && growth;
  const lines = companies.map((c, i) => ({
    color: colors[i],
    name: c.n,
    vals: rows.map((pair) =>
      indexed ? (value(pair[i], k) / value(rows[0][i], k) - 1) * 100 : value(pair[i], k),
    ),
  }));
  return {
    allowed,
    indexed,
    times,
    lines,
    latest: rows.at(-1),
    missingEnd: !!through && times.at(-1) !== through,
    gap: times.some((t, i) => i > 0 && !consecutive(times[i - 1], t)),
  };
}
// Use the actual earlier filing even when it sits outside the visible chart.
// Compare the same quarter of the previous year, never an adjacent observation.
export function periodChange(rows, record, key) {
  const prior = record && previous(rows, record);
  if (!prior || record.partial || prior.partial || record.basis !== prior.basis)
    return ['—', ''];
  const now = value(record, key), then = value(prior, key);
  if (!valid(now) || !valid(then)) return ['—', ''];
  if (key === 'debtRatio') {
    const d = now - then;
    return [(d > 0 ? '+' : d < 0 ? '−' : '') + digits(Math.abs(d)) + '%p', d > 0 ? 'up' : d < 0 ? 'down' : ''];
  }
  // Loss/turnaround language applies only to profit measures.
  if (!['op','ni','margin'].includes(key) && (now < 0 || then < 0)) return ['—', ''];
  return change(rows, record, key);
}

// A common signed scale stays fixed while stepping between visible periods.
export function periodValues(companies, freq, key, { times, lines, indexed }, stamp) {
  const i = times.indexOf(stamp);
  if (i < 0 || lines.length !== companies.length) return [];
  const values = lines.flatMap(l => l.vals).filter(valid);
  const min = Math.min(0, ...values), max = Math.max(0, ...values);
  const span = max - min || 1;
  const [u, f] = unit(companies[0], values, indexed ? 'growth' : key);
  return companies.map((c, j) => {
    const row = c[freq].find(r => r.t === stamp && !r.partial);
    const v = lines[j].vals[i];
    const [detail, tone] = indexed ? [money(c, value(row, key)), ''] : periodChange(c[freq], row, key);
    const offset = valid(v) ? 100 * v / span : 0;
    return {
      amount: valid(v) ? (indexed && v > 0 ? '+' : '') + digits(v / f, 2) + u : '—',
      detail, tone, zero: -100 * min / span, offset,
    };
  });
}

export function details(c, state, sel, segment, chartBox, graphButtons, help) {
  const cf = state.view === 'cash';
  const rows = cf ? c.cf : sheet(c);
  if (!rows?.length)
    return [
      '<section class="panel details blank"><h2>확인된 ' +
        (cf ? '현금흐름' : '재무상태') +
        ' 자료가 없습니다.</h2><p>공시에서 확인한 값만 표시합니다.</p>' +
        help +
        '</section>',
      null,
    ];
  const at = rows.find((r) => r.t === state.at) || rows.at(-1);
  const keys = cf ? cfKeys : balanceKeys;
  const label = cf ? cfLabel : pt;
  const list = rows.filter((r) => r.t <= at.t && (!cf || (r.t[4] === at.t[4] && r.basis === at.basis)));
  const times = list.map((r) => r.t.slice(0, 4));
  const ratio = !cf && state.ratio;
  const series = (ratio ? ['debtRatio'] : keys).map((k, i) => ({
    name: fields[k],
    vals: list.map((r) => value(r, k)),
    color: colors[i],
  }));
  const barmax = Math.max(1, ...keys.map((k) => Math.abs(at[k])));
  const bars = keys
    .map(
      (k, i) =>
        `<div class="amountRow"><span>${dot(colors[i])}${fields[k]}</span><b>${money(c, at[k], k)}</b><div class="track ${cf ? 'signed' : ''}"><i style="background:${colors[i]};width:${((cf ? 50 : 100) * Math.abs(at[k])) / barmax}%;${cf ? (at[k] < 0 ? 'right' : 'left') + ':50%' : 'left:0'}"></i></div></div>`,
    )
    .join('');
  const note = cf
    ? '같은 보고 기간·회계 기준끼리 비교합니다. 세 활동의 합에는 환율 효과 등이 빠질 수 있습니다.'
    : '결산일 기준입니다. 자본이 0 이하이면 부채비율을 표시하지 않습니다.';
  const title = cf ? '현금흐름' : '재무상태';
  const ref = cf
    ? `<a class="source" href="https://dart.fss.or.kr/dsaf001/main.do?rcpNo=${at.receipt}" target="_blank" rel="noopener">DART 공시 보기</a>`
    : '';
  const summary = `<section class="panel snapshots"><h2>${cf ? '현금 유입과 유출' : '자산과 자금 조달'}</h2><small>${label(at.t)} · ${esc(at.basis || c.basis || '회계 기준 미확인')}${at.end ? ' · ' + esc(at.end) : ''}</small>${bars}${cf ? ref : '<p>부채비율 <b>' + money(c, value(at, 'debtRatio'), 'debtRatio') + '</b></p>'}</section>`;
  const graph =
    list.length < 2
      ? ''
      : `<section class="panel trend"><div class="row"><h2>${title} 추이</h2>${graphButtons()}</div><div class="row legend"><div>${series.map((s) => dot(s.color) + s.name).join(' ')}</div><small>${
          unit(
            c,
            series.flatMap((s) => s.vals),
            ratio ? 'debtRatio' : keys[0],
          )[0]
        }</small></div>${chartBox()}</section>`;
  const table = `<section class="panel details financeRows"><h2>${title} 내역</h2><div class="scroll"><table><thead><tr><th>기간</th>${keys.map((k) => '<th>' + fields[k] + '</th>').join('')}</tr></thead><tbody>${list
    .slice()
    .reverse()
    .map(
      (r) =>
        '<tr><th>' +
        label(r.t) +
        '</th>' +
        keys.map((k) => '<td data-label="' + fields[k] + '">' + money(c, r[k], k) + '</td>').join('') +
        '</tr>',
    )
    .join('')}</tbody></table></div></section>`;
  return [
    `<div class="row financeTools">${sel(
      'at',
      rows
        .slice()
        .reverse()
        .map((r) => [r.t, label(r.t)]),
      at.t,
      '공시 기간',
    )}${
      !cf && graph
        ? segment(
            'ratio',
            [
              ['off', '금액'],
              ['on', '부채비율'],
            ],
            ratio ? 'on' : 'off',
          )
        : ''
    }</div><div class="${graph ? 'grid financialGrid' : 'single'}">${summary}${graph}</div><p class="notice">${list.length === 1 ? '비교 가능한 기간이 한 건입니다. ' : ''}${note}</p>${table}`,
    graph ? { c, times, labels: list.map(r => label(r.t)), series, kind: ratio ? 'debtRatio' : keys[0], line: state.line } : null,
  ];
}

// Keep the selected window when a company changes or the view is shared.
export function comparisonURL(a, b, options = {}) {
  const q = new URLSearchParams();
  const freq = options.freq === 'q' ? 'q' : 'a';
  const key = options.keys?.[0];
  q.set('freq', freq);
  q.set('keys', compareFields.includes(key) ? key : 'rev');
  if (options.line) q.set('line', '1');
  if (options.growth) q.set('growth', '1');
  if ((freq === 'q' ? /^\d{4}Q[1-4]$/ : /^\d{4}$/).test(options.inspect || ''))
    q.set('inspect', options.inspect);
  if (options.range) q.set('range', String(options.range));
  if ((freq === 'q' ? /^\d{4}Q[1-4]$/ : /^\d{4}$/).test(options.through || ''))
    q.set('through', options.through);
  return '#compare/' + [a,b,...(options.more || [])].slice(0,5).join('/') + '?' + q;
}
export function commonFigures(a, b, frequency, stamp) {
  return groupFigures([a,b], frequency, stamp);
}
export function groupFigures(companies, frequency, stamp) {
  const pair = companies.map((c) => c[frequency].find((r) => r.t === stamp && !r.partial));
  if (!pair.every(Boolean)) return [];
  return (frequency === 'a' ? compareFields : compareFields.slice(0, 4)).flatMap((k) => {
    if (!compatibleKey(companies, k)) return [];
    const values = pair.map((r) => value(r, k));
    if (!values.every(valid)) return [];
    return [{ k, values }];
  });
}
