// 비교 탭의 국내 12월 결산 카드. 원본은 vs.html의 데이터·로고 캐시만 공유한다.
(function () {
  'use strict';
  function prepare(key, items, load, getLogo, mcap, capDate) {
    const records = items.map(load),
      images = items.map(getLogo);
    if (records.includes(null)) return { pending: true };
    if (records.some((r) => !r || +r.fy_end !== 12 || !Array.isArray(r.annual))) return null;
    if (records.some((r) => new Set(r.annual.map((a) => +a.p)).size !== r.annual.length)) return null;
    const years = records[0].annual
      .map((r) => +r.p)
      .filter((y) => Number.isInteger(y) && records.every((d) => d.annual.some((a) => +a.p === y)))
      .sort((a, b) => b - a);
    const end = years[0],
      n = ['shtrend', 'nktrend', 'growth', 'swing'].includes(key)
        ? 5
        : ['shnow', 'hknow'].includes(key)
          ? 2
          : 1;
    if (!end || years[n - 1] !== end - n + 1) return null;
    const rows = records.map((rec, i) => {
      const it = items[i],
        yr = years
          .slice(0, n)
          .reverse()
          .map((y) => rec.annual.find((r) => +r.p === y));
      const a = yr[n - 1],
        base = yr[0].rev;
      return {
        name: it.b,
        logo: images[i],
        yr,
        cap: mcap[it.k]?.c,
        rev: a.rev,
        ni: a.ni,
        op: a.op,
        margin: a.rev > 0 && Number.isFinite(a.op) ? (100 * a.op) / a.rev : null,
        multiple: base > 0 && Number.isFinite(a.rev) ? a.rev / base : null,
        growth: base > 0 && Number.isFinite(a.rev) ? 100 * (a.rev / base - 1) : null,
      };
    });
    const required = {
      shnow: ['rev', 'op', 'ni', 'growth', 'margin', 'cap'],
      hknow: ['rev', 'op', 'ni', 'growth', 'margin', 'cap'],
      entnow: ['margin'],
      ramennow: ['margin'],
      swap: ['margin'],
      growth: ['multiple'],
      shtrend: [],
      nktrend: [],
      swing: [],
    };
    if (!Object.hasOwn(required, key) || rows.some((r) => required[key].some((k) => !Number.isFinite(r[k]))))
      return null;
    if (n === 2 && (!/^\d{4}-\d\d-\d\d$/.test(capDate) || rows.some((r) => r.cap <= 0 || !(r.yr[0].rev > 0))))
      return null;
    if (n === 5) {
      const field = key === 'growth' || key === 'nktrend' ? 'rev' : 'op';
      if (rows.some((r) => r.yr.some((v) => !Number.isFinite(v[field]) || (field === 'rev' && v.rev <= 0))))
        return null;
    }
    return { rows, year: end, capDate, key, pending: images.some((im) => im && !im.complete) };
  }
  function render(g, model, title, w, h) {
    const { year, rows: D, key, capDate } = model;
    const dark = CardTheme.isDark();
    const X = (x) => (x * w) / 1080,
      Y = (y) => (y * h) / 1350,
      scale = h === 1350 ? 1 : w === 1080 ? 0.87 : 0.95;
    const bg = dark ? '#08090b' : '#fafaf8',
      fg = dark ? '#f7f8fa' : '#111318',
      sub = dark ? '#b6bbc5' : '#515762',
      muted = dark ? '#959da9' : '#656975',
      rule = dark ? '#35383e' : '#cdd1da',
      rail = dark ? '#24262b' : '#e3e5ea',
      blue = dark ? '#80b1ff' : '#2457af',
      red = dark ? '#ff8169' : '#bd4329',
      mint = dark ? '#61dfb1' : '#007451',
      gold = dark ? '#ffcf65' : '#9d5906';
    function t(s, x, y, pt, color = fg, align = 'left', weight = 800, limit = 880) {
      let px = pt * scale;
      g.textAlign = align;
      g.textBaseline = 'alphabetic';
      g.fillStyle = color;
      let m;
      do {
        g.font = weight + ' ' + px + 'px "Noto Sans KR",sans-serif';
        g.letterSpacing = -0.035 * px + 'px';
        m = g.measureText(s);
        if (m.width <= X(limit)) break;
        px--;
      } while (px > 12);
      let ox = X(x),
        oy = Y(y) + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
      g.fillText(s, ox, oy, X(limit));
    }
    function bar(x, y, w, h, c, r = 8) {
      if (!(w > 0)) return;
      g.fillStyle = c;
      g.beginPath();
      g.roundRect(X(x), Y(y - h / 2), X(w), Y(h), r * scale);
      g.fill();
    }
    function line(y, c = rule, x = 100, w = 880, h = 2) {
      bar(x, y, w, h, c, 0);
    }
    function dot(x, y, r, c) {
      g.beginPath();
      g.arc(X(x), Y(y), r * scale, 0, Math.PI * 2);
      g.fillStyle = c;
      g.fill();
    }
    function logo(d, x, y, size) {
      let r = (size * scale) / 2;
      if (!d.logo?.naturalWidth) {
        dot(x, y, size / 2, rail);
        t(d.name.charAt(0), x, y, size * 0.45, fg, 'center');
        return;
      }
      dot(x, y, size / 2 + 1.5, '#41434b');
      dot(x, y, size / 2, 'white');
      g.save();
      g.clip();
      g.drawImage(d.logo, X(x) - r, Y(y) - r, 2 * r, 2 * r);
      g.restore();
    }
    function header(s, footer = year + '년 결산 기준') {
      t(title, 100, 191, 84, fg, 'left', 900);
      t(s, 101, 289, 52, sub, 'left', 750);
      if (w === h) return;
      line(1151, rule, 100, 880, 2);
      t(footer, 100, 1191, 30, sub, 'left', 650, 660);
      t('@돈굴돈굴', 980, 1191, 30, sub, 'right', 750, 190);
    }
    function teams(a, b, c, d, y = 407) {
      logo(a, 148, y, 88);
      t(a.name, 212, y, 47, c, 'left', 850, 292);
      logo(b, 932, y, 88);
      t(b.name, 868, y, 47, d, 'right', 850, 292);
      t('VS', 540, y, 33, muted, 'center', 900);
    }
    const fmt = (n) => Math.round(n).toLocaleString('ko-KR'),
      jo = (n) => (Math.abs(n) >= 1e6 ? fmt(n / 1e4) : Number((n / 1e4).toFixed(1)) + ''),
      money = (n) => (Math.abs(n) >= 9999.5 ? jo(n) + '조' : fmt(n) + '억'),
      pct = (n) => n.toFixed(1) + '%';
    function pair(i, c, d) {
      const [a, b] = D,
        diff = i ? b.margin - a.margin : b.op - a.op;
      const abs = Math.abs(diff),
        metric = i ? '영업이익률' : '영업이익';
      const delta = i ? abs.toFixed(1) + '%p' : money(abs);
      const winner = diff > 0 ? b.name : a.name;
      const lead = abs < (i ? 0.05 : 0.5) ? '격차가 작은 두 회사' : winner + ' ' + delta + ' 우위';
      header(
        '’' + String(year).slice(-2) + '년 ' + metric + ' · ' + lead,
        capDate.replaceAll('-', '.') + ' 기준',
      );
      teams(a, b, c, d, 400);
      let rows = ['매출', '영업이익', '순이익', '영업이익률', '매출 성장률', '시가총액'],
        fields = ['rev', 'op', 'ni', 'margin', 'growth', 'cap'];
      for (let j = 0; j < 6; j++) {
        let y = 518 + j * 107 + (j === 5 ? 20 : 0),
          f = fields[j],
          A = a[f],
          B = b[f],
          max = Math.max(Math.abs(A), Math.abs(B)) || 1,
          txt = (v) => (j === 3 ? pct(v) : j === 4 ? (v > 0 ? '+' : '') + pct(v) : money(v) + ' 원');
        if (j === 5) line(y - 61);
        t(txt(A), 100, y, 54, c, 'left', 850, 300);
        t(txt(B), 980, y, 54, d, 'right', 850, 300);
        t(rows[j], 540, y, 35, fg, 'center', 720, 244);
        // 손실·역성장 때 절댓값 막대가 호실적으로 읽히지 않도록 수치만 비교한다.
        if (A < 0 || B < 0) continue;
        bar(100, y + 43, 432, 12, rail);
        bar(548, y + 43, 432, 12, rail);
        bar(100, y + 43, (432 * Math.abs(A)) / max, 12, c);
        bar(980 - (432 * Math.abs(B)) / max, y + 43, (432 * Math.abs(B)) / max, 12, d);
      }
    }
    function group(isEnt) {
      const arr = [...D].sort((a, b) => b.margin - a.margin);
      header(
        isEnt && arr[0].margin !== arr[1].margin ? '영업이익률 1위는 ' + arr[0].name : '영업이익은 얼마일까?',
      );
      let color = isEnt ? mint : gold;
      arr.forEach((a, j) => {
        let y = 411 + 193 * j;
        logo(a, 155, y + 28, 106);
        t(a.name, 244, y, 52, fg, 'left', 850, 277);
        if (isEnt) t('매출 ' + money(a.rev) + ' 원', 244, y + 57, 33, sub, 'left', 650, 375);
        t(
          isEnt ? pct(a.margin) : fmt(a.margin * 100) + '원',
          979,
          y + (isEnt ? 19 : 0),
          72,
          j ? fg : color,
          'right',
          900,
          377,
        );
        const barY = y + (isEnt ? 111 : 74);
        bar(244, barY, 736, 28, rail, 14);
        if (arr[3].margin < 0) {
          const extent = Math.max(...arr.map((r) => Math.abs(r.margin))) || 1;
          const signedWidth = (366 * a.margin) / extent;
          bar(
            612 + Math.min(0, signedWidth),
            barY,
            Math.abs(signedWidth),
            28,
            signedWidth < 0 ? red : color,
            14,
          );
          bar(610, barY, 4, 35, sub, 0);
        } else
          bar(
            244,
            y + (isEnt ? 111 : 74),
            (736 * Math.abs(a.margin)) / (Math.max(...arr.map((r) => Math.abs(r.margin))) || 1),
            28,
            j ? (isEnt ? '#4eae91' : '#d59f49') : color,
            14,
          );
        if (j < 3) line(y + (isEnt ? 158 : 133), rule);
      });
    }
    function curve(x, y, xx, yy, c, w, frac = 0.36) {
      const dx = (xx - x) * frac;
      g.strokeStyle = c;
      g.lineWidth = w * scale;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(X(x), Y(y));
      g.bezierCurveTo(X(x + dx), Y(y), X(xx - dx), Y(yy), X(xx), Y(yy));
      g.stroke();
    }
    function trend(revenue, c, d) {
      const k = revenue ? 'rev' : 'op',
        [v, u] = D.map((a) => a.yr.map((q) => q[k]));
      const gap = (j) => Math.abs(v[j] - u[j]),
        flip = (v[3] - u[3]) * (v[4] - u[4]) < 0;
      const gapText = (j) => (gap(j) >= 500 && gap(j) < 1e6 ? jo(gap(j)) + '조' : money(gap(j)));
      header(
        revenue
          ? '매출 격차, ' + gapText(0) + '에서 ' + gapText(4) + '로'
          : flip
            ? year + '년, 영업이익 역전'
            : '5년간 영업이익 변화',
      );
      teams(D[0], D[1], c, d);
      const x = (j) => 168 + 186 * j,
        hi = Math.max(...v, ...u),
        lo = Math.min(...v, ...u),
        y = (n) => (hi === lo ? 760 : 575 + ((hi - n) / (hi - lo)) * 390);
      if (lo < 0 && hi > 0) {
        line(y(0), muted, 100, 880, 2);
        t('0', 101, y(0) + (y(0) > 850 ? -26 : 26), 25, sub);
      }
      // 숫자 폭 안에 들어오는 양옆 곡선을 피해 상·하단에 자리를 잡는다.
      // 제어점 0.47 기준으로 66px까지는 양끝 높이 차의 30% 이내다.
      function labelY(j, above) {
        const edges = [];
        for (const s of [v, u]) {
          const here = y(s[j]);
          edges.push(here);
          for (const k of [j - 1, j + 1]) if (k >= 0 && k < s.length) edges.push(here + 0.3 * (y(s[k]) - here));
        }
        let pos = above ? Math.min(...edges) - 47 : Math.max(...edges) + 47;
        if (lo < 0 && hi > 0 && Math.abs(pos - y(0)) < 34) pos = y(0) + (above ? -36 : 36);
        return Math.min(1028, Math.max(509, pos));
      }
      for (let j = 0; j < 5; j++) {
        t(String(year - 4 + j), x(j), 1090, 37, j === 4 ? fg : sub, 'center', j === 4 ? 850 : 650);
        if (j)
          for (const [s, col] of [
            [v, c],
            [u, d],
          ])
            curve(x(j - 1), y(s[j - 1]), x(j), y(s[j]), col, 10, 0.47);
      }
      for (const [s, col] of [
        [v, c],
        [u, d],
      ])
        for (let j = 0; j < 5; j++) {
          const z = y(s[j]),
            above = v[j] >= u[j] ? s === v : s === u;
          dot(x(j), z, j === 4 ? 19 : 14, bg);
          dot(x(j), z, j === 4 ? 13 : 10, col);
          const value = money(s[j]).replace('-', '−');
          const place = labelY(j, above);
          t(value, x(j), place, j === 4 ? 43 : 38, col, 'center', 850, 132);
        }
    }
    function swap() {
      const A = [...D].sort((a, b) => b.rev - a.rev),
        B = [...A].sort((a, b) => b.margin - a.margin),
        color = [gold, dark ? '#b9a7fd' : '#7856bb', blue, mint];
      header('매출 1위, 이익률도 1위일까?');
      t('매출', 100, 407, 41, sub);
      t('영업이익률', 980, 407, 41, sub, 'right');
      line(460);
      const y = (i) => 548 + i * 164;
      A.forEach((a, j) => {
        let k = B.indexOf(a);
        curve(386, y(j), 696, y(k), color[j], 11, 0.46);
        dot(386, y(j), 11, color[j]);
        dot(696, y(k), 11, color[j]);
      });
      A.forEach((a, j) => {
        let k = B.indexOf(a),
          c = color[j];
        logo(a, 147, y(j), 89);
        t(a.name, 216, y(j) - 27, 43, fg, 'left', 840, 155);
        t(money(a.rev) + ' 원', 216, y(j) + 29, 35, c, 'left', 760, 156);
        t(a.name, 751, y(k) - 27, 40, fg, 'left', 800, 180);
        t(pct(a.margin), 751, y(k) + 28, 49, c, 'left', 890, 212);
      });
    }
    function swing() {
      let [a, b] = D,
        dif = a.yr.map((s, i) => s.op - b.yr[i].op),
        bound = Math.max(...dif.map(Math.abs)) || 1;
      header('영업이익, 누가 얼마나 앞섰나');
      teams(a, b, gold, red);
      for (let j = 0; j < 5; j++) {
        const y = 545 + 125 * j,
          v = dif[j],
          s = v > 0 ? -1 : 1,
          len = (Math.abs(v) / bound) * 201;
        t(String(year - 4 + j), 540, y, 39, sub, 'center', 750);
        const a = s < 0 ? 462 : 618;
        bar(s < 0 ? a - len : a, y, len, 53, s < 0 ? gold : red, 5);
        t(
          Math.abs(v) < 0.05 ? '동일' : Math.abs(v) < 0.5 ? '1억 미만' : fmt(Math.abs(v)) + '억',
          a + s * (len + 21),
          y,
          43,
          s < 0 ? gold : red,
          s < 0 ? 'right' : 'left',
          850,
          136 + 201 - len,
        );
        if (j < 4) line(y + 63, rule);
      }
    }
    function growth() {
      let a = [...D].sort((a, b) => b.multiple - a.multiple);
      header(year - 4 + '년 대비 몇 배가 됐을까?');
      t(year - 4 + '년', 351, 399, 36, sub, 'right', 750);
      t(year + '년', 729, 399, 36, sub, 'right', 750);
      t('배수', 979, 399, 36, sub, 'right', 750);
      line(450);
      a.forEach((q, j) => {
        let y = 537 + 165 * j,
          col = j === 0 ? gold : blue;
        logo(q, 146, y, 89);
        t(q.name, 217, y - 27, 41, fg, 'left', 840, 230);
        t(fmt(q.yr[0].rev) + '억', 351, y + 31, 34, sub, 'right', 680, 153);
        t(fmt(q.rev) + '억', 728, y - 27, 37, fg, 'right', 720, 177);
        t(q.multiple.toFixed(1) + '배', 980, y, 62, col, 'right', 880, 186);
        let len = (q.multiple / a[0].multiple) * 331;
        bar(399, y + 32, 331, 17, rail);
        bar(399, y + 32, len, 17, col);
        if (j < 3) line(y + 83, rule);
      });
    }
    const draw = {
      shnow: () => pair(false, blue, red),
      hknow: () => pair(true, blue, mint),
      ramennow: () => group(false),
      entnow: () => group(true),
      shtrend: () => trend(false, blue, red),
      nktrend: () => trend(true, mint, gold),
      swap,
      swing,
      growth,
    };
    g.save();
    try {
      CardTheme.raw(() => {
        g.fillStyle = bg;
        g.fillRect(0, 0, w, h);
        draw[key]();
      })();
    } finally {
      g.restore();
    }
  }
  window.VSAnnual = { prepare, render };
})();
