/* 인포그래픽 3차 — 분포(히스토그램) · 나비 막대 · 달력 · 월별 열지도 · 고점 대비 하락 · 산점도 · 기울기 */
(function () {
  var L = 100, R0 = 980, R = 980, TOP = 330, BOT = 1140;   // R: 넓은 비율로 저장하면 오른쪽 끝이 더 멀다 (card-ratio.js · head 에서 정함)
  var T = { ink: '#101216', soft: '#6B7078', rule: '#E6E4DD', up: '#D6362C', down: '#2B6CD9', faint: '#D9D6CE', gray: '#C9C6BC' };
  var FF = "'Noto Sans KR', sans-serif";
  function font(w, px) { return w + ' ' + px + 'px ' + FF; }
  var base = window.__vc;
  // 이름표 자리 찾기 — 그래프 선(segs: [x1,y1,x2,y2])·이미 놓은 상자(placed)와 안 겹치는 첫 후보 상자 [x,y,w,h]
  function segBox(sg, b, m) {
    var L2 = b[0] - m, R2 = b[0] + b[2] + m, T2 = b[1] - m, B2 = b[1] + b[3] + m, x1 = sg[0], y1 = sg[1], x2 = sg[2], y2 = sg[3];
    if (Math.max(x1, x2) < L2 || Math.min(x1, x2) > R2 || Math.max(y1, y2) < T2 || Math.min(y1, y2) > B2) return false;
    var a0 = 0, a1 = 1, dx = x2 - x1, dy = y2 - y1, P = [-dx, dx, -dy, dy], Q = [x1 - L2, R2 - x1, y1 - T2, B2 - y1];
    for (var k = 0; k < 4; k++) { if (P[k] === 0) { if (Q[k] < 0) return false; continue; } var t = Q[k] / P[k]; if (P[k] < 0) { if (t > a1) return false; if (t > a0) a0 = t; } else { if (t < a0) return false; if (t < a1) a1 = t; } }
    return true;
  }
  function freeSpot(cands, segs, placed, bd, m) {
    m = m == null ? 7 : m;
    var best = null, bn = 1e9;
    for (var i = 0; i < cands.length; i++) {
      var b = cands[i];
      if (bd && (b[0] < bd[0] || b[1] < bd[1] || b[0] + b[2] > bd[2] || b[1] + b[3] > bd[3])) continue;
      if ((placed || []).some(function (q) { return b[0] < q[0] + q[2] + 6 && b[0] + b[2] + 6 > q[0] && b[1] < q[1] + q[3] + 4 && b[1] + b[3] + 4 > q[1]; })) continue;
      var n = 0; for (var j = 0; j < segs.length && n < bn; j++) if (segBox(segs[j], b, m)) n++;
      if (!n) return b;
      if (n < bn) { bn = n; best = b; }
    }
    return best;
  }
  window.__lab = { freeSpot: freeSpot, segBox: segBox };
  function rr(X, x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); X.beginPath(); X.moveTo(x + r, y); X.arcTo(x + w, y, x + w, y + h, r); X.arcTo(x + w, y + h, x, y + h, r); X.arcTo(x, y + h, x, y, r); X.arcTo(x, y, x + w, y, r); X.closePath(); }
  function logoAt(X, im, x, y, r) {
    if (!im) return;
    X.save(); X.beginPath(); X.arc(x, y, r, 0, 7); X.clip(); X.fillStyle = '#fff'; X.fillRect(x - r, y - r, 2 * r, 2 * r); X.drawImage(im, x - r, y - r, 2 * r, 2 * r); X.restore();
  }
  function head(X, o) { R = X.__cardR || R0; base.grainOnly(X); X.fillStyle = T.ink; window.__vcTitle(X, o.h1); }
  function foot(X, src) { window.__vcFoot(X, src); }
  function fit(X, s, w) { var f = X.font, mm = f.match(/(\d+)px/), px = mm ? +mm[1] : 20; while (px > 15 && X.measureText(s).width > w) { px -= 1; X.font = f.replace(/\d+px/, px + 'px'); } if (X.measureText(s).width <= w) return s; while (s.length > 1 && X.measureText(s + '…').width > w) s = s.slice(0, -1); return s + '…'; }
  // 등락률 → 색 (한국식: 오르면 빨강) · k 는 진하기 기준
  function heat(v, k) {
    var t = Math.max(-1, Math.min(1, v / k)), a = t >= 0 ? [214, 54, 44] : [43, 108, 217], n = [232, 229, 222], m = Math.pow(Math.abs(t), 0.7);
    return 'rgb(' + a.map(function (c, i) { return Math.round(n[i] + (c - n[i]) * m); }).join(',') + ')';
  }
  function pct(v, d) { d = d == null ? 0 : d; if (v !== 0 && Math.abs(v) < 0.5 * Math.pow(10, -d)) d++; if (v !== 0 && Math.abs(v) < 0.5 * Math.pow(10, -d)) d++; return (v > 0 ? '+' : '') + v.toFixed(d) + '%'; }   // 0 에 가까우면 '+0.0%' 대신 자리를 늘린다

  /* 1) 분포 — o.bins:[{lo, hi, n}], o.mark:{v, label}, o.stats:[[큰 글자, 설명]] */
  function hist(X, o) {
    head(X, o);
    // 위쪽 숫자 셋
    var sw = (R - L) / o.stats.length;
    o.stats.forEach(function (s, i) {
      var x = L + sw * i; X.textAlign = 'left';
      X.fillStyle = s[2] || T.ink; X.font = font(900, 54); X.fillText(s[0], x, TOP + 44);
      X.fillStyle = T.soft; X.font = font(700, 22); X.fillText(s[1], x, TOP + 80);
    });
    var top = TOP + 170, bot = BOT - 76, n = o.bins.length, bw = (R - L) / n, mx = Math.max.apply(null, o.bins.map(function (b) { return b.n; }));
    o.bins.forEach(function (b, i) {
      var h = (bot - top) * b.n / mx, x = L + i * bw, mid = (b.lo + b.hi) / 2;
      X.fillStyle = mid >= 0 ? heat(Math.max(mid, 15), 80) : heat(Math.min(mid, -15), 60); rr(X, x + 2, bot - h, bw - 4, h, 4); X.fill();
      if (b.n && h > 26) { X.fillStyle = T.soft; X.font = font(700, 18); X.textAlign = 'center'; X.fillText(b.n, x + bw / 2, bot - h - 8); }
    });
    X.strokeStyle = T.ink; X.lineWidth = 2; X.beginPath(); X.moveTo(L, bot); X.lineTo(R, bot); X.stroke();
    X.fillStyle = T.soft; X.font = font(700, 18); X.textAlign = 'center';
    var endT = o.bins[n - 1].tickEnd || '', endW = endT ? X.measureText(endT).width : 0;
    o.bins.forEach(function (b, i) {      // 양 끝은 안쪽 정렬, 끝 글자와 부딪히는 눈금은 건너뜀
      if (i % 2) return; var x = L + i * bw, w = X.measureText(b.tick).width;
      if (endT && x + w / 2 > R - endW - 12) return;
      X.textAlign = i === 0 ? 'left' : 'center'; X.fillText(b.tick, i === 0 ? L : x, bot + 30);
    });
    X.textAlign = 'right'; X.fillText(endT, R, bot + 30);
    if (o.mark) {
      var lo = o.bins[0].lo, hi = o.bins[n - 1].hi, mxv = Math.max(lo, Math.min(hi, o.mark.v)), x = L + (R - L) * (mxv - lo) / (hi - lo);
      X.font = font(800, 22); var rt = x > R - 200, mw = X.measureText(o.mark.label).width, ma = rt ? x - 10 - mw : x + 10, mb = ma + mw, my = top - 10;
      o.bins.forEach(function (b, i) {   // 막대 위 개수 글자와 겹치지 않게 위로 올린다
        var bx = L + i * bw, h = (bot - top) * b.n / mx; if (bx + bw < ma - 4 || bx > mb + 4) return;
        my = Math.min(my, bot - h - (b.n && h > 26 ? 30 : 6));
      });
      X.strokeStyle = T.ink; X.setLineDash([8, 6]); X.lineWidth = 3; var gap = null; o.bins.forEach(function (b, i) { var bx = L + i * bw, h = (bot - top) * b.n / mx; if (b.n && h > 26 && x > bx && x < bx + bw) gap = [bot - h - 26, bot - h - 2]; });   // 막대 위 개수 글자 자리는 비운다
      X.beginPath(); X.moveTo(x, Math.min(top - 30, my - 20)); if (gap) { X.lineTo(x, gap[0]); X.moveTo(x, gap[1]); } X.lineTo(x, bot); X.stroke(); X.setLineDash([]);
      X.fillStyle = T.ink; X.textAlign = rt ? 'right' : 'left'; X.fillText(o.mark.label, x + (rt ? -10 : 10), my);
    }
    X.fillStyle = T.soft; X.font = font(700, 20); X.textAlign = 'center'; X.fillText(o.axis || '', (L + R) / 2, bot + 66);
    foot(X, o.src);
  }

  /* 2) 나비 막대 — 왼쪽 o.left 이름, 오른쪽 o.right 이름. rows:[{n, a, b}] (%) */
  function butterfly(X, o) {
    head(X, o);
    var top = TOP + 40, rowH = Math.min(64, (BOT - 10 - top) / o.rows.length), mid = (L + R) / 2, lab = 150, half = (R - L - lab) / 2 - 70;
    var mx = Math.max.apply(null, o.rows.map(function (r) { return Math.max(r.a, r.b); }));
    X.font = font(800, 24); X.textAlign = 'right'; X.fillStyle = o.ca; X.fillText(o.left, mid - lab / 2 - 10, top - 14);
    X.textAlign = 'left'; X.fillStyle = o.cb; X.fillText(o.right, mid + lab / 2 + 10, top - 14);
    o.rows.forEach(function (r, i) {
      var cy = top + i * rowH + rowH / 2, wa = half * r.a / mx, wb = half * r.b / mx, bh = rowH * 0.62;
      X.fillStyle = o.ca; rr(X, mid - lab / 2 - wa, cy - bh / 2, Math.max(wa, 2), bh, 5); X.fill();
      X.fillStyle = o.cb; rr(X, mid + lab / 2, cy - bh / 2, Math.max(wb, 2), bh, 5); X.fill();
      X.textBaseline = 'middle'; X.fillStyle = T.ink; X.font = font(800, 21); X.textAlign = 'center'; X.fillText(fit(X, r.n, lab - 8), mid, cy);
      X.font = font(800, 19); X.textAlign = 'right'; X.fillText(r.a.toFixed(1) + '%', mid - lab / 2 - wa - 8, cy);
      X.textAlign = 'left'; X.fillText(r.b.toFixed(1) + '%', mid + lab / 2 + wb + 8, cy);
      X.textBaseline = 'alphabetic';
    });
    foot(X, o.src);
  }

  /* 3) 달력 — o.days:[[YYYYMMDD, 등락%]], 월별 7열 달력을 4×3 */
  function calendar(X, o) {
    head(X, o);
    var by = {}; o.days.forEach(function (d) { var k = String(d[0]).slice(0, 6); (by[k] = by[k] || []).push(d); });
    var vals = o.days.map(function (d) { return d[1]; }), best = Math.max.apply(null, vals), worst = Math.min.apply(null, vals), marks = [], heads = [];
    var NCm = R > R0 + 300 ? 6 : 4, months = Object.keys(by).sort().slice(-12), cw = (R - L - (NCm - 1) * 24) / NCm, cell = Math.min(Math.floor((cw - 6) / 7), Math.floor(((BOT - 90 - TOP) / (12 / NCm) - 64) / 6)), top = TOP, mh = cell * 6 + 50;   // 넓은 비율: 6×2
    months.forEach(function (m, i) {
      if (X.motion) { X.save(); X.globalAlpha = X.motion.step(i, months.length, .19); }
      var gx = L + (i % NCm) * (cw + 24), gy = top + Math.floor(i / NCm) * (mh + 14), y = +m.slice(0, 4), mo = +m.slice(4) - 1;
      var first = new Date(y, mo, 1).getDay(), sum = by[m].reduce(function (t, d) { return t * (1 + d[1] / 100); }, 1) - 1;
      X.fillStyle = T.ink; X.font = font(800, 22); X.textAlign = 'left'; X.fillText((mo + 1) + '월', gx, gy + 22); heads.push([gx, gy + 4, gx + X.measureText((mo + 1) + '월').width, gy + 28]);
      X.fillStyle = sum >= 0 ? T.up : T.down; X.font = font(800, 19); X.textAlign = 'right'; var sw0 = X.measureText(pct(sum * 100, 1)).width; X.fillText(pct(sum * 100, 1), gx + cell * 7, gy + 22); heads.push([gx + cell * 7 - sw0, gy + 6, gx + cell * 7, gy + 28]);
      var map = {}; by[m].forEach(function (d) { map[+String(d[0]).slice(6)] = d[1]; });
      var nd = new Date(y, mo + 1, 0).getDate();
      for (var d = 1; d <= nd; d++) {
        var p = first + d - 1, cx = gx + (p % 7) * cell, cy = gy + 34 + Math.floor(p / 7) * cell, v = map[d];
        X.fillStyle = v == null ? 'rgba(16,18,22,0.05)' : heat(v, 3); rr(X, cx + 1.5, cy + 1.5, cell - 3, cell - 3, 4); X.fill();
        if (v != null && (v === best || v === worst)) marks.push([cx, cy, v]);
      }
      if (X.motion) X.restore();
    });
    if (X.motion && X.motion.p < .92) marks.length = 0;
    var used = heads.slice();
    marks.forEach(function (m) { X.strokeStyle = T.ink; X.lineWidth = 3; rr(X, m[0], m[1], cell, cell, 5); X.stroke(); });
    marks.forEach(function (m) {       // 1년 중 가장 크게 오른 날·내린 날 — 월 제목·서로 겹치지 않는 자리
      var tx = pct(m[2], 1), bx = m[0] + cell / 2; X.font = font(900, 17); var tw = X.measureText(tx).width + 12;
      var hit = function (a) { return used.some(function (u) { return a[0] < u[2] + 2 && a[2] > u[0] - 2 && a[1] < u[3] + 2 && a[3] > u[1] - 2; }); };
      var cs = [[0, -26], [0, cell + 4]], sh = [0, -tw / 2 - 4, tw / 2 + 4, -tw, tw], pick = null;
      cs.forEach(function (c) { sh.forEach(function (d) { if (pick) return; var x0 = bx - tw / 2 + d, b = [x0, m[1] + c[1], x0 + tw, m[1] + c[1] + 22]; if (x0 >= L - 40 && x0 + tw <= R + 40 && !hit(b)) pick = b; }); });
      if (!pick) pick = [bx - tw / 2, m[1] - 26, bx + tw / 2, m[1] - 4];
      used.push(pick);
      X.fillStyle = T.ink; rr(X, pick[0], pick[1], tw, 22, 6); X.fill(); X.fillStyle = '#fafaf8'; X.textAlign = 'center'; X.fillText(tx, pick[0] + tw / 2, pick[1] + 17);
    });
    // 범례
    var ly = BOT - 70; X.fillStyle = T.soft; X.font = font(700, 20); X.textAlign = 'left'; X.fillText('하루 등락률', L, ly + 18);
    var lx0 = Math.max(L + 130, L + X.measureText('하루 등락률').width + 24);   // 글자가 커져도(넓은 비율) 첫 칸과 겹치지 않게
    [-3, -1.5, -0.5, 0.5, 1.5, 3].forEach(function (v, i) { var x = lx0 + i * 70; X.fillStyle = heat(v, 3); rr(X, x, ly, 62, 24, 4); X.fill(); X.fillStyle = T.soft; X.font = font(700, 18); X.textAlign = 'center'; X.fillText(pct(v, v % 1 ? 1 : 0), x + 31, ly + 46); });
    foot(X, o.src);
  }

  /* 4) 월별 열지도 — o.years:[연], o.rows:{연:[12개월 %|null]}, o.total:{연:%} */
  function heatgrid(X, o) {
    head(X, o);
    X.font = font(800, 22); var lw0 = Math.max.apply(null, o.years.map(function (y) { return X.measureText(o.rowLabel ? o.rowLabel(y) : "'" + String(y).slice(2)).width; })) + 14;
    if (o.sparse === true) { var av = []; o.years.forEach(function (y) { o.rows[y].forEach(function (v) { if (v != null) av.push(Math.abs(v)); }); }); av.sort(function (a, b) { return b - a; }); o.sparse = av[Math.min(av.length - 1, 11)] || 1e9; }   // 시안: 크게 움직인 칸 12개만 숫자
    var NC = o.cols ? o.cols.length : 12, top = TOP + 30, ny = o.years.length, lw = Math.max(o.lw || 76, lw0), tw = 104, cw = (R - L - lw - tw) / NC, ch = Math.min(80, (BOT - 30 - top) / (ny + 1));
    X.fillStyle = T.soft; X.font = font(800, 19); X.textAlign = 'center';
    for (var m = 0; m < NC; m++) X.fillText(o.cols ? o.cols[m] : (m + 1) + '월', L + lw + cw * m + cw / 2, top - 12);
    X.fillText(o.totalLabel || '1년', R - tw / 2, top - 12);
    o.years.forEach(function (y, i) {
      var cy = top + i * ch;
      X.fillStyle = T.ink; X.font = font(800, 22); X.textAlign = 'left'; X.textBaseline = 'middle'; X.fillText(o.rowLabel ? o.rowLabel(y) : "'" + String(y).slice(2), L, cy + ch / 2);
      o.rows[y].forEach(function (v, m) {
        var x = L + lw + cw * m;
        X.fillStyle = v == null ? 'rgba(16,18,22,0.05)' : heat(v, o.k || 10); rr(X, x + 2, cy + 2, cw - 4, ch - 4, 6); X.fill();
        if (v != null && (!o.sparse || Math.abs(v) >= o.sparse)) { X.fillStyle = Math.abs(v) >= 6 ? '#fff' : '#111214'; X.font = font(800, 19); X.textAlign = 'center'; X.fillText((Math.abs(v) < 0.05 ? 0 : v).toFixed(1), x + cw / 2, cy + ch / 2 + 1); }
      });
      var t = o.total[y]; if (t != null) {
        X.fillStyle = heat(t, 40); rr(X, R - tw + 8, cy + 2, tw - 8, ch - 4, 6); X.fill();
        X.fillStyle = Math.abs(t) >= 20 ? '#fff' : '#111214'; X.font = font(900, 19); X.textAlign = 'center'; X.fillText(pct(t, 1), R - tw / 2 + 4, cy + ch / 2 + 1);
      }
      X.textBaseline = 'alphabetic';
    });
    // 월별 평균
    var ay = top + ny * ch + 18;
    X.fillStyle = T.ink; X.font = font(800, 20); X.textAlign = 'left'; X.fillText('평균', L, ay + 26);
    for (m = 0; m < NC; m++) {
      var vs = o.years.map(function (y) { return o.rows[y][m]; }).filter(function (v) { return v != null; }), a = vs.reduce(function (s, v) { return s + v; }, 0) / (vs.length || 1);
      X.fillStyle = a >= 0 ? T.up : T.down; X.font = font(900, 19); X.textAlign = 'center'; X.fillText((Math.abs(a) < 0.05 ? 0 : a).toFixed(1), L + lw + cw * m + cw / 2, ay + 26);
    }
    foot(X, o.src);
  }

  /* 5) 고점 대비 하락 (언더워터) — o.series:[{n, c, pts:[[t, dd%]]}], t 는 0~1 위치. o.ticks:[[t, 라벨]] */
  function underwater(X, o) {
    head(X, o);
    var top = TOP + 50, bot = BOT - 40, x0 = L + 60, x1 = R - 120, lo = Math.min.apply(null, o.series.map(function (s) { return Math.min.apply(null, s.pts.map(function (p) { return p[1]; })); }));
    lo = Math.floor(lo / 10) * 10; if (lo > -20) lo = -20;
    var yp = function (v) { return top + (bot - top) * v / lo; }, xp = function (t) { return x0 + (x1 - x0) * t; };
    for (var g = 0; g >= lo; g -= 10) { var y = yp(g); X.strokeStyle = g === 0 ? T.ink : T.rule; X.lineWidth = g === 0 ? 2 : 1; X.beginPath(); X.moveTo(x0, y); X.lineTo(x1, y); X.stroke(); X.fillStyle = T.soft; X.font = font(700, 18); X.textAlign = 'right'; X.textBaseline = 'middle'; X.fillText(g + '%', x0 - 10, y); }
    X.textBaseline = 'alphabetic';
    o.ticks.forEach(function (t) { X.fillStyle = T.soft; X.font = font(700, 18); X.textAlign = 'center'; X.fillText(t[1], xp(t[0]), bot + 30); });
    var SEGS = [];
    o.series.forEach(function (s) { for (var i = 1; i < s.pts.length; i++) SEGS.push([xp(s.pts[i - 1][0]), yp(s.pts[i - 1][1]), xp(s.pts[i][0]), yp(s.pts[i][1])]); });
    var PL = [];
    // 오른쪽 끝 '지금' 자리 먼저 잡기 (최저점 이름이 그 자리를 피하게, 겹치지 않게 아래로 민다)
    var ends = o.series.map(function (s) { var p = s.pts[s.pts.length - 1]; return { s: s, v: p[1], y: yp(p[1]) }; }).sort(function (a, b) { return a.y - b.y; });
    for (var q = 1; q < ends.length; q++) if (ends[q].y - ends[q - 1].y < 46) ends[q].y = ends[q - 1].y + 46;
    ends.forEach(function (e) { PL.push([x1 - 10, e.y - 24, R - x1 + 10, 48]); });
    o.series.forEach(function (s, k) {
      X.beginPath(); X.moveTo(xp(s.pts[0][0]), yp(0)); s.pts.forEach(function (p) { X.lineTo(xp(p[0]), yp(p[1])); }); X.lineTo(xp(s.pts[s.pts.length - 1][0]), yp(0)); X.closePath();
      X.globalAlpha = k === 0 ? 0.28 : 0.0; X.fillStyle = s.c; X.fill(); X.globalAlpha = 1;
      X.strokeStyle = s.c; X.lineWidth = k === 0 ? 4 : 3; X.beginPath(); s.pts.forEach(function (p, i) { if (i) X.lineTo(xp(p[0]), yp(p[1])); else X.moveTo(xp(p[0]), yp(p[1])); }); X.stroke();
    });
    // 범례 + 최저점
    var lx = L; o.series.forEach(function (s) {
      X.fillStyle = s.c; rr(X, lx, TOP + 2, 26, 10, 3); X.fill(); X.fillStyle = T.ink; X.font = font(800, 22); X.textAlign = 'left'; X.fillText(s.n, lx + 34, TOP + 12);
      lx += X.measureText(s.n).width + 70;
      var m = s.pts.reduce(function (a, p) { return p[1] < a[1] ? p : a; }, s.pts[0]);
      if (m[0] > 0.95) return;               // 최저점이 지금이면 오른쪽 '지금' 표시로 충분
      X.fillStyle = s.c; X.beginPath(); X.arc(xp(m[0]), yp(m[1]), 7, 0, 7); X.fill();
      // 최저점 이름 — 선과 안 겹치는 가장 가까운 자리 (멀면 가는 선으로 잇는다)
      var lt = s.n + ' ' + m[1].toFixed(0) + '%' + (m[2] ? ' (' + m[2] + ')' : ''), px = xp(m[0]), py = yp(m[1]);
      X.font = font(800, 19); var tw = X.measureText(lt).width, th = 22, cs = [];
      for (var d = 0; d < 16; d++) [[px + 12, py + 8 + d * 14], [px - 12 - tw, py + 8 + d * 14], [px + 12, py - 8 - th - d * 14], [px - 12 - tw, py - 8 - th - d * 14], [px - tw / 2, py + 14 + d * 14], [px - tw / 2, py - 14 - th - d * 14]].forEach(function (c) { cs.push([c[0], c[1], tw, th]); });
      var far = [];                          // 가까운 자리가 모두 선과 겹치면 그림 안 빈자리 (가까운 순) — 가는 선으로 잇는다
      for (var gx = L; gx + tw <= R; gx += 16) for (var gy = top - 10; gy + th <= bot - 4; gy += 12) far.push([gx, gy, tw, th]);
      far.sort(function (a, c) { return Math.hypot(a[0] + tw / 2 - px, a[1] + th / 2 - py) - Math.hypot(c[0] + tw / 2 - px, c[1] + th / 2 - py); });
      var bd = [L, top - 10, R, bot - 4], b = freeSpot(cs, SEGS, PL, bd);
      if (!b || SEGS.some(function (sg) { return segBox(sg, b, 7); })) b = freeSpot(cs.concat(far), SEGS, PL, bd) || [px + 10, py + 8, tw, th];
      PL.push(b);
      var nx = Math.max(b[0], Math.min(b[0] + tw, px)), ny = Math.max(b[1], Math.min(b[1] + th, py)), dist = Math.hypot(nx - px, ny - py);
      if (dist > 26) { X.strokeStyle = s.c; X.lineWidth = 1.5; X.globalAlpha = 0.7; X.beginPath(); X.moveTo(px + (nx - px) * 9 / dist, py + (ny - py) * 9 / dist); X.lineTo(nx + (px - nx) * 3 / dist, ny + (py - ny) * 3 / dist); X.stroke(); X.globalAlpha = 1; }
      X.fillStyle = s.c; X.textAlign = 'left'; X.fillText(lt, b[0], b[1] + 17);
    });
    // 오른쪽 끝: 지금 고점 대비
    ends.forEach(function (e) {
      X.fillStyle = e.s.c; X.beginPath(); X.arc(x1, yp(e.v), 8, 0, 7); X.fill();
      X.textAlign = 'left'; X.textBaseline = 'middle'; X.font = font(700, 17); X.fillText('지금', x1 + 16, e.y - 11);
      X.font = font(900, 22); X.fillText(Math.abs(e.v) < 0.5 ? '최고치' : Math.round(e.v) + '%', x1 + 16, e.y + 11); X.textBaseline = 'alphabetic';
    });
    foot(X, o.src);
  }

  /* 6) 산점도 — o.pts:[{n, x, y, v, c, logo, lab}], o.xr/yr:[lo,hi], 축 이름 o.xl/o.yl */
  function scatter(X, o) {
    head(X, o);
    X.font = font(700, 19); var yw = Math.max.apply(null, o.yt.map(function (v) { return X.measureText(pct(v)).width; }));
    var top = TOP + 10, bot = BOT - 70, x0 = L + 34 + yw + 10 + ((X.__cardAR || 0) > 1.2 ? 26 : 0), x1 = R - 10, xr = o.xr, yr = o.yr;   // 넓은 비율은 글자가 커지므로 세로 제목과 눈금 사이를 띄운다   // 세로 눈금 글자가 데드존 안에
    var xp = function (v) { return x0 + (x1 - x0) * (Math.max(xr[0], Math.min(xr[1], v)) - xr[0]) / (xr[1] - xr[0]); }, yp = function (v) { return bot - (bot - top) * (Math.max(yr[0], Math.min(yr[1], v)) - yr[0]) / (yr[1] - yr[0]); };
    // 사분면 바탕
    X.fillStyle = 'rgba(214,54,44,0.06)'; X.fillRect(xp(0), top, x1 - xp(0), yp(0) - top);
    X.fillStyle = 'rgba(43,108,217,0.06)'; X.fillRect(x0, yp(0), xp(0) - x0, bot - yp(0));
    o.xt.forEach(function (v) { X.strokeStyle = v === 0 ? T.ink : T.rule; X.lineWidth = v === 0 ? 2 : 1; X.beginPath(); X.moveTo(xp(v), top); X.lineTo(xp(v), bot); X.stroke(); X.fillStyle = T.soft; X.font = font(700, 19); var tw0 = X.measureText(pct(v)).width / 2, tx = Math.max(L + tw0, Math.min(R - tw0, xp(v))); X.textAlign = 'center'; X.fillText(pct(v), tx, bot + 26); });
    o.yt.forEach(function (v) { X.strokeStyle = v === 0 ? T.ink : T.rule; X.lineWidth = v === 0 ? 2 : 1; X.beginPath(); X.moveTo(x0, yp(v)); X.lineTo(x1, yp(v)); X.stroke(); X.fillStyle = T.soft; X.font = font(700, 19); X.textAlign = 'right'; X.textBaseline = 'middle'; X.fillText(pct(v), x0 - 8, Math.min(yp(v), bot - 14)); X.textBaseline = 'alphabetic'; });
    X.fillStyle = T.soft; X.font = font(800, 20); X.textAlign = 'center'; X.fillText(o.xl, (x0 + x1) / 2, bot + 58);
    X.save(); X.translate(L + 14, (top + bot) / 2); X.rotate(-Math.PI / 2); X.fillText(o.yl, 0, 0); X.restore();
    // 사분면 이름
    X.font = font(800, 20); X.fillStyle = T.up; X.textAlign = 'right'; X.fillText(o.q1 || '', x1 - 10, top + 28);
    X.fillStyle = T.down; X.textAlign = 'left'; X.fillText(o.q3 || '', x0 + 10, bot - 14);
    var mv = Math.max.apply(null, o.pts.map(function (p) { return p.v; }));
    var pts = o.pts.slice().sort(function (a, b) { return b.v - a.v; }), placed = [];
    pts.forEach(function (p) {
      var r = 8 + 42 * Math.sqrt(p.v / mv), x = xp(p.x), y = yp(p.y);
      if (o.logoDots && p.logo) {   // 점 대신 로고 — 크기가 곧 시총 · 초록 테두리 = 현금 많고 잘 버는 회사
        r = Math.max(r, 13); logoAt(X, p.logo, x, y, r); X.strokeStyle = p.c; X.lineWidth = p.c === '#9AA0A8' ? 1.5 : 3; X.beginPath(); X.arc(x, y, r, 0, 7); X.stroke();
      } else {
        X.globalAlpha = 0.78; X.fillStyle = p.c; X.beginPath(); X.arc(x, y, r, 0, 7); X.fill(); X.globalAlpha = 1;
        X.strokeStyle = 'rgba(255,255,255,0.9)'; X.lineWidth = 2; X.stroke();
        if (r > 22) logoAt(X, p.logo, x, y, Math.min(18, r * 0.5));
      }
      var ox = p.x > xr[1] ? 1 : p.x < xr[0] ? -1 : 0, oy = p.y > yr[1] ? -1 : p.y < yr[0] ? 1 : 0;   // 눈금 밖 값 — 가장자리에 붙이고 바깥쪽 화살표
      if (ox || oy) { var ax = x + ox * (r + 4), ay = y + oy * (r + 4); X.fillStyle = T.ink; X.beginPath();
        if (ox) { X.moveTo(ax + ox * 12, ay); X.lineTo(ax, ay - 8); X.lineTo(ax, ay + 8); } else { X.moveTo(ax, ay + oy * 12); X.lineTo(ax - 8, ay); X.lineTo(ax + 8, ay); }
        X.closePath(); X.fill(); p.__out = true; }
    });
    // 이름표: 큰 것부터, 겹치면 건너뜀
    pts.slice().sort(function (a, b) { return (b.__out ? 1 : 0) - (a.__out ? 1 : 0); }).forEach(function (p, i) {   // 눈금 밖 점은 이름표를 먼저 — 실제 값을 함께
      if (o.labelSet ? !o.labelSet[p.code] : (i >= (o.labels || 14) && !p.__out)) return;
      var r = 8 + 42 * Math.sqrt(p.v / mv), x = xp(p.x), y = yp(p.y) - r - 8, nm = p.n;
      if (p.__out) { var pv = function (v) { return (v > 0 ? '+' : '') + Math.round(v).toLocaleString() + '%'; }; nm = p.n + ' ' + (p.x > xr[1] || p.x < xr[0] ? pv(p.x) : pv(p.y)); }
      X.font = font(800, 18); var w = X.measureText(nm).width; if (p.__out && p.x > xr[1]) { x = xp(p.x) - r - 10 - w / 2; y = yp(p.y) + 6; }
      if (y - 18 < top) y = yp(p.y) + r + 24;                              // 맨 위 점 — 이름표를 아래로 (제목과 겹치지 않게)
      var cx = xp(p.x), cy = yp(p.y), box, cand = o.logoDots ? [[cx, cy + r + 22], [cx, cy - r - 8], [cx + r + 8 + w / 2, cy + 6], [cx - r - 8 - w / 2, cy + 6]] : [[x, y], [cx + r + 8 + w / 2, cy + 6], [cx - r - 8 - w / 2, cy + 6], [cx, cy + r + 22]];   // 로고 지도: 자기 원 바로 아래 → 위 → 오른쪽 → 왼쪽
      if (o.logoDots && r > 34) cand.unshift([cx, cy + r * 0.62]);                                 // 큰 원은 원 안 아래쪽에 — 다른 회사 이름처럼 보이지 않게
      var others = o.logoDots ? pts.filter(function (q) { return q !== p; }).map(function (q) { return [xp(q.x), yp(q.y), Math.max(13, 8 + 42 * Math.sqrt(q.v / mv))]; }) : [];
      var hit = function (bx) { return bx[0] < x0 || bx[2] > x1 || bx[1] < top || bx[3] > bot || placed.some(function (b) { return !(bx[2] < b[0] || bx[0] > b[2] || bx[3] < b[1] || bx[1] > b[3]); })
        || ((o.xt.some(function (v) { var gx = xp(v); return gx > bx[0] - 3 && gx < bx[2] + 3; }) || o.yt.some(function (v) { var gy = yp(v); return gy > bx[1] - 3 && gy < bx[3] + 3; })))   // 눈금선 위에 이름이 얹히지 않게
        || others.some(function (q) { return q[0] > bx[0] - 4 && q[0] < bx[2] + 4 && q[1] > bx[1] - 4 && q[1] < bx[3] + 4 && q[2] < r; }); };   // 다른(더 작은) 회사 로고 한가운데에 이름이 얹히면 그 회사 이름으로 보인다
      for (var ci = 0; ci < cand.length; ci++) { box = [cand[ci][0] - w / 2, cand[ci][1] - 16, cand[ci][0] + w / 2, cand[ci][1] + 4]; if (!hit(box)) { x = cand[ci][0]; y = cand[ci][1]; break; } box = null; }
      if (!box) return;
      placed.push(box); X.textAlign = 'center'; X.lineJoin = 'round'; X.lineWidth = 5; X.strokeStyle = 'rgba(250,250,248,0.92)'; X.strokeText(nm, x, y); X.fillStyle = T.ink; X.fillText(nm, x, y);   // 바탕색 테두리 — 점·선 위에서도 읽히게
    });
    foot(X, o.src);
  }

  /* 7) 기울기 — 왼쪽 순위 → 오른쪽 순위. o.rows:[{n, a(순위|null), b(순위|null), logo, c}] */
  function slope(X, o) {
    head(X, o);
    var n = o.n, top = TOP + 40, rowH = (BOT - top) / n, xa = L + 230, xb = R - 240;
    X.fillStyle = T.soft; X.font = font(800, 24); X.textAlign = 'center'; X.fillText(o.la, xa, top - 26); X.fillText(o.lb, xb, top - 26);
    var yp = function (k) { return top + (k - 0.5) * rowH; };
    o.rows.forEach(function (r) {
      var ya = r.a && r.a <= n ? yp(r.a) : null, yb = r.b && r.b <= n ? yp(r.b) : null, c = r.c;
      if (ya != null && yb != null) { X.strokeStyle = c; X.lineWidth = r.hi ? 5 : 3; X.beginPath(); X.moveTo(xa, ya); X.lineTo(xb, yb); X.stroke(); }
      else if (ya != null) { X.strokeStyle = c; X.setLineDash([6, 6]); X.lineWidth = 3; X.beginPath(); X.moveTo(xa, ya); X.lineTo(xa + 90, ya + 26); X.stroke(); X.setLineDash([]); }
      else if (yb != null) { X.strokeStyle = c; X.setLineDash([6, 6]); X.lineWidth = 3; X.beginPath(); X.moveTo(xb - 90, yb + 26); X.lineTo(xb, yb); X.stroke(); X.setLineDash([]); }
      X.textBaseline = 'middle';
      if (ya != null) {
        X.fillStyle = c; X.beginPath(); X.arc(xa, ya, 8, 0, 7); X.fill();
        X.fillStyle = T.ink; X.font = font(800, 20); X.textAlign = 'right'; X.fillText(fit(X, r.n, 190), xa - 20, ya);
        X.fillStyle = T.soft; X.font = font(800, 19); X.fillText(r.a, L + 20, ya);
      }
      if (yb != null) {
        X.fillStyle = c; X.beginPath(); X.arc(xb, yb, 8, 0, 7); X.fill();
        logoAt(X, r.logo, xb + 30, yb, 14);
        X.fillStyle = T.ink; X.font = font(800, 20); X.textAlign = 'left'; X.fillText(fit(X, r.n, 150), xb + 52, yb);
        var d = r.a ? r.a - r.b : null;
        X.textAlign = 'right'; X.font = font(900, 18); X.fillStyle = d == null || d > 0 ? T.up : d < 0 ? T.down : T.soft;
        X.fillText(d == null ? 'NEW' : d > 0 ? '▲' + d : d < 0 ? '▼' + (-d) : '–', R, yb);
      }
      X.textBaseline = 'alphabetic';
    });
    foot(X, o.src);
  }


  /* 8) 선 하나 — o.pts:[[t(0~1), v, 라벨]], o.ticks:[[t, 라벨]], o.fmt(v), o.marks:[인덱스] (최고·최저 등) */
  function line(X, o) {
    // 주가 탭과 같은 짜임 (2026-11): 눈금 글자 폭만큼만 왼쪽을 비우고, 선은 오른쪽 끝까지 · 끝값은 점 위·아래 빈 곳에
    head(X, o);
    var top = TOP + 10, bot = BOT - 40, vs = o.pts.map(function (p) { return p[1]; });
    var lo = Math.min.apply(null, vs), hi = Math.max.apply(null, vs), pad = (hi - lo) * 0.08; lo -= pad; hi += pad;
    var step = Math.pow(10, Math.floor(Math.log10((hi - lo) / 5))); while ((hi - lo) / step > 7) step *= 2;
    var gl = []; for (var g0 = Math.ceil(lo / step) * step; g0 <= hi; g0 += step) gl.push(g0);
    X.font = font(700, 22); var aw = 0; gl.forEach(function (g) { aw = Math.max(aw, X.measureText(o.fmt(g)).width); });
    var x0 = L + Math.ceil(aw) + 14, x1 = R - 12;
    var xp = function (t) { return x0 + (x1 - x0) * t; }, yp = function (v) { return bot - (bot - top) * (v - lo) / (hi - lo); };
    gl.forEach(function (g) { var y = yp(g); X.strokeStyle = T.rule; X.lineWidth = 1; X.beginPath(); X.moveTo(x0, y); X.lineTo(x1, y); X.stroke(); X.fillStyle = T.soft; X.font = font(700, 22); X.textAlign = 'right'; X.textBaseline = 'middle'; X.fillText(o.fmt(g), x0 - 12, y); });
    X.textBaseline = 'alphabetic';
    o.ticks.forEach(function (t) { X.fillStyle = T.soft; X.font = font(700, 22); X.textAlign = 'center'; X.fillText(t[1], xp(t[0]), bot + 34); });
    X.beginPath(); o.pts.forEach(function (p, i) { if (i) X.lineTo(xp(p[0]), yp(p[1])); else X.moveTo(xp(p[0]), yp(p[1])); });
    X.lineTo(xp(o.pts[o.pts.length - 1][0]), bot); X.lineTo(xp(o.pts[0][0]), bot); X.closePath(); X.fillStyle = 'rgba(43,108,217,0.10)'; X.fill();
    X.strokeStyle = o.c || T.down; X.lineWidth = 4; X.lineJoin = 'round'; X.beginPath(); o.pts.forEach(function (p, i) { if (i) X.lineTo(xp(p[0]), yp(p[1])); else X.moveTo(xp(p[0]), yp(p[1])); }); X.stroke();
    // 글 상자가 선·다른 글과 겹치는지 (선은 점들을 이은 선분으로 본다)
    var placed = [];
    function hitsLine(b) {
      for (var i = 1; i < o.pts.length; i++) {
        var ax = xp(o.pts[i - 1][0]), bx = xp(o.pts[i][0]); if (Math.max(ax, bx) < b[0] - 4 || Math.min(ax, bx) > b[0] + b[2] + 4) continue;
        var ay = yp(o.pts[i - 1][1]), by = yp(o.pts[i][1]); if (Math.max(ay, by) >= b[1] - 6 && Math.min(ay, by) <= b[1] + b[3] + 6) return true;
      }
      return false;
    }
    function free(b) { return b[1] >= top - 30 && b[1] + b[3] <= bot - 2 && b[0] >= x0 - 4 && b[0] + b[2] <= R + 1 && !hitsLine(b) && !placed.some(function (q) { return b[0] < q[0] + q[2] + 8 && b[0] + b[2] + 8 > q[0] && b[1] < q[1] + q[3] + 6 && b[1] + b[3] + 6 > q[1]; }); }
    // 끝값 — '지금 1,311' 한 줄 · 최고·최저 표시와 같은 글자 크기 (2026-12) · 선과 겹치지 않는 자리를 위아래로 넓혀 가며 찾는다
    var LF = 28, e = o.pts[o.pts.length - 1], ex = xp(e[0]), ey = yp(e[1]), VF = o.vfmt || o.fmt, et = o.tags ? VF(e[1]) : '지금 ' + o.fmt(e[1]);
    var chg = o.tags ? (e[1] / o.pts[0][1] - 1) * 100 : 0, ct = (chg >= 0 ? '▲ ' : '▼ ') + Math.abs(chg).toFixed(1) + '%';
    X.font = font(900, LF); var bw = Math.max(X.measureText(et).width, o.tags ? X.measureText(ct).width : 0), bh = o.tags ? 68 : 32, eb = null;
    for (var dy = 20; dy <= 260 && !eb; dy += 12) [[R - bw, ey - dy - bh], [R - bw, ey + dy], [ex - 20 - bw, ey - dy - bh / 2 + 16], [ex - 20 - bw, ey + dy - bh / 2 - 16]].forEach(function (cc) { if (!eb && free([cc[0], cc[1], bw, bh])) eb = [cc[0], cc[1], bw, bh]; });
    if (!eb) eb = [R - bw, ey - 26 - bh >= top - 30 ? ey - 26 - bh : ey + 26, bw, bh];
    placed.push(eb);
    X.fillStyle = o.c || T.down; X.beginPath(); X.arc(ex, ey, 10, 0, 7); X.fill();
    X.textAlign = 'right'; X.textBaseline = 'middle'; X.fillStyle = T.ink; X.font = font(900, LF);
    if (o.tags) { X.fillText(et, eb[0] + bw, eb[1] + 16); X.fillStyle = chg >= 0 ? T.up : T.down; X.fillText(ct, eb[0] + bw, eb[1] + 52); }   // 주가 탭처럼: 끝값 + 처음 대비
    else X.fillText(et, eb[0] + bw, eb[1] + bh / 2);
    X.textBaseline = 'alphabetic';
    // 최고·최저 표시 (tags: 주가 탭처럼 '시작·최고·최저' 말머리 + 값, 점에서 바닥까지 점선)
    var MK = o.tags ? [[0, '시작']].concat((o.marks || []).map(function (k) { return [k, o.pts[k][1] >= o.pts[0][1] && k === o.marks[0] ? '최고' : '최저']; })) : (o.marks || []).map(function (k) { return [k, '']; });
    var seen = {}; MK = MK.filter(function (m) { if (seen[m[0]]) return false; seen[m[0]] = 1; return true; });
    if (o.tags) MK = MK.filter(function (m) { return m[1] !== '최저' || Math.abs(xp(o.pts[m[0]][0]) - xp(o.pts[0][0])) > 220; });   // 최저가 시작과 붙어 있으면 시작만
    MK.forEach(function (mk) {
      var k = mk[0]; if (k === o.pts.length - 1) return;
      var p = o.pts[k], x = xp(p[0]), y = yp(p[1]), hiPt = p[1] > (lo + hi) / 2, t = o.tags ? VF(p[1]) : o.fmt(p[1]) + ' (' + p[2] + ')', wd = o.tags ? mk[1] + ' ' : '';
      X.font = font(900, LF); var w = X.measureText(wd + t).width, h = 32;
      var bx = Math.max(x0, Math.min(R - w, x - w / 2)), mb = null, xs = [bx, Math.max(x0, Math.min(R - w, x + 14)), Math.max(x0, Math.min(R - w, x - 14 - w))];
      for (var d2 = 16; d2 <= 300 && !mb; d2 += 12) (hiPt ? [y - d2 - h, y + d2] : [y + d2, y - d2 - h]).forEach(function (yy) { xs.forEach(function (xx) { if (!mb && free([xx, yy, w, h])) mb = [xx, yy, w, h]; }); });   // 선·다른 글과 안 닿는 곳을 점에서 점점 멀리
      if (!mb) mb = [bx, hiPt ? y - 16 - h : y + 16, w, h];
      if (o.tags && Math.abs((mb[1] + h / 2) - y) > 40) { X.strokeStyle = T.soft; X.lineWidth = 1.5; X.beginPath(); X.moveTo(x, y); X.lineTo(Math.max(mb[0], Math.min(mb[0] + w, x)), mb[1] + (mb[1] > y ? 0 : h)); X.stroke(); }   // 멀리 놓이면 점과 잇는 가는 선
      placed.push(mb);
      if (o.tags) { X.strokeStyle = T.rule; X.setLineDash([5, 6]); X.lineWidth = 1.5; X.beginPath(); X.moveTo(x, y); X.lineTo(x, bot); X.stroke(); X.setLineDash([]); }
      X.fillStyle = o.tags ? (o.c || T.down) : T.ink; X.beginPath(); X.arc(x, y, 7, 0, 7); X.fill();
      X.textAlign = 'left';
      if (o.tags) { X.fillStyle = T.soft; X.fillText(wd, mb[0], mb[1] + h - 5); var ww = X.measureText(wd).width; X.fillStyle = o.c || '#6E9BEF'; X.fillText(t, mb[0] + ww, mb[1] + h - 5); }
      else X.fillText(t, mb[0], mb[1] + h - 5);
    });
    foot(X, o.src);
  }

  /* 9) 52주 범위 — rows:[{n, logo, lo, hi, now, lab}] 막대 = 최저~최고, 점 = 지금 (0~100% 위치) */
  function range(X, o) {
    head(X, o);
    var rows = o.rows, top = TOP + 34, rowH = Math.min(64, (BOT - 10 - top) / rows.length), x0 = L + 260, x1 = R - 110;
    X.fillStyle = T.soft; X.font = font(800, 20); X.textAlign = 'center'; X.fillText('52주 최저', x0, top - 16); X.fillText('52주 최고', x1, top - 16); X.fillText('중간', (x0 + x1) / 2, top - 16);
    X.strokeStyle = T.rule; X.setLineDash([4, 6]); X.lineWidth = 1; X.beginPath(); X.moveTo((x0 + x1) / 2, top); X.lineTo((x0 + x1) / 2, top + rows.length * rowH); X.stroke(); X.setLineDash([]);
    rows.forEach(function (r, i) {
      var cy = top + i * rowH + rowH / 2, t = (r.now - r.lo) / ((r.hi - r.lo) || 1), x = x0 + (x1 - x0) * t;
      logoAt(X, r.logo, L + 18, cy, 16);
      X.fillStyle = T.ink; X.font = font(800, 21); X.textAlign = 'left'; X.textBaseline = 'middle'; X.fillText(fit(X, r.n, x0 - L - 70), L + 44, cy);
      X.strokeStyle = 'rgba(16,18,22,0.14)'; X.lineWidth = 12; X.lineCap = 'round'; X.beginPath(); X.moveTo(x0, cy); X.lineTo(x1, cy); X.stroke();
      var g = X.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, '#2B6CD9'); g.addColorStop(1, '#D6362C');
      X.strokeStyle = g; X.lineWidth = 12; X.beginPath(); X.moveTo(x0, cy); X.lineTo(Math.max(x0 + 1, x), cy); X.stroke(); X.lineCap = 'butt';
      X.fillStyle = '#fff'; X.beginPath(); X.arc(x, cy, 11, 0, 7); X.fill(); X.strokeStyle = T.ink; X.lineWidth = 3; X.stroke();
      X.fillStyle = t >= 0.5 ? T.up : T.down; X.font = font(900, 20); X.textAlign = 'right'; X.fillText(r.lab, R, cy);
      X.textBaseline = 'alphabetic';
    });
    foot(X, o.src);
  }
  base.range = range;
  base.line = line;
  base.hist = hist; base.butterfly = butterfly; base.calendar = calendar; base.heatgrid = heatgrid; base.underwater = underwater; base.scatter = scatter; base.slope = slope;
})();
