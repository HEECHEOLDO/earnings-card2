import { bridgePanel, filing, updateHorizon } from './insights.js';
import { highlights } from './overview.js';
import { colors, esc, dot, pt, intervalBand, trackPointer } from './charts.js';
import { label as fieldLabel, value, valid, digits, previous, unit, consecutive, scale, money } from './model.js';
const ratio = (n, d, m = 100) => (valid(n) && valid(d) && d > 0 ? (n / d) * m : null);
const compact = (d) =>
  d.length === 10 ? d.slice(5).replace('-', '.') : d.includes('Q') ? d.slice(2, 4) + '.' + d.at(-1) + 'Q' : d;
const label = (r) => r.label || pt(r.t);
const pct = (n) => (valid(n) ? digits(n) + '%' : '—');
const compatible = (a, b) => !a.partial && !b.partial && (!a.basis || !b.basis || a.basis === b.basis);
export function rolling(rows) {
  const out = [];
  for (let i = 3; i < rows.length; i++) {
    const window = rows.slice(i - 3, i + 1);
    if (
      window.some((r, j) => r.partial || (j && !consecutive(window[j - 1].t, r.t))) ||
      new Set(window.map((r) => r.basis).filter(Boolean)).size > 1
    )
      continue;
    const r = { t: rows[i].t, label: pt(rows[i].t) + '까지 4분기' };
    for (const k of ['rev', 'op', 'ni'])
      if (window.every((d) => valid(d[k]))) r[k] = window.reduce((v, d) => v + d[k], 0);
    if (Object.keys(r).length > 2) {
      if (window.every(d => d.basis && d.basis === window[0].basis)) r.basis = window[0].basis;
      out.push(r);
    }
  }
  return out;
}
export function enrich(rows) {
  return rows.map((r) => {
    const prev = previous(rows, r);
    const row = { ...r, om: value(r, 'margin'), nm: ratio(r.ni, r.rev), deb: value(r, 'debtRatio') };
    if (prev && compatible(prev, r)) {
      for (const k of ['rev', 'ni', 'op'])
        if (prev[k] > 0 && valid(r[k])) row[k + 'YoY'] = 100 * (r[k] / prev[k] - 1);
      if (
        [r.assets, prev.assets, r.equity, prev.equity, r.rev].every((v) => valid(v) && v > 0) &&
        valid(r.ni)
      ) {
        const assets = (r.assets + prev.assets) / 2,
          equity = (r.equity + prev.equity) / 2;
        Object.assign(row, {
          roe: ratio(r.ni, equity),
          roa: ratio(r.ni, assets),
          turn: r.rev / assets,
          leverage: assets / equity,
        });
      }
    }
    return row;
  });
}
export function cashSeries(c) {
  const rows = c.cf || [];
  const ref = rows.at(-1);
  return rows
    .filter((r) => r.basis === ref.basis && r.t[4] === ref.t[4])
    .map((r) => {
      const doc = c.reports?.find((d) => d.receipt === r.receipt && d.t === r.t && d.basis === r.basis);
      const cash = doc?.[r.t[4] === 'Y' ? 'annual' : 'ytd'];
      const capex = valid(cash?.ppe_buy) ? Math.abs(cash.ppe_buy) / 1e8 : null;
      return {
        ...r,
        t: r.t.slice(0, 4),
        label:
          r.t.slice(0, 4) + '년 ' + { 1: '1분기 누적', 2: '반기 누적', 3: '3분기 누적', Y: '연간' }[r.t[4]],
        fcf: valid(capex) ? r.cfo - capex : null,
        capex,
      };
    });
}
// Same-year end capitalisations are retrospective comparisons, never point-in-time valuations.
export function multiples(c) {
  if (c.market !== 'KR' || c.fy !== 12) return [];
  return (c.yearCap || []).flatMap(([date, cap]) => {
    const row = c.a.find((r) => r.t === date.slice(0, 4) && !r.partial);
    if (!row || !(cap > 0)) return [];
    return [{ label: date, t: row.t, cap, per: ratio(cap, row.ni, 1), pbr: ratio(cap, row.equity, 1) }];
  });
}
const series = (key, name, type = 'bar', kind = 'money', ci = 0) => ({
  key,
  name,
  type,
  kind,
  color: colors[ci],
});
export const line = (key, name, kind = '%', ci = 3) => series(key, name, 'line', kind, ci);
export const bar = (key, name, ci = 0, kind = 'money') => series(key, name, 'bar', kind, ci);
// Descriptive distribution over the selected historical observations, not a price target.
export function historicalBand(marks, key) {
  const values = marks
    .map((r) => r[key])
    .filter((v) => valid(v) && v > 0)
    .sort((a, b) => a - b);
  if (values.length < 4) return null;
  const quantile = (p) => {
    const idx = (values.length - 1) * p;
    const lower = Math.floor(idx),
      upper = Math.ceil(idx);
    return values[lower] + (idx - lower) * (values[upper] - values[lower]);
  };
  return { low: quantile(0.25), mid: quantile(0.5), high: quantile(0.75), count: values.length };
}
export function boards(c, mode) {
  const selected = mode === 'rolling' ? rolling(c.q) : c[mode];
  const rows = enrich(selected).slice(-12);
  const annual = enrich(c.a).slice(-10);
  const list = [];
  function put(section, title, src, items, note = '', stack = false) {
    const visible = items.filter((s) => src.some((r) => valid(r[s.key])));
    const available = (r) => visible.some((s) => valid(r[s.key]));
    if (!visible.length || !visible.some((s) => s.key === items[0].key)) return;
    // Keep empty issuer periods on the x-axis, including a blank at the right edge.
    const end = items[0].key === 'op' ? src.length : src.findLastIndex(available) + 1;
    const data = src.slice(src.findIndex(available), end);
    list.push({ section, title, data, items: visible, note, stack });
  }
  const period = { a: '연간', q: '개별 분기', rolling: '최근 네 분기 합계' }[mode];
  const m = '실적 · ' + period;
  put(m, '매출과 성장률', rows, [bar('rev', '매출액'), line('revYoY', '전년 대비')]);
  put(m, fieldLabel(c, 'op') + '과 이익률', rows, [bar('op', fieldLabel(c, 'op'), 1), line('om', fieldLabel(c, 'margin'))]);
  put(m, '순이익과 순이익률', rows, [bar('ni', '순이익', 2), line('nm', '순이익률')]);
  put(
    m,
    '이익 성장률',
    rows,
    [line('opYoY', fieldLabel(c, 'op'), '%', 1), line('niYoY', '순이익', '%', 2)],
    '전년 동기 이익이 양수일 때만 비교합니다.',
  );
  const balance = annual.filter((r) => r.assets > 0 && r.equity >= 0 && r.liab >= 0);
  put(
    '재무와 수익성 · 연간',
    '자본과 부채',
    balance,
    [bar('equity', '자본', 1), bar('liab', '부채'), line('deb', '부채비율')],
    '자본과 부채를 더한 높이가 총자산입니다.',
    true,
  );
  put(
    '재무와 수익성 · 연간',
    'ROE 듀퐁 분석',
    annual.filter((r) => valid(r.roe)),
    [
      bar('roe', 'ROE', 1, '%'),
      line('nm', '순이익률', '%', 2),
      line('turn', '총자산회전율', '배', 3),
      line('leverage', '재무레버리지', '배', 0),
    ],
    'ROE = 순이익률 × 총자산회전율 × 재무레버리지. 자산과 자본은 기초·기말 평균입니다.',
  );
  put('재무와 수익성 · 연간', '자본과 자산의 수익률', annual, [
    line('roe', 'ROE', '%', 0),
    line('roa', 'ROA', '%', 1),
  ]);
  put('재무와 수익성 · 연간', '주당 배당금과 배당성향', annual, [
    bar('dps_adj', '수정 주당배당금', 0, 'share'),
    line('payout', '배당성향'),
  ]);
  put(
    '재무와 수익성 · 연간',
    '공시 배당수익률',
    annual,
    [bar('yield', '배당수익률', 2, '%')],
    '해당 연도 공시 기준입니다.',
  );
  put('재무와 수익성 · 연간', '자기자본비율과 부채비율', annual.map(r=>({
    ...r, healthEquity:ratio(r.equity,r.assets)
  })), [line('healthEquity','자기자본비율','%',0),line('deb','부채비율','%',1)],
  '자기자본비율은 자본을 자산으로, 부채비율은 부채를 양수인 자본으로 나눕니다. 업종별 자본 구조가 다릅니다.');
  put('재무와 수익성 · 연간','주당 배당금 증가율',annual.map(r=>{
    const prev=previous(annual,r);
    const growth=prev && compatible(prev,r) && prev.dps_adj>0 && valid(r.dps_adj) && r.dps_adj>=0 ?
      100*(r.dps_adj/prev.dps_adj-1):null;
    return {...r,dpsGrowth:growth};
  }),[bar('dpsGrowth','전년 대비',2,'%')],'수정 주당배당금 기준입니다. 전년 값이 없거나 0이면 계산하지 않습니다.');
  const cf = cashSeries(c);
  if (cf.length) {
    const k = '현금흐름 · ' + cf.at(-1).basis;
    put(
      k,
      '현금의 유입과 유출',
      cf,
      [
        line('cfo', '영업', 'money', 0),
        line('cfi', '투자', 'money', 3),
        line('cff', '재무', 'money', 2),
        bar('fcf', '잉여현금흐름', 1),
      ],
      cf.some((r) => valid(r.fcf))
        ? '잉여현금흐름은 영업현금흐름에서 유형자산 취득 지출을 뺀 금액입니다.'
        : '',
    );
    put(k,'설비투자 후 남은 영업현금',cf.map(r=>({...r, available:ratio(r.fcf,r.cfo)})),
      [bar('available','영업현금 대비 잉여현금',0,'%')],
      '영업현금이 양수인 기간만 표시합니다. 잉여현금은 영업현금에서 유형자산 취득 지출을 뺀 값입니다.');
    if (cf.some((r) => valid(r.capex)))
      put(
        k,
        '영업현금과 설비투자',
        cf,
        [bar('cfo', '영업현금'), bar('capex', '유형자산 취득', 1)],
        '투자 지출은 절댓값입니다.',
      );
  }
  const marks = multiples(c);
  for (const [key, title, name] of [
    ['per', '순이익 대비 시가총액', 'PER'],
    ['pbr', '자본 대비 시가총액', 'PBR'],
  ]) {
    const band = historicalBand(marks, key);
    put(
      '연말 기업가치 · 공공데이터포털',
      title,
      marks,
      [line(key, name, '배', 0), bar('cap', '시가총액', 1)],
      '보통주 시가총액을 같은 해 결산 ' +
        (key === 'per' ? '순이익' : '자본') +
        '으로 나눈 사후 비교입니다. 주당 기준과 다를 수 있습니다.',
    );
    if (band && list.at(-1)?.items[0].key === key) {
      list.at(-1).band = band;
      list.at(-1).note +=
        ' 음영은 표시 기간의 유효한 연말 배수 ' +
        band.count +
        '개로 구한 25~75백분위 구간입니다. 점선은 중앙값입니다. 전체 기간을 사후 비교한 값입니다.';
    }
  }
  return list;
}
function units(c, b) {
  const out = {};
  for (const s of b.items) {
    if (out[s.kind]) continue;
    const a = b.items.filter((e) => e.kind === s.kind),
      vals = b.data.flatMap((r) => a.map((e) => r[e.key])).filter(valid);
    if (b.stack && s.kind === 'money') vals.push(...b.data.map((r) => r.equity + r.liab));
    const [u, f] =
      s.kind === 'money' ? unit(c, vals, 'rev') : s.kind === 'share' ? unit(c, vals, 'dps_adj') : [s.kind, 1];
    out[s.kind] = { u, f, ticks: scale(vals.map((v) => v / f)) };
  }
  return out;
}
const fmt = (r, s, a) =>
  valid(r[s.key])
    ? digits(r[s.key] / a[s.kind].f, s.kind === '배' || s.kind === 'share' ? 2 : 1) + a[s.kind].u
    : '—';
// 전년 같은 회계기간만 비교한다. 연간과 분기, 연결과 별도가 섞이지 않게 한다.
export function yearChange(rows, row, item) {
  const old = previous(rows, row);
  if (!old || row.partial || old.partial || row.basis !== old.basis && item.key !== 'cap') return null;
  const a = old[item.key], b = row[item.key];
  if (!valid(a) || !valid(b) || (a <= 0 && item.kind !== '%')) return null;
  const diff = item.kind === '%' ? b - a : 100 * (b - a) / a;
  if (!valid(diff)) return null;
  return { old, diff, unit: item.kind === '%' ? '%p' : '%' };
}
export function chartCard(c, b, id) {
  const axes = units(c, b);
  const current = b.data.at(-1);
  const kinds = Object.keys(axes);
  const legends = b.items.map((s) => {
    const axis = kinds.length > 1 ? (s.kind === kinds[0] ? '왼쪽' : '오른쪽') : '';
    return '<span class="key-' + s.type + '">' + dot(s.color) + esc(s.name) +
      (axis ? '<small>' + axis + '</small>' : '') + '</span>';
  }).join('');
  return (
    '<article class="panel boardCard" data-key="' +
    esc(b.items[0].key) +
    '"><div class="row"><h3>' +
    b.title +
    '</h3><small>' +
    esc(label(current)) +
    '</small></div>' +
    (b.caption ? '<div class="histCaption">' + esc(b.caption) + '</div>' : '') +
    '<div class="lineLegend">' +
    legends +
    '</div><div class="dual" data-board="' +
    id +
    '" tabindex="0" role="group" aria-label="' +
    b.title +
    ' · 좌우 키로 값 확인"></div><div class="boardStats"></div>' +
    (b.compareRows ? '<div class="histChange"></div>' : '') +
    (b.compareRows && b.data.length > 10
      ? '<label class="histScrub"><span>' + esc(b.data[0].t) + '</span><input type="range" aria-label="조회 시점" min="0" max="' +
        (b.data.length - 1) + '" value="' + (b.data.length - 1) + '"><span>' + esc(current.t) + '</span></label>'
      : '') +
    (b.caption && b.data.length > 1
      ? '<div class="timeStep"><button type="button" aria-label="이전 기간">‹</button><output aria-live="polite"></output><button type="button" aria-label="다음 기간">›</button></div>'
      : '') +
    (b.band
      ? '<div class="bandKey"><i></i>연말 ' +
        b.items[0].name +
        ' 중간 50% ' +
        digits(b.band.low, 2) +
        '~' +
        digits(b.band.high, 2) +
        '배 · 중앙값 ' +
        digits(b.band.mid, 2) +
        '배</div>'
      : '') +
    '<details><summary>수치와 기준</summary><div class="scroll"><table><thead><tr><th>기간</th>' +
    b.items.map((s) => '<th>' + esc(s.name) + '</th>').join('') +
    '</tr></thead><tbody>' +
    [...b.data]
      .reverse()
      .map(
        (r) =>
          '<tr><th>' +
          esc(label(r)) +
          (b.sourceRows || r.receipt ? filing(c, r.receipt || r.ref, label(r)) : '') +
          '</th>' +
          b.items.map((s) => '<td>' + fmt(r, s, axes) + '</td>').join('') +
          '</tr>',
      )
      .join('') +
    '</tbody></table></div>' +
    (b.note ? '<p class="notice">' + b.note + '</p>' : '') +
    (b.data.some((r, i) => !b.daily && i && !consecutive(b.data[i - 1].t, r.t))
      ? '<p class="notice">자료가 없는 기간은 건너뜁니다.</p>'
      : '') +
    '</details></article>'
  );
}
function axisNum(n) {
  if (Math.abs(n) >= 1e6)
    return new Intl.NumberFormat('ko-KR', { notation: 'compact', maximumSignificantDigits: 4 }).format(n);
  return new Intl.NumberFormat('ko-KR', { maximumSignificantDigits: 4 }).format(n);
}
export function paint(box, c, b, inspect) {
  const width = box.clientWidth;
  if (width < 120) return;
  const h = box.clientHeight || 222,
    top = 31,
    bottom = h - 27,
    data = b.data,
    axes = units(c, b),
    sides = Object.values(axes);
  const N = data.length,
    start = top + 3;
  // SVG와 축 여백에 같은 크기를 적용한다. 숫자와 한글 단위의 폭이 다르다.
  const font = inspect ? 15 : width < 350 ? 13 : 14;
  const tickWidth = (n) => Array.from(axisNum(n)).reduce(
    (sum, ch) => sum + (/[가-힣]/.test(ch) ? font : /[.,]/.test(ch) ? font * 0.32 : font * 0.65), 0,
  );
  const pad = (a) => a ? Math.max(29, Math.max(...a.ticks.map(tickWidth)) + 9) : 24;
  const left = pad(sides[0]),
    right = width - pad(sides[1]),
    step = (right - left) / N;
  const pos = (i) => left + step * (i + 0.5);
  const y = (v, a) => start + ((bottom - start) * (a.ticks[0] - v / a.f)) / (a.ticks[0] - a.ticks.at(-1));
  let out =
    '<svg font-size="' + font + '" viewBox="0 0 ' + width + ' ' + h + '" width="' + width + '" height="' + h + '" aria-hidden="true">';
  out += intervalBand(b.interval,pos,top,bottom);
  sides.forEach((a, i) => {
    const anchor = i ? 'start' : 'end',
      x = i ? right + 5 : left - 5;
    out +=
      '<text x="' +
      (i ? width - 1 : 1) +
      '" y="15" text-anchor="' +
      (i ? 'end' : 'start') +
      '">' +
      a.u +
      '</text>';
    for (const t of a.ticks) {
      const yy = y(t * a.f, a);
      if (!i)
        out +=
          '<path d="M' +
          left +
          ' ' +
          yy +
          'H' +
          right +
          '" stroke="' + (t === 0 ? 'var(--quiet)' : 'var(--grid)') + '" stroke-dasharray="' +
          (t === 0 ? 'none' : '3 4') +
          '"/>';
      out +=
        '<text text-anchor="' + anchor + '" x="' + x + '" y="' + (yy + 4) + '">' + axisNum(t) + '</text>';
    }
  });
  const stride = Math.max(1, Math.ceil((data[0].t.length === 4 ? 46 : 56) / step));
  data.forEach((r, i) => {
    if ((N - i - 1) % stride === 0)
      out += '<text text-anchor="middle" y="' + (h - 5) + '" x="' + pos(i) + '">' + compact(r.t) + '</text>';
  });
  if (b.band) {
    const hi = y(b.band.high, axes['배']),
      lo = y(b.band.low, axes['배']),
      mid = y(b.band.mid, axes['배']);
    out +=
      '<rect class="quartiles" fill="' +
      colors[0] +
      '" opacity=".13" x="' +
      left +
      '" y="' +
      hi +
      '" width="' +
      (right - left) +
      '" height="' +
      (lo - hi) +
      '"/><path d="M' +
      left +
      ' ' +
      mid +
      'H' +
      right +
      '" stroke="' +
      colors[0] +
      '" stroke-dasharray="6 4" opacity=".85"/>';
  }
  const bars = b.items.filter((s) => s.type === 'bar');
  const bw = Math.min(38, 0.66 * step) / (b.stack ? 1 : Math.max(bars.length, 1));
  bars.forEach((s, j) =>
    data.forEach((r, i) => {
      const a = axes[s.kind],
        v = r[s.key];
      if (!valid(v) || v === 0) return;
      const base = b.stack && j ? r[bars[0].key] : 0;
      const yy = y(base + v, a),
        zero = y(base, a);
      const x = pos(i) + (b.stack ? -0.5 : j - bars.length * 0.5) * bw;
      out +=
        '<rect rx="1.5" x="' +
        x +
        '" y="' +
        Math.min(yy, zero) +
        '" width="' +
        Math.max(1, bw - 0.9) +
        '" height="' +
        Math.max(0.7, Math.abs(yy - zero)) +
        '" fill="' +
        s.color +
        '" fill-opacity=".77"/>';
    }),
  );
  for (const s of b.items.filter((s) => s.type === 'line')) {
    let last;
    data.forEach((r, i) => {
      const v = r[s.key];
      if (!valid(v)) {
        last = null;
        return;
      }
      const x = pos(i),
        yy = y(v, axes[s.kind]);
      if (last && (b.daily || consecutive(data[i - 1].t, r.t)))
        out +=
          '<path d="M' +
          last[0] +
          ' ' +
          last[1] +
          'L' +
          x +
          ' ' +
          yy +
          '" stroke="' +
          s.color +
          '" stroke-width="2.3" fill="none"/>';
      const next = data[i + 1];
      const startPoint = !last || !(b.daily || consecutive(data[i - 1].t, r.t));
      const endPoint = !next || !valid(next[s.key]) || !(b.daily || consecutive(r.t, next.t));
      if (step >= 10 || startPoint || endPoint)
        out +=
          '<circle fill="' + s.color + '" stroke="var(--panel)" cx="' + x + '" cy="' + yy + '" r="3.5"/>';
      last = [x, yy];
    });
  }
  box.innerHTML =
    out +
    '<line class="cursor" y1="' +
    top +
    '" y2="' +
    bottom +
    '" stroke="var(--sub)" stroke-dasharray="2 3" opacity=".55"/>' +
    (b.compareRows ? '<circle class="cursorPoint" fill="' + b.items[0].color +
      '" r="5" stroke="var(--panel)" stroke-width="2" pointer-events="none"/>' : '') + '</svg>';
  const controls = box.parentNode.querySelector('.timeStep');
  const slider = box.parentNode.querySelector('.histScrub input');
  const comparison = box.parentNode.querySelector('.histChange');
  let focus = -1;
  function show(i) {
    if (i === focus || !data[i]) return;
    focus = i;
    box.dataset.stamp = data[i].t;
    if (slider) {
      slider.value = String(i);
      slider.setAttribute('aria-valuetext', label(data[i]));
    }
    if (comparison) {
      if (!inspect && b.compareRows) updateHorizon(box, b, i);
      const item = b.items[0], diff = yearChange(b.compareRows, data[i], item);
      const against = data[i].t.includes('Q') ? '전년 동기' : '전년';
      comparison.textContent = diff
        ? against + ' ' + fmt(diff.old, item, axes) + ' 대비 ' +
          (diff.diff >= 0.05 ? '+' : '') + digits(diff.diff, 1) + diff.unit
        : against + ' 비교 가능한 증감률 없음';
    }
    if (controls) {
      controls.querySelector('output').textContent = label(data[i]);
      controls.firstElementChild.disabled = i === 0;
      controls.lastElementChild.disabled = i === N - 1;
    }
    const r = data[i],
      cursor = box.querySelector('.cursor');
    for (const p of ['x1', 'x2']) cursor.setAttribute(p, pos(i));
    if (b.compareRows) {
      const item = b.items[0], marker = box.querySelector('.cursorPoint');
      marker.setAttribute('cx',pos(i));
      marker.setAttribute('cy',y(r[item.key], axes[item.kind]));
    }
    const values = b.items.map((s) =>
      '<span>' + dot(s.color) + esc(s.name) + ' <b>' + fmt(r, s, axes) + '</b></span>').join('');
    if (inspect) inspect(i, label(r), values, pos(i));
    else {
      box.parentNode.querySelector('.row small').textContent = label(r);
      box.nextElementSibling.innerHTML = values;
    }
  }
  if (slider) slider.oninput = () => show(Number(slider.value));
  if (controls) {
    controls.firstElementChild.onclick = () => show(focus - 1);
    controls.lastElementChild.onclick = () => show(focus + 1);
  }
  if (inspect) {
    box.inspect = show;
    box.bounds = [left, sides.length > 1 ? width - right : 0];
  }
  const prior = data.findIndex((d) => d.t === (box.dataset.stamp || b.initial));
  show(prior < 0 ? N - 1 : prior);
  trackPointer(box, (e) =>
    show(
      Math.max(0, Math.min(N - 1, Math.floor((e.clientX - box.getBoundingClientRect().left - left) / step))),
    ));
  box.onkeydown = (e) => {
    if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
      e.preventDefault();
      show(e.key === 'End' ? N - 1 : e.key === 'Home' ? 0 : focus + (e.key === 'ArrowLeft' ? -1 : 1));
    }
  };
}

function blocks(title, stamp, values, ref) {
  const rows = values.filter(([, x]) => valid(x));
  if (!rows.length) return '';
  const max = Math.max(...rows.map(([, v]) => Math.abs(v)), 1e-10);
  return (
    '<article class="panel boardCard amountList"><div class="row"><h3>' +
    title +
    '</h3><small>' +
    esc(stamp) +
    '</small></div>' +
    rows
      .map(
        ([n, x, y], i) =>
          '<div class="amountRow"><span>' +
          dot(colors[i % 4]) +
          esc(n) +
          '</span><b>' +
          esc(y) +
          '</b><div class="track"><i style="width:' +
          (Math.abs(x) / max) * 100 +
          '%;background:' +
          colors[i % 4] +
          '"></i></div></div>',
      )
      .join('') +
    (ref || '') +
    '</article>'
  );
}
function extra(c, side, source) {
  const f = c.flow,
    h = c.ownership,
    parts = [];
  if (f?.orders) {
    const o = f.orders;
    const rows = [
      ['기초 잔액', o.opening],
      ['신규·증감', o.change],
      ['수주총액', o.total],
      ['기납품액', o.delivered],
      ['수주잔고', o.remaining],
    ];
    parts.push(
      blocks(
        '수주잔고',
        f.end,
        rows.map(([n, v]) => [n, v, valid(v) ? money(c, v / (o.unit === '백만원' ? 100 : 1), 'rev') : '']),
        source(c),
      ),
    );
  }
  if (f?.parts) parts.push(side(c));
  if (f?.regions?.length)
    parts.push(
      blocks(
        '지역별 매출',
        f.end,
        f.regions.map(([n, v]) => [n, v, money(c, v, 'rev')]),
        source(c),
      ),
    );
  if (f && valid(f.cogs)) {
    const values = [
      ['매출액', f.rev],
      ['매출원가', f.cogs],
      ['판매관리비', f.sga],
      ['영업이익', f.op],
    ];
    parts.push(
      blocks(
        '매출과 비용',
        f.start + ' ~ ' + f.end,
        values.map(([n, v]) => [n, v, money(c, v, 'rev')]),
        source(c),
      ),
    );
    if (f.expenses?.length)
      parts.push(
        blocks(
          '판매관리비 내역',
          f.end,
          f.expenses.map(([n, v]) => [n, v, money(c, v, 'rev')]),
          source(c),
        ),
      );
  }
  if (h) {
    const holdings = [
      ['최대주주 측', h.major],
      ['자기주식', h.treasury],
    ].filter(([, v]) => valid(v));
    const rows = holdings.map(([name, x]) => [name, (100 * x) / h.issued, pct((100 * x) / h.issued)]);
    parts.push(
      blocks(
        '주주 현황',
        h.date,
        [['발행 보통주', 100, h.issued.toLocaleString('ko-KR') + '주'], ...rows],
        '<a class="source" href="https://dart.fss.or.kr/dsaf001/main.do?rcpNo=' +
          h.receipt +
          '" target="_blank" rel="noopener">공시 원문</a>',
      ),
    );
  }
  return parts;
}
export function dashboard(c, s, { segment, side, source }) {
  const modes = [
    ['a', '연간'],
    ['q', '분기'],
    ['rolling', '4분기 합계'],
  ].filter(([k]) => (k === 'rolling' ? rolling(c.q).length : c[k].length));
  const mode = modes.some(([k]) => k === s.board) ? s.board : modes[0][0];
  s.board = mode;
  const plots = boards(c, mode);
  const brief = highlights(c, mode, mode === 'rolling' ? rolling(c.q) : c[mode], s.boardAt, plots);
  if (s.boardAt !== brief.stamp) s.boardAt = '';
  for (const b of plots) {
    if (b.section.startsWith('실적') && b.data.some(r => r.t === brief.stamp)) b.initial = brief.stamp;
  }
  const now=(mode==='rolling'? rolling(c.q):c[mode]).find(r=>r.t===brief.stamp);
  const waterfall=bridgePanel(c,now,mode);
  const parts = extra(c, side, source);
  const groups = new Map();
  plots.forEach((b, i) => {
    if (!groups.has(b.section)) groups.set(b.section, []);
    groups.get(b.section).push(chartCard(c, b, i));
  });
  if(waterfall) {
    const earnings=[...groups.keys()].find(t=>t.startsWith('실적'));
    if(earnings) groups.get(earnings).splice(2,0,waterfall);
  }
  if (parts.length) groups.set('사업 구성과 주주 · 공시별 기준', parts);
  let html = '<div class="boardIntro"><div class="briefTitle"><h2>핵심 실적</h2>' +
    (brief.context ? '<small>' + brief.context + '</small>' : '') +
    '<button class="briefSource" data-do="sources">기준·출처</button></div><div class="briefTools">' + brief.picker + segment('board', modes, mode) + '</div></div>' + brief.html;
  html+='<div id="peerPanel" aria-live="polite"></div>';
  const menu = [...groups.keys()].map((k, i) => [
    String(i),
    k.startsWith('사업')
      ? c.flow?.orders
        ? '수주·사업'
        : c.flow?.split === 'export'
          ? '수출·사업'
          : '사업·주주'
      : k.startsWith('재무')
        ? '재무'
        : k.startsWith('연말')
          ? '배수'
          : k.split(' ')[0],
  ]);
  if (c.market === 'KR' && c.fy === 12 && !c.native && c.a.length) menu.push(['prices', '주가']);
  html +=
    '<div class="chartToolbar"><label class="chartFind"><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>' +
    '<input type="search" id="findChart" maxlength="60" autocomplete="off" aria-label="종합 차트 찾기" placeholder="차트 찾기 · ROE, 배당"></label>' +
    '<div id="chartMatches" hidden><span role="status"></span><button data-do="findMetric">지표 모음에서 찾기</button><button data-do="resetCharts">초기화</button></div>' +
    '<div class="boardJump">' +
    menu.map(([id, name]) => '<button data-do="boardJump:' + id + '">' + esc(name) + '</button>').join('') +
    (c.quarterCap?.length && +c.quarterCap.at(-1)[0].slice(0,4)-Number(c.quarterCap[0][0].slice(0,4))>=19 ?
      '<a class="capJump" href="#company/'+c.id+'?view=history&amp;measure=cap&amp;hf=a">장기 시총 ↗</a>' : '') +
    '</div></div>';
  if (mode === 'rolling') html += '<p class="notice">연속된 개별 분기 네 개가 있는 경우만 합산합니다.</p>';
  if (!plots.length && !parts.length)
    html += '<div class="blank">선택한 기간에는 비교할 항목이 없습니다.</div>';
  for (const [name, contents] of groups) {
    html +=
      '<section class="boardGroup" ' +
      (name.startsWith('사업') ? 'data-section="business" ' : '') +
      'id="boardGroup' +
      [...groups.keys()].indexOf(name) +
      '"><h2>' +
      esc(name) +
      '</h2><div class="boardGrid">' +
      contents.join('') +
      '</div></section>';
  }
  if (c.market === 'KR' && c.fy === 12 && !c.native && c.a.length)
    html +=
      '<section class="boardGroup" id="priceLab"><h2>주가와 기업가치</h2><button class="btn" data-do="marketChart">정규장 종가와 PER·PBR 보기</button><div class="boardGrid" aria-live="polite"></div></section>';
  return [html, plots];
}
export function observeBoard(c, plots) {
  const observer = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const el = entry.target,
        b = plots[+el.dataset.board];
      if (el.isConnected && b) paint(el, c, b);
    }
  });
  for (const el of document.querySelectorAll('[data-board]')) observer.observe(el);
  observer.chartFor = (node) => plots[+node.dataset.board];
  observer.add = (node, b) => {
    plots[+node.dataset.board] = b;
    observer.observe(node);
  };
  return observer;
}
export async function marketChart(c, el, observer) {
  const btn = el.querySelector('button'),
    target = el.querySelector('.boardGrid');
  btn.disabled = true;
  btn.textContent = '정규장 종가 대조 중';
  try {
    const { prices } = await import('./official.js');
    const rows = await prices(c);
    if (!rows.length) throw Error('missing');
    const day = rows.at(-1);
    const note =
      '금융위원회 · KRX 정규장 원종가. ' +
      day.year +
      '년 결산값과 해당 거래일 보통주 시가총액을 비교합니다. 수정주가가 아닙니다.';
    const plots = [
      ['per', 'PER'],
      ['pbr', 'PBR'],
    ]
      .map(([key, title]) => ({
        title: title + '과 종가',
        items: [line(key, title, '배', 0), line('close', '종가', '원', 3)],
        data: rows,
        daily: true,
        note,
      }))
      .filter((b) => rows.some((r) => valid(r[b.items[0].key])));
    if (!plots.length)
      plots.push({
        title: '정규장 종가',
        items: [line('close', '종가', '원', 0)],
        data: rows,
        daily: true,
        note,
      });
    if (!el.isConnected) return;
    const from = el.parentNode.querySelectorAll('[data-board]').length;
    target.innerHTML = plots.map((b, i) => chartCard(c, b, from + i)).join('');
    for (const n of target.querySelectorAll('.dual')) {
      const b = plots[+n.dataset.board - from];
      observer.add(n, b);
    }
    btn.hidden = true;
    target.insertAdjacentHTML(
      'beforebegin',
      '<p class="notice">' +
        rows[0].t +
        ' ~ ' +
        day.t +
        ' · 확인된 정규장 ' +
        rows.length +
        '일 · ' +
        day.year +
        '년 결산 기준</p>',
    );
  } catch {
    btn.disabled = false;
    btn.textContent = '정규장 종가 다시 확인';
    target.innerHTML = '<p class="notice">같은 거래일의 확정 종가와 시가총액을 확인하지 못했습니다.</p>';
  }
}
