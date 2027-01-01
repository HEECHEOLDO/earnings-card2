import { esc, pt, colors, dot } from './charts.js';
import { label, pretax, consecutive, valid, unit, money, clean, value, previous } from './model.js';
export const groups = [
  [
    '수익성',
    '이익률과 수익률',
    [
      'margin:영업이익률',
      'netMargin:순이익률',
      'roe:자기자본이익률 ROE',
      'roa:총자산이익률 ROA',
      'equityRatio:자기자본비율',
      'debtRatio:부채비율',
    ],
  ],
  [
    '현금·운전자본',
    '보유 현금과 운전자본',
    [
      'cash:현금 및 현금성자산',
      'inventory:재고자산',
      'receivables:매출채권',
      'payables:매입채무',
      'workingCapital:순운전자본',
      'currentRatio:유동비율',
    ],
  ],
  [
    '차입금',
    '상환 의무와 만기',
    [
      'short_debt:단기차입금',
      'long_debt:장기차입금',
      'current_long_debt:유동성 장기부채',
      'bonds:사채',
      'leases:리스부채',
      'leases_current:유동 리스부채',
      'leases_long:비유동 리스부채',
    ],
  ],
  [
    '투자·지출',
    '설비 투자와 처분',
    [
      'ppe_buy:유형자산 취득액',
      'ppe_sale:유형자산 처분액',
      'intangibles_buy:무형자산 취득액',
      'intangibles_sale:무형자산 처분액',
      'depreciation:감가상각비',
      'amortisation:무형자산 상각비',
      'rnd:연구개발비',
    ],
  ],
  [
    '현금흐름',
    '실제 현금의 이동',
    [
      'cfo:영업활동 현금흐름',
      'cfi:투자활동 현금흐름',
      'cff:재무활동 현금흐름',
      'div_paid:배당금 지급액',
      'interest_paid:이자 지급액',
    ],
  ],
  [
    '주당 지표',
    '주당 실적과 배당',
    [
      'eps:기본 주당순이익 EPS',
      'diluted_eps:희석 주당순이익',
      'dps_adj:수정 주당배당금 DPS',
      'weighted_shares:가중평균 유통보통주식 수',
      'payout:배당성향',
      'yield:공시 배당수익률',
    ],
  ],
  [
    '원가·비용',
    '비용과 손익 구조',
    [
      'cogs:매출원가',
      'gross:매출총이익',
      'sga:판매비와관리비',
      'finance_income:금융수익',
      'finance_cost:금융비용',
      'interest_income:이자수익',
      'interest_cost:이자비용',
      'ebt:세전이익',
      'tax:법인세비용',
      'parent_ni:지배주주 순이익',
    ],
  ],
  [
    '자산·부채',
    '재무상태 세부 항목',
    [
      'current_assets:유동자산',
      'noncurrent_assets:비유동자산',
      'current_liabilities:유동부채',
      'noncurrent_liabilities:비유동부채',
      'ppe:유형자산',
      'intangibles:무형자산',
      'goodwill:영업권',
      'short_assets:단기금융자산',
      'long_assets:장기금융자산',
    ],
  ],
  [
    '자본',
    '자본의 구성',
    [
      'retained:이익잉여금',
      'capital_surplus:자본잉여금',
      'parent_equity:지배주주 지분',
      'minority:비지배지분',
    ],
  ],
  [
    '운영 자산',
    '계약과 자산',
    [
      'contract_current:유동계약자산',
      'contract_long:비유동계약자산',
      'contract_due:유동계약부채',
      'contract_due_long:비유동계약부채',
      'use_assets:사용권자산',
      'investment_property:투자부동산',
      'provision_short:유동충당부채',
      'provision_long:비유동충당부채',
      'deferred_asset:이연법인세자산',
      'deferred_debt:이연법인세부채',
      'issued_capital:자본금',
      'treasury_book:자기주식장부액',
    ],
  ],
  [
    '포괄손익',
    '포괄손익과 기타수익',
    [
      'comprehensive:총포괄손익',
      'oci:기타포괄손익',
      'minority_ni:비지배지분순이익',
      'other_income:기타수익',
      'assoc_profit:관계기업지분법손익',
    ],
  ],
  [
    '현금 수지',
    '이자·배당과 리스 상환',
    [
      'operating_before:영업에서창출된현금',
      'interest_in_op:영업활동이자수취',
      'interest_in_inv:투자활동이자수취',
      'dividends_in_op:영업활동배당수취',
      'dividends_in_inv:투자활동배당수취',
      'lease_paid:리스부채상환',
      'cash_fx:현금환율변동효과',
      'tax_paid_net:영업활동법인세납부환급',
    ],
  ],
];
const guide = {
  margin: '영업이익 ÷ 매출액',
  netMargin: '순이익 ÷ 매출액',
  roe: '순이익 ÷ 기초·기말 평균 자본. 전체 순이익과 자본을 사용합니다.',
  roa: '순이익 ÷ 기초·기말 평균 자산',
  equityRatio: '자본 ÷ 자산',
  debtRatio: '부채 ÷ 자본',
  currentRatio: '유동자산 ÷ 유동부채',
  workingCapital: '유동자산 − 유동부채',
  dps_adj: '주식 분할 등을 반영한 주당 배당금',
  ppe_buy: '유형자산 취득에 지출한 금액입니다. 현금흐름표의 공시 부호를 유지합니다.',
  treasury_book: '자기주식 장부 금액으로 주식 수와 다릅니다.',
  contract_due: '고객과의 계약에서 발생한 유동부채입니다. 수주잔고는 별도 항목입니다.',
  inventory: '판매할 상품과 생산 중인 제품, 원재료 등의 장부 금액입니다.',
  cash: '현금과 현금에 준하는 유동성 자산입니다. 단기금융상품은 따로 표시합니다.',
  receivables: '외상 판매로 발생해 아직 받지 못한 금액입니다.',
  payables: '상품이나 원재료를 외상으로 매입해 아직 지급하지 않은 금액입니다.',
  eps: '보통주 한 주에 귀속되는 이익입니다. 공시에 표시된 원 단위입니다.',
  diluted_eps: '잠재적 보통주의 희석 효과를 고려한 주당순이익입니다.',
};
const aliases = {
  cfo: '영업현금흐름',
  cfi: '투자현금흐름',
  cff: '재무현금흐름',
  ppe_buy: '설비투자',
  inventory: '재고',
  cash: '현금성자산',
  ebt: '법인세비용차감전순이익',
  rnd: '연구비개발비',
  sga: '판관비',
  current_long_debt: '장기차입금유동분',
};
const perShare = ['eps', 'diluted_eps', 'dps_adj'];
const percentages = [
  'payout',
  'yield',
  'margin',
  'netMargin',
  'roe',
  'roa',
  'equityRatio',
  'debtRatio',
  'currentRatio',
];
const ratio = (x, y) => (valid(x) && valid(y) && y > 0 ? (x / y) * 100 : null);
const stamp = (t) =>
  t.slice(0, 4) + '년 ' + { Y: '연간', 1: '1분기 누적', 2: '반기 누적', 3: '3분기 누적' }[t[4]];
export function seriesFor(c) {
  const entries = [];
  function add(key, name, group, title, mode, scope, rows, kind = 'rev') {
    if (!rows.length) return;
    const first = rows.findIndex((r) => valid(r.x)),
      last = rows.findLastIndex((r) => valid(r.x));
    if (first < 0) return;
    const data = rows.slice(first, last + 1);
    entries.push({
      id: key + '-' + mode,
      key,
      name,
      group,
      title,
      scope,
      rows: data,
      kind,
      mode,
      last: data.at(-1),
    });
  }
  for (const [group, title, items] of groups) {
    for (const pair of items) {
      const [key, titleText] = pair.split(':');
      const name = key === 'margin' ? label(c,key) : titleText;
      const kind =
        key === 'weighted_shares'
          ? 'shares'
          : perShare.includes(key)
            ? 'dps_adj'
            : percentages.includes(key)
              ? 'margin'
              : 'rev';
      const push = (mode, scope, vals) => add(key, name, group, title, mode, scope, vals, kind);
      if (
        [
          'payout',
          'yield',
          'margin',
          'netMargin',
          'roe',
          'roa',
          'equityRatio',
          'debtRatio',
          'dps_adj',
        ].includes(key)
      ) {
        const rows = c.a.map((r) => {
          let x = value(r, key);
          const prev = previous(c.a, r);
          if (key === 'netMargin') x = ratio(r.ni, r.rev);
          if (key === 'equityRatio') x = ratio(r.equity, r.assets);
          if (key === 'roe' || key === 'roa') {
            const k = key === 'roe' ? 'equity' : 'assets';
            x =
              prev &&
              prev[k] > 0 &&
              r[k] > 0 &&
              !prev.partial &&
              !r.partial &&
              (!prev.basis || !r.basis || prev.basis === r.basis)
                ? ratio(r.ni, (prev[k] + r[k]) / 2)
                : null;
          }
          return { ...r, x: r.partial ? null : x, label: pt(r.t) };
        });
        push('a', '연간', rows);
        continue;
      }
      const docs = c.reports || [];
      for (const [mode, scope] of [
        ['instant', '기말 잔액'],
        ['annual', '연간'],
        ['quarter', '개별 분기'],
        ['ytd', '누적'],
      ]) {
        const raw = docs
          .map((d) => {
            let v = d[mode]?.[key];
            if (mode === 'instant' && d.instant) {
              const { current_assets: a, current_liabilities: b } = d.instant;
              if (key === 'currentRatio') v = ratio(a, b);
              if (key === 'workingCapital' && valid(a) && valid(b)) v = a - b;
            }
            return { ...d, x: valid(v) ? v / (kind === 'rev' ? 1e8 : 1) : null };
          })
          .filter((d) => valid(d.x));
        if (!raw.length) continue;
        const ref = raw.at(-1);
        const matched = raw.filter((d) => d.basis === ref.basis && (mode !== 'ytd' || d.t[4] === ref.t[4]));
        const label = mode === 'ytd' ? stamp(ref.t).slice(6) : scope;
        const vals = matched.map((r) => {
          const t =
            r.t.slice(0, 4) +
            (['quarter', 'instant'].includes(mode) ? 'Q' + (r.t[4] === 'Y' ? '4' : r.t[4]) : '');
          return {
            x: r.x,
            t,
            basis: r.basis,
            receipt: r.receipt,
            end: r.end,
            label:
              mode === 'ytd'
                ? stamp(r.t)
                : mode === 'instant'
                  ? r.end ||
                    r.t.slice(0, 4) + '년 ' + { Y: '결산', 1: '1분기', 2: '반기', 3: '3분기' }[r.t[4]] + ' 말'
                  : pt(t),
          };
        });
        push(mode, label, vals);
      }
    }
  }
  return entries;
}
function mini(item, color) {
  const numbers = item.rows.slice(-10).map((r) => r.x);
  if (numbers.filter(valid).length < 2) return '<small>단일 공시</small>';
  const hi = Math.max(...numbers.filter(valid), 0),
    lo = Math.min(...numbers.filter(valid), 0);
  const base = 4 + (hi / (hi - lo || 1)) * 34;
  return (
    '<svg viewBox="0 0 100 42" aria-hidden="true"><line x1="0" y1="' +
    base +
    '" x2="100" y2="' +
    base +
    '" stroke="var(--grid)"/>' +
    numbers
      .map((x, i) => {
        if (!valid(x) || x === 0) return '';
        const h = (Math.abs(x) / (hi - lo)) * 34,
          w = 100 / numbers.length;
        return `<rect x="${w * i + 1}" y="${x > 0 ? base - h : base}" width="${Math.min(w - 2, 16)}" height="${h}" rx="1.5" fill="${color}"/>`;
      })
      .join('') +
    '</svg>'
  );
}
export function explore(c, s, { graphButtons, chartBox, sel }) {
  const entries = seriesFor(c);
  if (!entries.length) return ['<div class="blank">공시에서 확인한 세부 지표가 없습니다.</div>', null];
  const byKey = [...new Set(entries.map((e) => e.key))];
  const cards = byKey.map(
    (key) => entries.filter((e) => e.key === key).sort((a, b) => b.last.t.localeCompare(a.last.t))[0],
  );
  const active = entries.find((e) => e.id === s.indicator) || cards.find((e) => e.key === 'roe') || cards[0];
  const peers = entries.filter((e) => e.key === active.key);
  const color = colors[0],
    vals = active.rows.map((r) => r.x);
  const config = {
    c,
    times: active.rows.map((r) => r.t),
    labels: active.rows.map((r) => r.label),
    series: [{ name: active.name, color, vals }],
    kind: active.kind,
    line: s.line,
  };
  const [u] = unit(c, vals, active.kind);
  const options = groups
    .map(([g]) => [g, cards.filter((e) => e.group === g)])
    .filter(([, items]) => items.length);
  const gaps = config.times.some((t, i) => i && !consecutive(config.times[i - 1], t));
  const detail = `<section class="panel trend focusMetric" id="metricPanel">
 <div class="row"><h2>${active.name}</h2>${active.rows.length > 1 ? graphButtons() : ''}</div>
 <div class="row metricValue"><strong>${money(c, active.last.x, active.kind)}</strong>${
   peers.length > 1
     ? sel(
         'indicator',
         peers.map((e) => [e.id, e.scope]),
         active.id,
         '지표 기간 기준',
       )
     : '<small>' + active.scope + '</small>'
 }</div>
 <div class="row"><small>${active.last.label} · ${esc(active.last.basis || c.basis || '회계 기준 미확인')}</small><small>단위 · ${u}</small></div>
 ${vals.filter(valid).length > 1 ? chartBox() : singleChart(active, cards, c)}
 ${gaps ? '<p class="notice">자료가 있는 기간만 표시합니다. 기간 간격이 다를 수 있습니다.</p>' : ''}
 <p class="notice">${active.key === 'margin' && pretax(c) ? '세전이익 ÷ 매출액' : guide[active.key] || active.title + ' · ' + active.name} ${active.last.receipt ? '<a class="source" href="https://dart.fss.or.kr/dsaf001/main.do?rcpNo=' + active.last.receipt + '" target="_blank" rel="noopener">공시 원문</a>' : ''}</p>
 ${
   active.rows.length > 1
     ? '<details><summary>기간별 수치 보기</summary>' +
       active.rows
         .slice()
         .reverse()
         .map(
           (r) =>
             '<div class="row observations"><span>' +
             r.label +
             '</span><b>' +
             money(c, r.x, active.kind) +
             '</b></div>',
         )
         .join('') +
       '</details>'
     : ''
 }</section>`;
  const grids = options
    .map(
      ([g, items], i) =>
        `<section class="metricSection" data-group="${i}"><h2>${items[0].title}</h2><div class="metricGrid">${items
          .map((item) => {
            const entry = active.key === item.key ? active : item;
            return `<button class="panel tile" data-do="selectMetric:${entry.id}" data-filter="${clean(g + entry.name + entry.key + (aliases[entry.key] || ''))}" aria-pressed="${active.key === entry.key}"><span>${entry.name}</span><b>${money(c, entry.last.x, entry.kind)}</b><span class="micro">${mini(entry, colors[i % 4])}</span><small>${entry.last.label}</small></button>`;
          })
          .join('')}</div></section>`,
    )
    .join('');
  return [
    `<div class="explorer"><div class="metricNav"><label for="measure">재무 지표 ${cards.length}개</label><input type="search" id="measure" placeholder="지표명 검색" autocomplete="off">${sel('section', [['all', '전체 분류'], ...options.map(([g], i) => [i, g])], s.section, '재무 분류')}</div>${detail}<div id="metricList">${grids}<p id="noneFound" class="notice" hidden>이 기업에 해당하는 지표가 없습니다.</p></div></div>`,
    vals.filter(valid).length > 1 ? config : null,
  ];
}
function singleChart(active, cards, c) {
  const matching = cards.filter(
    (e) =>
      e.group === active.group &&
      e.mode === active.mode &&
      e.kind === active.kind &&
      active.last.receipt &&
      e.last.t === active.last.t &&
      e.last.receipt === active.last.receipt,
  );
  const signed = matching.some((e) => e.last.x < 0);
  const max = Math.max(...matching.map((e) => Math.abs(e.last.x)), 1e-9);
  return (
    '<p class="notice">확인된 기간이 한 건입니다.' +
    (matching.length > 1 ? ' 같은 공시의 항목별 규모입니다.' : '') +
    '</p>' +
    (matching.length > 1
      ? matching
          .map(
            (e) =>
              `<div class="amountRow"><span>${dot(e.key === active.key ? colors[0] : colors[1])}${e.name}</span><b>${money(c, e.last.x, e.kind)}</b><div class="track${signed ? ' signed' : ''}"><i style="background:${e.key === active.key ? colors[0] : colors[1]};width:${(Math.abs(e.last.x) / max) * (signed ? 50 : 100)}%;${e.last.x < 0 ? 'right' : 'left'}:${signed ? 50 : 0}%"></i></div></div>`,
          )
          .join('')
      : '')
  );
}
export function filterTiles() {
  const input = document.querySelector('#measure');
  if (!input) return;
  const term = clean(input.value),
    group = document.querySelector('[data-sel="section"]').value;
  let count = 0;
  for (const section of document.querySelectorAll('.metricSection')) {
    let any = false;
    for (const card of section.querySelectorAll('.tile')) {
      card.hidden = term
        ? !card.dataset.filter.includes(term)
        : group !== 'all' && section.dataset.group !== group;
      if (!card.hidden) {
        count++;
        any = true;
      }
    }
    section.hidden = !any;
  }
  document.querySelector('#noneFound').hidden = count !== 0;
}
