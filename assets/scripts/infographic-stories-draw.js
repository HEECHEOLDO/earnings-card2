// 재무 카드의 공통 제목·출처·비율 변환을 적용한 뒤 차트 부분만 그린다.
(function () {
  'use strict';
  window.FinanceStories.paint = function (g, c, cache, dark) {
    const { ref: id, vals: v } = c;
    const [W, G, D, D2, B, Y, R, T, V, O, BG] = dark
      ? [
          '#f7f8fb',
          '#b5bdc9',
          '#262b32',
          '#343943',
          '#78afff',
          '#ffd369',
          '#ff747b',
          '#63e0b5',
          '#bd9bff',
          '#ff996d',
          '#060709',
        ]
      : [
          '#101216',
          '#555965',
          '#e1e6eb',
          '#bfc8d2',
          '#215ebe',
          '#986306',
          '#bf382d',
          '#097a57',
          '#7450b6',
          '#ae3662',
          '#fafaf8',
        ];
    const pal = [B, T, Y, O, V, R],
      pi = Math.PI;
    function rect(x, y, w, h, fill, rad = 0) {
      g.beginPath();
      g.roundRect(x, y, w, h, rad);
      g.fillStyle = fill;
      g.fill();
    }
    function ln(x, y, a, b, color = D2, w = 2, dash = []) {
      g.save();
      g.lineCap = 'round';
      g.strokeStyle = color;
      g.lineWidth = w;
      g.setLineDash(dash);
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(a, b);
      g.stroke();
      g.restore();
    }
    function circle(x, y, r, col) {
      g.beginPath();
      g.arc(x, y, r, 0, 2 * pi);
      g.fillStyle = col;
      g.fill();
    }
    function arc(x, y, r, start, end, col, bw = 12) {
      g.strokeStyle = col;
      g.lineWidth = bw;
      g.beginPath();
      g.arc(x, y, r, start, end);
      g.stroke();
    }
    function dot(x, y, col, r = 10) {
      circle(x, y, r + 4, BG);
      circle(x, y, r, col);
    }
    function txt(str, x, y, sz, col = W, align = 'left', limit = 890, weight = 780) {
      str = String(str);
      g.font = weight + ' ' + sz + "px 'Noto Sans KR', sans-serif";
      let a = g.measureText(str);
      if (a.width > limit) {
        sz = Math.floor((sz * limit) / a.width);
        g.font = weight + ' ' + sz + "px 'Noto Sans KR', sans-serif";
        a = g.measureText(str);
      }

      g.textBaseline = 'alphabetic';
      g.textAlign = 'left';
      g.fillStyle = col;
      let h = a.actualBoundingBoxAscent + a.actualBoundingBoxDescent,
        L = x - (align === 'right' ? a.width : align === 'center' ? a.width / 2 : 0),
        U = y - h / 2;
      g.fillText(str, L, U + a.actualBoundingBoxAscent);
    }
    const mid = (s, x, y, sz, cl = W, lim = 880, wt = 800) => txt(s, x, y, sz, cl, 'center', lim, wt),
      right = (s, x, y, sz, cl = W, lim = 880, wt = 800) => txt(s, x, y, sz, cl, 'right', lim, wt);
    function photo(k, x, y, w, h, round = false) {
      let im = cache[k];
      if (!im) throw Error('이미지 누락');
      let f = Math.min(w / im.width, h / im.height),
        a = im.width * f,
        b = im.height * f;
      g.save();
      if (round) {
        g.beginPath();
        g.arc(x, y, w / 2, 0, pi * 2);
        g.clip();
      }
      g.drawImage(im, x - a / 2, y - b / 2, a, b);
      g.restore();
    }
    function logo(k, x, y, size = 70) {
      photo(k, x, y, size, size, true);
    }
    const num = (v) => Math.round(v).toLocaleString('en-US'),
      pct = (v) => (v > 0 ? '+' : '') + v.toFixed(1) + '%',
      color = (v) => (v >= 0 ? R : B);

    function pairtop(s, y = 405) {
      for (let j = 0; j < 2; j++) {
        let x = [295, 785][j];
        logo(s.ks[j], x, y, 99);
        mid(c.names[j], x, y + 102, 44, [B, Y][j], 368);
      }
    }
    function bars() {
      let n = v.length,
        mx = Math.max(...v.map((r) => Math.abs(r[1]))),
        ht = 780 / n,
        y0 = 358;
      if (n < 5) {
        ht = 173;
        y0 = 736 - (ht * n) / 2;
      }
      v.forEach(([k, t, z, im], i) => {
        let col =
            t < 0
              ? B
              : [11, 15, 30, 32, 40, 43, 44, 45, 46, 54].includes(id)
                ? i === 0
                  ? Y
                  : B
                : i === 0
                  ? T
                  : pal[(i - 1) % 5] || T,
          y = y0 + ht * (i + 0.5);
        if (n >= 7) {
          if (im) logo(im, 125, y, 52);
          txt(k, im ? 168 : 100, y, 38, W, 'left', im ? 236 : 251);
          let x = im ? 425 : 309,
            w = ((777 - x) * Math.abs(t)) / mx;
          rect(x, y - 16, w, 32, col, 6);
          right(z, 982, y, 37, col, 190);
        } else {
          let y1 = y - 25;
          if (im) logo(im, 130, y1, 60);
          txt(k, im ? 179 : 100, y1, 45, W, 'left', 469);
          right(z, 985, y1, 51, col, 400);
          rect(100, y + 25, 880, 20, D, 10);
          rect(100, y + 25, (880 * Math.abs(t)) / mx, 20, col, 10);
        }
      });
    }
    function duel() {
      pairtop(v, 397);
      let mx = Math.max(...v.series.flatMap((r) => r.slice(0, 4)));
      for (let i = 0; i < 5; i++) {
        let y = 602 + 104 * i,
          a = v.series[0][i],
          b = v.series[1][i];
        if (i === 4) ln(97, y - 46, 983, y - 46);
        mid(v.labels[i], 540, y, i === 4 ? 40 : 36, G, 132);
        for (let j = 0; j < 2; j++) {
          let t = [a, b][j],
            co = j ? Y : B,
            win = j ? t > a : t > b,
            hero = i === 4;
          mid(num(t) + '억', j ? 787 : 293, y, hero ? 53 : 44, win ? co : G, 365, win ? 900 : 600);
          if (!hero) {
            let w = (318 * t) / mx;
            rect(j ? 629 : 451 - w, y + 34, w, 9, win ? co : D2, 4);
          }
        }
      }
    }
    function mirror() {
      pairtop(v);
      let mx = Math.max(...v.series.flat());
      v.labels.forEach((s, i) => {
        let y = 643 + 179 * i;
        mid(s, 540, y, 37, G);
        v.series.forEach((r, j) => {
          let w = (r[i] * 184) / mx,
            col = j ? Y : B;
          rect(j ? 625 : 455 - w, y - 16, w, 32, col, 4);
          mid(num(r[i]) + '원', j ? 905 : 175, y, 38, col, 155);
        });
      });
    }
    function duopic() {
      ln(540, 411, 540, 1040);
      v.forEach(([k, t, z, im], i) => {
        let x = i ? 770 : 310;
        let ph = c.pics[i];
        logo(ph, x, 605, 252);

        mid(k, x, 894, 47, W, 339);
        mid(z, x, 1013, 71, i ? Y : B, 406, 900);
      });
    }
    function wins() {
      let wins = v.filter(Boolean).length;
      for (let j = 0; j < 2; j++) {
        let x = j ? 782 : 298,
          k = c.ks[j];
        logo(k, x, 426, 123);
        mid(c.names[j], x, 550, 45);
        mid((j ? 10 - wins : wins) + '승', x, 662, 94, j ? B : R);
      }
      for (let i = 0; i < 10; i++) {
        let x = 191 + (i % 5) * 174,
          y = i < 5 ? 836 : 1018;
        logo(c.ks[v[i] ? 0 : 1], x, y, 76);
        mid(2016 + i, x, y + 76, 33, G);
      }
    }
    function bubble() {
      let m = Math.max(...v.map((r) => r[1]));
      for (let i = 0; i < 2; i++) {
        let [name, n, val, k] = v[i],
          x = i ? 783 : 299,
          co = i ? Y : B,
          r = 185 * Math.sqrt(n / m);
        circle(x, 626, r, co);
        logo(k, x, 626, Math.min(r * 1.15, 139));
        mid(name, x, 905, 49, W, 400);
        mid(val, x, 1015, 68, co, 416, 890);
      }
    }
    function compare() {
      pairtop(v, 411);
      for (let i = 0; i < 2; i++) {
        let y = 620 + i * 252;
        mid(v.labels[i], 540, y, 37, G);
        let mx = Math.max(...v.series.map((r) => r[i]));
        v.series.forEach((a, j) => {
          let x = j ? 785 : 295,
            co = j ? Y : B;
          mid(num(a[i]) + '억 원', x, y + 84, 59, co, 400);
          rect(x - 174, y + 147, 348, 21, D, 6);
          rect(x - 174, y + 147, (348 * a[i]) / mx, 21, co, 6);
        });
      }
    }
    function clock() {
      let x = 540,
        y = 540;
      for (let i = 0; i <= 60; i++) {
        let a = ((i / 60) * 1.2 + 0.9) * pi,
          co = i % 5 ? D2 : B,
          r = i % 5 ? 205 : 190;
        ln(
          x + Math.cos(a) * r,
          y + Math.sin(a) * r,
          x + Math.cos(a) * 216,
          y + Math.sin(a) * 216,
          co,
          i % 5 ? 3 : 6,
        );
      }
      logo(c.ks[0], 540, 454, 89);
      mid(v[0][0], 540, 569, 48, G);
      mid(v[0][1], 540, 684, 102, Y, 846, 900);
      v.slice(1).forEach(([k, z], i) => {
        let yy = 826 + i * 111;
        ln(110, yy - 54, 970, yy - 54);
        txt(k, 111, yy, 43, G);
        right(z, 970, yy, 54, W);
      });
    }
    function tworows() {
      let lab = c.labs || ['매출', '영업이익'];
      mid(lab[0], 535, 406, 41, G);
      mid(lab[1], 850, 406, 41, G);
      v.forEach(([k, t, u, im], i) => {
        let y = 492 + ((i + 0.5) * 610) / v.length;
        ln(97, y - 305 / v.length, 981, y - 305 / v.length);
        if (im) logo(im, 133, y, 68);
        txt(k, im ? 191 : 100, y, 44, W, 'left', im ? 187 : 275);
        [t, u].forEach((p, j) => {
          let x = j ? 850 : 535;
          mid(pct(p), x, y, 52, color(p), 250);
        });
      });
    }
    function slope() {
      let a = v.slice().sort((a, b) => b[1] - a[1]),
        b = v.slice().sort((a, b) => b[2] - a[2]),
        h = 623 / (v.length - 1),
        yy = (i) => 464 + i * h;
      (c.labs || ['매출 순위', '영업이익 순위']).forEach((k, i) => mid(k, i ? 819 : 261, 365, 39, G));
      for (let i = 0; i < a.length; i++) {
        let t = a[i],
          j = b.indexOf(t),
          co = pal[i];
        let n = i + 1,
          m = j + 1;
        ln(407, yy(i), 673, yy(j), co, 8);
        dot(407, yy(i), co);
        dot(673, yy(j), co);
        txt(n, 103, yy(i), 46, co);
        right(t[0], 363, yy(i), 39, W, 208);
        txt(t[0], 718, yy(j), 39, W, 'left', 205);
        right(m, 979, yy(j), 46, co);
      }
    }
    function signed() {
      let mx = Math.max(...v.map((r) => Math.abs(r[1]))),
        h = 725 / v.length;
      ln(414, 369, 414, 1104, '#788391', 2);
      v.forEach(([name, n, z], i) => {
        let y = 369 + h * (i + 0.5),
          w = (Math.abs(n) / mx) * 326,
          co = color(n);
        txt(name, 96, y, 39, W, 'left', 192);
        rect(n < 0 ? 414 - w : 414, y - 29, w, 58, co, 4);
        right(z, 984, y, 41, co, 238);
      });
    }
    function ring() {
      let a = -pi / 2,
        total = v.reduce((t, k) => t + k[1], 0),
        cols = id === 34 ? [B, R, G] : [B, T, Y];
      if (id === 34) txt('국내 상장 종목', 598, 457, 35, G);

      v.forEach(([t, n], i) => {
        let y = (id === 34 ? 572 : 515) + i * 165,
          b = a + (pi * 2 * n) / total;
        arc(321, 730, 184, a + 0.008, b - 0.008, cols[i], 74);
        a = b;
        circle(604, y, 12, cols[i]);
        txt(t, 635, y, 42, W);
        right(id === 34 ? num(n) + '종목' : ((n / total) * 100).toFixed(1) + '%', 984, y + 60, 51, cols[i]);
      });
      mid(c.center, 321, 681, 39, G);
      mid(c.hero, 321, 760, 66, id === 34 ? R : W, 252);
    }
    function rings() {
      logo('AMZN', 540, 438, 112);
      v.forEach(([n, p], i) => {
        let x = 308 + i * 464,
          co = [B, Y][i];
        arc(x, 761, 173, 0, 2 * pi, D, 60);
        arc(x, 761, 173, -pi / 2, p * 2 * pi - pi / 2, co, 60);
        mid((p * 100).toFixed(1) + '%', x, 761, 71, co, 275);
        mid(n, x, 1052, 51);
      });
    }

    function bump() {
      for (let j = 0; j < 3; j++) {
        let y = 580 + 172 * j;
        txt(j + 1 + '위', 98, y, 39, G);
        ln(235, y, 936, y, D, 3);
      }
      v.forEach(([n, r, k], j) => {
        let x = 110 + 327 * j,
          co = pal[j];
        logo(k, x + 27, 408, 64);
        txt(n, x + 79, 408, 40, co);
        r.forEach((a, u) => {
          let b = 238 + u * 345,
            y = 408 + a * 172;
          if (!j) mid(2023 + u, b, 1044, 34, G);
          if (u) ln(b - 345, 408 + 172 * r[u - 1], b, y, co, 10);
          dot(b, y, co, 16);
        });
      });
    }
    function radar() {
      const pt = (a, d) => [540 + Math.sin((pi * a) / 2) * d, 736 - Math.cos((pi * a) / 2) * d];
      for (let j = 0; j < 4; j++) {
        ln(540, 736, ...pt(j, 238), D2);
        for (let d = 77; d <= 231; d += 77) ln(...pt(j, d), ...pt(j + 1, d), D2, 3);
        let [x, y] = pt(j, j % 2 ? 343 : 321);
        mid(j + 1 + '분기', x, y - 49, 35, G);
        v.series.forEach((r, u) => {
          const n = c.names[u],
            k = c.ks[u];
          let co = u ? Y : B;
          mid(r[j].toFixed(1) + '%', x, y + u * 48, 39, co);
          ln(...pt(j, r[j] * 3.85), ...pt(j + 1, r[(j + 1) % 4] * 3.85), co, 7);
          dot(...pt(j, r[j] * 3.85), co, 10);
          if (!j) {
            logo(k, 140 + u * 567, 404, 70);
            txt(n, 194 + u * 567, 404, 39, co);
          }
        });
      }
    }
    function split() {
      logo(c.ks[0], 540, 429, 132);
      v.forEach(([k, t], i) => {
        let y = 601 + 280 * i;
        mid(k, 540, y, 43, G);
        mid(pct(t), 540, y + 130, 120, color(t));
      });
      ln(200, 805, 880, 805);
    }
    function quad() {
      let cx = 540,
        cy = 724;
      ln(111, cy, 967, cy, '#576171', 3);
      ln(cx, 415, cx, 1034, '#576171', 3);
      mid('영업이익 증가', cx, 373, 38, R);
      mid('영업이익 감소', cx, 1086, 38, B);
      for (let [k, a, b, im] of v) {
        let x = b > 0 ? 765 : 312,
          y = a > 0 ? 478 : 825;
        logo(im, x, y, 71);
        mid(k, x, y + 77, 41, W, 373);
        mid('주가 ' + pct(b), x, y + 141, 37, color(b));
        mid('이익 ' + pct(a), x, y + 196, 37, color(a));
      }
    }

    function matrix() {
      c.years.forEach((year, j) => mid(year + '년', 432 + j * 218, 395, 36, G));
      v.forEach(([name, values, k], i) => {
        const y = 505 + i * 135,
          co = pal[i],
          mx = Math.max(...values);
        logo(k, 128, y, 54);
        txt(name, 170, y, 37, W, 'left', 171);
        values.forEach((value, j) => {
          const x = 432 + j * 218;
          g.save();
          g.globalAlpha = 0.12 + (0.88 * value) / mx;
          rect(x - 78, y - 32, 156, 64, co, 9);
          g.restore();
          if (value === mx) circle(x, y + 49, 8, co);
        });
      });
    }
    function small() {
      v.forEach(([n, r, k], j) => {
        const x = 98 + (j % 2) * 466,
          y = 389 + Math.floor(j / 2) * 384,
          co = pal[j],
          m = Math.max(...r);
        logo(k, x + 33, y + 20, 66);
        txt(n, x + 86, y + 20, 44, W, 'left', 305);
        right('최고 ' + c.years[r.indexOf(m)] + '년', x + 400, y + 91, 34, co);
        ln(x, y + 264, x + 402, y + 264);
        r.forEach((a, z) => {
          const h = (130 * a) / m;
          rect(x + 13 + 139 * z, y + 263 - h, 96, h, a === m ? co : D2, 4);
          mid(c.years[z], x + 61 + 139 * z, y + 304, 32, G);
        });
      });
    }
    function dumb() {
      const mx = Math.max(...v.map((r) => r[2]));
      [c.years[0], c.years[2]].forEach((year, j) => {
        circle(312 + 325 * j, 384, 12, j ? T : B);
        txt(year + '년', 341 + 325 * j, 384, 38, G);
      });
      v.forEach(([name, a, b, k], i) => {
        const y = 468 + ((i + 0.5) * 635) / v.length;
        logo(k, 124, y, 53);
        txt(name, 166, y, 37, W, 'left', 257);
        const x = 469 + (484 * a) / mx,
          z = 469 + (484 * b) / mx;
        ln(469, y, z < 770 ? z : 953, y, D, 5);
        const dy = z - x < 40 ? 17 : 7;
        ln(x, y - dy, z, y + dy, G, 6);
        dot(x, y - dy, B, 11);
        dot(z, y + dy, T, 11);
        if (z < 770) {
          const label = z + 40;
          txt(num(a) + '원', label, y - 26, 35, B, 'left', 170);
          txt(num(b) + '원', label, y + 26, 35, T, 'left', 170);
        } else {
          mid(num(a) + '원', Math.min(x, 885), y - 43, 34, B, 176);
          mid(num(b) + '원', Math.min(z, 885), y + 43, 34, T, 180);
        }
      });
    }
    const plots = {
      split,
      quad,
      matrix,
      small,
      dumb,
      bump,
      radar,
      bars,
      duel,
      mirror,
      duopic,
      wins,
      bubble,
      compare,
      clock,
      tworows,
      slope,
      signed,
      ring,
      rings,
    };
    g.save();
    g.translate(540, 726);
    const scale = g.__cardAR === 1 ? 0.92 : 0.96;
    g.scale(scale, scale);
    g.translate(-540, -730);
    plots[c.kind]();
    g.restore();
  };
})();
