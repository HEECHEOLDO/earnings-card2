import { mountMarket } from './market.js';
import { arrange } from './layout.js';
import { peerPanel, industry, issuer, reference, filing } from './insights.js';
import { timeline, extend } from './history.js';
import { criteria, matchesCriteria, screenControls, filterCharts, indexCharts } from './overview.js';
import { enableZoom } from './zoom.js';
import { mountInterval } from './interval.js';
import { dashboard, observeBoard, paint, marketChart } from './board.js';
import { explore, filterTiles } from './explore.js';
import { definitions, details, groupSeries, compareFields, groupFigures, periodValues, comparisonURL } from './finance.js';
import {
  fields, label, pretax, compatibleKey, comparableProfit,
  metrics,
  valid,
  consecutive,
  find, clean,
  prepare,
  num,
  unit,
  value,
  digits,
  money,
  change,
  basisChanged,
  rankGrowth, annualUnitPending, unitReviewNote,
} from './model.js';
import { colors, esc, dot, spark, pt, donut, plot } from './charts.js';
const $ = (s) => document.querySelector(s),
  main = $('main'),
  modal = $('#modal');
const icon = (name, size = 18) =>
  `<svg aria-hidden="true" class="ico" width="${size}" height="${size}" viewBox="0 0 24 24"><use href="./icons.svg#${name}"/></svg>`;
const button = (a, label, cl = '', title = '') =>
  `<button type="button" data-do="${esc(a)}" class="${cl}" ${title ? 'title="' + esc(title) + '" aria-label="' + esc(title) + '"' : ''}>${label}</button>`;
const ib = (a, i, t) => button(a, icon(i), 'icon', t);
const get = (k, def = []) => {
  try {
    return JSON.parse(localStorage.getItem('dongul.' + k)) ?? def;
  } catch {
    return def;
  }
};
function save(k, v) {
  try {
    localStorage.setItem('dongul.' + k, JSON.stringify(v));
  } catch {
    toast('이 기기에 저장할 수 없어요.');
  }
}
const home = 'KR-005930',
  kinds = { KR: '국내', US: '미국', UL: '비상장' };
let rows = [],
  byId = {},
  request = 0,
  observer,
  timer,
  state,
  active,
  second,
  others = [],
  dialogReturnFocus;
function remembered(key) {
  const list = get(key);
  return Array.isArray(list) ? list.filter((id) => typeof id === 'string') : [];
}
let fav = new Set(remembered('stars')),
  recents = remembered('recent'),
  theme = get('theme', 'dark') === 'light' ? 'light' : 'dark';
const groups = [
  ['company', '기업 분석', 'ChartNoAxesColumn'],
  ['compare', '기업 비교', 'Scale'],
  ['rank', '실적 랭킹', 'Trophy'],
  ['saved', '관심 기업', 'Star'],
];
function paintTheme() {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]').content = theme === 'dark' ? '#0c1016' : '#f4f6f9';
  $('#theme').setAttribute('aria-label', theme === 'dark' ? '라이트 모드로 전환' : '다크 모드로 전환');
  $('#theme').innerHTML = icon(theme === 'dark' ? 'Sun' : 'Moon', 21);
}
paintTheme();
$('#search').innerHTML = icon('Search', 19) + '<span>기업명, 브랜드, 종목코드 검색</span><kbd>/</kbd>';
const logo = (c, s = 39) =>
  c.img
    ? `<img alt="" width="${s}" height="${s}" class="logo" loading="lazy" src="./db/logo/${c.img}.png">`
    : `<span class="logo letter" style="width:${s}px;height:${s}px">${esc(c.n[0])}</span>`;
const caption = (c) =>
  esc(
    [
      c.market === 'UL' ? '비상장' : c.m,
      c.market === 'UL' ? (c.n === c.l ? '' : c.l) : c.code,
      c.fy ? c.fy + '월 결산' : '',
    ]
      .filter(Boolean)
      .join(' · '),
  );
const url = (id, other) => (other ? '#compare/' + id + '/' + other : '#company/' + id);
function toast(s) {
  const t = $('#toast');
  t.hidden = false;
  t.textContent = s;
  clearTimeout(timer);
  timer = setTimeout(() => (t.hidden = true), 2800);
}
function star(c, full = false) {
  const on = fav.has(c.id),
    text = on ? '관심 해제' : '관심 추가';
  return `<button data-do="star:${c.id}" aria-label="${esc(c.n)} ${text}" aria-pressed="${on}" title="${text}" class="star ${full ? 'btn' : 'icon'} ${on ? 'on' : ''}">${icon('Star', 19)}${full ? '<span>' + (on ? '관심 기업' : '관심 추가') + '</span>' : ''}</button>`;
}
async function read(file, market = '') {
  const path = './db/' + file + '.json' + (market ? '?market=' + market : '');
  let last;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const r = await fetch(attempt ? path + (market ? '&' : '?') + 'check=1' : path, {
        cache: attempt ? 'no-store' : 'no-cache',
        signal: controller.signal,
      });
      if (r.ok) return r.json();
      if (![404, 408, 429, 502, 503, 504].includes(r.status) || attempt) {
        throw Error('파일을 받지 못했습니다');
      }
      last = Error('재시도 가능한 응답');
    } catch (e) {
      last = e;
      if (attempt) throw e;
    } finally {
      clearTimeout(timeout);
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw last || Error('파일을 받지 못했습니다');
}
const cache = new Map();
async function load(c) {
  if (!cache.has(c.id)) {
    const d = await read('co/' + c.k);
    if (!Array.isArray(d.a) || !Array.isArray(d.q)) throw Error();
    if (pretax(c) !== pretax(d)) throw Error('기업과 보고서의 이익 기준이 다릅니다.');
    const a = d.a.filter(r => !annualUnitPending(c.id, r.t));
    cache.set(c.id, { ...c, ...d, a });
  }
  return cache.get(c.id);
}
function changeText(list, r, k) {
  const [desc, cls] = change(list, r, k);
  return `<span class="delta ${cls}">${esc(desc)}</span>`;
}
const sel = (name, choices, val, label) =>
  `<select aria-label="${label}" data-sel="${name}">${choices.map(([k, t]) => `<option value="${esc(k)}" ${String(k) === String(val) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
const segment = (key, options, val) =>
  `<div class="seg">${options.map(([k, t]) => `<button data-do="${key}:${k}" aria-pressed="${k === val}">${t}</button>`).join('')}</div>`;
function source(c) {
  const f = c.flow;
  const href = reference(c,f?.src);
  if (!href) return '';
  return `<a target="_blank" rel="noopener" class="source" href="${href}">${c.market === 'US' ? 'SEC' : 'DART'} · ${f.start} ~ ${f.end} 공시 ${icon('ExternalLink', 14)}</a>`;
}
function summary(c, list) {
  const last = list.at(-1);
  const cards = metrics.map((k, i) => {
    const current = value(last, k);
    return `<button data-do="metric:${k}" title="${label(c,k)} 차트 보기" class="panel kpi" aria-pressed="${state.keys.length === 1 && state.keys[0] === k}" style="--tint:${colors[i]}">
 <span class="key">${dot(colors[i])}${label(c,k)}</span>
 <strong>${valid(current) ? money(c, current, k) : '—'}</strong>
 <span class="deltaLine">${changeText(list, last, k)}<small>${state.freq === 'a' ? '전년 대비' : '전년 동기 대비'}</small></span>
 ${spark(list.slice(-state.range).slice(-10), k, i)}</button>`;
  });
  return '<div class="kpis">' + cards.join('') + '</div>';
}
function side(c) {
  const f = c.flow;
  let chart = '',
    title = '매출 구성',
    date = '';
  if (f?.parts) {
    title = f.split === 'export' ? '내수와 수출' : f.split === 'regional' ? '지역별 매출' : '매출 구성';
    chart = donut(f.parts, f.rev, money(c, f.rev, 'rev'), '총매출');
    date =
      f.start.slice(0, 4) === f.end.slice(0, 4)
        ? f.start.slice(0, 4) + '년 ' + Number(f.start.slice(5, 7)) + '~' + Number(f.end.slice(5, 7)) + '월'
        : f.start.slice(2, 7).replace('-', '.') + ' ~ ' + f.end.slice(2, 7).replace('-', '.');
  }
  if (!chart) {
    const r = c.a.findLast((r) => r.assets > 0 && r.equity > 0 && r.liab > 0);
    if (r) {
      chart = donut(
        [
          ['자본', r.equity],
          ['부채', r.liab],
        ],
        r.assets,
        money(c, r.assets, 'assets'),
        '자산',
      );
      title = '자산 구성';
      date = r.t + '년';
    }
  }
  if (!chart) {
    const r =
      c[state.freq].findLast((r) => ['rev', 'op', 'ni'].some((k) => valid(r[k]))) || c[state.freq].at(-1);
    title = c.market === 'US' ? '매출 100달러당' : '매출 1만 원당';
    date = pt(r.t);
    chart =
      '<div class="alt">' +
      ['op', 'ni']
        .map(
          (k) =>
            `<span>${label(c,k)}</span><strong>${r.rev > 0 && valid(r[k]) ? num(((c.market === 'US' ? 100 : 10000) * r[k]) / r.rev, c.market === 'US' ? 1 : 0) + (c.market === 'US' ? '달러' : '원') : '—'}</strong>`,
        )
        .join('') +
      '<small>회사 전체 매출 기준</small></div>';
  }
  return `<section class="panel breakdown"><div class="row"><h2>${title}${ib('sources', 'Info', '구성 기준 확인')}</h2><small>${date}</small></div>${chart}</section>`;
}
function controls(list) {
  const options = [
    ['a', '연간'],
    ['q', '분기'],
  ].filter(([k]) => active[k].length);
  const gaps = list.some((r, i) => i && !consecutive(list[i - 1].t, r.t));
  const choices = (state.freq === 'a' ? [3, 5, 7, 10] : [4, 8, 12])
    .filter((n) => n < list.length)
    .map((n) => [n, gaps ? '최근 ' + n + '개' : n + (state.freq === 'a' ? '년' : '분기')]);
  choices.push([0, '전체']);
  const last = list.at(-1);
  return `<div class="controls"><div class="period">${icon('CalendarDays', 16)}${pt(last.t)} 기준${!active.q.length ? ' · 연간 자료만 제공' : !active.a.length ? ' · 분기 자료만 제공' : ''}</div><div class="rtools">${options.length > 1 ? segment('freq', options, state.freq) : ''}${sel('range', choices, state.range, '조회 기간')}</div></div>`;
}
function story(c, r) {
  const ratio = value(r, 'margin');
  if (!valid(ratio)) return '';
  const us = c.market === 'US',
    base = us ? '100달러' : '1만 원';
  const amt = num(Math.abs(ratio) * (us ? 1 : 100), us ? 1 : 0) + (us ? '달러' : '원');
  return `<div class="story">${icon('Calculator', 20)}<div><strong>${pt(r.t)} 매출 ${base}당 ${pretax(c) ? '세전' : '영업'}${ratio < 0 ? '손실' : '이익'}은 <b>${amt}</b>이에요.</strong><small>회사 전체 ${label(c,'margin')} 기준 · ${digits(ratio, 2)}%</small></div>${ib('sources', 'Info', '산출 근거')}</div>`;
}
function dataTable(c, list) {
  const all = [...compareFields, 'dps_adj'].filter((k) => list.some((r) => valid(value(r, k))));
  return `<section class="panel details"><div class="row"><h2>상세 재무제표${ib('sources', 'Info', '재무제표 기준')}</h2><small>단위 · ${c.market === 'US' ? '백만 달러' : '억 원'}${all.includes('dps_adj') ? (c.market === 'US' ? ', 달러' : ', 원') : ''}, %</small></div>
 <div class="scroll"><table><thead><tr><th>항목</th>${list.map((r) => '<th>' + pt(r.t) + filing(c,r.receipt,pt(r.t)) + (r.basis || r.partial ? '<small style="display:block">' + [r.basis, r.partial ? '기간 확인' : ''].filter(Boolean).join(' · ') + '</small>' : '') + '</th>').join('')}</tr></thead><tbody>
 ${all.map((k) => `<tr><th>${label(c,k)}</th>${list.map((r) => '<td>' + digits(value(r, k), k === 'dps_adj' ? 3 : 1) + '</td>').join('')}</tr>`).join('')}
 </tbody></table></div></section>`;
}
function trend(c, list) {
  const lines = state.keys.map((k) => ({
    name: label(c,k),
    color: colors[metrics.indexOf(k)],
    vals: list.map((r) => value(r, k)),
  }));
  const [u] = unit(
    c,
    lines.flatMap((x) => x.vals),
    state.keys[0],
  );
  return [
    `<section class="panel trend"><div class="row"><h2>실적 추이</h2><div class="rtools">${graphButtons()}${ib('picture', 'Download', '차트 이미지 저장')}</div></div>
 <div class="row legend"><div>${metrics
   .slice(0, 3)
   .map(
     (k, i) =>
       `<button aria-pressed="${state.keys.includes(k)}" data-do="legend:${k}">${dot(colors[i])}${label(c,k)}</button>`,
   )
   .join(
     '',
   )}${state.keys[0] === 'margin' ? dot(colors[3]) + label(c,'margin') : ''}</div><small>단위 · ${u}</small></div>
 ${chartBox()}</section>`,
    { c, times: list.map((r) => r.t), series: lines, kind: state.keys[0], line: state.line },
  ];
}
function graphButtons() {
  return segment(
    'graph',
    [
      ['bars', icon('ChartNoAxesColumn') + '<span class="sr">막대 그래프</span>'],
      ['line', icon('ChartLine') + '<span class="sr">선 그래프</span>'],
    ],
    state.line ? 'line' : 'bars',
  );
}
function chartBox() {
  return '<div class="plot" tabindex="0" role="group" aria-label="재무 그래프, 좌우 방향키로 기간별 값 확인. 아래 표에서 전체 수치 확인 가능"></div>';
}
let graph;
function attachChart(config) {
  graph = config;
  const box = $('.plot');
  observer = new ResizeObserver(() => plot(box, config));
  observer.observe(box);
}
function compareLink(c) {
  const history = state.view === 'history', board = state.view === 'board';
  const frequency = board ? (state.board === 'a' ? 'a' : 'q') : history ? state.histFreq : state.freq;
  return comparisonURL(c.id, peers(c)[0].id, {
    freq: frequency,
    keys: history ? [state.measure] : board ? ['rev'] : state.keys,
    line: history ? state.histLine : !board && state.line,
    through: board ? state.boardAt : '',
    range: state.view === 'income' ? state.range : 0,
  });
}
let early;
async function savedHistory(c) {
  if(!index.hosted || !c.a.length || c.market==='UL' || c.native) return;
  try {
    early ??= read('early');
    const rec=(await early)[c.id];
    if(rec) {
      c.early=rec;
      refreshHistory(c);
    }
  } catch { early=null; }
}
function refreshHistory(c) {
  if (active!==c || state.page!=='company' || state.view!=='history')return;
  const focused = document.activeElement;
  if ($('#chartView').open || focused?.tagName==='SELECT' || focused?.closest('.timeline') ||
      document.querySelector('.timeline details[open]'))return;
  const first=document.querySelector('.timeline .dual');
  if (!state.histAt && first?.dataset.stamp) state.histAt=first.dataset.stamp;
  draw();
}
function company(c) {
  const full = c[state.freq];
  if (!full.length) return;
  const end = full.findLastIndex((r) => ['rev', 'op', 'ni'].some((k) => valid(r[k])));
  const list = end < 0 ? full : full.slice(0, end + 1);
  const missing =
    end === full.length - 1
      ? ''
      : '<p class="notice">' +
        pt(full.at(-1).t) +
        ' 손익 수치 미확인' +
        (end >= 0 ? ' · ' + pt(list.at(-1).t) + '까지 표시' : '') +
        '</p>';
  const subset = list.slice(-state.range);
  const income = state.view === 'income';
  const [chart, config] = income
    ? trend(c, subset)
    : state.view === 'history'
      ? timeline(c, state, { segment, sel })
      : state.view === 'board'
        ? dashboard(c, state, { segment, side, source })
        : state.view === 'explore'
          ? explore(c, state, { sel, chartBox, graphButtons })
          : details(c, state, sel, segment, chartBox, graphButtons, button('sources', '기준과 출처', 'btn'));
  // Remember the default series before sync() checks whether its cursor belongs
  // to the selected measure. Explicit links can still await older filings.
  if (state.view === 'history' && !state.measure && config[0]) state.measure = config[0].items[0].key;
  const compare = document.querySelector('nav a[href^="#compare/"]');
  if (compare) compare.href = compareLink(c);
  const tabs = segment(
    'view',
    [
      ['board', '종합'],
      ['income', '손익'],
      ['balance', '재무상태'],
      ['cash', '현금흐름'],
      ['explore', '지표 모음'],
      ['history', '장기 추이'],
    ],
    state.view,
  );

  main.innerHTML = `<div class="titlebar"><div class="identity">${logo(c, 59)}<div><h1>${esc(c.n)}${ib('lookup', 'ChevronDown', '다른 기업 선택')}</h1><div class="caption">${caption(c)}${c.basis ? ' · ' + esc(c.basis.split(' · ')[0]) : ''}</div></div></div>
 <div class="actions">${star(c, true)}${button('vs', icon('ArrowLeftRight') + (state.view === 'board' && state.board === 'rolling' ? '분기 비교' : '기업 비교'), 'btn primary')}${ib('share', 'Share2', '공유하기')}</div></div>
 <div class="row tabs">${tabs}${button('glossary', icon('Info', 16) + '지표 설명', 'textbtn')}</div>
 ${unitReviewNote(c.id) ? '<p class="notice reviewNotice">' + esc(unitReviewNote(c.id)) + '</p>' : ''}
 ${c.native ? '<p class="notice">' + esc(c.native) + ' 공시를 원화로 환산한 자료입니다.</p>' : ''}
 ${
   income
     ? ` ${controls(list)}${missing}${subset.some((r, i) => i && !consecutive(subset[i - 1].t, r.t)) ? '<p class="notice">기록이 비어 있는 기간은 차트에서 제외했습니다.</p>' : ''}${summary(c, list)}
 <div class="grid">${chart}${side(c)}</div>
 ${story(c, list.at(-1))}
 ${dataTable(c, subset.slice().reverse())}`
     : chart
 }
 <section class="panel more"><div class="row"><h2>함께 살펴볼 기업</h2></div><div class="peers">${peers(c)
   .map(
     (x) =>
       `<a class="peer" href="${url(x.id)}">${logo(x)}<span><b>${esc(x.n)}</b><small>${esc(x.market === 'UL' ? x.l : x.code)}</small></span>${icon('ChevronRight')}</a>`,
   )
   .join('')}</div></section>
 <div class="foot"><span>돈굴돈굴 · ${c.market === 'US' ? 'SEC' : 'DART'} 실적 자료 · ${esc(c.updated)} 갱신</span>${button('sources', '기준과 출처 ' + icon('ExternalLink', 14))}</div>`;
  if (state.view === 'board' || state.view === 'history') {
    observer = observeBoard(c, config);
    if (state.view === 'history' && config[0]?.compareRows) {
      const first = config[0], item = first.items[0];
      const box = $('.timeline .dual');
      const records = first.data.map(r => ({t:r.t, amount:r[item.key], basis:r.basis, partial:r.partial}));
      const group = {c, name:c.n, color:item.color, records, independent:item.key==='cap'};
      if (box && first.data.length > 1) mountInterval(box.parentNode.querySelector('.timeStep'), first,
        [group], records.map(r=>r.t), item.kind, item.name, state.span, rememberSpan, () => paint(box,c,first));
    }
    if (state.view === 'history' && (!c.checked || Date.now() - c.checked > 600000) && !c.checking) {
      c.checking = true;
      if(!c.early) savedHistory(c);
      extend(c)
        .then((extra) => {
          Object.assign(c, extra, { checked: Date.now() });
          refreshHistory(c);
        })
        .catch(() => {
          c.archiveStatus = '저장 자료 표시';
        })
        .finally(() => {
          c.checking = false;
        });
    }
  } else if (config) attachChart(config);
  if (state.view === 'explore') filterTiles();
  if (state.view === 'board') {
    indexCharts(main);
    arrange(main, remembered('charts'), ids=>save('charts',ids),filterCharts);
    showPeers(c);
  }
}
let industryBook;
function showPeers(c) {
  const el=$('#peerPanel');
  if(!el || state.board==='rolling' || c.fy!==12 || c.market==='US')return;
  const r=c[state.board].find(x=>x.t===$('.headlines')?.dataset.stamp);
  if(!r || r.partial || !valid(value(r,'margin')))return;
  (async()=>{
    if(c.market==='KR') {
      if(!industryBook)industryBook=await read('industry');
      if(!el.isConnected)return;
    }
    const group=industry(c,industryBook);
    if(!group)return;
    if(rows.filter(r=>r.market===c.market && industry(r,industryBook)===group).length<4)return;
    await loadRanking(c.market);
    if(!el.isConnected)return;
    const entries=rankMarkets.get(c.market).get(r.t) || [];
    el.innerHTML=peerPanel(c,r,entries,byId,industryBook);
  })().catch(()=>{ /* optional data must never block the company view */ });
}
const picks = [
  'KR-005930',
  'KR-000660',
  'US-AAPL',
  'US-NVDA',
  'UL-00359386',
  'UL-01450239',
  'UL-01917211',
  'UL-00553399',
];
function peers(c) {
  const ids =
    c.market === 'UL'
      ? ['UL-00359386', 'UL-01450239', 'UL-01917211', 'UL-00411835', 'UL-00553399']
      : c.market === 'US'
        ? ['US-AAPL', 'US-MSFT', 'US-NVDA', 'US-GOOGL', 'US-META']
        : ['KR-000660', 'KR-005930', 'KR-005380', 'KR-035420', 'KR-000270'];
  return [
    ...new Set([
      ...(c.market==='KR' && industry(c,industryBook) ? rows.filter(r=>
        r.market==='KR' && industry(r,industryBook)===industry(c,industryBook)).map(r=>r.id) : []),
      ...(c.sector
        ? rows.filter((r) => r.market === c.market && r.sector === c.sector).map((r) => r.id)
        : []),
      ...ids,
    ]),
  ]
    .filter((id) => id !== c.id && byId[id])
    .slice(0, 4)
    .map((id) => byId[id]);
}
function lead(h, sub, action = '') {
  return `<div class="titlebar"><div><h1>${h}</h1><div class="caption">${sub}</div></div>${action}</div>`;
}
const keySelect = (keys = metrics, company) =>
  sel(
    'field',
    keys.map((k) => [k, label(company,k)]),
    state.keys[0],
    '재무 지표',
  );
function filingLink(company, row) {
  if (company.market === 'US' || !/^\d{14}$/.test(row?.receipt)) return '';
  const href = 'https://dart.fss.or.kr/dsaf001/main.do?rcpNo=' + row.receipt;
  return (
    '<a class="filing" target="_blank" rel="noopener noreferrer" href="' +
    href +
    '" aria-label="' +
    esc(company.n) +
    ' ' +
    pt(row.t) +
    ' 관련 공시 새 창">공시 ' +
    icon('ExternalLink', 14) +
    '</a>'
  );
}
function snapshotRows(companies, stamp, key, times) {
  if (!stamp) return '';
  const figures = groupFigures(companies, state.freq, stamp);
  if (!figures.length) return '';
  const bases = new Set(companies.map(c => c[state.freq].find(x => x.t === stamp && !x.partial)?.basis || ''));
  const comparable = companies.length > 2 && companies.every(c => c.fy && c.fy === companies[0].fy) && bases.size === 1;
  const rate = comparable && figures.find(f=>f.k==='margin');
  const note = rate ? '<div class="selectionMean">'+pt(stamp)+' · 선택한 '+companies.length+'곳 '+label(companies[0],'margin')+' 단순평균 ('+esc([...bases][0] || '연결·별도 미확인')+') <b>'+
    digits(rate.values.reduce((s,v)=>s+v,0)/companies.length)+'%</b></div>' : '';
  const head = companies
    .map((c, i) => {
      const r = c[state.freq].find((x) => x.t === stamp);
      return (
        '<b>' +
        dot(colors[i]) +
        esc(c.n) +
        (r.basis ? '<small class="periodBasis">' + esc(r.basis) + '</small>' : '') +
        filingLink(c, r) +
        '</b>'
      );
    })
    .join('');
  return (
    '<section class="panel factsCompare"><div class="row"><h2>한눈에 비교</h2>' +
    sel(
      'inspect',
      [...times].reverse().map((t) => [t, pt(t)]),
      stamp,
      '비교표 기간',
    ) +
    '</div>'+note+'<small>지표를 누르면 차트가 바뀝니다.' +
    (companies.length>2?' 좁은 화면에서는 표를 좌우로 밀어 보세요.':'')+'</small>' +
    '<div class="factViewport"><div class="factTable" style="--count:' + companies.length + '"><div class="factLabels"><span>공시 지표</span>' +
    head +
    '</div>' +
    figures
      .map(
        ({ k, values }) =>
          '<button type="button" data-do="fact:' +
          k +
          '" aria-pressed="' +
          (key === k && !state.growth) +
          '"><span>' +
          label(companies[0], k) +
          '</span>' +
          companies
            .map(
              (c, i) => '<b><span class="sr">' + esc(c.n) + ' </span>' + esc(money(c, values[i], k)) + '</b>',
            )
            .join('') +
          '</button>',
      )
      .join('') +
    '</div></div></section>'
  );
}
// Company-wide labels can span both bases. Check just the periods visible in the chart.
function comparisonBasis(companies, freq, times) {
  const rows = companies.map(c => new Map(c[freq].filter(r => !r.partial).map(r => [r.t, r.basis])));
  const mixed = [], unknown = [], changed = [];
  let prior = '';
  for (const t of times) {
    const bases = new Set(rows.map(m => m.get(t) || ''));
    const missing = bases.delete('');
    if (missing) unknown.push(t);
    if (bases.size > 1) mixed.push(t);
    const shared = bases.size === 1 && !missing ? [...bases][0] : '';
    if (shared && prior && shared !== prior) changed.push(t);
    prior = shared;
  }
  const periods = list => list.length <= 2 ? list.map(pt).join('·') : pt(list[0]) + ' 등 ' + list.length + '개 기간';
  const notes = [];
  if (mixed.length) notes.push(periods(mixed) + '에 기업별 연결·별도 기준이 다릅니다.');
  if (changed.length) notes.push(periods(changed) + '에 이전 표시 기간과 회계 기준이 달라졌습니다.');
  if (unknown.length) notes.push((unknown.length === times.length ? '표시한 모든 기간' : periods(unknown)) + '에 연결·별도 기준이 확인되지 않은 기업이 있습니다.');
  return notes.length ? '<p class="notice basisNotice">' + icon('Info', 16) + esc(notes.join(' ')) + '</p>' : '';
}
function periodPanel(companies, freq, key, series, stamp) {
  const {times, indexed, lines} = series;
  const index = times.indexOf(stamp);
  const detail = indexed ? label(companies[0], key) : freq === 'q' ? '전년 동기 대비' : '전년 대비';
  const metric = indexed ? '첫 기간 대비' : label(companies[0], key);
  const items = periodValues(companies, freq, key, series, stamp).map((item, i) => {
    const {amount, detail, tone, zero, offset} = item;
    return `<div class="periodLine" style="--tint:${lines[i].color}">
      <span class="periodName">${dot(lines[i].color)}<span>${esc(companies[i].n)}</span></span>
      <span class="periodTrack" aria-hidden="true" style="--zero:${zero}%">
        <i class="periodBar" style="left:${Math.max(0, zero+Math.min(offset,0))}%;width:${Math.abs(offset)}%"></i>
      </span>
      <b class="periodValue">${esc(amount)}</b><span class="delta ${tone}">${esc(detail)}</span>
    </div>`;
  }).join('');
  return `<div class="periodReadout" data-at="${stamp}" role="group" aria-label="선택한 기간의 기업별 수치">
    <div class="periodNav">
      <button type="button" data-do="periodStep:-1" aria-label="이전 공통 기간" ${index===0?'disabled':''}>${icon('ChevronLeft')}</button>
      <strong aria-live="polite" aria-atomic="true">${pt(stamp)}</strong>
      <button type="button" data-do="periodStep:1" aria-label="다음 공통 기간" ${index===times.length-1?'disabled':''}>${icon('ChevronRight')}</button>
    </div>
    <div class="periodCaptions"><span>기업</span><span>${metric}</span><span>${detail}</span></div>
    ${items}</div>`;
}

function selectPeriod(t) {
  if (state.page !== 'compare' || !graph?.onSelect || !graph.times.includes(t)) return;
  graph.onSelect(t);
  plot($('.plot'), graph);
}

function pair(a, b) {
  const h = lead(
    '기업 비교',
    '같은 기간의 공시 수치를 나란히 살펴보세요.',
    ib('share', 'Share2', '비교 공유'),
  );
  const companies = [a, b, ...others];
  if (!compatibleKey(companies, state.keys[0])) state.keys = ['rev'];
  const heads = companies
    .map(
      (c, i) => {
        const card=`<button data-do="swap:${i}" class="panel pair" style="--tint:${colors[i]}">${logo(c, 46)}<span><strong>${esc(c.n)}</strong><small>${caption(c)}${c.basis ? ' · ' + esc(c.basis.split(' · ')[0]) : ''}</small></span>${icon('ChevronsUpDown')}</button>`;
        if (companies.length===2) return card;
        return '<div class="companySlot">'+card+button('removeCompany:'+i,'×','removePeer',c.n+' 비교에서 빼기')+'</div>';
      }
    )
    .join('');
  const k = state.keys[0],
    sameCurrency = companies.every(c => (a.market === 'US') === (c.market === 'US'));
  const quarterly = state.freq === 'q';
  const series = groupSeries(
    companies,
    k,
    state.freq,
    state.range,
    state.growth,
    state.through,
  );
  const { allowed, indexed, times, lines, gap, missingEnd } = series;
  if (!allowed) state.growth = false;
  const summary = times.at(-1);
  if (state.inspect && !times.includes(state.inspect)) state.inspect = '';
  const focus = state.inspect || summary;
  const quick = metrics.filter((key) => compatibleKey(companies,key) &&
    companies.every((c) => c[state.freq].some((r) => r.t === summary && valid(value(r, key)))),
  );
  const cutoff = state.through
    ? '<div class="cutoff row"><small>' +
      pt(state.through) +
      '까지 · 선택 기간</small>' +
      button('clearCutoff', '최신 기간 보기', 'textbtn') +
      '</div>'
    : '';
  const kind = indexed ? 'growth' : k;
  const unitOK = sameCurrency || ['margin', 'debtRatio', 'growth'].includes(kind);
  const freq =
    companies.every(c => c.a.length && c.q.length)
      ? segment(
          'freq',
          [
            ['a', '연간'],
            ['q', '분기'],
          ],
          state.freq,
        )
      : '';
  const ranges = quarterly
    ? [
        [4, '4분기'],
        [8, '8분기'],
        [12, '12분기'],
      ]
    : [
        [3, '3년'],
        [5, '5년'],
        [10, '10년'],
      ];
  const filters = `<div class="row pairTools">${freq}${sel('range', [...ranges, [0, '전체']], state.range, '비교 기간')}${keySelect((quarterly ? metrics : compareFields).filter(k=>compatibleKey(companies,k)), a)}${
      allowed
        ? segment(
            'growth',
            [
              ['off', '원래 값'],
              ['on', '첫 기간 대비'],
            ],
            indexed ? 'on' : 'off',
          )
        : ''
    }${button('glossary', icon('Info', 16) + '지표 설명', 'textbtn')}</div>`;
  const warnings = [];
  if (!quarterly) for (const c of companies) {
    const note = unitReviewNote(c.id);
    if (note) warnings.push(esc(c.n + ' · ' + note));
  }
  if (state.unavailableFreq)
    warnings.push(state.unavailableFreq === 'q'
      ? '한 기업에 분기 자료가 없어 공통 연간 실적을 표시합니다.'
      : '한 기업에 연간 자료가 없어 공통 분기 실적을 표시합니다.');
  if (!a.fy || companies.some(c => c.fy !== a.fy))
    warnings.push('결산월이 다르거나 미확인입니다. 같은 회계연도라도 실제 기간이 다를 수 있습니다.');
  if (!comparableProfit(companies)) warnings.push('영업이익과 세전이익은 기준이 달라 이익과 이익률 비교에서 제외했어요.');
  if (!unitOK) warnings.push('원화와 달러는 합쳐서 그리지 않습니다.');
  if (missingEnd && times.length)
    warnings.push('선택한 시점에 기업 간 공통 기록이 없어 ' + pt(summary) + '까지 표시합니다.');
  if (gap) warnings.push('기업 간 공통 기록이 없는 기간은 비교에서 제외했습니다.');
  if (!times.length) warnings.push('모든 기업에서 같은 기간의 지표를 확인할 수 없습니다.');
  if (indexed)
    warnings.push(
      pt(times[0]) + ' 값을 0%로 두고 각 기업의 변화율을 계산했습니다. 환율 변동은 반영하지 않습니다.',
    );
  const visible = unitOK && times.length;
  main.innerHTML =
    h +
    '<div class="compare' + (companies.length>2?' compareMany':'') + '">' +
    heads +
    '</div><div class="compareEdit">' +
    (companies.length < 5 ? button('swap:add', '+ 기업 추가', 'btn') : '') +
    '<small>' + companies.length + ' / 5곳</small>' +

    cutoff +
    '</div>' +
    filters +
    (visible ? comparisonBasis(companies, state.freq, times) : '') +
    warnings.map((t) => '<p class="notice">' + icon('Info', 16) + t + '</p>').join('') +
    `<section class="panel trend"><div class="row"><h2>${quarterly ? '분기' : '연간'} ${label(a,k)}${indexed ? ' 변화율' : ''}</h2><div class="rtools">${visible ? graphButtons() : ''}</div></div>
 ${
   visible
     ? `<div class="row legend"><div>${lines.map((s) => '<span>'+ dot(s.color) + esc(s.name) + '</span>').join(' ')}</div><small>단위 · ${
         unit(
           a,
           lines.flatMap((s) => s.vals),
           kind,
         )[0]
       }</small></div>${chartBox()}<div id="periodSummary">${periodPanel(companies, state.freq, k, series, focus)}</div>`
     : '<div class="blank">' +
       (!unitOK && quick.includes('margin')
         ? button('metric:margin', label(a,'margin') + ' 보기', 'btn')
         : k !== 'rev' && groupSeries(companies, 'rev', state.freq, 0, false, state.through).times.length
           ? button('metric:rev', '매출액 보기', 'btn')
           : button('swap:1', '다른 기업 선택', 'btn')) +
       '</div>'
 }</section>
 <div id="compareFacts">${snapshotRows(companies, focus, k, times)}</div>
 <section class="panel details"><h2>${label(a,k)}${indexed ? ' 변화율' : ''} 비교</h2><div class="scroll"><table><thead><tr><th>기간</th>${companies.map((c) => '<th>' + esc(c.n) + '</th>').join('')}</tr></thead><tbody>
 ${times
   .slice()
   .reverse()
   .map(
     (t, j) =>
       '<tr data-comp-period="' +
       t +
       '"' +
       (t === focus ? ' class="currentPoint"' : '') +
       '><th scope="row">' +
       (visible ? `<button type="button" data-do="period:${t}" aria-label="${pt(t)} 차트에서 보기" aria-pressed="${t===focus}">${pt(t)}</button>` : pt(t)) +
       '</th>' +
       companies.map((c, i) => '<td>' + money(c, lines[i].vals.at(-j - 1), kind) + '</td>').join('') +
       '</tr>',
   )
   .join('')}</tbody></table></div></section>`;
  if (visible) {
    attachChart({
      c: a,
      companyLabel: companies.map(c=>c.n).join(' · '),
      times,
      series: lines,
      kind,
      line: state.line,
      selected: focus,
      onSelect(t) {
        if (state.page !== 'compare' || !times.includes(t)) return;
        state.inspect = t;
        graph.selected = t;
        const scroll = $('.factViewport')?.scrollLeft || 0;
        $('#periodSummary').innerHTML = periodPanel(companies, state.freq, k, series, t);
        $('#compareFacts').innerHTML = snapshotRows(companies, t, k, times);
        if (scroll && $('.factViewport')) $('.factViewport').scrollLeft = scroll;
        for (const tr of document.querySelectorAll('[data-comp-period]')) {
          const current = tr.dataset.compPeriod === t;
          tr.classList.toggle('currentPoint', current);
          tr.querySelector('button')?.setAttribute('aria-pressed', String(current));
        }
        sync();
      },
    });
    const groups = companies.map((c,i) => {
      const data = new Map(c[state.freq].filter(r=>!r.partial).map(r=>[r.t,r]));
      const records = times.map(t => ({t, amount:value(data.get(t), k), basis:data.get(t)?.basis}));
      return {c, name:c.n, color:lines[i].color, records};
    });
    const plotBox = $('.plot'), current = graph;
    mountInterval($('#periodSummary'), current, groups, times,
      ['margin','debtRatio'].includes(k) ? '%' : 'money', label(a,k), state.span, rememberSpan,
      () => plot(plotBox,current));
    $('.plot').setAttribute(
      'aria-label',
      '기업 비교 그래프. 좌우 방향키로 이동하고 Enter를 누르면 아래 비교표의 기간이 바뀝니다.',
    );
  }
}
function pickBar() {
  if (!state.picking) return '';
  const chosen = state.picks
    .map((id) => button('pick:' + id, esc(byId[id].n) + ' ×', 'pickChip', byId[id].n + ' 선택 해제'))
    .join('');
  return (
    '<div class="pickTray" role="region" aria-label="비교할 기업 선택"><div class="pickChips" aria-live="polite">' +
    chosen +
    (state.picks.length < 2
      ? '<small>' + (state.picks.length ? '한 곳 더 선택' : '2~5곳 선택') + '</small>'
      : '') +
    '</div><button class="btn primary" data-do="openPair" ' +
    (state.picks.length >= 2 ? '' : 'disabled') +
    '>비교하기</button></div>'
  );
}
function compareModeButton() {
  return button('picking', state.picking ? '선택 취소' : icon('Scale', 17) + '기업 비교하기', 'btn pickToggle');
}
function item(c, body = '', action = '', suffix = '', hint = '') {
  const dest =
    state.page === 'rank'
      ? url(c.id) +
        '?' +
        new URLSearchParams({
          view: 'history',
          measure: state.keys[0],
          hf: state.freq,
          freq: state.freq,
          period: state.year,
        })
      : url(c.id);
  const pick = !action && state.picking;
  const checked = pick && state.picks.includes(c.id);
  if (pick) action = 'pick:' + c.id;
  const attrs = action ? 'data-do="' + action + '"' : 'href="' + esc(dest) + '"',
    tag = action ? 'button' : 'a';
  return `<div class="listing">${body}<${tag} ${attrs} class="choice" ${pick ? 'aria-pressed="' + checked + '"' : ''}>${logo(c)}<span><b>${esc(c.n)}</b><small>${caption(c)}</small>${hint}</span>${suffix}</${tag}>${pick ? '<span class="pickCheck" aria-hidden="true">' + (checked ? '✓' : '') + '</span>' : star(c)}</div>`;
}
// Keep the selected market in memory. Each search reads just two periods.
const rankMarkets = new Map();
let reviewCompanies = [];
async function loadRanking(market) {
  if (rankMarkets.has(market)) return;
  const data = await read('rank/' + index.rank, market);
  const years = new Map();
  for (const [id, t, rev, op, ni, basis] of data) {
    if (byId[id]?.market !== market || byId[id].fy !== 12) continue;
    if (annualUnitPending(id, t)) continue;
    if (!years.has(t)) years.set(t, []);
    // Pretax figures remain available on the company page but never enter operating screens.
    years.get(t).push({ id, rev, op: pretax(byId[id]) ? null : op, ni, basis });
  }
  if (!years.size) throw Error('기업별 실적 자료 없음');
  rankMarkets.set(market, years);
}
// Keep the reporting period separate from the annual index comparison.
// Replace the current entry so changing a selector never fills the Back stack.
function rankPeriods() {
  const [path, opts] = location.hash.split('?');
  if (path !== '#rank' || state.page !== 'rank') return;
  const q = new URLSearchParams(opts);
  if (q.has('freq')) q.set('freq', state.freq);
  if (q.has('year')) q.set('year', state.year);
  if (state.indexYear) q.set('indexYear', state.indexYear);
  else q.delete('indexYear');
  const next = q.size ? path + '?' + q : path;
  if (next !== location.hash) history.replaceState(history.state, '', next);
}
function ranking() {
  const previous = $('#marketBook');
  const ticket = request;
  const periods = rankMarkets.get(state.market);
  const quarters = [...periods.keys()].some((t) => t.includes('Q'));
  if (!quarters) state.freq = 'a';
  const years = [...periods.keys()]
    .filter((t) => t.includes('Q') === (state.freq === 'q'))
    .sort()
    .reverse();
  if (!years.includes(state.year)) state.year = years[0] || '';
  main.innerHTML =
    lead('실적 랭킹', '12월 결산 기업 · ' + esc(index.asof) + ' 집계', compareModeButton()) +
    '<details class="panel marketBook" id="marketBook"><summary>시장 지수 연간 수익률</summary><div></div></details>' +
    `<section class="panel directory rankings">
    <div class="row filters">${segment('market', Object.entries(kinds), state.market)}${
      quarters
        ? segment(
            'freq',
            [
              ['a', '연간'],
              ['q', '분기'],
            ],
            state.freq,
          )
        : ''
    }</div>
    <div class="rankInputs"><label class="rankFind">${icon('Search', 16)}<input type="search" id="rankFind" aria-label="현재 랭킹에서 기업 검색" placeholder="기업명 · 종목코드" value="${esc(state.search)}" maxlength="64"></label>
     ${sel(
       'year',
       years.map((t) => [t, pt(t)]),
       state.year,
       '결산 기간',
     )}${keySelect()}</div>
     <div class="rankChoices">${segment(
       'sort',
       [
         ['high', '높은 순'],
         ['low', '낮은 순'],
         ['yoy', '증가율 순'],
       ],
       state.sort,
     )}
     <button class="btn" data-do="favorites" aria-pressed="${state.onlyStars}">${icon('Star', 15)}관심만</button></div>
    ${screenControls(state.tests, state.freq)}
    <div id="rankPicker"></div><div id="rankRows"></div></section>`;
  rankPeriods();
  const box = $('#marketBook');
  if (previous?.dataset.ticket === String(ticket)) {
    // Reuse the chart, including an in-flight request, when only filters change.
    box.replaceWith(previous);
  } else {
    box.dataset.ticket = String(ticket);
    mountMarket(box, state.indexYear, year => {
      if (ticket !== request || !box.isConnected) return;
      state.indexYear = year;
      rankPeriods();
    });
  }
  rankRows();
}
function rankRows() {
  $('#rankPicker').innerHTML = pickBar();
  const key = state.keys[0],
    t = state.year,
    prior = String(+t.slice(0, 4) - 1) + t.slice(4),
    isMargin = key === 'margin';
  const periods = rankMarkets.get(state.market);
  const oldRows = new Map((periods.get(prior) || []).map(r => [r.id, r]));
  const list = [];
  for (const r of periods.get(t) || []) {
    const c = byId[r.id],
      x = value(r, key),
      priorRow = oldRows.get(r.id),
      old = priorRow && { x: value(priorRow, key), basis: priorRow.basis };
    if (!valid(x)) continue;
    list.push({
      c,
      x,
      match: matchesCriteria(state.tests, r, priorRow),
      changed: basisChanged(r.basis, old?.basis),
      yoy: rankGrowth({ x, basis: r.basis }, old, isMargin),
    });
  }
  const sorted = list
    .filter((r) => state.sort !== 'yoy' || valid(r.yoy))
    .sort((a, b) => (state.sort === 'yoy' ? b.yoy - a.yoy : state.sort === 'low' ? a.x - b.x : b.x - a.x));
  const ids = state.search
    ? new Set(
        find(
          sorted.map((r) => r.c),
          state.search,
        ).map((r) => r.id),
      )
    : null;
  const filtered = sorted
    .map((r, i) => ({ ...r, rank: i + 1 }))
    .filter((r) => r.match && (!state.onlyStars || fav.has(r.c.id)) && (!ids || ids.has(r.c.id)));
  const isGrowth = state.sort === 'yoy';
  const excluded = state.search ? find(reviewCompanies.filter(c => c.market === state.market &&
    (annualUnitPending(c.id, t) || (isGrowth && annualUnitPending(c.id, prior)))), state.search) : [];
  const scaleMax = Math.max(0, ...sorted.map((r) => Math.abs(isGrowth ? r.yoy : r.x))) || 1;
  const body = filtered
    .slice(0, state.limit)
    .map(({ c, x, yoy, rank, changed }) => {
      const bar = isGrowth ? yoy : x;
      const trend = annualUnitPending(c.id, prior) ? '전년 단위 확인 중' : changed
        ? '기준 변경'
        : !valid(yoy)
          ? '—'
          : (yoy > 0 ? '+' : '') + digits(yoy, 1) + (isMargin ? '%p' : '%');
      return item(
        c,
        '<span class="no">' + rank + '</span>',
        '',
        `<span class="rankVal"><strong>${esc(money(c, x, key))}</strong><small class="${yoy > 0 ? 'upText' : yoy < 0 ? 'downText' : ''}">${trend}</small><i style="--amount:${(100 * Math.abs(bar)) / scaleMax}%" class="${bar < 0 ? 'loss' : ''}"></i></span>`,
      );
    })
    .join('');
  $('#rankRows').innerHTML =
    `<div class="row statsHead"><span aria-live="polite">${filtered.length === sorted.length ? num(sorted.length) + '곳 기준' : num(sorted.length) + '곳 중 ' + num(filtered.length) + '곳'}</span><span>${fields[key]} · ${state.freq === 'a' ? '전년' : '전년 동기'}</span></div>
  ${excluded.map(c => '<p class="notice reviewNotice">' + esc(c.n + ' · ' + unitReviewNote(c.id)) + '</p>').join('')}
  ${body || '<div class="blank">조건에 맞는 기업이 없습니다.' + (isGrowth ? ' 기준 변경 또는 전년 자료 부족 시 증가율 순위에서 빠집니다.' : '') + '<br>' + button('clearRank', '검색과 필터 초기화', 'btn') + '</div>'}
  ${state.limit < filtered.length ? button('more', '더 보기', 'btn moreBtn') : ''}
  <p class="notice">${state.market === 'US' ? '세전이익 공시 기업은 영업이익·영업이익률 순위에서 제외합니다. ' : ''}12월 결산, 매출이 양수인 기업 중 확인된 자료만 집계합니다. 과거에는 일부 기업만 포함됩니다. 막대는 ${isGrowth ? (isMargin ? '이익률 변동 폭' : '증가율의 절댓값') : '표시 금액 또는 비율의 절댓값'}을 비교합니다. 연결·별도 기준이 바뀐 경우 증가율에서 제외합니다. 기준 미확인 자료가 포함될 수 있습니다.</p>`;
}
let account;
async function preferences() {
  if (!index.hosted) return;
  try {
    const r = await fetch('./account', { cache: 'no-store' });
    if (!r.ok) throw Error();
    account = await r.json();
  } catch {
    account = { available: false };
  }
  if (state?.page === 'saved') saved();
}
function userPanel() {
  if (!index.hosted) return '';
  if (!account) return '<p class="notice">기기 간 저장 상태를 확인하고 있어요.</p>';
  const msg = account.signed
    ? `<p>계정에 저장한 기업 ${account.stars.length}곳 · 선택한 기업 코드만 보관합니다.</p>
 <div class="accountTools">${button('cloud', '이 목록으로 계정에 저장', 'btn')}${account.stars.length ? button('restore', '이 기기에 합치기', 'btn') + button('forget', '계정 목록 삭제', 'textbtn') : ''}<a target="_top" class="textbtn" href="/signout-with-chatgpt">로그아웃</a></div>`
    : account.available
      ? '<p>이 기기에서만 보관 중입니다. 다른 기기에서도 보려면 로그인 후 목록을 저장하세요.</p><a class="btn" href="/signin-with-chatgpt" target="_top" id="signIn">ChatGPT로 로그인</a>'
      : '<p>지금은 기기 저장만 사용할 수 있습니다.</p>';
  return '<section class="panel more"><h2>기기 간 관심 목록</h2>' + msg + '</section>';
}
async function writeStars(erase) {
  if (!account?.signed) return;
  const stars = erase ? [] : [...fav].filter((id) => byId[id]);
  if (stars.length > 300) return toast('계정에는 최대 300곳을 저장할 수 있어요.');
  if (
    (erase || account.stars.length) &&
    !confirm(
      erase
        ? '계정 목록만 삭제할까요? 기기 목록은 유지됩니다.'
        : '계정 목록을 이 기기의 관심 목록으로 바꿀까요?',
    )
  )
    return;
  try {
    const r = await fetch('./account', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ stars, etag: account.etag }),
    });
    if (r.status === 409) {
      await preferences();
      return toast('다른 기기에서 변경했습니다. 목록을 다시 확인하세요.');
    }
    if (!r.ok || !(await r.json()).etag) throw Error();
    await preferences();
    toast(erase ? '계정 목록을 삭제했어요.' : '계정에 저장했어요.');
  } catch {
    toast('계정에 저장하지 못했어요. 기기 목록은 유지됩니다.');
  }
}
function saved() {
  const saved = [...fav].map((id) => byId[id]).filter(Boolean);
  main.innerHTML =
    lead(
      '관심 기업',
      '이 브라우저에 저장한 기업 ' + saved.length + '곳',
      button('lookup', icon('Plus') + '기업 찾기', 'btn primary'),
    ) +
    (saved.length >= 2 ? '<div class="savedPick">' + compareModeButton() + '</div>' + pickBar() : '') +
    '<section class="panel directory">' +
    (saved.map((c) => item(c)).join('') ||
      `<div class="blank">${icon('Star', 34)}<h2>관심 기업을 모아 보세요</h2><p>기업 이름 옆 별표를 누르면 여기에 저장됩니다.</p>${button('lookup', '기업 검색', 'btn')}</div>`) +
    '</section>' +
    userPanel();
  if ($('#signIn'))
    $('#signIn').onclick = () => {
      try {
        sessionStorage.setItem('returnSaved', '1');
      } catch {}
    };
}
function draw() {
  observer?.disconnect();
  graph = null;
  if (state.page === 'company') company(active);
  else if (state.page === 'compare') pair(active, second);
  else if (state.page === 'saved') {
    saved();
    if (index.hosted && !account) preferences();
  } else ranking();
  if (state.page === 'company' || state.page === 'compare')
    enableZoom(main, active, observer, graph, state.page === 'compare' ? second : null);
}
function rememberSpan(token) {
  state.span = token;
  sync();
}
function sync() {
  const s = state;
  const q = new URLSearchParams({
    view: s.view,
    indicator: s.indicator,
    board: s.board,
    at: s.at,
    ratio: s.ratio ? 1 : 0,
    growth: s.growth ? 1 : 0,
    freq: s.freq,
    range: s.range,
    keys: s.keys.join(','),
    line: s.line ? 1 : 0,
  });
  if (s.page === 'company' && s.view === 'board' && s.boardAt) q.set('boardAt', s.boardAt);
  if (s.view === 'history') {
    const chosen = document.querySelector('.timeline .dual');
    if (
      chosen?.dataset.stamp &&
      chosen.closest('article')?.dataset.key === s.measure &&
      document.querySelector('.timeline')?.dataset.freq === s.histFreq
    )
      s.histAt = chosen.dataset.stamp;
    if (s.histAt) q.set('period', s.histAt);
    q.set('hf', s.histFreq);
    q.set('hy', s.histYears);
    q.set('hl', s.histLine ? '1' : '0');
    q.set('measure', s.measure);
  }
  if (s.span && (s.page === 'compare' || (s.page === 'company' && s.view === 'history'))) q.set('span',s.span);
  if (s.page === 'compare' && s.inspect) q.set('inspect', s.inspect);
  if (s.page === 'compare' && s.through) q.set('through', s.through);
  if (s.page === 'rank') {
    q.set('market', s.market);
    q.set('sort', s.sort);
    if (s.tests.length) q.set('tests', s.tests.join(','));
    if (s.onlyStars) q.set('favorites', '1');
    q.set('year', s.year);
    if (s.indexYear) q.set('indexYear', s.indexYear);
  }
  const route =
    s.page === 'company' ? url(active.id) : s.page === 'compare' ? [url(active.id, second.id), ...s.more].join('/') : '#' + s.page;
  history.replaceState(null, '', route + '?' + q);
}
function update() {
  const term = state.view === 'board' ? $('#findChart')?.value : '';
  sync();
  draw();
  if (term && $('#findChart')) {
    $('#findChart').value = term;
    filterCharts();
  }
}
function loading() {
  main.setAttribute('aria-busy', 'true');
  if (!main.querySelector('[data-loading]'))
    main.insertAdjacentHTML(
      'afterbegin',
      '<p class="loading" data-loading role="status" aria-live="polite">자료를 불러오는 중이에요.</p>',
    );
}
function clearLoading() {
  main.removeAttribute('aria-busy');
  main.querySelector('[data-loading]')?.remove();
}
async function navigate() {
  const ticket = ++request;
  clearTimeout(timer);
  $('#toast').hidden = true;
  modal.close();
  if ($('#chartView').open) $('#chartView').close();
  observer?.disconnect();
  const [path, opts] = location.hash.slice(1).split('?'),
    [route, id, id2, ...extra] = path.split('/');
  const params = new URLSearchParams(opts);
  const page = groups.some((g) => g[0] === route) ? route : 'company';
  if (
    ((page === 'company' || page === 'compare') && id && !byId[id]) ||
    (page === 'compare' && ((id2 && !byId[id2]) || extra.length>3 || extra.some(k=>!byId[k]) || (extra.length && new Set([id,id2,...extra]).size !== extra.length+2)))
  ) {
    main.innerHTML =
      '<div class="blank">이 링크의 기업을 찾을 수 없어요.<a class="btn" href="#company/' +
      home +
      '">기업 분석으로 돌아가기</a></div>';
    return;
  }
  const target = byId[id] || byId[home],
    versus = byId[id2] && id2 !== id ? byId[id2] : peers(target)[0];
  let keys = (page === 'compare' ? compareFields : metrics).filter((k) =>
    params.get('keys')?.split(',').includes(k),
  );
  if (page === 'company') {
    if (!keys.length || (keys.length > 1 && keys.includes('margin'))) keys = metrics.slice(0, 3);
  } else keys = [keys[0] || 'rev'];
  const s = {
    page,
    more: page === 'compare' ? extra : [],
    picking: false,
    picks: [],
    inspect:
      page === 'compare' && /^\d{4}(Q[1-4])?$/.test(params.get('inspect') || '') ? params.get('inspect') : '',
    through:
      page === 'compare' &&
      (params.get('freq') === 'q' ? /^\d{4}Q[1-4]$/ : /^\d{4}$/).test(params.get('through') || '')
        ? params.get('through')
        : '',
    span: /^\d{4}(?:Q[1-4])?_\d{4}(?:Q[1-4])?$/.test(params.get('span') || '') ? params.get('span') : '',
    histAt: /^\d{4}(Q[1-4])?$/.test(params.get('period')) ? params.get('period') : '',
    histFreq: params.get('hf') === 'q' ? 'q' : 'a',
    histYears: ['3', '5', '10', '20', '30'].includes(params.get('hy')) ? params.get('hy') : '0',
    histLine: params.get('hl') === '1',
    measure: (params.get('measure') || '').slice(0, 95),
    indicator: /^[a-zA-Z_]+-[a-z]+$/.test(params.get('indicator')) ? params.get('indicator') : '',
    section: 'all',
    boardAt: /^\d{4}(Q[1-4])?$/.test(params.get('boardAt') || '') ? params.get('boardAt') : '',
    tests: Object.keys(criteria).filter(key => (params.get('tests') || '').split(',').includes(key)),
    board: ['a', 'q', 'rolling'].includes(params.get('board')) ? params.get('board') : 'a',
    view: ['income', 'cash', 'balance', 'explore', 'board', 'history'].includes(params.get('view'))
      ? params.get('view')
      : 'board',
    at: /^\d{4}[123Y]?$/.test(params.get('at')) ? params.get('at') : '',
    ratio: params.get('ratio') === '1',
    growth: params.get('growth') === '1',
    keys,
    line: params.get('line') === '1',
    freq: params.get('freq') === 'q' ? 'q' : 'a',
    range: Number(params.get('range') ?? 0),
    market: Object.hasOwn(kinds, params.get('market')) ? params.get('market') : 'KR',
    year: params.get('year') || String(new Date().getFullYear() - 1),
    indexYear: page === 'rank' && /^(19|20)\d{2}$/.test(params.get('indexYear')) ? params.get('indexYear') : '',
    sort: ['low', 'yoy'].includes(params.get('sort')) ? params.get('sort') : 'high',
    search: page === 'rank' ? history.state?.filter || '' : '',
    onlyStars: params.get('favorites') === '1',
    limit: page === 'rank' ? history.state?.rows || 30 : 30,
  };
  const current = page === 'company' || page === 'compare' ? target : byId[recents[0]] || byId[home];
  $('nav').innerHTML = groups
    .map(
      ([key, name, ic]) =>
        `<a ${key === page ? 'aria-current="page"' : ''} href="${key === 'company' ? url(current.id) : key === 'compare' ? url(current.id, peers(current)[0].id) : '#' + key}">${icon(ic)}${name}</a>`,
    )
    .join('');
  try {
    loading();
    // Directories use the index, never the default company's report.
    const needsReport = page === 'company' || page === 'compare';
    const [first, other, ...loaded] = await Promise.all([
      needsReport ? load(target) : null,
      page === 'compare' ? load(versus) : null,
      ...s.more.map(id => load(byId[id])),
    ]);
    if (page === 'rank') await loadRanking(s.market);
    if (ticket !== request) return;
    state = s;
    active = first;
    second = other;
    others = loaded;
    const requestedFreq = s.freq;
    if (needsReport && !active[s.freq].length) s.freq = active.a.length ? 'a' : 'q';
    if (page === 'compare') {
      const all = [active,other,...others];
      if (!all.every(c=>c[s.freq].length) && all.every(c=>c.a.length)) s.freq = 'a';
      if (!all.every(c=>c[s.freq].length) && all.every(c=>c.q.length)) s.freq = 'q';
      if (requestedFreq !== s.freq && all.every(c=>c[s.freq].length))
        s.unavailableFreq = requestedFreq;
      if (s.through && (s.freq === 'q') !== s.through.includes('Q')) s.through = '';
      if (s.freq === 'q' && !metrics.includes(s.keys[0])) s.keys = ['rev'];
      if (!(s.freq === 'q' ? [4, 8, 12] : [3, 5, 10]).includes(s.range)) s.range = 0;
    } else if (
      !(s.freq === 'q' ? [4, 8, 12] : [3, 5, 7, 10]).includes(s.range) ||
      !needsReport || s.range >= active[s.freq].length
    )
      s.range = 0;
    if (page === 'company') {
      if (path) {
        recents = [first.id, ...recents.filter((k) => k !== first.id)].slice(0, 6);
        save('recent', recents);
      }
      document.title = first.n + ' 기업 분석 · 돈굴돈굴';
    } else document.title = groups.find((g) => g[0] === page)[1] + ' · 돈굴돈굴';
    draw();
    window.scrollTo(0, page === 'rank' ? history.state?.top || 0 : 0);
    if (page === 'company' && s.view === 'board' && params.get('focus') === 'business') {
      const business = document.querySelector('[data-section="business"]');
      if (business) {
        await document.fonts.ready;
        if (ticket === request && business.isConnected)
          business.scrollIntoView({ block: 'start', behavior: 'instant' });
      }
    }
  } catch (e) {
    if (ticket === request) failure(e);
  } finally {
    if (ticket === request) clearLoading();
  }
}
function dialog(title, body) {
  if (!modal.open) {
    const focused = document.activeElement;
    dialogReturnFocus = focused && typeof focused.focus === 'function' ? focused : null;
  }
  modal.innerHTML = `<div class="row"><h2 id="title">${title}</h2>${ib('close', 'X', '닫기')}</div>${body}`;
  if (!modal.open) modal.showModal();
}
// Only surface the matching segment from stored company metadata.
function matchHint(c, query) {
  const q = clean(query);
  if (!q || c.key.includes(q) || c.ticker.includes(q) ||
      (c.market === 'UL' && clean(c.l).includes(q))) return '';
  for (const [type, names] of [['브랜드', c.b], ['관련어', c.keywords], ['업종', c.sector], ['법인명', c.l]]) {
    if (!names) continue;
    const term = names.split(type === '관련어' ? /[,·\s]+/ : /[,·]+/).find(s=>clean(s).includes(q));
    if (term) return '<small class="matchHint">' + type + ' · ' + esc(term.trim()) + '</small>';
  }
  return '';
}

function lookup(side = '') {
  if (!state) return;
  dialog(
    side === 'add' ? '비교 기업 추가' : side !== '' ? '비교 기업 변경' : '기업 검색',
    `<div class="searchbox">${icon('Search', 20)}<input autocomplete="off" type="search" id="query" aria-label="검색어 입력" placeholder="기업명, 초성, 종목코드, 브랜드"></div>
 ${segment('scope', [['', '전체'], ...Object.entries(kinds)], '')}<div id="lookupTray"></div><div class="hits"></div>`,
  );
  const excluded = side === '' ? [] : [active,second,...others].filter((c,i)=>String(i)!==side).map(c=>c.id);
  const input = $('#query'),
    hits = $('.hits');
  let scope = '',
    limit = 24,
    idx = -1,
    picking = false;
  const chosen = new Set();
  if (side === '') {
    $('#title').insertAdjacentHTML('afterend', '<button type="button" class="lookupMode" aria-pressed="false" data-do="lookupCompare">' +
      icon('Scale', 16) + '<span>여러 기업 비교</span></button>');
  }
  function selection() {
    const tray = $('#lookupTray');
    if (!picking) {
      tray.replaceChildren();
      return;
    }
    const names = [...chosen].map(id => button('lookupPick:' + id, esc(byId[id].n) + ' ×',
      'pickChip', byId[id].n + ' 선택 해제')).join('');
    tray.innerHTML = `<div class="pickTray lookupTray"><div class="pickChips" aria-live="polite">${names}
      ${chosen.size < 2 ? '<small>' + (chosen.size ? '한 곳 더 선택' : '2~5곳 선택') + '</small>' : ''}</div>
      <button class="btn primary" data-do="lookupGo" ${chosen.size < 2 ? 'disabled' : ''}>${chosen.size ? chosen.size + '곳 ' : ''}비교하기</button></div>`;
    const chips = tray.querySelector('.pickChips');
    chips.scrollTop = chips.scrollHeight;
  }
  function run(reset = true) {
    if (reset) limit = 24;
    const q = input.value.trim(),
      list = rows.filter(
        (c) =>
          (!scope || c.market === scope) && !excluded.includes(c.id),
      );
    const recent = recents.filter((id) => list.includes(byId[id]));
    const interest = [...fav].filter((id) => list.includes(byId[id])).slice(0, 5);
    const result = q
      ? find(list, q)
      : [...new Set([...interest, ...recent, ...picks, ...list.slice(0, 10).map((c) => c.id)])]
          .map((id) => byId[id])
          .filter((c) => list.includes(c))
          .slice(0, 10);
    const elsewhere = q && scope && !result.length ?
      find(rows.filter(c => c.market !== scope && !excluded.includes(c.id)), q).length : 0;
    const top = hits.scrollTop;
    hits.innerHTML =
      `<div class="row"><small aria-live="polite">${q ? num(result.length) + '개 검색 결과' : interest.length ? '관심 기업 · 최근 본 기업' : recent.length ? '최근 본 기업 · 추천 기업' : '추천 기업'}</small>${!q && recent.length ? button('clear', '기록 지우기', 'textbtn') : ''}</div>` +
      (result
        .slice(0, limit)
        .map(c => item(c, '', picking ? 'lookupPick:' + c.id : 'choose:' + c.id + ':' + side, '', matchHint(c, q)))
        .join('') ||
        (elsewhere ? '<div class="blank">' + kinds[scope] + '에서 일치하는 기업이 없어요.' +
          button('allResults', '전체에서 ' + num(elsewhere) + '곳 보기', 'btn') + '</div>' :
          '<div class="blank">일치하는 기업이 없어요.<br>다른 이름이나 종목코드로 찾아보세요.</div>')) +
      (result.length > limit ? button('extend', '더 보기', 'btn moreBtn') : '');
    if (picking) {
      for (const el of hits.querySelectorAll('.choice')) {
        const selected = chosen.has(el.dataset.do.split(':')[1]);
        el.setAttribute('aria-pressed', String(selected));
        el.disabled = chosen.size >= 5 && !selected;
        el.insertAdjacentHTML('beforeend', '<span class="lookupTick" aria-hidden="true">' + (selected ? '✓' : '+') + '</span>');
      }
    }
    hits.scrollTop = reset ? 0 : top;
    idx = -1;
  }
  modal.onclick = (e) => {
    if (e.target === modal) {
      modal.close();
      return;
    }
    const b = e.target.closest('[data-do]');
    if (!b) return;
    const [k, v] = b.dataset.do.split(':');
    if (k === 'lookupCompare') {
      picking = !picking;
      chosen.clear();
      b.setAttribute('aria-pressed', String(picking));
      b.querySelector('span').textContent = picking ? '선택 취소' : '여러 기업 비교';
      selection();
      run();
      input.focus();
      return;
    }
    if (k === 'lookupPick' && picking && byId[v]) {
      if (chosen.has(v)) chosen.delete(v);
      else if (chosen.size < 5) {
        chosen.add(v);
        input.value = '';
      }
      selection();
      run();
      if (chosen.size === 5) $('[data-do="lookupGo"]').focus({preventScroll:true});
      else input.focus();
      return;
    }
    if (k === 'lookupGo' && picking && chosen.size >= 2 && chosen.size <= 5) {
      const [a,b,...more] = chosen;
      const mixed = new Set([...chosen].map(id=>byId[id].market === 'US')).size > 1;
      // Cross-currency amounts need separate units. Start with a relative scale.
      jump(comparisonURL(a,b,{ more, keys:['rev'], growth:mixed, range:5 }));
      return;
    }
    if (k === 'allResults') {
      modal.querySelector('[data-do="scope:"]').click();
      input.focus();
      return;
    }
    if (k === 'scope') {
      scope = v;
      modal.querySelectorAll('[data-do^="scope:"]').forEach((x) => x.setAttribute('aria-pressed', x === b));
      run();
    }
    if (k === 'clear') {
      recents = [];
      save('recent', recents);
      run();
    }
    if (k === 'extend') {
      limit += 24;
      run(false);
    }
  };
  input.oninput = () => run();
  input.onkeydown = (e) => {
    if (e.isComposing || e.keyCode === 229) return;
    const opts = hits.querySelectorAll('.choice:not(:disabled)');
    if (e.key === 'Enter') {
      e.preventDefault();
      opts[Math.max(0, idx)]?.click();
    }
    if (!opts.length || !['ArrowDown', 'ArrowUp'].includes(e.key)) return;
    e.preventDefault();
    opts[idx]?.classList.remove('hot');
    idx = (idx + (e.key === 'ArrowDown' ? 1 : idx < 0 ? 0 : -1) + opts.length) % opts.length;
    opts[idx].classList.add('hot');
    opts[idx].scrollIntoView({ block: 'nearest' });
  };
  run();
  input.focus();
}
function sources() {
  const c = active;
  const refs = [...c.a, ...c.q].filter((r) => reference(c,r.receipt)).reverse();
  dialog(
    '기준과 출처',
    `<h3>${esc(c.n)}</h3><p>${caption(c)} · ${esc(c.basis || '연결·별도 구분은 원문 확인')}<br>자료 갱신일 ${esc(c.updated)}</p>
 <p>실적 자료는 돈굴돈굴에서 가공했습니다. ${index.sync ? '저장소 대조 ' + esc(index.sync.at) + ' (한국시간) · 대기 ' + index.sync.remaining + '건' + (index.sync.held ? ' · 보류 ' + index.sync.held + '건' : '') : '기본 자료 ' + esc(index.asof) + ' 기준'}입니다. 사업 구성은 별도 표시한 기간의 자료입니다.</p>
 <p>매출액과 이익은 ${c.market === 'US' ? '미국 SEC 공시 기준 백만 달러' : '금융감독원 DART 자료 기준 억 원'}로 저장합니다. 그래프는 큰 금액의 단위를 자동으로 바꿉니다.</p>
 <p>${label(c,'margin')}은 ${label(c,'op')}을 매출액으로 나눈 비율입니다. 전년 대비 이익률 차이는 %p로 표시합니다. 자료가 없으면 —로 표시합니다.</p>
 ${c.flow?.parts ? '<p>매출 구성은 별도 표시한 기간의 자료입니다. 나머지는 총매출에서 표시한 항목을 뺀 차액입니다.</p>' : ''}
 <a class="source" href="./guide.html">차트 읽는 법과 데이터 범위 →</a>
 ${source(c)}${refs.map((r) => `<a class="source" target="_blank" rel="noopener" href="https://dart.fss.or.kr/dsaf001/main.do?rcpNo=${r.receipt}">${pt(r.t)} 관련 공시 ↗</a>`).join('')}
 <a class="source" target="_blank" rel="noopener" href="${c.market === 'US' ? (issuer(c) ? 'https://www.sec.gov/edgar/browse/?CIK=' + issuer(c) : 'https://www.sec.gov/edgar/search/') : 'https://dart.fss.or.kr/'}">공시 검색 ↗</a>`,
  );
}
async function share() {
  if (state.page === 'company' && state.view === 'history' && $('.timeline article'))
    state.measure = $('.timeline article').dataset.key;
  sync();
  dialog(
    '공유하기',
    `<p>${esc(document.title)}</p><input class="copylink" readonly aria-label="공유 링크" value="${esc(location.href)}"><div class="share">${button('copy', icon('Link') + '링크 복사', 'btn primary')}${navigator.share ? button('send', icon('Share2') + '기기로 공유', 'btn') : ''}${state.page === 'company' && state.view === 'income' ? button('picture', icon('Download') + '차트 이미지 저장', 'btn') : ''}</div>`,
  );
}
async function picture() {
  const { download } = await import('./export.js');
  if (!graph || state.page !== 'company') return;
  if (!graph.series.some((s) => s.vals.some(valid))) {
    modal.close();
    toast('저장할 수 있는 수치가 없어요.');
    return;
  }
  modal.close();
  await download(active, graph, state.freq);
  toast('이미지를 만들었습니다.');
}
function toggleStar(id) {
  if (fav.has(id)) fav.delete(id);
  else fav.add(id);
  save('stars', [...fav]);
  document
    .querySelectorAll('[data-do="star:' + CSS.escape(id) + '"]')
    .forEach((b) => (b.outerHTML = star(byId[id], b.classList.contains('btn'))));
  if (state.page === 'saved') saved();
  if (state.page === 'rank') rankRows();
  toast(fav.has(id) ? '관심 기업에 추가했어요.' : '관심 기업에서 제외했어요.');
}
function jump(hash) {
  modal.close();
  if (location.hash === hash) navigate();
  else location.hash = hash;
}
$('#theme').onclick = () => {
  theme = theme === 'dark' ? 'light' : 'dark';
  save('theme', theme);
  paintTheme();
};
$('#search').onclick = () => lookup();
modal.addEventListener('close', () => {
  if (!modal.open) {
    modal.onclick = null;
    const target = dialogReturnFocus;
    dialogReturnFocus = null;
    if (target?.isConnected) queueMicrotask(() => target.focus({ preventScroll: true }));
  }
});
document.addEventListener('keydown', (e) => {
  if (e.isComposing || modal.open || $('#chartView').open || !state) return;
  if (e.target.matches('input,select,textarea')) return;
  if (((e.metaKey || e.ctrlKey || e.altKey) && e.key.toLowerCase() === 'k') || e.key === '/') {
    e.preventDefault();
    lookup();
  }
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'findChart') {
    filterCharts();
    return;
  }
  if (e.target.id === 'rankFind') {
    state.search = e.target.value;
    state.limit = 30;
    rankRows();
    return;
  }
  if (e.target.id === 'measure') {
    if (e.target.value) {
      state.section = 'all';
      $('[data-sel="section"]').value = 'all';
    }
    filterTiles();
    document.querySelector('.explorer').classList.toggle('searching', !!e.target.value);
  }
});
document.addEventListener('change', (e) => {
  const k = e.target.dataset.sel,
    v = e.target.value;
  if (!k) return;
  if (k === 'section') {
    state.section = v;
    $('#measure').value = '';
    filterTiles();
    $('.explorer').classList.toggle('searching', v !== 'all');
    return;
  }
  if (k === 'inspect' && state.page === 'compare') {
    if (graph?.onSelect && graph.times.includes(v)) {
      selectPeriod(v);
    } else {
      state.inspect = v;
      update();
    }
    $('[data-sel=inspect]')?.focus({ preventScroll: true });
    return;
  }
  if (k === 'boardAt') {
    state.boardAt = v;
    update();
    $('[data-sel="boardAt"]')?.focus({ preventScroll: true });
    return;
  }
  if (['measure','range','field'].includes(k)) state.span = '';
  if (k === 'measure') state.histAt = '';
  if (k === 'year') state.picks = [];
  if (k === 'field') {
    state.keys = [v];
    state.growth = false;
  } else if (k === 'range') state.range = +v;
  else state[k] = v;
  state.limit = 30;
  update();
});
document.addEventListener('click', async (e) => {
  if (e.target === modal) {
    modal.close();
    return;
  }
  if (e.target.closest('#rankRows a.choice')) {
    history.replaceState({ filter: state.search, rows: state.limit, top: window.scrollY }, '', location.href);
  }
  const action = e.target.closest('[data-do]')?.dataset.do;
  if (!action) return;
  const [k, v, i] = action.split(':');
  switch (k) {
    case 'picking':
      state.picking = !state.picking;
      state.picks = [];
      draw();
      return;
    case 'pick':
      if (!state.picking || !byId[v]) return;
      if (state.picks.includes(v)) state.picks = state.picks.filter((id) => id !== v);
      else if (state.picks.length < 5) state.picks.push(v);
      else {
        toast('선택한 기업을 먼저 해제해 주세요.');
        return;
      }
      if (state.page === 'rank') rankRows();
      else saved();
      return;
    case 'openPair': {
      if (!state.picking || state.picks.length < 2) return;
      const ranked = state.page === 'rank';
      if (ranked) {
        sync();
        history.replaceState(
          { filter: state.search, rows: state.limit, top: window.scrollY },
          '',
          location.href,
        );
      }
      const [one,two,...more] = state.picks;
      jump(comparisonURL(one,two, { ...(ranked ? { ...state, through:state.year } : {}), more }));
      return;
    }
    case 'periodStep': {
      if (!graph?.onSelect) return;
      const i = graph.times.indexOf(graph.selected);
      selectPeriod(graph.times[i + Number(v)]);
      const btn = $('[data-do="periodStep:' + v + '"]');
      (btn?.disabled ? $('.periodNav button:not(:disabled)') : btn)?.focus({preventScroll:true});
      return;
    }
    case 'period':
      selectPeriod(v);
      $('.plot')?.focus({preventScroll:true});
      $('.plot')?.scrollIntoView({block:'center'});
      return;
    case 'clearCutoff':
      state.span = '';
      state.inspect = '';
      state.through = '';
      break;
    case 'fact':
      state.span = '';
      state.keys = [v];
      state.growth = false;
      update();
      $('.trend')?.scrollIntoView({ block: 'start' });
      return;
    case 'retry':
      location.reload();
      return;
    case 'close':
      modal.close();
      return;
    case 'lookup':
      lookup();
      return;
    case 'sources':
      sources();
      return;
    case 'star':
      toggleStar(v);
      return;
    case 'share':
      share();
      return;
    case 'copy':
      try {
        await navigator.clipboard.writeText(location.href);
        modal.close();
        toast('링크를 복사했어요.');
      } catch {
        $('.copylink').select();
        toast('선택한 링크를 복사해 주세요.');
      }
      return;
    case 'send':
      try {
        await navigator.share({ title: document.title, url: location.href });
      } catch {}
      return;
    case 'picture':
      try {
        await picture();
      } catch {
        toast('저장하지 못했습니다. 다시 시도해 주세요.');
      }
      return;
    case 'removeCompany':
    case 'choose': {
      if (k==='choose' && !i) { jump(url(v)); return; }
      const ids = [active.id,second.id,...state.more];
      if(k==='removeCompany') ids.splice(+v,1);
      else if(i==='add') ids.push(v);
      else ids[+i]=v;
      if(ids.length<2 || ids.length>5 || new Set(ids).size!==ids.length) return;
      jump(comparisonURL(ids[0],ids[1],{...state,more:ids.slice(2)}));
      return;
    }
    case 'swap':
      lookup(v);
      return;
    case 'vs':
      jump(compareLink(active));
      return;
    case 'cloud':
    case 'forget':
      await writeStars(k === 'forget');
      return;
    case 'restore':
      if (account?.signed) {
        fav = new Set([...fav, ...account.stars.filter((id) => byId[id])]);
        save('stars', [...fav]);
        saved();
        toast('이 기기 목록에 합쳤어요.');
      }
      return;
    case 'glossary':
      dialog('지표 설명', definitions());
      return;
    case 'selectMetric':
      state.indicator = v;
      state.section = 'all';
      update();
      $('#metricPanel')?.scrollIntoView({ block: 'start' });
      return;
    case 'histPick':
      state.span = '';
      state.histAt = '';
      state.measure = v;
      break;
    case 'histFreq':
      state.span = '';
      state.histAt = '';
      state.histFreq = v;
      break;
    case 'histYears':
      state.span = '';
      state[k] = v;
      break;
    case 'histGraph':
      state.histLine = v === 'line';
      break;
    case 'findMetric': {
      const text = $('#findChart').value;
      state.view = 'explore';
      state.section = 'all';
      update();
      const field = $('#measure');
      if (field) {
        field.value = text;
        field.dispatchEvent(new window.Event('input', { bubbles:true }));
        field.focus();
      }
      return;
    }
    case 'resetCharts':
      $('#findChart').value = '';
      filterCharts();
      $('#findChart').focus({ preventScroll: true });
      return;
    case 'boardJump':
      $(v === 'prices' ? '#priceLab' : '#boardGroup' + v)?.scrollIntoView({ block: 'start' });
      return;
    case 'marketChart':
      await marketChart(active, $('#priceLab'), observer);
      if ($('#priceLab')) {
        enableZoom($('#priceLab'), active, observer, graph);
        indexCharts($('#priceLab'));
        filterCharts();
      }
      return;
    case 'board':
      state.boardAt = '';
      state.board = v;
      state.freq = v === 'a' ? 'a' : 'q';
      break;
    case 'view':
      state.span = '';
      if (state.view === 'board' && v === 'income') {
        state.freq = state.board === 'a' ? 'a' : 'q';
        if (!active[state.freq].length) state.freq = active.a.length ? 'a' : 'q';
      }
      if (v === 'history' && state.view === 'board') state.histFreq = state.board === 'q' ? 'q' : 'a';
      state.view = v;
      state.at = '';
      state.ratio = false;
      break;
    case 'growth':
    case 'ratio':
      state[k] = v === 'on';
      break;
    case 'freq':
      state.span = '';
      state.unavailableFreq = '';
      state.inspect = '';
      state.picks = [];
      state.through = '';
      state.limit = 30;
      if (v === 'q' && !metrics.includes(state.keys[0])) state.keys = ['rev'];
      state.freq = v;
      state.range = 0;
      break;
    case 'metric':
      state.span = '';
      state.growth = false;
      state.keys =
        state.page === 'company' && state.keys.length === 1 && state.keys[0] === v
          ? metrics.slice(0, 3)
          : [v];
      break;
    case 'legend':
      if (state.keys.includes(v))
        state.keys = state.keys.length === 1 ? metrics.slice(0, 3) : state.keys.filter((x) => x !== v);
      else state.keys = metrics.slice(0, 3).filter((x) => state.keys.includes(x) || x === v);
      break;
    case 'graph':
      state.line = v === 'line';
      break;
    case 'sort':
      state.sort = v;
      state.limit = 30;
      break;
    case 'favorites':
      state.onlyStars = !state.onlyStars;
      state.limit = 30;
      break;
    case 'test':
    case 'clearTests':
      if (k === 'test' && !Object.hasOwn(criteria, v)) return;
      state.tests = k === 'clearTests' ? [] : state.tests.includes(v)
        ? state.tests.filter(key => key !== v) : [...state.tests, v];
      state.limit = 30;
      update();
      document.querySelector('[data-do="test:' + (v || 'sales') + '"]')?.focus({ preventScroll: true });
      return;
    case 'clearRank':
      state.tests = [];
      state.picks = [];
      state.onlyStars = false;
      state.sort = 'high';
      state.search = '';
      break;
    case 'market': {
      if (state.market === v || !Object.hasOwn(kinds, v)) return;
      const q = new URLSearchParams({
        market: v,
        year: state.year,
        freq: state.freq,
        keys: state.keys[0],
        sort: state.sort,
      });
      if (state.indexYear) q.set('indexYear', state.indexYear);
      if (state.onlyStars) q.set('favorites', '1');
      if (state.tests.length) q.set('tests', state.tests.join(','));
      jump('#rank?' + q);
      return;
    }
    case 'more':
      state.limit += 30;
      break;
    default:
      return;
  }
  update();
});
function failure(e) {
  console.error(e);
  main.innerHTML =
    '<div class="blank">자료를 불러오지 못했어요.' + button('retry', '다시 시도', 'btn') + '</div>';
}
let index;
try {
  index = await read('index');
  rows = index.items.map(prepare);
  reviewCompanies = rows.filter(c => unitReviewNote(c.id));
  byId = Object.assign(Object.create(null), Object.fromEntries(rows.map((c) => [c.id, c])));
  try {
    if (sessionStorage.getItem('returnSaved')) {
      sessionStorage.removeItem('returnSaved');
      history.replaceState(null, '', '#saved');
    }
  } catch {}

  window.addEventListener('hashchange', navigate);
  await navigate();
} catch (e) {
  failure(e);
}
