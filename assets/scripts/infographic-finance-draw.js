// 기업 재무 카드. 화면 미리보기와 모든 해상도의 PNG가 같은 좌표와 계산식을 사용한다.
(function () {
  'use strict';
  function draw(x, { id, keys, names, D, img, year, fx, quarter, h1, src, paintBack, story, series }) {
    const k = keys[0],
      pool = keys;
    const dark = window.CardTheme.isDark();
    // 투명 제품 사진과 사용자 배경 레이어를 유지하면서 고해상도 PNG의 용량을 줄인다.
    window.CardTheme.raw(() => {
      x.fillStyle = dark ? '#060709' : '#fafaf8';
      x.fillRect(0, 0, 1080, 1350);
    })();
    if (paintBack) paintBack(x);
    x.fillStyle = '#101216';
    const branded =
      [2, 3, 4, 6, 11, 12, 22, 131, 135, 137, 141, 148, 149, 150].includes(id) ||
      (id >= 35 && id <= 54) ||
      (id >= 95 && id <= 104) ||
      (id >= 115 && id <= 124);
    const logo = (branded || (series && keys.length===1 && img[k])) ? img[k] : null;
    // 4:5는 기존 안전 여백을 유지한다. 가로 저장은 CardRatio의 실제 오른쪽 경계로 두 열을 나눈다.
    if (x.__cardR > 980) {
      const wide = x.__cardAR > 1.6;
      const size = wide ? 1.35 : 1.1;
      const leftWidth = x.__cardR - 100 - 880 * size - (wide ? 90 : 62);
      // 짧은 제목은 굳이 줄이지 않는다. 공통 제목의 최대 글꼴과 로고 폭을 기준으로 잡는다.
      const [title, sub = ''] = String(h1).split(' / ');
      x.save();
      x.font = "900 92px 'Noto Sans KR', sans-serif";
      const titleWidth = x.measureText(title).width + (logo ? 98 : 0);
      x.font = "900 60px 'Noto Sans KR', sans-serif";
      const needed = Math.min(880, Math.max(titleWidth, x.measureText(sub).width));
      const scale = Math.min(wide ? 1.2 : 1.05, leftWidth / Math.max(1, needed));
      x.translate(100, 610 - 80 * scale);
      x.scale(scale, scale);
      x.translate(-100, -135);
      window.__vcTitle(x, h1, logo);
      x.restore();
      dateLine(leftWidth, 610 + 80 * scale + 50, wide ? 39 : 34);
      // 원, 사진, 숫자를 같은 배율로 키워 원래 차트의 비례와 간격을 보존한다.
      x.save();
      x.translate(x.__cardR - 440 * size, 665);
      x.scale(size, size);
      x.translate(-540, -725);
      motionPaint();
      x.restore();
    } else {
      window.__vcTitle(x, h1, logo);
      if (x.__cardAR === 1) dateLine(880, 1130, 27);
      else window.__vcFoot(x, src);
      motionPaint();
    }

    function motionPaint() {
      if (!x.motion || id === 1) return window.CardTheme.raw(paint)();
      // 가로 카드도 제목·기준일은 그대로 두고 실제 도표 좌표에서만 펼친다.
      const horizontal = series || story || keys.length < 2;
      const t = x.motion.ease(x.motion.p);
      x.save();
      x.beginPath();
      x.rect(0, 0, horizontal ? 1080 * t : 1080, horizontal ? 1350 : 1350 * t);
      x.clip();
      try { window.CardTheme.raw(paint)(); } finally { x.restore(); }
    }

    function dateLine(width, y, px) {
      if (!src) return;
      x.save();
      x.strokeStyle = '#E6E4DD';
      x.lineWidth = 2;
      x.beginPath();
      x.moveTo(100, y);
      x.lineTo(100 + width, y);
      x.stroke();
      x.fillStyle = '#3A3E46';
      x.font = "700 " + px + "px 'Noto Sans KR', sans-serif";
      x.textAlign = 'left';
      x.textBaseline = 'middle';
      const lines = x.__cardAR > 1.2 ? src.split(/ · (?=환율 )/) : [src];
      lines.forEach((str,i) => {
        let size = px;
        while (size > 20 && x.measureText(str).width > width)
          x.font = '700 ' + (--size) + 'px "Noto Sans KR", sans-serif';
        x.fillText(str, 100, y + px * (1.05 + 1.35 * i), width);
      });
      x.restore();
    }
    function paint() {
      if (series) return window.FinanceSeries.paint(x,series,keys,img,dark);
      if (story) return window.FinanceStories.paint(x, story, img, dark);
      const [W, G, L, B, O, Y, M, V, P, F] = dark
          ? [
              '#f5f6f8',
              '#b4b9c2',
              '#363940',
              '#76aeff',
              '#ff8363',
              '#ffd465',
              '#62e3b5',
              '#b69cff',
              '#ff88b4',
              '#15171b',
            ]
          : [
              '#101216',
              '#585d65',
              '#d6d9df',
              '#225db8',
              '#bf4529',
              '#94670d',
              '#087656',
              '#8056be',
              '#ae3662',
              '#e8e9ec',
            ],
        A = '005930',
        H = '000660';
      const colors = {
        [A]: B,
        [H]: O,
        AMZN: '#ffb856',
        META: B,
        NFLX: '#ff5960',
        GOOGL: M,
        UBER: W,
        ABNB: P,
        PLTR: V,
        KO: '#ff6269',
        MCD: Y,
      };
      const tech = ['AMZN', 'META', 'NFLX', 'GOOGL', 'UBER', 'ABNB', 'PLTR'],
        q = '2026Q3',
        old = '2025Q3',
        kr = [A, H],
        R = (k, i = 0) => D[k][1][i],
        growth = (k, i = 0) => 100 * (R(k, i) / D[k][0][i] - 1),
        m = (k, i = 1, y = 1) => (100 * D[k][y][i]) / D[k][y][0],
        km = (k, t = q) => (D[k][t][1] / D[k][t][0]) * 100;
      const rank = (i) => tech.slice().sort((a, b) => R(b, i) - R(a, i));
      const f = (n, d = 1) => {
          if (!Number.isFinite(n)) throw Error('값 누락');
          d = Math.min(1, d);
          return n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
        },
        pct = (n) => f(n) + '%',
        sg = (n, d = 1) => (n > 0 ? '+' : '') + f(n, d);
      function line(a, b, c, d, color = L, w = 2, dash = []) {
        x.save();
        x.beginPath();
        x.setLineDash(dash);
        x.lineWidth = w;
        x.strokeStyle = color;
        x.moveTo(a, b);
        x.lineTo(c, d);
        x.stroke();
        x.restore();
      }
      function box(a, b, w, h, c, r = 0) {
        x.fillStyle = c;
        x.beginPath();
        x.roundRect(a, b, w, h, r);
        x.fill();
      }
      function dot(a, b, r, c) {
        x.fillStyle = c;
        x.beginPath();
        x.arc(a, b, r, 0, 7);
        x.fill();
      }
      function arc(a, b, r, frac, w, c, st = -Math.PI / 2) {
        x.beginPath();
        x.arc(a, b, r, st, st + Math.PI * 2 * frac);
        x.strokeStyle = c;
        x.lineWidth = w;
        x.stroke();
      }
      function logo(k, a, b, d = 57) {
        x.save();
        dot(a, b, d / 2, 'white');
        x.clip();
        x.drawImage(img[k], a - d / 2, b - d / 2, d, d);
        x.restore();
      }
      function label(k, a, b, d = 48) {
        logo(k, a + d / 2, b, d);
        t(names[k], a + d + 14, b, 36, W, 800);
      }
      function t(v, a, b, s = 36, c = W, w = 800, align = 'left', max = 880) {
        x.fillStyle = c;
        x.textBaseline = 'middle';
        x.textAlign = align;
        x.letterSpacing = '-0.025em';
        do {
          x.font = w + ' ' + s + 'px "Noto Sans KR"';
          s--;
        } while (x.measureText(v).width > max && s >= 23);
        x.fillText(v, a, b);
        x.letterSpacing = '0px';
      }
      const mid = (v, a, b, s, c = W, w = 800, max = 870) => t(v, a, b, s, c, w, 'center', max),
        rt = (v, a, b, s, c = W, w = 800, max = 870) => t(v, a, b, s, c, w, 'right', max);
      function pic(k, a, b, w, h) {
        const im = img[k],
          scale = Math.min(w / im.width, h / im.height),
          ww = im.width * scale,
          hh = im.height * scale;
        x.drawImage(im, a + (w - ww) / 2, b + (h - hh) / 2, ww, hh);
      }
      function gauge(k, cx, cy, v) {
        arc(cx, cy, 155, 1, 31, L);
        arc(cx, cy, 155, Math.min(1, v), 31, colors[k]);
        logo(k, cx, cy, 150);
      }
      function film(a, b, w, h) {
        box(a, b, w, h, '#18191e', 12);
        for (let j = 0; j < 14; j++) {
          for (let z of [0, 1]) box(a + 13 + (j * (w - 22)) / 14, b + (z ? h - 26 : 10), 32, 16, '#060709', 3);
        }
        for (let j = 0; j < 3; j++) {
          let px = a + 14 + ((w - 20) * j) / 3;
          box(px, b + 40, (w - 20) / 3 - 12, h - 80, ['#2e111b', '#4d161c', '#741822'][j], 4);
        }
        logo('NFLX', a + w / 2, b + h / 2, h * 0.4);
      }
      function tag(k, cx, y, s = 35) {
        logo(k, cx - (names[k].length * s + 12) / 2, y, s + 10);
        mid(names[k], cx + 24, y, s, W, 800);
      }
      Object.keys(names).forEach((k, i) => {
        if (!colors[k]) colors[k] = [B, M, O, Y, V, P][i % 6];
      });
      const nm = (k) => m(k, 2),
        prev = (k) => m(k, 2, 0),
        jump = (k) => nm(k) - prev(k),
        delta = (k, i) => R(k, i) - D[k][0][i],
        ph = (k) => k === 'KO' || k === 'MCD';
      function sep(y) {
        line(102, y, 977, y, L, 2);
      }
      function who(k, cx, y, w = 176) {
        if (ph(k)) {
          pic(k == 'KO' ? 'bottle' : 'bigmac', cx - w * 0.74, y - w * 0.55, w * 1.48, w * 1.1);
        } else logo(k, cx, y, w * 0.83);
      }
      function big(k, cx, y, c) {
        who(k, cx, y, 189);
        mid(names[k], cx, y + 142, 42, c);
      }
      const gg = 'GOOGL',
        am = 'AMZN',
        mt = 'META',
        nf = 'NFLX',
        pl = 'PLTR',
        ko = 'KO',
        mc = 'MCD';
      const dayCount = (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 86400000;
      const ni = (k) => R(k, 2),
        rv = (k) => R(k),
        money = (n, signed = false) => window.FinanceCards.won(n, fx, signed);
      function ids(arr, cx, y, d) {
        let gap = d * 1.21;
        arr.forEach((k, i) => logo(k, cx + (i - (arr.length - 1) / 2) * gap, y, d));
      }
      function heading(s, a, b, c = W, sz = 44) {
        mid(s, a, b, sz, c, 850, 416);
      }
      function row(k, y, n, c = W) {
        label(k, 105, y, 62);
        rt(n, 976, y, 50, c, 900, 472);
      }
      function bar(y, w, c) {
        box(104, y, 872, 45, F, 6);
        box(104, y, 872 * w, 45, c, 6);
      }
      function center(s, y, size = 70, c = W) {
        mid(s, 540, y, size, c, 900, 866);
      }
      function two(a, b) {
        heading(a, 310, 540);
        heading(b, 770, 540);
        line(540, 394, 540, 1035);
      }
      switch (id) {
        // 제품 사진 대결
        case 1: {
          ['KO', 'MCD'].forEach((k, i) => {
            if (x.motion) { x.save(); x.globalAlpha = x.motion.step(i, 2, .63); }
            let a = 316 + 448 * i;
            let scale = i === 1 ? 0.85 : 1;
            pic(i ? 'bigmac' : 'bottle', a - 212 * scale, 543.5 - 212.5 * scale, 424 * scale, 425 * scale);
            tag(k, a, 818, 39);
            if (x.motion) x.globalAlpha = x.motion.ease((x.globalAlpha - .54) / .46);
            mid(f(m(k, 2), 2) + '달러', a, 943, 77, colors[k], 900, 411);
            if (x.motion) x.restore();
          });
          line(540, 400, 540, 978, L);

          return;
        }
        // 로고와 핵심 수치
        case 2: {
          logo(H, 763, 570, 258);
          t('한 분기 매출', 100, 455, 41, G);
          t(f(D[H][q][0], 2) + '조 원', 100, 558, 94, O, 900, 'left', 417);
          t('전년 연간의 ' + pct((100 * D[H][q][0]) / D[H]['2025FY'][0]), 100, 684, 44, W);
          ['2025FY', q].forEach((k, i) => {
            let y = 862 + i * 111,
              v = D[H][k][0];
            t(i ? '26년 3분기' : '25년 연간', 100, y, 33);
            box(301, y - 18, (v / Math.max(D[H][q][0], D[H]['2025FY'][0])) * 453, 36, i ? O : '#737a85', 6);
            rt(f(v, 2) + '조 원', 980, y, 36);
          });

          return;
        }
        // 필름과 성장률
        case 3: {
          film(105, 362, 868, 290);
          ['매출', '영업이익', '순이익'].forEach((u, i) => {
            let a = 243 + 297 * i;
            if (i) line(a - 150, 742, a - 150, 989, L);
            mid(u, a, 769, 38, G);
            mid(sg(growth('NFLX', i)) + '%', a, 870, 62, i == 1 ? '#ff6269' : W, 900, 265);
            mid(money(R('NFLX', i)), a, 965, 33, G);
          });

          return;
        }
        // 영업비용과 영업이익
        case 4: {
          let mr = km(A) / 100;
          logo(A, 331, 700, 252);
          arc(331, 700, 213, 1, 30, '#343e52');
          arc(331, 700, 213, mr, 30, B);
          [
            ['영업이익', mr, B],
            ['영업비용', 1 - mr, G],
          ].forEach(([s, n, c], i) => {
            let y = 504 + i * 236;
            dot(634, y, 12, c);
            t(s, 663, y, 41);
            t(f(n * 100, 2) + '원', 619, y + 104, 74, c, 900, 'left', 354);
          });

          return;
        }
        // 로고와 양방향 막대
        case 5: {
          logo('AMZN', 316, 481, 224);
          logo('META', 745, 481, 224);
          mid('아마존', 316, 648, 40, Y);
          mid('메타', 745, 648, 40, B);
          ['매출', '영업이익'].forEach((r, i) => {
            let a = R('AMZN', i) / 100,
              b = R('META', i) / 100,
              y = 774 + 153 * i;
            mid(r, 540, y, 35, G);
            t(money(a * 100), 100, y, 44, Y, 800, 'left', 319);
            rt(money(b * 100), 978, y, 44, B, 800, 319);
            let k = 428 / Math.max(a, b);
            box(534 - a * k, y + 46, a * k, 37, Y, 5);
            box(546, y + 46, b * k, 37, B, 5);
          });

          return;
        }
        // 이익률과 가정 계산
        case 6: {
          gauge(H, 788, 600, km(H) / 100);
          mid('기존 ' + pct(km(H)), 788, 824, 36, G);
          t('영업이익 변화', 101, 479, 42, G);
          t('+' + f(D[H][q][0] * 100, 0) + '억 원', 101, 604, 72, M, 900, 'left', 450);
          t('매출 고정 가정', 101, 730, 38, G);
          line(100, 913, 980, 913, L);
          t('분기 매출', 100, 992, 36, G);
          rt(f(D[H][q][0], 2) + '조 원 × 1%', 978, 992, 48);

          return;
        }
        // 순위 교차선
        case 7: {
          t('매출', 100, 371, 40, G);
          rt('영업이익', 980, 371, 40, G);
          rank(0).forEach((k, i) => {
            const j = rank(1).indexOf(k),
              a = 467 + i * 88,
              b = 467 + j * 88,
              c = colors[k];
            t(i + 1, 101, a, 39, G);
            logo(k, 193, a, 55);
            t(names[k], 243, a, 37);
            x.strokeStyle = c;
            x.lineWidth = 7;
            x.beginPath();
            x.moveTo(435, a);
            x.bezierCurveTo(530, a, 550, b, 647, b);
            x.stroke();
            dot(435, a, 10, c);
            dot(647, b, 10, c);
            rt(names[k], 840, b, 37, c);
            logo(k, 888, b, 55);
            rt(j + 1, 978, b, 39, G);
          });

          return;
        }
        // 로고 산점도
        case 8: {
          const pos = (k) => [173 + growth(k) * 12.2, 982 - m(k) * 12.5];
          t('영업이익률', 100, 374, 34, G);
          [0, 10, 20, 30, 40].forEach((v) => {
            let y = 982 - v * 12.5;
            line(174, y, 956, y, L, 2, [6, 7]);
            rt(v + '%', 163, y, 29, G);
          });
          [0, 20, 40, 60].forEach((v) => {
            let a = 173 + v * 12.2;
            line(a, 440, a, 982, L, 2, [6, 7]);
            mid(v + '%', a, 1020, 29, G);
          });
          tech.forEach((k) => {
            const [a, b] = pos(k);
            let [dx, dy] = {
              PLTR: [0, -66],
              NFLX: [89, 17],
              GOOGL: [-83, -35],
              META: [85, -8],
              ABNB: [94, 9],
              AMZN: [-79, -35],
              UBER: [75, 28],
            }[k];
            let ux = a + dx,
              uy = b + dy;
            line(a, b, ux, uy, colors[k], 2.7);
            dot(a, b, 8, colors[k]);
            logo(k, ux, uy, 52);
            let offs = {
              PLTR: [0, -52],
              NFLX: [93, 0],
              GOOGL: [-7, -55],
              META: [74, 0],
              ABNB: [118, 0],
              AMZN: [-12, -55],
              UBER: [74, 0],
            }[k];
            mid(names[k], ux + offs[0], uy + offs[1], 31, W, 750);
          });
          rt('전년 대비 매출 증가율', 979, 1103, 35, G);

          return;
        }
        // 양수와 음수 막대
        case 9: {
          ['회사', '매출 증가율', '순이익 증가율'].forEach((s, i) => t(s, [100, 353, 695][i], 375, 36, G));
          ['META', 'ABNB', 'AMZN', 'NFLX', 'GOOGL', 'UBER'].forEach((k, i) => {
            let b = 478 + i * 98;
            label(k, 100, b, 46);
            [0, 2].forEach((j, l) => {
              const val = growth(k, j),
                a = l ? 728 : 387;
              line(a, b - 28, a, b + 28, '#8b919c');
              box(Math.min(a, a + val * 3.36), b - 14, Math.abs(val) * 3.36, 28, val < 0 ? B : O, 3);
              rt(sg(val) + '%', l ? 977 : 632, b, 34, val < 0 ? B : W);
            });
          });

          return;
        }
        // 로고 도넛과 비중표
        case 10: {
          const sum = tech.reduce((u, k) => u + R(k, 1), 0);
          let st = -Math.PI / 2;
          rank(1).forEach((k, i) => {
            let v = R(k, 1) / sum;
            arc(323, 697, 185, v, 65, colors[k], st);
            st += 2 * Math.PI * v;
            let b = 421 + 93 * i;
            label(k, 602, b, 42);
            rt(pct(100 * v), 978, b, 37, colors[k]);
          });
          mid('영업이익 합계', 323, 644, 34, G);
          mid(money(sum).split(' ')[0], 323, 710, 57, W, 900, 278);
          mid('원', 323, 780, 31, G);

          return;
        }
        // 손익 흐름도
        case 11: {
          const am = m('AMZN') / 100;
          function band(u, v, dy, c) {
            x.fillStyle = c;
            x.beginPath();
            x.moveTo(165, u);
            x.bezierCurveTo(414, u, 435, v, 670, v);
            x.lineTo(670, v + dy);
            x.bezierCurveTo(435, v + dy, 414, u + dy, 165, u + dy);
            x.fill();
          }
          t('매출 100달러', 100, 396, 46, W);
          band(507, 452, 458 * am, '#d59b3b');
          band(507 + 458 * am, 618, 458 * (1 - am), '#414753');
          box(120, 507, 45, 458, W, 4);
          box(670, 452, 32, 458 * am, Y, 4);
          box(670, 618, 32, 458 * (1 - am), '#838c9a', 4);
          t('영업이익', 737, 429, 37, G);
          t(f(am * 100, 2) + '달러', 737, 513, 55, Y, 900, 'left', 239);
          t('영업비용', 737, 773, 37, G);
          t(f((1 - am) * 100, 2) + '달러', 737, 859, 55, W, 900, 'left', 239);

          return;
        }
        // 증감 폭포 차트
        case 12: {
          const [r0, o0] = D[A][old],
            [r1, o1] = D[A][q],
            vol = ((r1 - r0) * o0) / r0,
            mix = o1 - o0 - vol;
          const wf = [o0, vol, mix, o1],
            yh = (v) => 970 - v * 4.85;
          wf.forEach((v, i) => {
            let a = 116 + i * 224,
              lo = [0, o0, o0 + vol, 0][i],
              hi = lo + v,
              c = [G, B, M, W][i];
            if (i != 3) line(a + 171, yh(hi), a + 224, yh(hi), G, 2, [5, 5]);
            box(a, yh(hi), 171, yh(lo) - yh(hi), c, 6);
            mid((i == 1 || i == 2 ? '+' : '') + f(v, 2), a + 85, yh(hi) - 55, 48, c);
            mid(['25년 3분기', '매출 효과', '이익률 효과', '26년 3분기'][i], a + 85, 1017, 34, G);
          });
          t('단위 조 원', 101, 388, 35, G);

          return;
        }
        // 기준점 지수 추이
        case 13: {
          kr.forEach((k, j) => {
            label(k, 104 + 441 * j, 398, 51);
            rt(f((D[k][q][1] / D[k]['2026Q1'][1]) * 100), 512 + j * 455, 398, 48, colors[k]);
          });
          const idx = (k, i) => (100 * D[k]['2026Q' + (i + 1)][1]) / D[k]['2026Q1'][1],
            iy = (v) => 951 - (v - 100) * 3.27;
          [100, 150, 200].forEach((v) => {
            line(193, iy(v), 938, iy(v), L, 2, [6, 7]);
            rt(v, 166, iy(v), 31, G);
          });
          kr.forEach((k, j) => {
            for (let i = 0; i < 3; i++) {
              let a = 235 + 321 * i,
                b = iy(idx(k, i));
              if (i) line(a - 321, iy(idx(k, i - 1)), a, b, colors[k], 8);
              dot(a, b, 15, colors[k]);
              if (i) mid(f(idx(k, i)), a, b + (j ? -65 : 66), 39, colors[k]);
            }
          });
          [1, 2, 3].forEach((u, i) => mid(u + '분기', 235 + i * 321, 1013, 35, G));

          return;
        }
        // 매출과 이익 증감률
        case 14: {
          ['매출', '영업이익', '순이익'].forEach((v, i) => mid(v, 429 + 217 * i, 384, 36, G));
          [...tech]
            .sort((a, b) => growth(b) - growth(a))
            .forEach((k, i) => {
              let y = 461 + i * 87;
              label(k, 102, y, 44);
              [0, 1, 2].forEach((j) => {
                let a = 355 + j * 217,
                  v = growth(k, j);
                box(a - 14, y - 31, 9, 62, v < 0 ? B : O, 4);
                t(sg(v) + '%', a + 9, y, 39, v < 0 ? B : O, 800, 'left', 177);
              });
              if (i < 6) line(100, y + 44, 980, y + 44, L, 1);
            });

          return;
        }
        // 이익률 전후 점 비교
        case 15: {
          dot(125, 379, 13, G);
          t(year - 1 + '년', 153, 379, 34, G);
          dot(383, 379, 13, M);
          t(year + '년', 411, 379, 34, M);
          rt('변화폭', 978, 379, 34, G);
          [...tech]
            .sort((a, b) => m(b) - m(b, 1, 0) - m(a) + m(a, 1, 0))
            .forEach((k, i) => {
              let b = 467 + i * 86;
              label(k, 102, b, 45);
              line(351, b, 777, b, L, 3);
              let a = 351 + m(k, 1, 0) * 9.45,
                c = 351 + m(k) * 9.45;
              line(a, b, c, b, '#727b88', 6);
              dot(a, b, 16, G);
              dot(c, b, 9, M);
              rt(sg(m(k) - m(k, 1, 0)) + '%p', 978, b, 36, W);
            });
          [0, 20, 40].forEach((v) => mid(v + '%', 351 + 9.45 * v, 1054, 30, G));

          return;
        }
        // 100칸 그림표
        case 16: {
          ['NFLX', 'AMZN'].forEach((k, i) => {
            let a = 123 + i * 454,
              c = colors[k],
              v = m(k);
            tag(k, a + 190, 395, 40);
            for (let j = 0; j < 100; j++) {
              let h = a + 39 * (j % 10),
                l = 477 + 39 * (9 - Math.floor(j / 10));
              box(h, l, 33, 33, L, 5);
              let f = Math.min(1, Math.max(0, v - j));
              if (f) box(h, l + 33 * (1 - f), 33, 33 * f, c, 4);
            }
            mid(f(v, 2) + '달러', a + 190, 950, 65, c, 900, 390);
          });

          return;
        }
        // 면적 비례 원과 비율
        case 17: {
          ['AMZN', 'META'].forEach((k, i) => {
            let a = 320 + i * 449;
            tag(k, a, 385, 40);
            let rad = 184 * Math.sqrt(R(k) / R('AMZN'));
            dot(a, 642, rad, colors[k]);
            logo(k, a, 642, Math.min(100, rad));
            mid(money(R(k)), a, 906, 41, G);
            mid(pct(m(k)), a, 994, 64, colors[k]);
          });

          return;
        }
        // 실적 기준표
        case 18: {
          tag(A, 528, 401);
          tag(H, 844, 401);
          line(100, 465, 980, 465, L);
          ['매출', '영업이익', '영업이익률'].forEach((s, i) => {
            let b = 552 + i * 158;
            t(s, 103, b, 39, G);
            kr.forEach((k, j) =>
              mid(
                i == 2 ? pct(km(k)) : f(D[k][q][i], 2) + '조 원',
                527 + j * 312,
                b,
                49,
                i == 2 ? colors[k] : W,
                900,
                277,
              ),
            );
            line(100, b + 79, 980, b + 79, L);
          });

          return;
        }
        // 사진과 실적 대조표
        case 19: {
          ['KO', 'NFLX'].forEach((k, i) => {
            let a = 310 + i * 464;
            i ? logo('NFLX', a, 481, 224) : pic('bottle', a - 158, 325, 315, 307);
            tag(k, a, 671, 36);
          });
          [
            ['매출', 0],
            ['순이익', 2],
          ].forEach(([s, k], i) => {
            let a = R('KO', k),
              b = R('NFLX', k),
              y = 795 + 151 * i;
            mid(s, 540, y, 32, G);
            mid(money(a), 286, y, 47, a > b ? M : W, 800, 342);
            mid(money(b), 794, y, 47, b > a ? M : W, 800, 342);
          });

          return;
        }
        // 반원 게이지 배열
        case 20: {
          [...tech]
            .sort((a, b) => m(b, 2) - m(a, 2))
            .forEach((k, i) => {
              let cx = i < 4 ? 205 + 223 * i : 317 + 223 * (i - 4),
                b = i < 4 ? 535 : 865,
                v = m(k, 2);
              arc(cx, b, 83, 0.5, 22, L, Math.PI);
              arc(cx, b, 83, v / 100, 22, colors[k], Math.PI);
              logo(k, cx, b - 24, 56);
              mid(f(v, 1) + '달러', cx, b + 58, 40, colors[k]);
              mid(names[k], cx, b + 116, 33, G);
            });

          return;
        }
        // 분기별 간격 도표
        case 21: {
          label(A, 100, 389);
          label(H, 397, 389);
          rt('두 회사 차이', 979, 389, 36, G);
          [1, 2, 3].forEach((i, j) => {
            let ar = km(A, '2026Q' + i),
              br = km(H, '2026Q' + i),
              b = 573 + 191 * j,
              l = 250 + (ar - 40) * 12.4,
              r = 250 + (br - 40) * 12.4;
            t(i + '분기', 101, b, 36);
            line(250, b, 747, b, L);
            line(l, b, r, b, '#7d8798', 7);
            dot(l, b, 17, B);
            dot(r, b, 17, O);
            mid(pct(ar), l, b - 64, 39, B);
            mid(pct(br), r, b - 64, 39, O);
            rt(f(br - ar) + '%p', 978, b, 43);
          });

          return;
        }
        // 영수증과 필름
        case 22: {
          film(106, 360, 866, 201);
          [
            ['매출', R('NFLX')],
            ['영업비용', -(R('NFLX') - R('NFLX', 1))],
            ['영업이익', R('NFLX', 1)],
          ].forEach(([n, v], i) => {
            let b = [642, 764, 957][i];
            t(n, 108, b, i == 2 ? 56 : 42, i == 2 ? W : G);
            rt(money(v), 971, b, i == 2 ? 68 : 52, i == 2 ? M : W);
          });
          line(101, 844, 979, 844, G, 3, [14, 10]);

          return;
        }
        // 누적 막대와 숫자표
        case 23: {
          const revs = kr.map((k) => [1, 2, 3].map((i) => D[k]['2026Q' + i][0])),
            tot = revs.map((v) => v.reduce((a, b) => a + b, 0));
          kr.forEach((k, i) => {
            const b = 403 + 212 * i;
            label(k, 101, b, 53);
            rt(f(tot[i], 2) + '조 원', 978, b, 49, colors[k]);
            let a = 101;
            revs[i].forEach((v, j) => {
              let width = (873 * v) / tot[0];
              box(
                a,
                b + 60,
                width - 3,
                67,
                [i ? '#9e4433' : '#305b96', i ? '#cf5a43' : '#4f86cd', colors[k]][j],
                4,
              );
              a += width;
            });
          });
          ['1분기', '2분기', '3분기'].forEach((u, i) => mid(u, 430 + i * 225, 847, 32, G));
          kr.forEach((k, j) => {
            let b = 920 + j * 80;
            label(k, 102, b, 44);
            revs[j].forEach((v, i) => mid(f(v, 2) + '조 원', 430 + i * 225, b, 35, colors[k], 800, 199));
          });

          return;
        }
        // 시계형 분할 띠
        case 24: {
          kr.forEach((k, i) => {
            let a = 316 + i * 451,
              c = colors[k],
              p = D[k][q][1] / [1, 2, 3].reduce((s, n) => s + D[k]['2026Q' + n][1], 0);
            tag(k, a, 419, 38);
            for (let j = 0; j < 60; j++) {
              let st = -Math.PI / 2 + (j * 2 * Math.PI) / 60;
              arc(a, 744, 171, 0.013, 52, L, st);
              if (p * 60 > j) arc(a, 744, 171, Math.min(p * 60 - j, 1) * 0.013, 52, c, st);
            }
            mid(pct(p * 100), a, 741, 66, c, 900);
          });

          return;
        }
        // 기업 대결
        case 25:
        case 26:
        case 27:
        case 28:
        case 29:
        case 30:
        case 31:
        case 32:
        case 33:
        case 34: {
          const [a, b] = keys;
          big(a, 290, 457, B);
          big(b, 779, 457, O);
          sep(678);
          ['매출', '순이익', '순이익률'].forEach((s, i) => {
            let y = 759 + i * 120;
            mid(s, 540, y, 36, G);
            [a, b].forEach((k, j) =>
              mid(
                i === 2 ? pct(nm(k)) : money(R(k, i ? 2 : 0)),
                j ? 784 : 281,
                y,
                i === 2 ? 59 : 49,
                j ? O : B,
                850,
                330,
              ),
            );
          });

          return;
        }
        // 100달러 그림표
        case 35:
        case 36:
        case 37:
        case 38:
        case 39:
        case 40:
        case 41:
        case 42:
        case 43:
        case 44: {
          let v = nm(k),
            c = colors[k];
          for (let j = 0; j < 100; j++) {
            let a = 108 + (j % 10) * 49,
              b = 488 + Math.floor(j / 10) * 49;
            box(a, b, 40, 40, '#303238', 7);
            if (v > j) box(a, b, 40 * Math.min(1, v - j), 40, c, 4);
          }
          t('한 칸에 1달러', 108, 398, 35, G);
          who(k, 802, 564, 260);
          mid('순이익', 800, 773, 39, G);
          mid(f(v) + '달러', 799, 884, 76, c, 900, 350);

          return;
        }
        // 성장의 엇갈림
        case 45:
        case 46:
        case 47:
        case 48:
        case 49:
        case 50:
        case 51:
        case 52:
        case 53:
        case 54: {
          let size = 368 / Math.max(0.01, ...[0, 2].map((j) => Math.abs(growth(k, j))));
          [0, 2].forEach((j, i) => {
            let y = 425 + 322 * i,
              v = growth(k, j),
              c = v < 0 ? B : O;
            t(i ? '순이익' : '매출', 100, y, 48, W);
            rt(sg(v) + '%', 978, y, 68, c);
            line(120, y + 118, 960, y + 118, L, 2);
            line(540, y + 68, 540, y + 169, G, 2);
            box(Math.min(540, 540 + size * v), y + 93, Math.abs(v) * size, 50, c, 6);
            mid(
              '2024년 ' + money(D[k][0][j]) + '     →     2025년 ' + money(R(k, j)),
              540,
              y + 223,
              35,
              G,
            );
          });

          return;
        }
        // 순위 막대
        case 55:
        case 56:
        case 57:
        case 58:
        case 59:
        case 60:
        case 61:
        case 62:
        case 63:
        case 64: {
          const fn = [
              (k) => R(k) / 100,
              (k) => R(k, 2) / 100,
              (k) => growth(k),
              nm,
              jump,
              (k) => -jump(k),
              (k) => delta(k, 0) / 100,
              (k) => delta(k, 2) / 100,
              (k) => -delta(k, 2) / 100,
              (k) => growth(k, 2),
            ][id - 55],
            u = [57, 58, 64].includes(id) ? '%' : [59, 60].includes(id) ? '%p' : '';
          const ks = [...pool]
            .sort((a, b) => fn(b) - fn(a))
            .filter((k) => fn(k) > 0)
            .slice(0, 6);
          ks.forEach((k, j) => {
            let y = 422 + j * 111,
              clr = j === 0 ? Y : j < 3 ? B : '#777e89';
            t(j + 1, 102, y, 33, clr);
            label(k, 155, y, 49);
            box(423, y - 16, Math.max(3, (333 * fn(k)) / fn(ks[0])), 32, clr, 4);
            rt(u ? f(fn(k)) + u : money(fn(k) * 100).replace(' ', ''), 975, y, 42, j === 0 ? Y : W, 800, 204);
          });

          return;
        }
        // 가정 계산
        case 65:
        case 66:
        case 67:
        case 68:
        case 69:
        case 70:
        case 71:
        case 72:
        case 73:
        case 74: {
          const [a, b] = keys;
          [a, b].forEach((k, i) => {
            let b = 518 + i * 365;
            who(k, 247, b, 219);
            t(names[k], 415, b - 89, 41, G);
            t('+' + money(R(k) / 100), 411, b + 5, 68, i ? O : B, 900, 'left', 565);
            t('매출 ' + money(R(k)) + ' 기준', 415, b + 103, 33, G);
          });
          sep(701);

          return;
        }
        // 순이익 변화 분해
        case 75:
        case 76:
        case 77:
        case 78:
        case 79:
        case 80:
        case 81:
        case 82:
        case 83:
        case 84: {
          const g = (delta(k, 0) * prev(k)) / 100 / 100,
            h = delta(k, 2) / 100 - g,
            ch = delta(k, 2) / 100,
            clr = ch >= 0 ? M : B;

          t('1년간 순이익 변화', 103, 397, 35, G);
          t(money(ch * 100, true), 100, 504, 79, clr, 900, 'left', 862);
          sep(605);
          [
            [g, '매출 변화의 몫'],
            [h, '순이익률 변화의 몫'],
          ].forEach(([n, s], i) => {
            let y = 696 + i * 184,
              c = n > 0 ? M : B;
            t(s, 102, y, 38, W);
            rt(money(n * 100, true), 978, y, 47, c);
            let l = (404 * n) / Math.max(0.01, Math.abs(g), Math.abs(h));
            line(540, y + 41, 540, y + 111, G, 2);
            box(540 + Math.min(l, 0), y + 56, Math.abs(l), 40, c, 5);
          });

          return;
        }
        // 그룹별 이익 비중
        case 85:
        case 86:
        case 87:
        case 88:
        case 89:
        case 90:
        case 91:
        case 92:
        case 93:
        case 94: {
          const ks = keys.slice().sort((a, b) => R(b, 2) - R(a, 2)),
            sum = ks.reduce((a, k) => a + R(k, 2), 0),
            cl = [B, O, Y, M];

          let st = -Math.PI / 2;
          ks.forEach((k, i) => {
            let v = R(k, 2) / sum,
              b = 713 + (i - (ks.length - 1) / 2) * 164;
            arc(320, 705, 178, v, 60, cl[i], st);
            st += 2 * Math.PI * v;
            logo(k, 614, b - 29, 48);
            t(names[k], 653, b - 29, 36);
            rt(pct(v * 100), 977, b - 29, 44, cl[i], 900, 134);
            t(money(R(k, 2)), 593, b + 36, 32, G);
          });
          mid('순이익 합계', 320, 634, 33, G);
          mid(money(sum).split(' ')[0], 320, 707, 48, W, 900, 274);
          mid('원', 320, 773, 33, G);

          return;
        }
        // 전후 실적표
        case 95:
        case 96:
        case 97:
        case 98:
        case 99:
        case 100:
        case 101:
        case 102:
        case 103:
        case 104: {
          const ix = D[k][0][1] === null || D[k][0][2] < 0 ? [0, 2, 4] : [0, 1, 2, 3, 4];

          t('항목', 101, 397, 35, G);
          rt(year - 1 + '년', 610, 397, 36, G);
          rt(year + '년', 977, 397, 36, Y);
          sep(458);
          ix.forEach((j, i) => {
            let y = 460 + ((i + 0.5) * 548) / ix.length;
            t(['매출', '영업이익', '순이익', '영업이익률', '순이익률'][j], 102, y, 38, G);
            [0, 1].forEach((r) => {
              let n = j < 3 ? D[k][r][j] : m(k, j - 2, r);
              rt(j < 3 ? money(n) : pct(n), r ? 977 : 610, y, 46, n < 0 ? B : r ? W : G, 850, 283);
            });
            sep(y + 274 / ix.length);
          });

          return;
        }
        // 순이익률 비교
        case 105:
        case 106:
        case 107:
        case 108:
        case 109:
        case 110:
        case 111:
        case 112:
        case 113:
        case 114: {
          const ks = keys.slice().sort((a, b) => nm(b) - nm(a));
          const w = 870 / ks.length;
          ks.forEach((k, i) => {
            let a = 105 + (i + 0.5) * w,
              b = 875,
              v = nm(k),
              c = [M, B, Y, V][i];
            let ww = Math.min(157, w * 0.54);
            box(a - ww / 2, b - 9 * v, ww, 9 * v, c, 6);
            mid(f(v) + '달러', a, b - 9 * v - 62, 45, c, 850, w - 6);
            logo(k, a, 936, 64);
            mid(names[k], a, 1018, 35, W, 800, w - 12);
          });
          line(105, 875, 975, 875, G, 2);

          return;
        }
        // 분기별 비중
        case 115:
        case 116:
        case 120:
        case 121: {
          let vs = [1, 2, 3].map((i) => D[k]['2026Q' + i][0]),
            os = [1, 2, 3].map((i) => D[k]['2026Q' + i][1]);
          const j = (id - 115) % 5;
          let v = j ? os : vs,
            sum = v.reduce((s, n) => n + s, 0),
            c = colors[k];

          t('9개월 합계', 102, 399, 39, G);
          rt(f(sum) + '조 원', 978, 399, 65, c);
          let left = 103;
          v.forEach((n, i) => {
            let w = (n / sum) * 874;
            box(left, 503, w - 3, 81, ['#6f7888', '#a6afc0', c][i], 4);
            left += w;
            let y = 707 + 132 * i;
            dot(119, y, 12, ['#6f7888', '#a6afc0', c][i]);
            t(i + 1 + '분기', 156, y, 40);
            rt(f(n) + '조 원', 659, y, 45, W);
            rt(pct((n / sum) * 100), 977, y, 46, c);
          });

          return;
        }
        // 전년 동기 비교
        case 117:
        case 122: {
          let vs = [1, 2, 3].map((i) => D[k]['2026Q' + i][0]),
            os = [1, 2, 3].map((i) => D[k]['2026Q' + i][1]);
          ['매출', '영업이익'].forEach((n, j) => {
            let a = D[k][old][j],
              b = D[k][q][j],
              y = 390 + j * 367;
            t(n, 103, y, 43);
            rt(sg((b / a - 1) * 100) + '%', 978, y, 51, colors[k]);
            [a, b].forEach((v, i) => {
              let h = y + 108 + i * 95;
              t(i ? '26년 3분기' : '25년 3분기', 102, h, 34, G);
              box(326, h - 18, (v / Math.max(a, b)) * 393, 36, i ? colors[k] : '#747e90', 4);
              rt(f(v) + '조 원', 978, h, 41);
            });
          });

          return;
        }
        // 분기별 비용 분해
        case 118:
        case 123: {
          let vs = [1, 2, 3].map((i) => D[k]['2026Q' + i][0]),
            os = [1, 2, 3].map((i) => D[k]['2026Q' + i][1]);
          ['영업비용', '영업이익'].forEach((s, i) => {
            dot(120 + i * 387, 407, 14, i ? colors[k] : G);
            t(s, 153 + i * 387, 407, 37);
          });
          vs.forEach((v, i) => {
            let a = (os[i] / v) * 100,
              y = 538 + i * 185;
            t(i + 1 + '분기', 102, y, 38);
            rt(f(100 - a) + '원', 639, y, 42, G);
            rt(f(a) + '원', 978, y, 42, colors[k]);
            box(103, y + 58, 874, 45, G, 3);
            box(103 + 874 * (1 - a / 100), y + 58, (874 * a) / 100, 45, colors[k], 3);
          });

          return;
        }
        // 연간 기준선
        case 119:
        case 124: {
          let vs = [1, 2, 3].map((i) => D[k]['2026Q' + i][0]),
            os = [1, 2, 3].map((i) => D[k]['2026Q' + i][1]);
          [vs, os].forEach((v, i) => {
            let total = v.reduce((s, n) => s + n, 0),
              p = D[k]['2025FY'][i],
              y = 385 + i * 361;
            t(i ? '영업이익' : '매출', 102, y, 46);
            rt(f(total / p) + '배', 979, y, 52, colors[k]);
            [p, total].forEach((n, j) => {
              let b = y + 100 + j * 92;
              t(j ? '26년 1~9월' : '25년 연간', 101, b, 34, G);
              box(330, b - 15, (389 * n) / Math.max(p, total), 30, j ? colors[k] : G, 4);
              rt(f(n) + '조 원', 978, b, 39);
            });
          });

          return;
        }
        // 1대2 합산
        case 125: {
          ids([gg], 310, 414, 130);
          ids([am, mt], 770, 414, 123);
          two('알파벳', '아마존 + 메타');
          [ni(gg), ni(am) + ni(mt)].forEach((v, i) => {
            let col = i ? Y : B,
              xx = 310 + i * 460,
              h = (292 * v) / (ni(am) + ni(mt));
            heading(money(v), xx, 976 - h, col, 51);
            box(xx - 150, 1020 - h, 300, h, col, 7);
          });

          return;
        }
        // 제품 사진 비율
        case 126: {
          pic('bottle', 225, 370, 168, 298);
          pic('bigmac', 640, 415, 249, 220);
          [ko, mc].forEach((k, i) => {
            let xx = 310 + 460 * i;
            tag(k, xx, 734, 39);
            heading(money(ni(k)), xx, 823, i ? Y : '#ff6269', 54);
          });
          sep(894);
          center('코카콜라가 ' + f(ni(ko) / ni(mc)) + '배', 997, 75);

          return;
        }
        // 동일한 0 기준선에서 하루 평균 순이익을 비교한다.
        case 127: {
          const sorted = keys.slice().sort((a, b) => ni(b) - ni(a));
          const lead = ni(sorted[0]);
          sorted.forEach((sym, i) => {
            const cx = 249 + i * 291, height = 390 * ni(sym) / lead, color = colors[sym];
            mid(money(ni(sym) / dayCount), cx, 863 - height, 47, color, 900, 275);
            box(cx - 93, 910 - height, 186, height, color, 9);
            logo(sym, cx, 981, 80);
            mid(names[sym], cx, 1067, 40);
          });
          line(105, 911, 975, 911);
          return;
        }
        // 1칸이 하루인 달력. 제목과 금액은 그대로 두고 답을 눈에 먼저 띄게 한다.
        case 128: {
          const days = rv(nf) / rv(am) * dayCount;
          if (days > 28) throw Error('달력 범위 초과');
          t('약 ' + f(days, 0) + '일', 100, 516, 114, Y, 900, 'left', 375);
          for (let i = 0; i < 28; i++) {
            const x0 = 517 + (i % 7) * 67, y0 = 386 + Math.floor(i / 7) * 68;
            box(x0, y0, 55, 55, i < Math.round(days) ? Y : L, 8);
          }
          sep(719);
          label(nf, 108, 838, 75);
          rt(money(rv(nf)), 972, 838, 53);
          logo(am, 145, 1002, 75);
          t('아마존 하루 평균', 198, 1002, 36);
          rt(money(rv(am) / dayCount), 972, 1002, 53, Y);
          return;
        }
        // 영업이익과 순이익의 방향이 갈릴 수 있어 부호와 색상을 함께 쓴다.
        case 137:
        case 142: {
          const rates = id === 137;
          const items = rates ? ['매출', '영업이익', '순이익'] : keys.slice().sort((a, b) => delta(b, 2) - delta(a, 2));
          const vals = items.map((sym, i) => rates ? growth(k, i) : delta(sym, 2) / 100);
          const min = Math.min(0, ...vals), max = Math.max(0, ...vals);
          const scale = 858 / (max - min || 1), origin = 111 - min * scale;
          t('전년 대비 ' + (rates ? '증감률' : '증감액'), 105, 370, 34, G);
          items.forEach((sym, i) => {
            const y = 480 + 220 * i, val = vals[i], color = val > 0 ? M : val < 0 ? O : G;
            if (rates) t(sym, 105, y, 44);
            else label(sym, 105, y, 62);
            rt(rates ? sg(val) + '%' : money(val * 100, true), 971, y, 58, color, 900, 515);
            const end = origin + val * scale;
            line(111, y + 85, 969, y + 85, L, 4);
            if (rates) box(Math.min(end, origin), y + 66, Math.abs(end - origin), 38, color, 5);
            else {
              line(origin, y + 85, end, y + 85, color, 11);
              dot(end, y + 85, 13, color);
            }
            line(origin, y + 56, origin, y + 114, W, 3);
          });
          return;
        }
        case 138: {
          tag(am, 279, 390, 41);
          tag(mt, 801, 390, 41);
          ['매출', '영업이익', '순이익'].forEach((title, i) => {
            const y = 560 + i * 203, a = R(am, i), b = R(mt, i), width = 862 * a / (a + b);
            t(money(a), 105, y, 42, Y, 900, 'left', 323);
            mid(title, 540, y, 32, G);
            rt(money(b), 975, y, 42, B, 900, 323);
            box(105, y + 58, width, 48, Y, 6);
            box(113 + width, y + 58, 862 - width, 48, B, 6);
          });
          return;
        }
        case 139: {
          [ko, mc].forEach((sym, i) => {
            const cx = 316 + 448 * i, color = i ? Y : colors[ko];
            const hours = 100000 * dayCount * 24 / (ni(sym) * fx.rate);
            pic(i ? 'bigmac' : 'bottle', cx - 163, 502 - (i ? 124 : 158), 326, i ? 248 : 316);
            tag(sym, cx, 749, 40);
            mid(f(hours) + '시간', cx, 876, 70, color, 900, 407);
            const longest = 100000 * dayCount * 24 / (Math.min(ni(ko), ni(mc)) * fx.rate);
            box(cx - 172, 988, 344, 29, L, 6);
            box(cx - 172, 988, 344 * hours / longest, 29, color, 6);
          });
          line(540, 370, 540, 1020);
          return;
        }
        case 140: {
          const parts = [0, 2].map((m) => {
            const total = keys.reduce((s, sym) => s + R(sym, m), 0);
            return keys.map((sym) => R(sym, m) / total);
          });
          parts.forEach((shares, i) => {
            const y = 365 + 151 * i;
            t(i ? '순이익' : '매출', 106, y, 35, G);
            let left = 105;
            shares.forEach((v, j) => {
              box(left, y + 42, 858 * v, 57, colors[keys[j]], 5);
              left += 858 * v + 6;
            });
          });
          mid('매출 비중', 585, 717, 32, G);
          mid('순이익 비중', 855, 717, 32, G);
          keys.forEach((sym, i) => {
            const y = 810 + 111 * i;
            dot(114, y, 10, colors[sym]);
            label(sym, 151, y, 58);
            mid(pct(parts[0][i] * 100), 585, y, 46);
            mid(pct(parts[1][i] * 100), 855, y, 46, colors[sym]);
          });
          return;
        }
        case 141: {
          const values = [m(k, 1, 0), m(k)];
          values.forEach((v, i) => {
            const cx = 313 + i * 454, color = i ? colors[nf] : G;
            mid(year - 1 + i + '년', cx, 401, 39, color);
            arc(cx, 657, 159, 1, 39, L);
            arc(cx, 657, 159, v / 100, 39, color);
            mid(f(v) + '달러', cx, 657, 57, W, 900, 252);
          });
          mid('영업이익률 변화', 540, 934, 35, G);
          center(sg(values[1] - values[0]) + '%p', 1037, 83, W);
          return;
        }
        case 143: {
          const days = (Date.UTC(year, quarter * 3, 1) - Date.UTC(year, quarter * 3 - 3, 1)) / 86400000;
          const rates = kr.map((sym) => R(sym, 1) / days);
          kr.forEach((sym, i) => {
            const y = 411 + 382 * i;
            label(sym, 112, y, 80);
            t(f(rates[i]) + '억 원', 105, y + 127, 79, colors[sym], 900, 'left', 830);
            const width = 866 * rates[i] / Math.max(...rates);
            box(108, y + 216, 866, 46, F, 6);
            box(108, y + 216, width, 46, colors[sym], 6);
          });
          return;
        }
        case 144: {
          t(year - 1 + '년 ' + quarter + '분기', 105, 365, 34, G);
          rt(year + '년 ' + quarter + '분기', 975, 365, 34, W);
          kr.forEach((sym, i) => {
            const y = 496 + i * 336, prev = m(sym, 1, 0), now = m(sym), c = colors[sym];
            label(sym, 104, y, 71);
            rt(sg(now - prev) + '%p', 974, y, 55, c);
            const l = 119, r = 961, a = l + (r - l) * prev / 100, b = l + (r - l) * now / 100;
            line(l, y + 115, r, y + 115, L, 6);
            line(a, y + 115, b, y + 115, c, 14);
            dot(a, y + 115, 17, G);
            dot(b, y + 115, 17, c);
            t(pct(prev), 105, y + 204, 46, G);
            rt(pct(now), 975, y + 204, 46, c);
          });
          return;
        }
        // 순위 교차
        case 129: {
          [year - 1 + '년', year + '년'].forEach((s, i) => heading(s, 270 + i * 540, 396, G, 40));
          [pl, nf].forEach((k, i) => {
            let c = i ? '#ff6269' : B,
              yy = [0, 1].map((j) => 1020 - m(k, 2, j) * 13);
            line(360, yy[0], 720, yy[1], c, 9);
            [0, 1].forEach((j) => {
              dot(360 + j * 360, yy[j], 12, c);
              heading(pct(m(k, 2, j)), 224 + j * 632, yy[j], c, 51);
            });
            tag(k, 300 + i * 480, 1017, 39);
            box(157 + i * 480, 1072, 286, 6, c);
          });

          return;
        }
        // 이익 배수
        case 130: {
          ['ABNB', 'HLT'].forEach((k, i) => {
            let xx = 302 + i * 476;
            ids([k], xx, 414, 123);
            heading(names[k], xx, 535, W, 42);
          });
          ['매출', '순이익'].forEach((s, i) => {
            let y = 670 + i * 122;
            mid(s, 540, y, 32, G);
            ['ABNB', 'HLT'].forEach((k, j) => mid(money(R(k, i * 2)), 296 + j * 488, y, 44, i ? M : W, 850, 351));
          });
          sep(891);
          center('에어비앤비가 ' + f(ni('ABNB') / ni('HLT')) + '배', 997, 69, M);

          return;
        }
        // 매출 역산
        case 131: {
          const target = D[mt][0][2] / (nm(mt) / 100);
          t('순이익률 ' + pct(nm(mt)) + ' 유지 가정', 105, 411, 39, G);
          ['2025년 매출', '필요 매출'].forEach((s, i) => {
            let v = i ? target : rv(mt),
              y = 555 + i * 188;
            t(s, 105, y, 40);
            rt(money(v), 978, y, 54, i ? M : W);
            bar(y + 51, v / target, i ? M : G);
          });
          center('매출 ' + sg((target / rv(mt) - 1) * 100) + '%', 1006, 83, M);

          return;
        }
        // 손실 비교
        case 132: {
          line(110, 604, 968, 604, G, 3);
          ['SNAP', 'RBLX'].forEach((k, i) => {
            let xx = 308 + i * 462;
            ids([k], xx, 411, 123);
            heading(names[k], xx, 535);
            let h = -nm(k) * 15;
            box(xx - 129, 605, 258, h, B, 6);
            heading(f(-nm(k)) + '달러', xx, 676 + h, B, 60);
          });

          return;
        }
        // 합산 막대
        case 133: {
          const group = [gg, mt, nf, 'UBER'],
            sum4 = group.reduce((n, k) => n + rv(k), 0);
          row(am, 409, money(rv(am)), Y);
          bar(471, 1, Y);
          t('4개사 합계', 106, 618, 42);
          rt(money(sum4), 976, 618, 51, M);
          let left = 104;
          group.forEach((k, i) => {
            let w = (872 * rv(k)) / rv(am),
              c = [M, B, '#ff6269', W][i];
            box(left, 683, w - 3, 45, c);
            left += w;
            let xx = 110 + (i % 2) * 451,
              y = 846 + Math.floor(i / 2) * 132;
            dot(xx + 7, y, 10, c);
            logo(k, xx + 58, y, 47);
            t(names[k], xx + 98, y, 32);
            rt(money(rv(k)), xx + 411, y, 32, c);
          });

          return;
        }
        // 규모와 속도
        case 134: {
          [gg, pl].forEach((k, i) => {
            let xx = 307 + 466 * i;
            ids([k], xx, 416, 127);
            heading(names[k], xx, 537);
          });
          ['성장률', '증가액'].forEach((h, i) => {
            let y = 708 + 204 * i;
            mid(h, 540, y, 35, G);
            [gg, pl].forEach((k, j) => {
              let win = i !== j;
              mid(i ? money(delta(k, 0)) : pct(growth(k)), 286 + 508 * j, y, i ? 52 : 71, win ? M : G, 900, 351);
              if (win) box(170 + 508 * j, y + 76, 232, 6, M);
            });
          });

          return;
        }
        // 증가액 비율
        case 135: {
          t('전년 대비 매출 증가액', 105, 423, 40, G);
          rt(money(delta(nf, 0)), 975, 423, 51);
          sep(524);
          ['영업이익 증가', '순이익 증가'].forEach((s, i) => {
            let y = 651 + i * 236,
              c = i ? Y : M,
              val = (100 * delta(nf, i + 1)) / delta(nf, 0);
            t(s, 104, y, 41);
            rt(sg(val) + '달러', 974, y, 70, c);
            bar(y + 69, val / 100, c);
          });

          return;
        }
        // 순이익 배수
        case 136: {
          const hits = pool.filter((k) => ni(k) >= D[k][0][2] * 2).sort((a, b) => growth(b, 2) - growth(a, 2));
          if (hits.length !== 3) throw Error('재구성 필요');
          hits.forEach((k, i) => {
            let y = 419 + i * 237,
              r = ni(k) / D[k][0][2],
              c = [Y, M, B][i];
            row(k, y, f(r) + '배', c);
            t('2024년 ' + money(D[k][0][2]), 104, y + 87, 34, G);
            rt('2025년 ' + money(ni(k)), 976, y + 87, 34, W);
            if (i < 2) sep(y + 161);
          });

          return;
        }
        case 145:
        case 146:
        case 147: {
          const sorted = keys.slice().sort((a, b) => ni(b) - ni(a));
          const perMinute = (key) => ni(key) / (dayCount * 1440);
          const lead = sorted[0];
          tag(lead, 540, 423, 49);
          center(money(perMinute(lead)), 574, 106, colors[lead]);
          sep(674);
          sorted.slice(1).forEach((sym, i) => {
            const y = 776 + i * 196;
            label(sym, 108, y, 64);
            rt(money(perMinute(sym)), 970, y, 56, colors[sym], 900, 460);
            box(108, y + 62, 862, 23, L, 6);
            box(108, y + 62, 862 * ni(sym) / ni(lead), 23, colors[sym], 6);
          });
          return;
        }
        case 148:
        case 149:
        case 150: {
          ['매출', '영업이익', '순이익'].forEach((name, j) => {
            const y = 392 + 252 * j, a = D[k][0][j], b = R(k, j);
            const color = b >= a ? M : O;
            t(name, 105, y, 45);
            rt(sg(growth(k, j)) + '%', 975, y, 52, color);
            [a, b].forEach((v, i) => {
              const cy = y + 76 + i * 62;
              t(year - 1 + i, 105, cy, 34, i ? W : G);
              box(240, cy - 15, 392 * v / Math.max(a,b), 30, i ? color : '#666f7d', 4);
              rt(money(v), 974, cy, 39, i ? W : G, 850, 320);
            });
          });
          return;
        }
        case 151:
        case 152:
        case 153: {
          const [a,b] = keys.slice().sort((l,r) => ni(r) - ni(l));
          const gap = (ni(a) - ni(b)) / dayCount;
          center(money(gap), 446, 107, Y);
          [a,b].forEach((sym,i) => {
            const cx = 304 + 472 * i, height = ni(sym) / ni(a) * 280;
            mid(money(ni(sym) / dayCount), cx, 826 - height, 45, colors[sym], 850, 390);
            box(cx - 112, 880 - height, 224, height, colors[sym], 8);
            tag(sym, cx, 998, 42);
          });
          line(105, 880, 975, 880);
          return;
        }
        default:
          throw Error('등록되지 않은 재무 카드');
      }
    }
  }
  window.__vc.finance = draw;
})();
