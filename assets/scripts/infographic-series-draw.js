// 공통 재무 카드가 제목·배경·출처·가로 전환을 맡고 본문은 100~980, 330~1110 안에서 그린다.
(function () {
  'use strict';
  window.FinanceSeries.paint = function (x, data, keys, img, dark) {
    const { kind: k, v, year: Y, labels, dates, draft } = data;
    const [W, G, L, B, R, M, A, S] = dark
      ? ['#fafafd', '#b9bfca', '#36393f', '#7bb3ff', '#ff747d', '#66e3b7', '#ffd365', '#7d8a9f']
      : ['#101216', '#535964', '#d7d9dd', '#225db8', '#b53238', '#087656', '#936302', '#68748a'];
    const pair = [B, A],
      change = window.FinanceSeries.change;
    const num = (n) => n.toLocaleString('en-US', { maximumFractionDigits: 0 });
    const money = (n) => (n !== 0 && Math.abs(n) < 0.5 ? (n < 0 ? '손실 ' : '') + '1억 미만' : num(n) + '억');
    const pct = (n, sign = false) =>
      n !== 0 && Math.abs(n) < 0.05
        ? (n > 0 ? '상승' : '하락') + ' 0.1% 미만'
        : (sign && n > 0 ? '+' : '') + n.toFixed(1) + '%';
    const move = (n) => (n > 0 ? R : n < 0 ? B : G);
    const date = (d) => String(d).slice(4, 6) + '/' + String(d).slice(-2);
    const total = (a) => a.reduce((s, b) => s + b, 0);
    function t(a, b, s, size = 44, col = W, max = 880, align = 'center') {
      x.fillStyle = col;
      x.textAlign = align;
      x.textBaseline = 'middle';
      do {
        x.font = '800 ' + size + 'px "Noto Sans KR", sans-serif';
        size--;
      } while (x.measureText(s).width > max && size > 17);
      x.fillText(String(s), a, b);
    }
    const left = (y, s, size, col, mx) => t(100, y, s, size, col, mx, 'left');
    const right = (y, s, size, col, mx) => t(980, y, s, size, col, mx, 'right');
    function box(a, b, w, h, c, r = 6) {
      if (w <= 0 || h <= 0) return;
      x.fillStyle = c;
      x.beginPath();
      x.roundRect(a, b, w, h, Math.min(r, w / 2, h / 2));
      x.fill();
    }
    const rule = (y, a = 100, w = 880, c = L) => box(a, y, w, 2, c, 0);
    const logo = (i, a, b, d) => x.drawImage(img[keys[i]], a - d / 2, b - d / 2, d, d);
    function donut(v, colors) {
      let a = -Math.PI / 2;
      v.forEach((n, i) => {
        const b = a + (Math.PI * 2 * n) / total(v);
        x.beginPath();
        x.strokeStyle = colors[i];
        x.lineWidth = 62;
        x.arc(540, 602, 206, a, b);
        x.stroke();
        a = b;
      });
    }
    function bars(arr, labs, accent, top, bot, small) {
      const w = 880 / arr.length,
        lo = Math.min(...arr, 0),
        hi = Math.max(...arr, 0);
      const scale = (bot - top) / (hi - lo || 1),
        base = bot + lo * scale;
      arr.forEach((u, i) => {
        const a = 100 + (i + 0.5) * w,
          b = base - u * scale,
          col = u < 0 ? R : u === hi ? accent : small ? S : B;
        box(a - 0.32 * w, Math.min(b, base), 0.64 * w, Math.abs(base - b), col);
        t(a, b + (u < 0 ? 38 : -38), money(u), small ? 39 : 44, col === S ? G : col, w - 12);
        t(a, bot + (lo < 0 ? 99 : 57), labs[i], small ? 34 : 37, G, w - 12);
      });
      rule(base, 100, 880, S);
    }
    function calendar(seq, labs, n) {
      const w = 880 / n;
      seq.forEach((u, i) => {
        const a = 100 + (i % n) * w,
          b = 483 + 202 * Math.floor(i / n);
        x.save();
        x.globalAlpha = 0.12;
        box(a + 5, b, w - 10, 191, move(u), 12);
        x.restore();
        t(a + w / 2, b + 53, labs[i], 34, G, w - 22);
        t(a + w / 2, b + 128, pct(u, true), n === 3 ? 51 : 45, move(u), w - 22);
      });
    }
    if (k === 1 || k === 10) {
      [303, 777].forEach((a, i) => {
        logo(i, a, 433, 135);
        t(a, 552, labels[i], 46, pair[i], 403);
      });
      rule(632);
      v.forEach((row, j) => {
        const y = 723 + j * 215;
        t(540, y, ['매출', '영업이익'][j], 40, G, 164);
        row.forEach((u, i) => {
          t(
            i ? 980 : 100,
            y,
            k === 1 ? money(u) + ' 원' : pct((u / total(row)) * 100),
            j ? 64 : 55,
            pair[i],
            334,
            i ? 'right' : 'left',
          );
          if (k === 1) {
            const span = (415 * u) / Math.max(...row);
            box(i ? 565 : 515 - span, y + 62, span, 38, pair[i]);
          }
        });
        if (k === 10) {
          const dx = (880 * row[0]) / total(row);
          box(100, y + 64, dx - 4, 60, B);
          box(104 + dx, y + 64, 876 - dx, 60, A);
        }
      });
    } else if (k === 2) {
      v.forEach((u, i) => {
        const a = 250 + i * 290,
          b = 866 - (407 * u) / Math.max(...v),
          col = [M, B, A][i];
        box(a - 85, b, 170, 866 - b, col);
        t(a, b - 58, num(u) + '원', 54, col, 265);
        logo(i, a, 950, 84);
        t(a, 1046, labels[i], 42, W, 270);
      });
      rule(866);
    } else if (k === 3) {
      bars(
        v,
        v.map((_, i) => Y - v.length + i + 1 + '년'),
        M,
        439,
        963,
        false,
      );
    } else if (k === 4) {
      const span = Math.max(...v.flat().map(Math.abs)) || 1,
        negative = v.flat().some((u) => u < 0);
      v.forEach((row, j) => {
        const y = 402 + j * 387;
        left(y, Y - 4 + j * 4 + '년', 42, G);
        right(y, '격차  ' + Math.abs(row[0] - row[1]).toFixed(1) + '%p', 41, A);
        row.forEach((u, i) => {
          const b = y + 110 + i * 114,
            a = negative ? 605 : 454,
            w = (u / span) * (negative ? 150 : 310);
          logo(i, 138, b, 70);
          t(195, b, labels[i], 37, W, 239, 'left');
          box(a + Math.min(0, w), b - 16, Math.abs(w), 32, pair[i]);
          right(b, pct(u), 48, pair[i], 190);
        });
      });
      rule(702);
    } else if (k === 5) {
      v.forEach((row, i) => {
        const y = 374 + i * 380,
          col = [M, A][i];
        left(y, ['매출', '영업이익'][i], 42, col);
        bars(row, ['1분기', '2분기', '3분기', '4분기'], col, y + 103, y + 249, true);
      });
    } else if (k === 6) {
      const ix = v.findIndex((u) => u > v[0] * 2);
      left(418, ix < 0 ? '미도달' : Y - 9 + ix + '년', 88, A);
      if (ix >= 0) right(424, money(v[ix]) + ' 원', 56, A, 483);
      left(554, Y - 9 + '년  ' + money(v[0]), 36, G, 420);
      right(554, Y + '년  ' + money(v[9]), 36, G, 420);
      v.forEach((u, i) => {
        const a = 145 + 88 * i,
          h = (338 * u) / Math.max(...v);
        box(a - 25, 990 - h, 50, h, i === ix ? A : B);
        t(a, 1045, "'" + String(Y - 9 + i).slice(-2), 33, i === ix ? A : G, 80);
      });
      rule(990);
    } else if (k === 7) {
      left(420, '9번 중 ' + v.filter((u, i) => i && u > v[i - 1]).length + '번', 84, A);
      right(424, '분할 조정 주당배당금', 37, G, 398);
      v.forEach((u, i) => {
        const a = 188 + 176 * (i % 5),
          b = 769 + 261 * Math.floor(i / 5),
          h = (121 * u) / (Math.max(...v) || 1);
        const col = !i || u === v[i - 1] ? S : u > v[i - 1] ? A : B;
        box(a - 46, b - h, 92, h, col);
        t(a, b - h - 35, num(u) + '원', 36, col === S ? G : col, 164);
        t(a, b + 44, Y - 9 + i, 33, G);
        rule(b, a - 82, 164, S);
      });
    } else if (k === 8) {
      const net = v.map(([a, b]) => a - b),
        delta = net[1] - net[0],
        period = data.src
          .split(' 말')[0]
          .split(' · ')
          .map((m) => m.replace('.', '년 ') + '월');
      left(432, (delta > 0 ? '+' : '') + money(delta) + ' 원', 84, move(delta));
      period.forEach((s, i) => t(578 + i * 275, 605, s + ' 말', 37, G, 248));
      rule(667);
      ['현금·단기금융', '차입금·사채', '순현금'].forEach((s, i) => {
        const y = 745 + i * 132;
        left(y, s, 40, i === 2 ? W : G, 296);
        if (i === 1) left(y + 47, '리스 제외', 27, G);
        v.forEach((row, j) => t(578 + j * 275, y, money(i === 2 ? net[j] : row[i]), 45, i === 2 ? pair[j] : W, 252));
      });
      rule(950);
    } else if (k === 9) {
      donut(v, [S, B, M]);
      t(540, 554, '매출총이익', 39, G);
      t(540, 638, (100 - v[0]).toFixed(1) + '달러', 58, W, 309);
      ['매출원가', '기타 영업비용', '영업이익'].forEach((s, i) => {
        const a = 250 + 290 * i,
          col = [G, B, M][i];
        t(a, 942, s, 38, col, 267);
        t(a, 1032, v[i].toFixed(1) + '달러', 51, col, 265);
      });
    } else if (k === 11) {
      const a = total(v.slice(0, 3)),
        b = v[3];
      left(460, pct((100 * b) / a), 113, M);
      [a, b].forEach((z, i) => {
        const y = 677 + 243 * i;
        left(y, i ? Y + '년 한 해' : Y - 4 + '~' + (Y - 2) + '년 합계', 43, G, 423);
        right(y, money(z) + ' 원', 54, W, 433);
        box(100, y + 60, (880 * z) / Math.max(a, b), 72, i ? M : B);
      });
    } else if (k === 12) {
      const q = change(v);
      left(401, '전년 대비 매출 증가율', 40, G);
      right(401, q.filter((u) => u < 0).length + '회 감소', 50, A);
      calendar(
        q,
        q.map((_, i) => Y - 8 + i + '년'),
        3,
      );
    } else if (k === 13) {
      const q = change(v);
      left(403, '최고  ' + (1 + q.indexOf(Math.max(...q))) + '월', 51, R);
      right(403, '최저  ' + (1 + q.indexOf(Math.min(...q))) + '월', 51, B);
      calendar(
        [...q, 100 * (v.at(-1) / v[0] - 1)],
        [...q.map((_, i) => i + 1 + '월'), '누적'],
        q.length >= 9 ? Math.ceil((q.length + 1) / 3) : 3,
      );
    } else if (k === 14) {
      let peak = 0,
        h = 0,
        i = 0,
        worst = 0;
      const dd = v.map((u, j) => {
        if (u >= v[peak]) peak = j;
        const d = 100 * (u / v[peak] - 1);
        if (d < worst) {
          worst = d;
          i = j;
          h = peak;
        }
        return d;
      });
      const m = v.findIndex((u, j) => j > i && u >= v[h]);
      left(436, pct(worst), 106, B, 432);
      right(450, !i ? '낙폭 없음' : m < 0 ? '전고점 미회복' : '저점 후 ' + (m - i) + '거래일 만에 회복', 37, G, 424);
      rule(585, 100, 880, S);
      x.beginPath();
      x.lineWidth = 5;
      x.strokeStyle = B;
      dd.forEach((d, j) => x.lineTo(103 + (874 * j) / (dd.length - 1), 585 + (314 * d) / (worst || 1)));
      x.stroke();
      [h, i, m].forEach((n, j) => {
        const a = 226 + j * 314;
        t(a, 985, ['고점', '저점', '회복'][j], 35, G);
        t(a, 1055, !i ? '—' : n < 0 ? '미회복' : date(dates[n]), 48, [W, A, M][j]);
      });
    } else if (k === 15) {
      const [a, b] = v.map(change),
        f = [0, 0, 0, 0];
      a.forEach((u, i) => f[u * b[i] === 0 ? 3 : u * b[i] < 0 ? 2 : u > 0 ? 0 : 1]++);
      const colors = [R, B, A, S];
      donut(f, colors);
      t(540, 555, a.length + '일 중 ' + (f[0] + f[1]) + '일', 37, G, 314);
      t(540, 648, pct((100 * (f[0] + f[1])) / a.length), 75, W, 302);
      ['동반 상승', '동반 하락', '엇갈림', '보합 포함'].forEach((s, i) => {
        t(210 + 220 * i, 950, s, 36, colors[i], 202);
        t(210 + 220 * i, 1034, f[i] + '일', 52);
      });
    } else if (k === 16) {
      const gap = 772 / v.length,
        neg = Math.min(0, ...v),
        span = Math.max(...v.map(Math.abs)) || 1;
      const base = neg ? 571 : 520,
        scale = Math.min((765 - base) / span, neg ? 60 / -neg : Infinity);
      v.forEach((u, i) => {
        const b = 720 + (i - (v.length - 1) / 2) * gap,
          col = i === 0 ? A : u < 0 ? B : M;
        t(124, b, i + 1, 33, i < 3 ? A : G);
        logo(i, 201, b, v.length > 7 ? 53 : 66);
        t(254, b, labels[i], 39, W, 242, 'left');
        box(base + Math.min(u, 0) * scale, b - 12, Math.abs(u) * scale, 24, col);
        right(b, draft % 3 === 0 ? pct(u, true) : money(u), 44, col, 192);
      });
      if (neg) box(base, 362, 2, 716, G);
    } else if (k === 17 || k === 19) {
      const monthly = k === 19,
        [a, b] = monthly ? v.map(change) : v;
      const wins = a.map((u, i) => (u === b[i] ? -1 : Number(u < b[i])));
      [226, 854].forEach((z, i) => {
        logoIf(i, z);
        t(z, monthly ? 478 : 592, labels[i], 41, pair[i], 245);
      });
      function logoIf(i, z) {
        if (!monthly) logo(i, z, 451, 133);
      }
      t(540, 470, [0, 1].map((i) => wins.filter((w) => w === i).length).join(' : '), 99, W, 342);
      rule(673);
      const n = monthly ? 4 : 5,
        w = 880 / n;
      wins.forEach((z, i) => {
        const a = 100 + ((i % n) + 0.5) * w,
          b = monthly ? 748 + 128 * Math.floor(i / n) : 750 + 184 * Math.floor(i / n);
        t(a, b, monthly ? i + 1 + '월' : Y - 9 + i, 33, G);
        if (monthly || z < 0) t(a, b + (monthly ? 50 : 79), z < 0 ? '동률' : labels[z], 35, pair[z] || G, w - 15);
        else logo(z, a, b + 79, 71);
        if (!monthly) rule(b + 133, a - 49, 98, pair[z] || G);
      });
    } else if (k === 18) {
      const changes = change(v);
      const runs = [1, -1].map((s) => {
        let len = 0,
          n = 0,
          end = 0;
        changes.forEach((u, i) => {
          len = u * s > 0 ? len + 1 : 0;
          if (len > n) {
            n = len;
            end = i + 1;
          }
        });
        return { n, end };
      });
      const step = 886 / Math.max(8, ...runs.map((r) => r.n));
      runs.forEach(({ n, end }, j) => {
        const y = 409 + j * 382,
          col = [R, B][j];
        left(y, j ? '최장 연속 하락' : '최장 연속 상승', 42, G);
        right(y, n ? date(dates[end - n + 1]) + ' ~ ' + date(dates[end]) : '—', 39, G);
        left(y + 117, n + '거래일', 81, col);
        right(y + 117, pct(100 * (v[end] / v[end - n] - 1), true), 69, W, 392);
        for (let i = 0; i < n; i++) box(100 + i * step, y + 210, step * 0.9, 36, col);
      });
      rule(713);
    }
  };
})();
