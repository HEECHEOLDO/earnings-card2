/* 승인된 투자 카드 01~36. 공통 배경·제목·바닥글과 카드 비율 변환을 그대로 사용한다. */
window.__vc.investment = function (X, options) {
  'use strict';
  const { data: A, logos, h1: h, src: date } = options;
  const { i, s, year, month } = A;
  const span = year + '년 ' + (month === 1 ? '1' : '1~' + month) + '월';
  const period = year - 19 + '~' + year + '년';
  const W = '#101216',
    G = '#6B7078',
    H = '#E6E4DD',
    green = '#2E9E6B',
    red = '#D6362C',
    blue = '#2B6CD9',
    gold = '#E08A00',
    purple = '#7B4FD0',
    teal = '#0E9AA7',
    pink = '#CF5360',
    soft = '#3A3E46',
    gray = '#C9C6BC';
  const cols = [blue, green, gold, purple, teal, red, '#BA578C', '#697C8F'];
  const L = 100,
    R = 980,
    C = 540,
    B = 1140;
  function font(size, w) {
    X.font = w + ' ' + size + "px 'Noto Sans KR', sans-serif";
  }
  function t(x, y, v, z = 33, c = W, align = 'left', mx = 880, w = 800) {
    X.fillStyle = c;
    X.textAlign = align;
    X.textBaseline = 'middle';
    font(z, w);
    while (X.measureText(v).width > mx && z > 17) font(--z, w);
    X.fillText(v, x, y);
  }
  const rt = (x, y, v, z = 33, c = W, mx = 350, w = 900) => t(x, y, v, z, c, 'right', mx, w),
    ct = (x, y, v, z = 33, c = W, mx = 320, w = 800) => t(x, y, v, z, c, 'center', mx, w);
  function rect(x, y, w, h, c, r = 5, alpha = 1) {
    if (!(w > 0 && h > 0)) return;
    X.save();
    X.fillStyle = c;
    X.globalAlpha = alpha;
    X.beginPath();
    X.roundRect(x, y, w, h, Math.min(w / 2, h / 2, r));
    X.fill();
    X.restore();
  }
  function dot(x, y, r, c) {
    X.fillStyle = c;
    X.beginPath();
    X.arc(x, y, r, 0, 7);
    X.fill();
  }
  function logo(k, x, y, d) {
    const im = logos[k];
    if (!im) return;
    X.save();
    X.beginPath();
    X.arc(x, y, d / 2, 0, 7);
    X.clip();
    X.fillStyle = '#fff';
    X.fillRect(x - d / 2, y - d / 2, d, d);
    X.drawImage(im, x - d / 2, y - d / 2, d, d);
    X.restore();
  }
  function line(x, y, x2, y2, col = H, w = 1.5) {
    X.strokeStyle = col;
    X.lineWidth = w;
    X.beginPath();
    X.moveTo(x, y);
    X.lineTo(x2, y2);
    X.stroke();
  }
  const sep = (y) => line(L, y, R, y),
    unit = (v, l = '') => {
      t(L, 362, l, 27, G, 'left', 600, 700);
      rt(R, 362, v, 27, G, 480, 700);
    };
  const yn = (x) => (Number.parseFloat(x) > 0 ? red : Number.parseFloat(x) < 0 ? blue : G);
  const split = (a, n) => Array.from({ length: a.length / n }, (_, j) => a.slice(n * j, n * (j + 1)));
  const pos = (n, N, a, b) => a + ((b - a) * n) / (N - 1);
  function key(x, y, col, v, mx = 245) {
    rect(x, y - 13, 26, 26, col, 5);
    t(x + 39, y, v, 29, soft, 'left', mx, 800);
  }
  function barNative(rows, legend, noRank = false) {
    __vc.bars(X, { h1: h, rows, src: date, legend: [[legend, gray]], noRank });
  }
  if (i === 5)
    return barNative(
      A.company.map(([k, n, v], j) => ({ n, v, logo: logos[k], lab: v + '회', c: j === 0 ? green : blue })),
      '2000~' + year + '년 연말 시가총액 기준'
    );
  if (i === 22)
    return barNative(
      A.vol.map(([n, v], j) => ({ n, v, c: j === 0 ? red : blue, lab: v.toFixed(2) + '%' })),
      span + ' · 일별 등락률의 표준편차'
    );
  __vc.grainOnly(X);
  X.fillStyle = W;
  __vcTitle(X, h, i === 25 || i === 28 ? logos['005930'] : null);
  if (i === 1 || i === 7) {
    let us = i === 7,
      first = A.first,
      seq = A.sequence,
      pal = us
        ? { GE: '#2270B6', MSFT: green, XOM: red, AAPL: '#8492A9', NVDA: '#76B900' }
        : {
            '017670': '#EA002C',
            '015760': '#1F68BF',
            '060000': '#E4AE15',
            '005490': '#007B92',
            '005380': '#143D88',
            '000660': '#EB6724',
            373220: '#BE2769',
          };
    seq.forEach(({ code }, j) => {
      if (!pal[code]) pal[code] = cols[j % cols.length];
    });
    let scale = 880 / (year + 1 - first);
    seq.forEach(({ a, b, code }) => rect(L + (a - first) * scale, 343, (b - a + 1) * scale - 1, 85, pal[code], 0));
    for (let y = 2000; y <= year; y += 5) {
      let x = L + (y - first + 0.5) * scale;
      line(x, 428, x, 438, G, 2);
      ct(Math.min(948, Math.max(132, x)), 457, y, 23, G, 70);
    }
    const dy = 647 / seq.length;
    seq.forEach(({ a, b, code }, j) => {
      let y = 493 + dy * (j + 0.5);
      rect(L, y - 13, 26, 26, pal[code]);
      logo(code, 168, y, 45);
      t(207, y, seq[j].name, 31, W, 'left', 305);
      t(534, y, a === b ? a + '년' : a + '~' + b + '년', 28, G, 'left', 277, 700);
      rt(R, y, b - a + 1 + '회', 33);
      sep(y + dy / 2);
    });
  }
  if (i === 2) {
    unit('두 시점 모두 10위 이내', '연말 시총 순위 비교');
    split(s, 2).forEach(([k, v], j) => {
      let y = 452 + j * 123;
      t(L, y, k, 34);
      for (let b = 0; b < 10; b++) dot(405 + b * 45, y, 17, b < parseInt(v) ? green : H);
      rt(R, y, v, 40);
      sep(y + 61);
    });
  }
  if (i === 3) {
    key(L, 360, green, '1위');
    key(259, 360, blue, '2위');
    key(421, 360, gray, '3~10위');
    rt(R, 360, '1·2위 합계', 27, G);
    split(s, 2).forEach(([yr, p], j) => {
      let y = 454 + j * 105,
        v = A.kr[yr].map((q) => q[2]),
        sum = v.reduce((x, y) => x + y),
        x = 236;
      t(L, y, yr, 34);
      [v[0], v[1], sum - v[0] - v[1]].forEach((k, u) => {
        let w = (566 * k) / sum;
        rect(x, y - 25, w - 3, 50, [green, blue, gray][u], 4);
        x += w;
      });
      rt(R, y, p, 37);
      sep(y + 52);
    });
  }
  if (i === 4) {
    let old = A.kr[year - 5],
      now = A.kr[year],
      dx = 520;
    [old, now].forEach((rs, b) => {
      let x = L + dx * b;
      t(x, 359, (b ? year : year - 5) + '년 말', 32, soft);
      line(x, 397, x + 360, 397);
      rs.forEach(([k, n], j) => {
        let y = 435 + 74 * j;
        rt(x + 32, y, j + 1, 27, G);
        logo(k, x + 75, y, 47);
        t(x + 111, y, n, 31, W, 'left', 243, 800);
        if (b) return;
        let q = now.findIndex((r) => r[0] === k);
        if (q < 0) return;
        let cy = 435 + 74 * q,
          col = { 0: blue, 1: gold, 3: green, 7: teal }[j];
        X.strokeStyle = col;
        X.lineWidth = 6;
        X.beginPath();
        X.moveTo(464, y);
        X.bezierCurveTo(530, y, 547, cy, 606, cy);
        X.stroke();
        dot(464, y, 7, col);
        dot(606, cy, 7, col);
      });
    });
  }
  if ([6, 27, 31, 35].includes(i)) {
    const arr = split(s.slice(4), 4),
      xx = [100, 488, 737, 980],
      u =
        i === 6
          ? '시가총액 · 조원'
          : i === 27
            ? year + '년 실적 · 전년 대비'
            : i === 31
              ? 'SPY 연간 수익률 · 분배금 재투자'
              : 'SPY 연간 수익률 · 매년 같은 원금';
    unit('', u);
    s.slice(0, 4).forEach((v, j) => (j ? rt(xx[j], 433, v, 29, G) : t(L, 433, v, 29, G)));
    sep(473);
    arr.forEach((row, k) => {
      let y = 514 + 83 * k;
      row.forEach((v, j) => {
        if (!j) {
          if (i === 27) logo(A.firms[k], 124, y, 48);
          t(i === 27 ? 163 : L, y, v, 33, W, 'left', i === 27 ? 195 : 180);
          return;
        }
        let col =
          i === 27
            ? j === 3
              ? v === '엇갈림'
                ? gold
                : G
              : yn(v)
            : i === 31
              ? j === 3
                ? yn(v)
                : W
              : i === 35
                ? j === 3
                  ? v === '일시'
                    ? green
                    : gold
                  : W
                : j === 3
                  ? green
                  : W;
        rt(xx[j], y, v, 34, col, j === 1 ? 166 : 215);
      });
      sep(y + 41);
    });
  }
  if (i === 8) {
    for (let q = 0; q < 5; q++) ct(295 + 151 * q, 359, q + 1 + '위', 29, G);
    for (let j = 0; j < 6; j++) {
      let y = 450 + j * 123,
        year = A.year - 25 + j * 5;
      t(L, y + 4, year, 30);
      A.us[year].slice(0, 5).forEach(([k], q) => {
        let x = 295 + 151 * q;
        logo(k, x, y - 16, 56);
        ct(x, y + 34, k, 24, soft, 125);
      });
      sep(y + 60);
    }
  }
  if (i === 9) {
    let parts = A.chips.map(([k, ss]) => ss.reduce((a, c) => a + A.caps[c], 0)),
      sum = parts.reduce((a, b) => a + b),
      x = L;
    for (let j = 0; j < 4; j++) {
      let v = (880 * parts[j]) / sum;
      rect(x, 352, v - 2, 100, cols[j], 3);
      x += v;
    }
    A.chips.forEach(([k, ls], j) => {
      let y = 537 + j * 166;
      rect(L, y - 13, 27, 27, cols[j]);
      t(145, y, k, 35);
      ls.forEach((id, b) => logo(id, 397 + b * 80, y, 62));
      rt(R, y, s[j * 4 + 1], 44);
      t(145, y + 55, ls.join(' · '), 27, G);
      rt(R, y + 55, s[4 * j + 3], 27, soft);
      sep(y + 101);
    });
  }
  if (i === 10) {
    unit('7개사 내 비중', '시가총액 · 억 달러');
    A.big.forEach((k, j) => {
      let y = 461 + j * 102;
      logo(k, 133, y, 60);
      t(183, y, s[3 * j], 32, W, 'left', 226);
      rect(432, y - 15, (A.caps[k] / A.caps[A.big[0]]) * 181, 30, cols[j]);
      rt(788, y, s[3 * j + 1].split('억')[0], 31, soft);
      rt(R, y, s[3 * j + 2], 36);
      sep(y + 51);
    });
  }
  if ([11, 19, 26, 30].includes(i)) {
    const [groups, min, max, ticks, leg, ids, measure] = {
      11: [A.tech, 0, 5, 5, ['애플', '마이크로소프트'], ['AAPL', 'MSFT'], '연말 시총 · 조 달러'],
      19: [A.markets, 60, 220, 4, ['코스피', '코스닥', 'S&P 500'], [], '배당·환율 제외'],
      26: [A.margin, -30, 60, 3, ['삼성전자', 'SK하이닉스'], ['005930', '000660'], '연간 영업이익률 · %'],
      30: [A.cars, 80, 240, 4, ['현대차', '기아'], ['005380', '000270'], year - 9 + '년 매출 = 100'],
    }[i];
    const values = groups.flat(),
      step = (max - min) / ticks;
    const low = min + Math.min(0, Math.floor((Math.min(...values) - min) / step)) * step;
    const high = low + ticks * Math.max(step, Math.ceil((Math.max(...values) - low) / ticks));
    const cl = i === 26 ? [blue, '#EF6D23'] : [blue, green, gold];
    leg.forEach((v, j) => {
      let x = 100 + (i === 19 ? 210 : 260) * j;
      rect(x, 350, 25, 25, cl[j]);
      if (ids[j]) logo(ids[j], 163 + x - 100, 362, 45);
      t(x + (ids[j] ? 95 : 40), 362, v, 28, soft, 'left', 220);
    });
    rt(R, 362, measure, 24, G, 235, 700);
    const xp = (k) => pos(k, groups[0].length, 195, 943),
      yp = (v) => 1070 - (611 * (v - low)) / (high - low);
    for (let b = 0; b <= ticks; b++) {
      let v = low + (b * (high - low)) / ticks,
        y = yp(v);
      line(175, y, R, y, v === 0 ? gray : H, 2);
      rt(155, y, v, 26, G, 55, 700);
    }
    groups.forEach((g, z) => {
      X.lineJoin = 'round';
      X.beginPath();
      g.forEach((v, b) => X.lineTo(xp(b), yp(v)));
      X.lineWidth = 6;
      X.strokeStyle = cl[z];
      X.stroke();
      g.forEach((v, b) => dot(xp(b), yp(v), 8, cl[z]));
    });
    groups[0].forEach((_, b) => ct(xp(b), 1119, i === 19 ? (b || 12) + '월' : "'" + ((year - 9 + b) % 100), 25, G, 64));
  }
  if (i === 12) {
    const cell = Math.min(55, 550 / Math.max(1, ...split(s, 2).map((r) => parseInt(r[1]))));
    unit('초록색은 전년 대비 증가분', '미국 상장사 · 각 연말 기준');
    split(s, 2).forEach(([v, k], j) => {
      let y = 444 + 81 * j;
      t(L, y, v, 31);
      for (let b = 0; b < parseInt(k); b++)
        rect(284 + b * cell, y - 20, cell * 0.745, 41, b >= (j === 0 ? 0 : parseInt(s[2 * j - 1])) ? green : blue, 7);
      rt(R, y, k, 35);
      sep(y + 40);
    });
  }
  if (i === 13) {
    unit('240개월', 'SPY 월 수익률 · 달러 기준, 분배금 재투자');
    split(s, 2).forEach(([k, n], j) => {
      let y = 448 + 90 * j;
      t(100, y, k.replaceAll(' ~ ', '~'), 30, W, 'left', 200);
      let v = parseInt(n);
      const cell = Math.min(7.48, 539 / Math.max(...split(s, 2).map((r) => parseInt(r[1]))));
      for (let q = 0; q < v; q++) rect(592 + (q - v / 2) * cell, y - 27, cell * 0.75, 54, j < 4 ? blue : red, 2);
      rt(980, y, n, 33);
      sep(y + 45);
    });
  }
  if (i === 14 || i === 20 || i === 33) {
    let m = i === 20 ? 3 : 5,
      legs = i === 33 ? ['1위', '2위', '3위', '4위', '5위'] : s.slice(0, m);
    let values = i === 33 ? s : s.slice(m);
    let rows = split(values, m + 1),
      x0 = 239,
      w = (980 - x0) / m,
      dh = 726 / rows.length;
    t(100, 365, i === 14 ? '매수 연말' : i === 20 ? year + '년' : '연도', 27, G);
    legs.forEach((l, j) => ct(x0 + (j + 0.5) * w, 365, l, 29, soft, w - 8));
    rows.forEach(([y, ...b], j) => {
      let y0 = 407 + j * dh,
        cy = y0 + dh / 2;
      t(100, cy, y, 31);
      b.forEach((v, k) => {
        if (v === '·') return;
        let x = x0 + w * k,
          val = parseFloat(v),
          color = i === 33 ? cols[['기술', '금융', '에너지', '헬스', '전력 등'].indexOf(v)] : yn(v);
        let label = i === 33 ? v.replace('전력 등', '유틸리티') : v + '%';
        rect(
          x + 3,
          y0 + 3,
          w - 6,
          dh - 6,
          color,
          6,
          i === 33 ? 0.5 : Math.min(0.65, 0.15 + Math.abs(val) / (i === 14 ? 220 : 55))
        );
        ct(x + w / 2, cy, label, 31, W, w - 14, 800);
      });
    });
  }
  if (i === 15) {
    key(L, 356, blue, '고점 → 저점');
    key(362, 356, green, '저점 → 회복');
    rt(R, 356, 'SPY · ' + (year - 20) + '.12~' + year + '.12', 26, G, 333);
    A.events.forEach(([hi, lo, end, a, b, rate], j) => {
      let y = 454 + 146 * j,
        scale = 876 / Math.max(...A.events.map((r) => r[3] + r[4]));
      t(L, y, hi + ' → ' + end, 33);
      rt(714, y, rate.toFixed(1) + '%', 37, blue);
      rt(R, y, a + b + '개월' + (end === '미회복' ? '+' : ''), 39);
      rect(100, y + 38, a * scale, 36, blue, 4);
      rect(104 + a * scale, y + 38, b * scale, 36, green, 4);
      if (j < 4) sep(y + 108);
    });
  }
  if (i === 16) {
    unit('연복리 수익률', 'SPY · ' + (year - 20) + '년 12월~' + year + '년 12월');
    ['보유 기간', '최저', '중앙값', '최고'].forEach((k, j) =>
      j ? rt([0, 472, 725, 980][j], 436, k, 28, G) : t(L, 436, k, 28, G)
    );
    sep(475);
    split(s, 4).forEach(([k, ...rs], j) => {
      let y = 520 + j * 112;
      t(L, y, k, 34);
      let pts = rs.map((v, q) => {
        rt([472, 725, 980][q], y, v, 34, [blue, W, red][q]);
        return 300 + (parseFloat(v) + 50) * 6.05;
      });
      line(pts[0], y + 44, pts[2], y + 44, gray, 5);
      pts.forEach((x, q) => dot(x, y + 44, 9, [blue, W, red][q]));
    });
  }
  if (i === 17) {
    unit('다음 달 상승 비율', 'SPY 전월 수익률 · ' + period);
    split(s, 3).forEach(([band, cnt, p], j) => {
      let y = 447 + 123 * j;
      t(100, y, band, 33);
      rt(704, y, cnt, 30, G);
      rt(R, y, p, 39);
      rect(L, y + 36, 880, 30, H, 5);
      rect(L, y + 36, parseFloat(p) * 8.8, 30, green, 5);
    });
  }
  if (i === 18) {
    key(100, 360, blue, '손실률');
    key(687, 360, red, '필요한 상승률');
    split(s, 2).forEach(([x, v], j) => {
      let y = 458 + j * 89,
        w = 10 * (j + 1) * 1.18;
      t(L, y, x, 34, blue);
      rect(336 - w, y - 17, w, 34, blue);
      rect(344, y - 17, parseFloat(v) * 1.18, 34, red);
      rt(R, y, v, 36, red);
      sep(y + 44);
    });
  }
  if (i === 21) {
    unit('한 칸은 하루', span + ' · 공통 거래일 ' + A.days + '일' + (A.flat ? ' (보합 ' + A.flat + '일 제외)' : ''));
    split(s, 2).forEach(([k, v], j) => {
      let y = 456 + j * 192;
      t(L, y, k, 36);
      rt(R, y, v, 43);
      const count = parseInt(v),
        step = Math.min(28, 111 / Math.ceil(count / 32));
      for (let b = 0; b < count; b++)
        rect(
          100 + (b % 32) * 27.5,
          y + 43 + Math.floor(b / 32) * step,
          22,
          step * 0.78,
          [red, gold, green, blue][j],
          4
        );
    });
  }
  if (i === 23) {
    key(100, 357, blue, '최저 월 수익률');
    key(407, 357, red, '최고 월 수익률');
    rt(R, 357, span, 26, G);
    split(s, 3).forEach(([k, lo, hi], j) => {
      let y = 443 + j * 122;
      t(100, y, k, 31, W, 'left', 302);
      rt(689, y, lo, 31, blue, 254);
      rt(R, y, hi, 31, red, 264);
      let extent = Math.max(
          39,
          ...s.filter((x) => x.endsWith('%')).map((x) => Math.abs(parseFloat(x.split(' ').at(-1))))
        ),
        px = extent > 39 ? 345 / extent : 13;
      let a = 462 + parseFloat(lo.split(' ').at(-1)) * px,
        b = 462 + parseFloat(hi.split(' ').at(-1)) * px;
      line(a, y + 49, b, y + 49, gray, 5);
      dot(a, y + 49, 11, blue);
      dot(b, y + 49, 11, red);
      line(462, y + 33, 462, y + 65, soft, 3);
    });
  }
  if (i === 24) {
    for (let j = 0; j < 5; j++) ct(188 + 176 * j, 368, '월화수목금'[j], 31, soft);
    A.calendar.forEach(([dow, row, v]) => {
      let day = row * 7 + dow + 1 - A.offset,
        x = 100 + 176 * dow,
        y = 410 + 145 * row;
      rect(x + 3, y, 170, 137, v > 0 ? red : blue, 8, 0.2 + Math.min(0.43, Math.abs(v) / 16));
      t(x + 17, y + 32, day, 25, soft);
      ct(x + 88, y + 87, (v > 0 ? '+' : '') + v.toFixed(2) + '%', 35, W, 154, 900);
    });
  }
  if (i === 25) {
    unit('단위 · 조원', A.period);
    const [r, c, e, o] = A.sam,
      scale = 594 / r;
    [
      ['매출', r, 0, blue],
      ['매출원가', c, r - c, red],
      ['매출총이익', r - c, 0, green],
      ['판매관리비', e, o, red],
      ['영업이익', o, 0, green],
    ].forEach(([k, v, b, col], j) => {
      let x = 120 + j * 176,
        y = 1056 - (v + b) * scale;
      rect(x, y, 136, v * scale, col, 6);
      ct(x + 68, y - 39, (col === red ? '−' : '') + v.toFixed(1), 38, W, 155, 900);
      if (j < 4) {
        let yy = 1056 - (col === red ? b : v) * scale;
        X.setLineDash([5, 4]);
        line(x + 136, yy, x + 176, yy, G, 2);
        X.setLineDash([]);
      }
      ct(x + 68, 1111, k, 30, soft, 165);
    });
  }
  if (i === 28) {
    unit('단위 · 원', '보통주 1주당 현금배당 · 액면분할 반영');
    A.dps.forEach((v, j) => {
      let x = 144 + 88 * j,
        y = 1061 - (609 * v) / Math.max(...A.dps);
      rect(x - 29, y, 58, 1061 - y, v === Math.max(...A.dps) ? gold : blue, 5);
      ct(x, y - 32, v.toLocaleString('en-US'), 27, W, 77);
      ct(x, 1111, "'" + ((year - 9 + j) % 100), 27, G);
    });
  }
  if (i === 29) {
    key(L, 360, blue, '부채');
    key(325, 360, green, '자본');
    rt(R, 360, '자산 대비 비중', 27, G);
    split(s, 2).forEach(([k, p], j) => {
      let y = 445 + j * 122;
      logo(A.firms[j], 126, y, 52);
      t(170, y, k, 34);
      let [a, b] = p.split('/').map((v) => v.trim()),
        dx = parseFloat(a) * 8.8;
      rt(759, y, a, 34, blue);
      rt(R, y, b, 34, green);
      rect(100, y + 43, dx - 2, 32, blue);
      rect(102 + dx, y + 43, 878 - dx, 32, green);
    });
  }
  if (i === 32) {
    const cs = [blue, gold, green];
    ['주식 SPY', '금 GLD', '장기채 TLT'].forEach((v, j) => key(100 + 304 * j, 356, cs[j], v));
    const rows = split(s, 4),
      h = Math.min(246, 738 / rows.length),
      row = (h * 66) / 246,
      scale = Math.min(8, 275 / Math.max(...rows.flatMap((r) => r.slice(1).map((p) => Math.abs(parseFloat(p))))));
    rows.forEach(([y, ...v], j) => {
      let top = 447 + j * h;
      t(100, top + row, y, 35);
      line(551, top - 25, 551, top + 2.35 * row, G, 2);
      v.forEach((p, k) => {
        let yy = top + row * k,
          n = parseFloat(p),
          width = Math.abs(n) * scale;
        rect(n < 0 ? 551 - width : 551, yy - row * 0.29, width, row * 0.58, cs[k], 5);
        if (n < 0) rt(539 - width, yy, p, Math.min(31, row * 0.8), W, 128);
        else t(563 + width, yy, p, Math.min(31, row * 0.8), W, 'left', 140, 900);
      });
      if (j < rows.length - 1) sep(top + h * 0.77);
    });
  }
  if (i === 34) {
    unit('단위 · 달러', 'SPY · ' + period + ', 분배금 재투자');
    let vals = split(s, 2);
    vals.forEach(([k, v], j) => {
      let y = 454 + j * 102,
        n = Number(v.replace(/[$,]/g, ''));
      t(100, y, k, 30, W, 'left', 245);
      rect(
        374,
        y - 22,
        (n * 459) / Math.max(...vals.map((r) => Number(r[1].replace(/[$,]/g, '')))),
        44,
        !j ? gray : j <= 3 ? blue : green,
        5
      );
      rt(R, y, v, 33);
      sep(y + 51);
    });
  }
  if (i === 36) {
    unit(period + ' · 매월 비중 조정', '미국 주식 SPY · 장기 국채 TLT');
    t(100, 435, '주식 / 국채', 29, G);
    rt(628, 435, '연복리 수익률', 29, G);
    rt(R, 435, '최대 낙폭', 29, G);
    sep(476);
    split(s, 3).forEach(([v, g, l], j) => {
      let y = 524 + j * 110;
      t(100, y, v, 34);
      rt(628, y, g, 35, green);
      rt(R, y, l, 35, blue);
      let b = parseInt(v) * 1.98;
      rect(100, y + 36, b, 18, gold, 3);
      rect(100 + b, y + 36, 198 - b, 18, gray, 3);
      let w = Math.min(310, -parseFloat(l) * 5.6);
      rect(980 - w, y + 35, w, 22, blue);
      rect(628 - parseFloat(g) * 5.6, y + 35, parseFloat(g) * 5.6, 22, green);
    });
  }
  __vcFoot(X, date);
};
