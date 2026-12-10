/* 인포그래픽 4차 — 경제 지표용: 월별 막대 · 작은 그래프 여러 개 · 여러 선 */
(function () {
  var L = 100, R0 = 980, R = 980, TOP = 330, BOT = 1140;   // R: 넓은 비율로 저장하면 오른쪽 끝이 더 멀다 (card-ratio.js · head 에서 정함)
  var T = { ink: '#101216', soft: '#6B7078', rule: '#E6E4DD', up: '#D6362C', down: '#2B6CD9', gray: '#C9C6BC' };
  var FF = "'Noto Sans KR', sans-serif";
  function font(w, px) { return w + ' ' + px + 'px ' + FF; }
  var base = window.__vc;
  function rr(X, x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, Math.abs(h) / 2)); X.beginPath(); X.moveTo(x + r, y); X.arcTo(x + w, y, x + w, y + h, r); X.arcTo(x + w, y + h, x, y + h, r); X.arcTo(x, y + h, x, y, r); X.arcTo(x, y, x + w, y, r); X.closePath(); }
  function head(X, o) { R = X.__cardR || R0; base.grainOnly(X); X.fillStyle = T.ink; window.__vcTitle(X, o.h1); }
  function foot(X, src) { window.__vcFoot(X, src); }
  function pill(X, txt, cx, cy, c) {                                    // 말풍선 알약 (↑783%) — 연합 그래픽식 증감 표시
    X.font = font(900, 19); var w = X.measureText(txt).width + 24, h = 32;
    X.fillStyle = c; rr(X, cx - w / 2, cy - h / 2, w, h, h / 2); X.fill();
    X.beginPath(); X.moveTo(cx - 7, cy + h / 2 - 1); X.lineTo(cx + 7, cy + h / 2 - 1); X.lineTo(cx, cy + h / 2 + 8); X.closePath(); X.fill();
    X.fillStyle = '#fff'; X.textAlign = 'center'; X.textBaseline = 'middle'; X.fillText(txt, cx, cy + 1); X.textBaseline = 'alphabetic';
  }
  function nice(lo, hi, n) { var st = Math.pow(10, Math.floor(Math.log10((hi - lo) / n || 1))); while ((hi - lo) / st > n + 1) st *= st.toString()[0] === '2' ? 2.5 : 2; return st; }

  /* 1) 월별 막대 — o.bars:[{lab, v, c, hi}], o.fmt(v), o.stats:[[큰 글자, 설명, 색]] · o.line: [v|null] (전년 같은 달 등 겹쳐 그리기) */
  function fitW(X, t, w) { var f = 24; X.font = font(800, f); while (f > 14 && X.measureText(t).width > w) { f--; X.font = font(800, f); } return f; }
  function columns(X, o) {
    head(X, o);
    var LGO = o.bars.some(function (b) { return b.logo; });          // 막대 밑에 로고(동그라미) — 이름은 그 아래
    var top = o.stats ? TOP + 150 : TOP + 10, bot = BOT - (o.dots ? 130 : 100) - (LGO ? 46 : 0);
    if (o.stats) {
      var sw = (R - L) / o.stats.length;
      o.stats.forEach(function (s, i) { var x = L + sw * i, fz = 52; X.textAlign = 'left'; X.fillStyle = s[2] || T.ink; X.font = font(900, fz); while (fz > 30 && X.measureText(s[0]).width > sw - 22) { fz -= 2; X.font = font(900, fz); } X.fillText(s[0], x, TOP + 44); X.fillStyle = T.soft; X.font = font(700, 21); X.fillText(s[1], x, TOP + 80); });   // 큰 숫자가 옆 칸을 넘지 않게 줄인다
    }
    var vs = o.bars.map(function (b) { return b.v; }).concat(o.bars.map(function (b) { return b.v2 != null ? b.v2 : 0; })).concat((o.line || []).filter(function (v) { return v != null; })).concat((o.dots || []).filter(function (v) { return v != null; }));
    var mx = Math.max.apply(null, vs) * 1.12, mn = Math.min(0, Math.min.apply(null, vs));
    var st = nice(mn, mx, 5), x0 = L + 70, n = o.bars.length, bw = (R - x0) / n;
    var yp = function (v) { return bot - (bot - top) * (v - mn) / (mx - mn); };
    if (mn < 0) mn -= (mx - mn) * 0.06;                                   // 아래로 내려간 막대의 숫자 자리
    for (var g = Math.ceil(mn / st) * st; g <= mx && !o.noAxis; g += st) { var y = yp(g); X.strokeStyle = g === 0 ? T.ink : T.rule; X.lineWidth = g === 0 ? 2 : 1; X.beginPath(); X.moveTo(x0, y); X.lineTo(R, y); X.stroke(); X.fillStyle = T.soft; X.font = font(700, 19); X.textAlign = 'right'; X.textBaseline = 'middle'; X.fillText(o.fmt(g), x0 - 8, y); }
    X.textBaseline = 'alphabetic';
    var tops = [];
    o.bars.forEach(function (b, i) {
      var x = x0 + i * bw, y = yp(b.v), h = yp(0) - y;
      if (b.v2 != null) {                                                   // 두 막대 (매출·영업이익, 작년·올해)
        var w2 = bw * 0.36, xa = x + bw * 0.13, xb = xa + w2 + bw * 0.02, y2 = yp(b.v2), h2 = yp(0) - y2;
        X.fillStyle = b.c || '#9DB6E3'; rr(X, xa, y, w2, h, 4); X.fill();
        X.fillStyle = b.c2 || '#1F4E9C'; rr(X, xb, y2, w2, h2, 4); X.fill();
        X.textAlign = 'center'; X.font = font(800, b.hi ? 21 : 18);
        X.fillStyle = b.labC || T.soft; X.fillText(b.lab1 || '', xa + w2 / 2, b.v < 0 ? y + 22 : y - 8);
        X.fillStyle = b.c2 || '#1F4E9C'; X.font = font(900, b.hi ? 23 : 19); X.fillText(b.lab2 || '', xb + w2 / 2, b.v2 < 0 ? y2 + 22 : y2 - 8);
        if (b.pill1) pill(X, b.pill1, xa + w2 / 2, Math.min(y, yp(0)) - 50, b.pill1C || '#9DB6E3');
        if (b.pill) pill(X, b.pill, o.pillTop ? x + bw / 2 : xb + w2 / 2, (o.pillTop ? Math.min(y, y2, yp(0)) - 58 : Math.min(y2, yp(0)) - 50) - (b.pill1 && Math.abs(Math.min(y, yp(0)) - Math.min(y2, yp(0))) < 44 ? 42 : 0), b.pillC || T.up);   // pillTop: 두 막대 중 높은 쪽 위, 가운데
        if (b.logo) logoAt(X, b.logo, x + bw / 2, bot + 32, 22);
        if (b.tick) { X.fillStyle = T.ink; X.font = font(800, Math.min(24, fitW(X, b.tick, bw - 6))); X.textAlign = 'center'; X.fillText(b.tick, x + bw / 2, bot + (LGO ? 84 : 30)); }
        if (b.tick2) { X.fillStyle = T.soft; X.font = font(700, 17); X.fillText(b.tick2, x + bw / 2, bot + 48); }
        return;
      }
      X.fillStyle = b.c || '#7A8794'; rr(X, x + bw * 0.14, y, bw * 0.72, h, Math.min(5, bw * 0.2)); X.fill();
      if (b.hi) { X.fillStyle = b.hiC || T.ink; X.font = font(900, o.big ? 30 : 19); X.textAlign = 'center'; X.fillText(b.hiLab || o.fmt(b.v), x + bw / 2, b.v < 0 ? y + 24 : y - 10); }   // 아래로 내려간 막대는 막대 끝 아래에
      if (b.logo) logoAt(X, b.logo, x + bw / 2, bot + 32, 22);
      if (b.tick) { X.fillStyle = o.big ? T.ink : T.soft; X.font = font(o.big ? 800 : 700, o.big ? Math.min(24, fitW(X, b.tick, bw - 6)) : 17); X.textAlign = 'center'; X.fillText(b.tick, x + bw / 2, bot + (LGO ? 84 : o.big ? 36 : 26)); }
    });
    if (o.line) {
      X.strokeStyle = T.ink; X.lineWidth = 3; X.setLineDash([7, 6]); X.beginPath(); var on = false;
      o.line.forEach(function (v, i) { if (v == null) { on = false; return; } var x = x0 + i * bw + bw / 2; if (on) X.lineTo(x, yp(v)); else X.moveTo(x, yp(v)); on = true; }); X.stroke(); X.setLineDash([]);
    }
    if (o.dots) {                                                         // 막대마다 점 하나 (그해 최대 하락 등) · 값은 아래 한 줄에
      o.dots.forEach(function (v, i) { if (v == null) return; var x = x0 + i * bw + bw / 2, y = yp(v); X.fillStyle = '#FAF8F4'; X.strokeStyle = o.dotC || '#E07B00'; X.lineWidth = 4; X.beginPath(); X.arc(x, y, 8, 0, 7); X.fill(); X.stroke();
        X.fillStyle = o.dotC || '#E07B00'; X.font = font(800, 18); X.textAlign = 'center'; X.fillText(o.dotFmt ? o.dotFmt(v) : o.fmt(v), x, bot + 52); });
    }
    if (o.legend) { var lx = L, ly = bot + (o.dots || o.bars.some(function (b) { return b.tick2; }) ? 92 : 64) + (LGO ? 52 : 0); o.legend.forEach(function (g2) { X.fillStyle = g2[1]; if (g2[2]) { X.fillRect(lx, ly - 9, 26, 3); } else { rr(X, lx, ly - 18, 22, 22, 4); X.fill(); } X.fillStyle = T.ink; X.font = font(700, 21); X.textAlign = 'left'; X.fillText(g2[0], lx + 32, ly); lx += X.measureText(g2[0]).width + 66; }); }
    foot(X, o.src);
  }

  /* 2) 작은 그래프 여러 개 — o.items:[{n, sub, big, chg, up, pts:[v...], c}] 2열 */
  function multiples(X, o) {
    head(X, o);
    var cols = o.cols || 2, n = o.items.length, rows = Math.ceil(n / cols), top = TOP, gap = 20, cw = (R - L - gap * (cols - 1)) / cols, ch = Math.min(260, (BOT - top - gap * (rows - 1)) / rows);
    o.items.forEach(function (it, i) {
      var x = L + (i % cols) * (cw + gap), y = top + Math.floor(i / cols) * (ch + gap);
      X.fillStyle = 'rgba(16,18,22,0.035)'; rr(X, x, y, cw, ch, 14); X.fill();
      X.fillStyle = T.ink; X.font = font(800, 24); X.textAlign = 'left'; X.fillText(it.n, x + 18, y + 38);
      X.fillStyle = T.soft; X.font = font(700, 19); X.fillText(it.sub || '', x + 18, y + 64);
      X.textAlign = 'right'; X.fillStyle = T.ink; X.font = font(900, 30); X.fillText(it.big, x + cw - 18, y + 40);
      if (it.chg) { X.fillStyle = it.up == null ? T.soft : it.up ? T.up : T.down; X.font = font(800, 19); X.fillText(it.chg, x + cw - 18, y + 66); }
      var p = it.pts.filter(function (v) { return v != null; }); if (p.length < 2) return;
      var lo = Math.min.apply(null, p), hi = Math.max.apply(null, p); if (hi === lo) hi = lo + 1;
      var gx0 = x + 18, gx1 = x + cw - 18, gy0 = y + 84, gy1 = y + ch - 26;
      var xp = function (k) { return gx0 + (gx1 - gx0) * k / (it.pts.length - 1); }, yp = function (v) { return gy1 - (gy1 - gy0) * (v - lo) / (hi - lo); };
      X.beginPath(); var first = true, lastK = 0;
      it.pts.forEach(function (v, k) { if (v == null) return; if (first) { X.moveTo(xp(k), yp(v)); first = false; } else X.lineTo(xp(k), yp(v)); lastK = k; });
      X.strokeStyle = it.c || T.down; X.lineWidth = 3.5; X.lineJoin = 'round'; X.stroke();
      X.lineTo(xp(lastK), gy1); X.lineTo(gx0, gy1); X.closePath(); X.globalAlpha = 0.12; X.fillStyle = it.c || T.down; X.fill(); X.globalAlpha = 1;
      X.fillStyle = it.c || T.down; X.beginPath(); X.arc(xp(lastK), yp(it.pts[lastK]), 6, 0, 7); X.fill();
      if (it.x0) { X.fillStyle = T.soft; X.font = font(700, 17); X.textAlign = 'left'; X.fillText(it.x0, gx0, y + ch - 6); X.textAlign = 'right'; X.fillText(it.x1, gx1, y + ch - 6); }
    });
    foot(X, o.src);
  }

  /* 3) 여러 선 — o.series:[{n, c, pts:[[t(0~1), v]], w}], o.ticks:[[t, 라벨]], o.fmt, o.zero(가로 기준선) */
  function lines(X, o) {
    head(X, o);
    // 주가 탭처럼 (2026-11): 왼쪽은 눈금 글자 폭만큼, 오른쪽은 끝 이름표 폭만큼만 비운다 (예전 고정 70 · 190)
    var top = TOP + 10, bot = BOT - 40, all = [];
    o.series.forEach(function (s) { s.pts.forEach(function (p) { all.push(p[1]); }); });
    var lo = Math.min.apply(null, all), hi = Math.max.apply(null, all), pad = (hi - lo) * 0.08 || 1; lo -= pad; hi += pad; if (o.zero != null) { lo = Math.min(lo, o.zero); hi = Math.max(hi, o.zero); }
    var st = nice(lo, hi, 6), gl = []; for (var g0 = Math.ceil(lo / st) * st; g0 <= hi; g0 += st) gl.push(g0);
    X.font = font(700, 21); var aw = 0; gl.forEach(function (g) { aw = Math.max(aw, X.measureText(o.fmt(g)).width); });
    var lw = 0; o.series.forEach(function (s) { var v = s.pts[s.pts.length - 1][1]; X.font = font(800, 23); lw = Math.max(lw, X.measureText(s.n).width); X.font = font(900, 25); lw = Math.max(lw, X.measureText(o.fmt(v)).width); });
    var LG = o.series.some(function (s) { return s.logo; }) ? 50 : 0;   // 끝 이름표 앞 로고 자리
    var x0 = L + Math.ceil(aw) + 14, x1 = R - Math.ceil(lw) - 24 - LG;
    var xp = function (t) { return x0 + (x1 - x0) * t; }, yp = function (v) { return bot - (bot - top) * (v - lo) / (hi - lo); };
    var SEGS = [], PL = [];   // 그래프 선 조각 · 놓은 이름표 (겹침 피하기)
    o.series.forEach(function (s) { for (var i = 1; i < s.pts.length; i++) SEGS.push([xp(s.pts[i - 1][0]), yp(s.pts[i - 1][1]), xp(s.pts[i][0]), yp(s.pts[i][1])]); });
    gl.forEach(function (g) { var y = yp(g); X.strokeStyle = (o.zero != null && Math.abs(g - o.zero) < st / 1e3) ? T.ink : T.rule; X.lineWidth = 1.5; X.beginPath(); X.moveTo(x0, y); X.lineTo(x1, y); X.stroke(); X.fillStyle = T.soft; X.font = font(700, 21); X.textAlign = 'right'; X.textBaseline = 'middle'; X.fillText(o.fmt(g), x0 - 12, y); });
    X.textBaseline = 'alphabetic';
    o.ticks.forEach(function (t) { X.fillStyle = T.soft; X.font = font(700, 22); X.textAlign = 'center'; X.fillText(t[1], xp(t[0]), bot + 34); });
    if (o.target != null) { var ty = yp(o.target); X.strokeStyle = T.ink; X.globalAlpha = 0.55; X.setLineDash([10, 8]); X.lineWidth = 2; X.beginPath(); X.moveTo(x0, ty); X.lineTo(x1, ty); X.stroke(); X.setLineDash([]); X.globalAlpha = 1; var tlab = function () {   // 기준선 이름 — 그래프 선과 안 겹치는 자리를 기준선 위·아래로 따라가며 찾는다 (선을 다 그린 뒤)
        X.font = font(800, 19); var tl = o.targetLabel || '', tw = X.measureText(tl).width, cs = [], st0 = (x1 - x0 - tw - 16) / 24;
        for (var d = 0; d <= 24; d++) { var cx = o.targetLeft ? x0 + 8 + d * st0 : x1 - 8 - tw - d * st0; cs.push([cx, ty - 30, tw, 22], [cx, ty + 8, tw, 22]); }
        var b = window.__lab.freeSpot(cs, SEGS, PL, [x0, top - 4, x1, bot]);
        if (!b) b = cs[0];
        PL.push(b);
        if (o.targetLeft) { X.fillStyle = 'rgba(250,250,248,0.92)'; X.fillRect(b[0] - 6, b[1] - 4, tw + 12, 30); }
        X.fillStyle = T.ink; X.textAlign = 'left'; X.fillText(tl, b[0], b[1] + 18); }; }
    (o.bands || []).forEach(function (b) { X.fillStyle = 'rgba(16,18,22,0.05)'; X.fillRect(xp(b[0]), top, xp(b[1]) - xp(b[0]), bot - top); X.fillStyle = T.soft; X.font = font(700, 18); X.textAlign = 'center'; X.fillText(b[2], (xp(b[0]) + xp(b[1])) / 2, top + 20); });
    o.series.slice().reverse().forEach(function (s) {
      X.strokeStyle = s.c; X.lineWidth = s.w || 4; X.lineJoin = 'round'; X.beginPath();
      s.pts.forEach(function (p, i) { if (i) X.lineTo(xp(p[0]), yp(p[1])); else X.moveTo(xp(p[0]), yp(p[1])); }); X.stroke();
    });
    if (o.target != null) tlab();
    (o.marks || []).forEach(function (m) {                                // 최고·최저 같은 점 — 날짜와 값 (연합 그래픽식) · 그래프 안쪽에, 바탕을 깔고
      var x = xp(m.t), y = yp(m.v); X.fillStyle = m.c; X.beginPath(); X.arc(x, y, 8, 0, 7); X.fill(); X.strokeStyle = '#FAF8F4'; X.lineWidth = 3; X.stroke();
      X.font = font(800, 18); var w1 = X.measureText(m.lab).width; X.font = font(900, 24); var w = Math.max(w1, X.measureText(m.val).width);
      // 상자(날짜+값)를 점 가까이, 그래프 선과 안 겹치는 자리에 — 멀어지면 가는 선으로 잇는다
      var bw = w + 12, bh = 54, cs = [];
      for (var d = 0; d < 22; d++) {
        var ups = [y - 14 - bh - d * 16], dns = [y + 14 + d * 16];
        (m.up ? ups.concat(dns) : dns.concat(ups)).forEach(function (yy) { [x - bw / 2, x + 14, x - 14 - bw, x + 60, x - 60 - bw, x + 120, x - 120 - bw].forEach(function (xx) { cs.push([xx, yy, bw, bh]); }); });
      }
      var bx = window.__lab.freeSpot(cs, SEGS, PL, [x0, top - 6, x1, bot]) || [Math.min(Math.max(x - bw / 2, x0), x1 - bw), m.up ? y - 14 - bh : y + 14, bw, bh];
      PL.push(bx);
      var tx = bx[0] + bw / 2, ty = bx[1] + 20;
      var cy = Math.max(bx[1], Math.min(bx[1] + bh, y)), cx = Math.max(bx[0], Math.min(bx[0] + bw, x));
      if (Math.hypot(cx - x, cy - y) > 24) { X.strokeStyle = m.c; X.lineWidth = 1.5; X.globalAlpha = 0.7; X.beginPath(); X.moveTo(x, y); X.lineTo(cx, cy); X.stroke(); X.globalAlpha = 1; X.fillStyle = m.c; X.beginPath(); X.arc(x, y, 8, 0, 7); X.fill(); X.strokeStyle = '#FAF8F4'; X.lineWidth = 3; X.stroke(); }
      X.fillStyle = 'rgba(250,248,244,0.9)'; X.fillRect(bx[0], bx[1], bw, bh);
      X.textAlign = 'center'; X.fillStyle = T.soft; X.font = font(800, 18); X.fillText(m.lab, tx, ty); X.fillStyle = m.c; X.font = font(900, 24); X.fillText(m.val, tx, ty + 26);
    });
    var ends = o.series.map(function (s) { var p = s.pts[s.pts.length - 1]; return { s: s, v: p[1], x: xp(p[0]), y: yp(p[1]) }; }).sort(function (a, b) { return a.y - b.y; });
    for (var k = 1; k < ends.length; k++) if (ends[k].y - ends[k - 1].y < 56) ends[k].y = ends[k - 1].y + 56;
    var over = ends.length ? ends[ends.length - 1].y + 28 - (bot + 8) : 0;      // 아래로 밀려 그래프 밖으로 나가면 다 같이 위로
    if (over > 0) ends.forEach(function (e) { e.y -= over; });
    ends.forEach(function (e) {
      X.fillStyle = e.s.c; X.beginPath(); X.arc(e.x, yp(e.v), 8, 0, 7); X.fill();
      if (e.s.logo) logoAt(X, e.s.logo, x1 + 18 + 21, e.y, 21);
      X.textAlign = 'left'; X.textBaseline = 'middle'; X.fillStyle = T.ink; X.font = font(800, 23); X.fillText(e.s.n, x1 + 18 + LG, e.y - 13);
      X.fillStyle = e.s.c; X.font = font(900, 25); X.fillText(o.fmt(e.v), x1 + 18 + LG, e.y + 14); X.textBaseline = 'alphabetic';
    });
    foot(X, o.src);
  }

  /* 4) 상관관계 표 — o.names:[이름], o.C:[[값]] (아래 삼각형만) */
  function corrgrid(X, o) {
    head(X, o);
    var n = o.names.length, top = TOP + 70, lw = 170, cs = Math.min((R - L - lw) / n, (BOT - 60 - top) / n), x0 = L + lw;
    X.textBaseline = 'middle';
    o.names.forEach(function (nm, i) {
      X.fillStyle = T.ink; X.font = font(800, 22); X.textAlign = 'right'; X.fillText(nm, x0 - 14, top + i * cs + cs / 2);
      X.save(); X.translate(x0 + i * cs + cs / 2, top - 14); X.textAlign = 'center'; X.font = font(800, n > 6 ? 17 : 19); X.fillText(nm, 0, 0); X.restore();
      for (var j = 0; j <= i; j++) {
        var v = o.C[i][j], a = Math.abs(v), x = x0 + j * cs, y = top + i * cs;
        X.fillStyle = i === j ? 'rgba(16,18,22,0.05)' : (v >= 0 ? 'rgba(214,54,44,' : 'rgba(43,108,217,') + Math.min(1, 0.12 + a * 1.4) + ')';
        rr(X, x + 3, y + 3, cs - 6, cs - 6, 8); X.fill();
        if (i !== j) { X.fillStyle = a > 0.35 ? '#fff' : T.ink; X.font = font(900, 24); X.textAlign = 'center'; X.fillText(v.toFixed(2), x + cs / 2, y + cs / 2); }
      }
    });
    X.textBaseline = 'alphabetic';
    var lx = L, ly = BOT - 18; [['같이 움직임 (+)', T.up], ['반대로 움직임 (−)', T.down]].forEach(function (g2) { X.fillStyle = g2[1]; rr(X, lx, ly - 18, 22, 22, 4); X.fill(); X.fillStyle = T.ink; X.font = font(700, 21); X.textAlign = 'left'; X.fillText(g2[0], lx + 32, ly); lx += X.measureText(g2[0]).width + 66; });
    foot(X, o.src);
  }

  /* 5) 화살표 등락 — o.items:[{n, sub, v}] · o.avg (점선) */
  function arrows(X, o) {
    head(X, o);
    var it = o.items, n = it.length, top = TOP + 60, bot = BOT - 120, bw = (R - L) / n;
    var mx = Math.max.apply(null, it.map(function (x) { return Math.abs(x.v); }).concat([0.5]));
    var pos = it.some(function (x) { return x.v > 0; }), neg = it.some(function (x) { return x.v < 0; });
    var hi = pos ? Math.max.apply(null, it.map(function (x) { return Math.max(0, x.v); })) : 0, lo = neg ? Math.max.apply(null, it.map(function (x) { return Math.max(0, -x.v); })) : 0;
    var span = bot - top - 80, z = top + 40 + span * hi / (hi + lo || 1), k = span / (hi + lo || 1);
    X.strokeStyle = T.ink; X.lineWidth = 2; X.beginPath(); X.moveTo(L, z); X.lineTo(R, z); X.stroke();
    if (o.avg != null) { var ay = z - o.avg * k; X.strokeStyle = '#E07B00'; X.setLineDash([8, 7]); X.lineWidth = 2.5; X.beginPath(); X.moveTo(L, ay); X.lineTo(R, ay); X.stroke(); X.setLineDash([]); X.font = font(800, 19); var aw = X.measureText(o.avgLab).width; X.fillStyle = '#FAF8F4'; X.fillRect(R - aw - 14, ay - 34, aw + 14, 28); X.fillStyle = '#E07B00'; X.textAlign = 'right'; X.fillText(o.avgLab, R - 4, ay - 12); }
    it.forEach(function (x, i) {
      var cx = L + bw * i + bw / 2, h = Math.max(18, Math.abs(x.v) * k), up = x.v >= 0, c = up ? T.up : T.down, sw = Math.min(30, bw * 0.34), hw = Math.min(50, bw * 0.46), hh = Math.min(30, h * 0.6);
      X.fillStyle = x.hi ? c : (up ? '#E78B83' : '#7FA3E3'); X.beginPath();
      if (up) { X.moveTo(cx - sw / 2, z); X.lineTo(cx - sw / 2, z - h + hh); X.lineTo(cx - hw / 2, z - h + hh); X.lineTo(cx, z - h); X.lineTo(cx + hw / 2, z - h + hh); X.lineTo(cx + sw / 2, z - h + hh); X.lineTo(cx + sw / 2, z); }
      else { X.moveTo(cx - sw / 2, z); X.lineTo(cx - sw / 2, z + h - hh); X.lineTo(cx - hw / 2, z + h - hh); X.lineTo(cx, z + h); X.lineTo(cx + hw / 2, z + h - hh); X.lineTo(cx + sw / 2, z + h - hh); X.lineTo(cx + sw / 2, z); }
      X.closePath(); X.fill();
      X.fillStyle = c; X.font = font(900, n > 8 ? 20 : 24); X.textAlign = 'center'; X.fillText((x.v > 0 ? '+' : '') + x.v.toFixed(2), cx, up ? z - h - 12 : z + h + 28);
      X.fillStyle = T.ink; X.font = font(800, n > 8 ? 17 : 20); var nm = x.n.split('\n'); nm.forEach(function (t, j) { X.fillText(t, cx, bot + 10 + j * 22); });
      if (x.sub) { X.fillStyle = T.soft; X.font = font(700, 17); X.fillText(x.sub, cx, bot + 12 + nm.length * 22); }
    });
    foot(X, o.src);
  }

  /* 6) 도넛 — o.parts:[{n, v(%), c}] · 가운데 로고·이름 */
  function donut(X, o) {
    head(X, o);
    var cx = L + 215, cy = TOP + 320, r0 = 215, r1 = 112, a = -Math.PI / 2, tot = o.parts.reduce(function (t, p) { return t + p.v; }, 0);
    o.parts.forEach(function (p) {
      var da = p.v / tot * Math.PI * 2; X.fillStyle = p.c; X.beginPath(); X.arc(cx, cy, r0, a, a + da); X.arc(cx, cy, r1, a + da, a, true); X.closePath(); X.fill();
      X.strokeStyle = '#FAF8F4'; X.lineWidth = 4; X.stroke();
      if (p.v / tot >= 0.06) { var m = a + da / 2, tx = cx + Math.cos(m) * (r0 + r1) / 2, ty = cy + Math.sin(m) * (r0 + r1) / 2; X.fillStyle = p.ink || '#fff'; X.font = font(900, 24); X.textAlign = 'center'; X.textBaseline = 'middle'; X.fillText(o.inner ? o.inner(p) : p.v.toFixed(1), tx, ty); X.textBaseline = 'alphabetic'; }
      a += da;
    });
    if (o.logo) { var ls = 90; X.save(); X.beginPath(); X.arc(cx, cy, ls / 2, 0, 7); X.clip(); X.drawImage(o.logo, cx - ls / 2, cy - ls / 2, ls, ls); X.restore(); }
    var lx = cx + r0 + 40, ly = TOP + 110, rh = Math.min(64, (BOT - 140 - ly) / o.parts.length);
    o.parts.forEach(function (p, i) {
      var y = ly + i * rh; X.fillStyle = p.c; rr(X, lx, y - 20, 24, 24, 5); X.fill();
      X.fillStyle = T.ink; X.textAlign = 'left'; var nf = 22, nm = p.n; X.font = font(800, nf); while (nf > 15 && X.measureText(nm).width > R - lx - 140) { nf--; X.font = font(800, nf); } while (nm.length > 4 && X.measureText(nm).width > R - lx - 140) nm = nm.slice(0, -2) + '…'; if (nm !== p.n && nm.slice(-2) === '……') nm = nm.slice(0, -1); X.fillText(nm, lx + 36, y);   // 이름은 먼저 줄이고, 그래도 길면(영문 법인명 등) 끝을 … 로 — 오른쪽 % 와 겹치지 않게
      X.fillStyle = T.soft; X.font = font(700, 18); if (p.sub) X.fillText(p.sub, lx + 36, y + 22);
      X.fillStyle = T.ink; X.font = font(900, 26); X.textAlign = 'right'; X.fillText(o.vfmt ? o.vfmt(p) : p.v.toFixed(2) + '%', R, y + 2);
    });
    foot(X, o.src);
  }


  function logoAt(X, im, x, y, r) { if (!im) return; X.save(); X.beginPath(); X.arc(x, y, r, 0, 7); X.clip(); X.fillStyle = '#fff'; X.fillRect(x - r, y - r, 2 * r, 2 * r); X.drawImage(im, x - r, y - r, 2 * r, 2 * r); X.restore(); }

  /* 5) 비중 막대 — o.rows:[{n, logo, p(0~1), chip}] · 막대 안 왼쪽에 chip(주요 지역), 오른쪽 끝에 % · o.c / o.c0 (채움·바탕) */
  function share(X, o) {
    head(X, o);
    var rows = o.rows, n = rows.length, top = TOP, rowH = (BOT - top - 50) / n, NX = L + 100;
    X.font = font(800, 28); var nmW = Math.max.apply(null, rows.map(function (r) { return X.measureText(r.n).width; }));
    var x0 = Math.min(L + 330, NX + nmW + 30), x1 = R - 90, bw = x1 - x0;
    rows.forEach(function (r, i) {
      var y = top + i * rowH, cy = y + rowH / 2, bh = Math.min(34, rowH * 0.5);
      X.textBaseline = 'middle'; X.fillStyle = T.soft; X.font = font(800, 22); X.textAlign = 'right'; X.fillText(i + 1, L + 26, cy);
      logoAt(X, r.logo, L + 62, cy, 22);
      X.fillStyle = T.ink; X.textAlign = 'left'; var nf = 28; X.font = font(800, nf); while (nf > 18 && X.measureText(r.n).width > x0 - NX - 14) { nf--; X.font = font(800, nf); } X.fillText(r.n, NX, cy + 1);
      X.fillStyle = o.c0 || '#E4E1D8'; rr(X, x0, cy - bh / 2, bw, bh, 6); X.fill();
      X.fillStyle = o.c || T.down; rr(X, x0, cy - bh / 2, Math.max(4, bw * r.p), bh, 6); X.fill();
      if (r.chip) { X.font = font(700, 20); var cw = X.measureText(r.chip).width; if (cw + 24 < bw * r.p) { X.fillStyle = '#fff'; X.fillText(r.chip, x0 + 12, cy + 1); } }
      X.fillStyle = T.ink; X.font = font(900, 28); X.textAlign = 'right'; X.fillText(Math.round(r.p * 100) + '%', R, cy + 1);
      X.strokeStyle = T.rule; X.lineWidth = 1; X.beginPath(); X.moveTo(L, y + rowH); X.lineTo(R, y + rowH); X.stroke();
      X.textBaseline = 'alphabetic';
    });
    var lx = L, ly = top + n * rowH + 40;
    (o.legend || []).forEach(function (g) { X.fillStyle = g[1]; rr(X, lx, ly - 16, 22, 22, 4); X.fill(); X.fillStyle = T.ink; X.font = font(700, 22); X.textAlign = 'left'; X.fillText(g[0], lx + 30, ly + 2); lx += X.measureText(g[0]).width + 70; });
    foot(X, o.src);
  }

  /* 6) 회사 × 분기 칸 — o.cols:[라벨], o.rows:[{n, logo, cells:[{t, c, tc}]}], o.legend */
  function heatrows(X, o) {
    head(X, o);
    var rows = o.rows, nc = o.cols.length, top = TOP + 34, rh = Math.min(64, (BOT - 60 - top) / rows.length), NX = L + 48;
    X.font = font(800, 25); var nmW = Math.max.apply(null, rows.map(function (r) { return X.measureText(r.n).width; }));
    var x0 = Math.min(L + 300, NX + nmW + 20), cw = (R - x0) / nc;
    X.fillStyle = T.soft; X.font = font(800, 20); X.textAlign = 'center';
    o.cols.forEach(function (c, j) { X.fillText(c, x0 + cw * j + cw / 2, top - 14); });
    rows.forEach(function (r, i) {
      var y = top + i * rh, cy = y + rh / 2;
      X.textBaseline = 'middle'; logoAt(X, r.logo, L + 20, cy, 19);
      X.fillStyle = T.ink; X.textAlign = 'left'; var nf = 25; X.font = font(800, nf); while (nf > 16 && X.measureText(r.n).width > x0 - NX - 10) { nf--; X.font = font(800, nf); } X.fillText(r.n, NX, cy + 1);
      r.cells.forEach(function (c, j) {
        var x = x0 + cw * j; X.fillStyle = c.c; rr(X, x + 3, y + 4, cw - 6, rh - 8, 6); X.fill();
        X.fillStyle = c.tc; X.textAlign = 'center'; X.font = font(800, 21); X.fillText(c.t, x + cw / 2, cy + 1);
      });
      X.textBaseline = 'alphabetic';
    });
    var lx = L, ly = top + rows.length * rh + 42;
    (o.legend || []).forEach(function (g) { X.fillStyle = g[1]; rr(X, lx, ly - 16, 22, 22, 4); X.fill(); X.fillStyle = T.ink; X.font = font(700, 22); X.textAlign = 'left'; X.fillText(g[0], lx + 30, ly + 2); lx += X.measureText(g[0]).width + 64; });
    foot(X, o.src);
  }

  /* 7) 시간 위 점 — o.pts:[{t(0~1), v(%), n, lab}], o.ticks:[[t, 라벨]], o.marks:[인덱스] 이름표, o.note */
  function timeline(X, o) {
    head(X, o);
    var top = TOP + 10, bot = BOT - 80, vs = o.pts.map(function (p) { return p.v; });
    var hi = Math.max(100, Math.ceil(Math.max.apply(null, vs) / 50) * 50), lo = Math.min(-50, Math.floor(Math.min.apply(null, vs) / 50) * 50), st = hi - lo > 300 ? 100 : 50;
    X.font = font(700, 18); var yw = X.measureText('+' + hi + '%').width, x0 = L + yw + 14, x1 = R - 8;
    var xp = function (t) { return x0 + (x1 - x0) * t; }, yp = function (v) { return bot - (bot - top) * (v - lo) / (hi - lo); };
    for (var g = lo; g <= hi; g += st) { X.strokeStyle = g === 0 ? T.ink : T.rule; X.lineWidth = g === 0 ? 2 : 1; X.beginPath(); X.moveTo(x0, yp(g)); X.lineTo(x1, yp(g)); X.stroke(); X.fillStyle = T.soft; X.textAlign = 'right'; X.textBaseline = 'middle'; X.font = font(700, 18); X.fillText((g > 0 ? '+' : '') + g + '%', x0 - 8, yp(g)); }
    X.textBaseline = 'alphabetic'; X.textAlign = 'center';
    o.ticks.forEach(function (t) { X.fillStyle = T.soft; X.font = font(700, 19); X.fillText(t[1], Math.max(x0 + 20, Math.min(x1 - 20, xp(t[0]))), bot + 30); });
    o.pts.forEach(function (p) { X.globalAlpha = 0.85; X.fillStyle = p.v >= 0 ? T.up : T.down; X.beginPath(); X.arc(xp(p.t), yp(p.v), 9, 0, 7); X.fill(); X.globalAlpha = 1; });
    var placed = [];
    (o.marks || []).forEach(function (k) {
      var p = o.pts[k], x = xp(p.t), y = yp(p.v); X.font = font(800, 21); var txt = p.n + ' ' + p.lab, w = X.measureText(txt).width;
      var lx = x + 14 + w > x1 ? x - 14 - w : x + 14, box = [lx, y - 14, lx + w, y + 14];
      if (placed.some(function (b) { return !(box[2] < b[0] || box[0] > b[2] || box[3] < b[1] || box[1] > b[3]); })) return;
      placed.push(box); X.textAlign = 'left'; X.textBaseline = 'middle'; X.lineJoin = 'round'; X.lineWidth = 5; X.strokeStyle = 'rgba(250,250,248,0.92)'; X.strokeText(txt, lx, y); X.fillStyle = T.ink; X.fillText(txt, lx, y); X.textBaseline = 'alphabetic';
    });
    if (o.note) { X.font = font(900, 26); var nw = X.measureText(o.note).width + 32; X.fillStyle = T.ink; rr(X, x1 - nw, yp(-100) - 54, nw, 44, 22); X.fill(); X.fillStyle = '#fff'; X.textAlign = 'center'; X.textBaseline = 'middle'; X.fillText(o.note, x1 - nw / 2, yp(-100) - 31); X.textBaseline = 'alphabetic'; }
    foot(X, o.src);
  }
  base.share = share; base.heatrows = heatrows; base.timeline = timeline;

  /* 8) 왕좌의 시간 — 가로 띠(시간)에 1위 회사를 색으로 · 아래에 재임 목록. o.segs:[{n, a:'YYYY-MM', b, m(개월), c, logo}] */
  function reign(X, o) {
    head(X, o);
    var segs = o.segs, ym = function (k) { return +k.slice(0, 4) + (+k.slice(5, 7) - 1) / 12; };
    var t0 = ym(segs[0].a), t1 = ym(segs[segs.length - 1].b) + 1 / 12, x0 = L, x1 = R, xp = function (t) { return x0 + (x1 - x0) * (t - t0) / (t1 - t0); };
    var by = TOP + 40, bh = 96;
    segs.forEach(function (g) { X.fillStyle = g.c; X.fillRect(xp(ym(g.a)), by, Math.max(2, xp(ym(g.b) + 1 / 12) - xp(ym(g.a))), bh); });
    X.fillStyle = T.soft; X.font = font(700, 19); X.textAlign = 'center';
    for (var y = Math.ceil(t0 / 5) * 5; y <= t1; y += 5) { var x = xp(y); X.strokeStyle = 'rgba(16,18,22,0.25)'; X.lineWidth = 1; X.beginPath(); X.moveTo(x, by + bh); X.lineTo(x, by + bh + 10); X.stroke(); X.fillText(y + '', Math.max(L + 22, Math.min(R - 22, x)), by + bh + 34); }
    var last = segs[segs.length - 1];                                           // 지금 1위 — 띠 위에 크게
    X.fillStyle = '#fff'; X.font = font(900, 34); X.textAlign = 'left'; X.textBaseline = 'middle'; X.fillText(last.n + ' ' + o.now, xp(ym(last.a)) + 24, by + bh / 2); X.textBaseline = 'alphabetic';
    var top = by + bh + 90, rh = Math.min(92, (BOT - top) / segs.length);
    X.fillStyle = T.soft; X.font = font(800, 20); X.textAlign = 'left'; X.fillText('1위가 바뀐 순서', L, top - 22);
    segs.forEach(function (g, i) {
      var cy = top + i * rh + rh / 2;
      X.fillStyle = g.c; rr(X, L, cy - 14, 28, 28, 6); X.fill();
      logoAt(X, g.logo, L + 64, cy, 20);
      X.fillStyle = T.ink; X.font = font(800, 28); X.textAlign = 'left'; X.textBaseline = 'middle'; X.fillText(g.n, L + 96, cy);
      X.fillStyle = T.soft; X.font = font(700, 22); X.fillText(g.a.replace('-', '.') + ' ~ ' + g.b.replace('-', '.'), L + 360, cy);
      X.fillStyle = T.ink; X.font = font(900, 28); X.textAlign = 'right'; X.fillText(g.m >= 12 ? (g.m / 12).toFixed(1) + '년' : g.m + '개월', R, cy);
      X.strokeStyle = T.rule; X.lineWidth = 1; X.beginPath(); X.moveTo(L, cy + rh / 2); X.lineTo(R, cy + rh / 2); X.stroke(); X.textBaseline = 'alphabetic';
    });
    foot(X, o.src);
  }
  base.reign = reign;

  /* 9) 세로 100% 기둥 — o.cols:[{n, parts:[%…]}], o.keys:[[이름, 칸 색, 글자 색]] · 나라별 점유율 비교 (StatCounter) */
  function stackcols(X, o) {
    var M = o.mode || window.__SCMODE || 'chips', IN = M === 'inside' || M === 'chips';   // chips: 가벼운 범례 + 막대 안 로고
    if (M === 'rows') return stackrows(X, o);
    head(X, o);
    var ly = TOP + 14, top;
    if (M === 'legend') {                                                    // 범례 — 색 칸(+로고) · 넘치면 다음 줄
      var lx = L;
      o.keys.forEach(function (k) {
        X.font = font(700, 23); var lg = k[3] ? 40 : 0, w = 30 + lg + X.measureText(k[0]).width + 28;
        if (lx + w - 28 > R) { lx = L; ly += 40; }
        X.fillStyle = k[1]; rr(X, lx, ly - 18, 22, 22, 4); X.fill();
        if (k[3]) logoAt(X, k[3], lx + 30 + 17, ly - 7, 17);
        X.fillStyle = T.ink; X.textAlign = 'left'; X.fillText(k[0], lx + 30 + lg, ly); lx += w;
      });
      top = ly + 46;
    } else if (M === 'chips') {                                              // 가벼운 범례 — 색 칸 없이 로고(없으면 색 점) + 이름
      var cx0 = L;
      o.keys.forEach(function (k) {
        X.font = font(700, 23); var w = 34 + X.measureText(k[0]).width + 26;
        if (cx0 + w - 26 > R) { cx0 = L; ly += 40; }
        if (k[3]) logoAt(X, k[3], cx0 + 14, ly - 7, 14); else { X.fillStyle = k[1]; X.beginPath(); X.arc(cx0 + 14, ly - 7, 9, 0, 7); X.fill(); }
        X.fillStyle = T.soft; X.textAlign = 'left'; X.fillText(k[0], cx0 + 34, ly); cx0 += w;
      });
      top = ly + 46;
    } else top = TOP + 20;                                                    // inside · right: 범례 없음
    var RM = M === 'right' ? 230 : 0, bot = BOT - 70, n = o.cols.length, cw = (R - RM - L) / n, bw = Math.min(190, cw * 0.62), last = [];
    o.cols.forEach(function (c, i) {
      var cx = L + cw * (i + 0.5), x = cx - bw / 2, y = bot;
      c.parts.forEach(function (v, j) {
        var h = (bot - top) * v / 100; if (h <= 0) return;
        y -= h; X.fillStyle = o.keys[j][1]; X.fillRect(x, y, bw, h);
        if (i === n - 1) last.push({ k: o.keys[j], y: y + h / 2, x: x + bw });
        X.textAlign = 'center'; X.textBaseline = 'middle'; X.fillStyle = o.keys[j][2];
        if (IN && o.keys[j][3] && h >= 76) { logoAt(X, o.keys[j][3], cx, y + h / 2 - 17, 17); X.font = font(900, h >= 110 ? 28 : 22); X.fillText(Math.round(v) + '%', cx, y + h / 2 + 20); }
        else if (IN && o.keys[j][3] && h >= 48) { logoAt(X, o.keys[j][3], cx, y + h / 2 - 11, 11); X.font = font(900, 19); X.fillText(Math.round(v) + '%', cx, y + h / 2 + 13); }   // 로고 밑에 숫자
        else if (h >= 34) { X.font = font(900, h >= 70 ? 30 : 22); X.fillText(Math.round(v) + '%', cx, y + h / 2); }
        X.textBaseline = 'alphabetic';
      });
      X.fillStyle = T.ink; X.font = font(900, 30); X.textAlign = 'center'; X.fillText(c.n, cx, bot + 44);
    });
    if (M === 'right') {                                                     // 마지막 막대 오른쪽에 이름표 (선 그래프 끝 이름표처럼)
      last.sort(function (a, b) { return a.y - b.y; });
      var ys = last.map(function (e) { return e.y; });
      for (var k = 1; k < ys.length; k++) if (ys[k] - ys[k - 1] < 40) ys[k] = ys[k - 1] + 40;
      var ov = ys.length ? ys[ys.length - 1] - (bot - 10) : 0; if (ov > 0) ys = ys.map(function (v) { return v - ov; });
      last.forEach(function (e, k2) {
        var tx = R - RM + 46, ty = ys[k2];
        X.strokeStyle = T.rule; X.lineWidth = 1.5; X.beginPath(); X.moveTo(e.x + 4, e.y); X.lineTo(tx - 4, ty); X.stroke();
        if (e.k[3]) logoAt(X, e.k[3], tx + 15, ty, 15); else { X.fillStyle = e.k[1]; X.beginPath(); X.arc(tx + 15, ty, 9, 0, 7); X.fill(); }
        X.fillStyle = T.ink; X.font = font(800, 22); X.textAlign = 'left'; X.textBaseline = 'middle'; X.fillText(e.k[0], tx + 38, ty); X.textBaseline = 'alphabetic';
      });
    }
    if (M === 'inside') {                                                    // 작은 칸은 로고가 안 들어가니 아래에 한 줄 범례
      var fx = L, fy = bot + 86; X.font = font(700, 19);
      o.keys.forEach(function (k) { var w = 22 + X.measureText(k[0]).width + 18; X.fillStyle = k[1]; rr(X, fx, fy - 14, 14, 14, 3); X.fill(); X.fillStyle = T.soft; X.textAlign = 'left'; X.fillText(k[0], fx + 20, fy); fx += w; });
    }
    foot(X, o.src);
  }
  /* 서비스별 줄 — 줄마다 로고·이름, 그 아래 지역별 가로 막대 3개 (한국·미국·세계) */
  function stackrows(X, o) {
    head(X, o);
    var keys = o.keys.filter(function (k) { return k[0] !== '그 외'; }), n = keys.length, top = TOP + 10, rowH = (BOT - 20 - top) / n;
    var bh = Math.min(26, (rowH - 52) / o.cols.length - 6), x0 = L + 90, x1 = R - 90, mx = 0;
    o.cols.forEach(function (c) { c.parts.forEach(function (v, j) { if (o.keys[j][0] !== '그 외') mx = Math.max(mx, v); }); });
    keys.forEach(function (k, r) {
      var j = o.keys.indexOf(k), y = top + r * rowH;
      if (k[3]) logoAt(X, k[3], L + 18, y + 18, 18); else { X.fillStyle = k[1]; X.beginPath(); X.arc(L + 18, y + 18, 10, 0, 7); X.fill(); }
      X.fillStyle = T.ink; X.font = font(900, 27); X.textAlign = 'left'; X.textBaseline = 'middle'; X.fillText(k[0], L + 48, y + 19);
      o.cols.forEach(function (c, i) {
        var by = y + 46 + i * (bh + 6), v = c.parts[j] || 0, w = Math.max(3, (x1 - x0) * v / mx);
        X.fillStyle = T.soft; X.font = font(700, 19); X.textAlign = 'left'; X.fillText(c.n, L, by + bh / 2);
        X.fillStyle = k[1]; X.globalAlpha = i === 0 ? 1 : 0.55; rr(X, x0, by, w, bh, 5); X.fill(); X.globalAlpha = 1;
        X.fillStyle = T.ink; X.font = font(900, 21); X.fillText((v < 1 ? v.toFixed(1) : Math.round(v)) + '%', x0 + w + 10, by + bh / 2);
      });
      X.textBaseline = 'alphabetic';
      if (r < n - 1) { X.strokeStyle = T.rule; X.lineWidth = 1; X.beginPath(); X.moveTo(L, y + rowH - 6); X.lineTo(R, y + rowH - 6); X.stroke(); }
    });
    foot(X, o.src);
  }
  /* 앱 순위 막대 — o.rows:[{n, logo, v, lab, pill, pillUp}] · 순위·로고·이름 | 막대(값 비례) + 값 | 오른쪽 끝 알약(성장률) */
  function apprank(X, o) {
    head(X, o);
    var rows = o.rows, n = rows.length, top = TOP + (o.colHead ? 40 : 0), rowH = Math.min(140, (BOT - 30 - top) / n);
    // 글자·로고를 줄 높이에 맞춰 키운다 (15줄에서도 이름·숫자 28px 이상 · 2026-12)
    var nf0 = n <= 5 ? 34 : n <= 10 ? 31 : 26, vf = n <= 5 ? 32 : n <= 10 ? 30 : 25, rf = nf0 - 3, lr = Math.max(19, Math.min(n <= 5 ? 32 : 27, Math.round(rowH * 0.36))), LX = L + 40 + lr, NX = LX + lr + 14;   // 예전과 크게 키운 것의 중간 (2026-12-08)
    X.font = font(800, nf0); var nmW = Math.max.apply(null, rows.map(function (r) { return X.measureText(r.n).width; }));
    var x0 = Math.min(L + 380, NX + nmW + 22), xr = R - (o.pillCol ? 96 : 0), max = Math.max.apply(null, rows.map(function (r) { return r.v; }));
    X.font = font(900, vf); var labW = Math.max.apply(null, rows.map(function (r) { return X.measureText(r.lab).width; })) + 14, bw = xr - x0 - labW;
    if (o.colHead) { X.fillStyle = T.soft; X.font = font(700, 22); X.textAlign = 'left'; X.fillText(o.colHead[0], x0, TOP + 14); if (o.pillCol) { X.textAlign = 'center'; X.fillText(o.colHead[1], R - 42, TOP + 14); } }
    rows.forEach(function (r, i) {
      var y = top + i * rowH, cy = y + rowH / 2, bh = Math.min(37, Math.round(rowH * 0.45)), w = Math.max(5, bw * r.v / max);
      X.textBaseline = 'middle';
      X.fillStyle = i < 3 ? T.ink : T.soft; X.font = font(800, rf); X.textAlign = 'right'; X.fillText(i + 1, L + 30, cy);
      if (r.logo) logoAt(X, r.logo, LX, cy, lr); else { X.fillStyle = T.rule; X.beginPath(); X.arc(LX, cy, lr, 0, 7); X.fill(); }
      X.fillStyle = T.ink; X.textAlign = 'left'; var nf = nf0; X.font = font(800, nf); while (nf > 22 && X.measureText(r.n).width > x0 - NX - 12) { nf--; X.font = font(800, nf); } X.fillText(r.n, NX, cy + 1);
      X.fillStyle = r.c || o.c || T.down; rr(X, x0, cy - bh / 2, w, bh, Math.min(8, bh / 2)); X.fill();
      X.fillStyle = r.c || o.c || T.down; X.font = font(900, vf); X.fillText(r.lab, x0 + w + 10, cy + 1);
      if (r.pill) { var pf = rowH >= 100 ? 24 : 19, ph = rowH >= 100 ? 38 : 30; X.font = font(900, pf); var pw = X.measureText(r.pill).width + 22; X.fillStyle = r.pillUp === false ? T.down : T.up; rr(X, R - 42 - pw / 2, cy - ph / 2, pw, ph, ph / 2); X.fill(); X.fillStyle = '#fff'; X.textAlign = 'center'; X.fillText(r.pill, R - 42, cy + 1); }
      else if (o.pillCol) { X.fillStyle = T.soft; X.font = font(700, 20); X.textAlign = 'center'; X.fillText('–', R - 42, cy + 1); }
      X.strokeStyle = T.rule; X.lineWidth = 1; X.beginPath(); X.moveTo(L, y + rowH); X.lineTo(R, y + rowH); X.stroke();
      X.textBaseline = 'alphabetic';
    });
    foot(X, o.src);
  }
  base.apprank = apprank;
  base.stackcols = stackcols;
  base.arrows = arrows; base.donut = donut;
  base.columns = columns; base.multiples = multiples; base.lines = lines; base.corrgrid = corrgrid;
})();
