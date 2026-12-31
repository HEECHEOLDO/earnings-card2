/* 인포그래픽 2차 — 부호 있는 막대 · 돈의 흐름(생키) · 100% 막대 · 수익률 퀼트 · 성장 곡선 · 와플 · 맞수 비교
   window.__vc 에 덧붙인다 (infographic-draw.js 다음에 읽는다). 색은 밝은 모드 기준으로 쓰고, 어두운 모드는 card-theme.js 가 바꾼다. */
(function () {
  var darkRib = function (c) { return window.__darkRib ? window.__darkRib(c) : c; };   // 다크 모드 리본 진하기 — 아래 묶음에 있는 걸 빌려 쓴다 (예전엔 여기서 없어서 오류)
  var CW = 1080, CH = 1350, L = 100, R = 980, R0 = 980, TOP = 330, TOP0 = 330, BOT = 1140;
  var T = { ink: '#101216', soft: '#6B7078', rule: '#E6E4DD', up: '#D6362C', down: '#2B6CD9', faint: '#D9D6CE', gray: '#C9C6BC' };
  var FF = "'Noto Sans KR', sans-serif";
  function font(w, px) { return w + ' ' + px + 'px ' + FF; }
  var base = window.__vc;
  function rr(X, x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); X.beginPath(); X.moveTo(x + r, y); X.arcTo(x + w, y, x + w, y + h, r); X.arcTo(x + w, y + h, x, y + h, r); X.arcTo(x, y + h, x, y, r); X.arcTo(x, y, x + w, y, r); X.closePath(); }
  function logoAt(X, im, x, y, r) {
    if (!im) return;
    X.save(); X.beginPath(); X.arc(x, y, r, 0, 7); X.clip(); X.fillStyle = '#fff'; X.fillRect(x - r, y - r, 2 * r, 2 * r); X.drawImage(im, x - r, y - r, 2 * r, 2 * r); X.restore();
  }
  function head(X, o) { base.grainOnly(X); X.fillStyle = T.ink; return window.__vcTitle(X, o.h1, null, o.tail ? { tail: o.tail } : undefined); }   // o.tail: 첫 줄 끝 조사(가·은·는)를 작게
  function foot(X, src) { window.__vcFoot(X, src); }
  function fit(X, s, w) { var f = X.font, mm = f.match(/(\d+)px/), px = mm ? +mm[1] : 20; while (px > 15 && X.measureText(s).width > w) { px -= 1; X.font = f.replace(/\d+px/, px + 'px'); } if (X.measureText(s).width <= w) return s; while (s.length > 1 && X.measureText(s + '…').width > w) s = s.slice(0, -1); return s + '…'; }

  /* 1) 부호 있는 막대 — 행: {n, sub, v, lab, logo, c} · 음수가 있으면 가운데 0 축 */
  function bars(X, o) {
    var R = X.__cardR || R0;          // 넓은 비율로 저장할 때는 오른쪽 끝이 더 멀다 (card-ratio.js)
    head(X, o);
    var V2 = false && window.__igV2, rows = V2 && !o.keepAll ? o.rows.slice(0, 10) : o.rows, n = rows.length, top = TOP;
    if (V2 && rows.length) {                 // 시안: 맨 위에 '답' 한 줄 — 제목 질문에 바로 답하는 큰 숫자 (없으면 1위)
      var h0 = rows[0], H = o.hero || [h0.lab, h0.n + (o.noRank ? '' : ' 1위'), o.ans && o.ans !== o.h1 ? o.ans : (h0.sub || ''), h0.c];
      X.textBaseline = 'alphabetic'; X.textAlign = 'left';
      X.fillStyle = H[3] || T.up; X.font = font(900, 84); X.fillText(H[0], L, top + 74);
      var hw = X.measureText(H[0]).width;
      X.fillStyle = T.ink; X.font = font(800, 36); X.fillText(fit(X, H[1], R - L - hw - 24), L + hw + 24, top + 50);
      X.fillStyle = T.soft; X.font = font(600, 26); X.fillText(fit(X, H[2] || '', R - L - hw - 24), L + hw + 24, top + 86);
      top += 130;
    }
    var avail = BOT - top - (o.legend ? 46 : 0), rowH = Math.min(n <= 10 ? 190 : 78, avail / n), huge = rowH >= 100;
    var neg = rows.some(function (r) { return r.v < 0; }), pos = rows.some(function (r) { return r.v > 0; });
    var mx = Math.max.apply(null, rows.map(function (r) { return Math.abs(r.v); })) || 1;
    var labF = font(900, huge ? 34 : rowH >= 66 ? 27 : 25); X.font = labF;
    var RP = R - Math.max(60, Math.max.apply(null, rows.map(function (r) { return r.v >= 0 ? X.measureText(r.lab).width : 0; })) + 14);   // 오른쪽 숫자가 데드존을 넘지 않게
    var hasLogo = rows.some(function (r) { return r.logo; }), NX = hasLogo ? L + 100 : L + 56, nf0 = huge ? 34 : rowH >= 66 ? 29 : 27;
    X.font = font(800, nf0); var nmW = Math.max.apply(null, rows.map(function (r) { return X.measureText(r.n).width; }));
    X.font = labF;
    var x0 = Math.min(L + 310, Math.max(L + 180, NX + nmW + 36)), bw = RP - x0;   // 이름이 짧으면(날짜 등) 이름 칸을 좁혀 막대를 길게
    var zero = neg && pos ? x0 + bw * 0.35 : neg ? RP : x0;
    var nlw = Math.max.apply(null, rows.map(function (r) { return r.v < 0 ? X.measureText(r.lab).width : 0; })) + 16;   // 음수 숫자가 이름 칸을 침범하지 않게
    var span = neg && pos ? bw * 0.65 : bw, nspan = neg && pos ? bw * 0.35 - 10 : neg ? bw - nlw : bw;
    if (neg && pos) { var mp = Math.max.apply(null, rows.map(function (r) { return r.v; })), mn = -Math.min.apply(null, rows.map(function (r) { return r.v; })); var f = mp / (mp + mn); var lw0 = Math.max(huge ? 140 : 90, nlw); zero = x0 + lw0 + (bw - lw0) * (1 - f) * 0.85; span = RP - zero; nspan = zero - x0 - lw0; mx = Math.max(mp, 1e-9); var mxn = Math.max(mn, 1e-9); }
    rows.forEach(function (r, i) {
      var y = top + i * rowH, cy = y + rowH / 2, big = rowH >= 66;
      if (V2 && i === 0) { X.fillStyle = 'rgba(214,54,44,0.07)'; rr(X, L - 14, y + 3, R - L + 28, rowH - 6, 10); X.fill(); }   // 시안: 1위 줄에 옅은 띠
      X.fillStyle = T.soft; X.font = font(800, 22); X.textAlign = 'right'; X.textBaseline = 'middle'; if (!o.noRank) X.fillText(i + 1, L + 26, cy);   // 순위가 아닌 목록은 번호 없이
      logoAt(X, r.logo, L + 62, cy, huge ? 28 : big ? 24 : 21);
      X.textAlign = 'left'; X.fillStyle = T.ink; var nf = huge ? 34 : big ? 29 : 27; X.font = font(800, nf);
      while (nf > 16 && X.measureText(r.n).width > x0 - NX - 10) { nf -= 1; X.font = font(800, nf); }   // 이름은 자르지 않고 줄인다 · 회색 설명 줄은 없음
      if (false && V2 && r.sub && rowH >= 60) {        // 시안: 이름 아래 회색 설명 한 줄 (1년 전 값·직원 수 등)
        X.fillText(r.n, NX, cy - 11); var nfS = X.font; X.fillStyle = T.soft; X.font = font(600, 20); X.fillText(fit(X, r.sub, x0 - NX - 12), NX, cy + 17); X.font = nfS;
      } else X.fillText(r.n, NX, cy + 1);
      var w = r.v >= 0 ? span * r.v / mx : nspan * (-r.v) / (mxn || mx), bh = huge ? Math.min(56, rowH * 0.45) : Math.min(36, rowH * 0.56);
      if (X.motion) {
        var progress = X.motion.step(i, n, .54);
        if (progress <= 0) return;
        w *= progress;
      }
      if (o.thick) bh = 8 + (Math.min(60, rowH * 0.8) - 8) * Math.sqrt(r.w / o.thick);   // 막대 두께 = 무게(직원 수 등)
      X.fillStyle = r.c || (r.v >= 0 ? T.up : T.down);
      if (r.v >= 0) rr(X, zero, cy - bh / 2, Math.max(w, 3), bh, 6); else rr(X, zero - w, cy - bh / 2, Math.max(w, 3), bh, 6);
      X.fill();
      if (X.motion && progress < .98) return;
      if (r.cut && r.v >= 0) {                                              // 잘린 막대 — 끝에 물결 틈을 내 '실제는 더 길다'를 보여 준다
        var bx = zero + w - 30; X.strokeStyle = '#fff'; X.lineWidth = 4; [0, 11].forEach(function (d) { X.beginPath(); X.moveTo(bx + d + 5, cy - bh / 2 - 3); X.lineTo(bx + d - 5, cy + bh / 2 + 3); X.stroke(); });
      }
      X.fillStyle = T.ink; X.font = font(900, huge ? 34 : big ? 27 : 25);
      if (r.v >= 0) { X.textAlign = 'left'; X.fillText(r.lab, zero + w + 10, cy + 1); }
      else { X.textAlign = 'right'; X.fillText(r.lab, zero - w - 10, cy + 1); }
      X.strokeStyle = T.rule; X.lineWidth = 1; X.beginPath(); X.moveTo(L, y + rowH); X.lineTo(R, y + rowH); X.stroke();
    });
    if (neg && pos) { X.strokeStyle = T.soft; X.lineWidth = 2; X.beginPath(); X.moveTo(zero, top - 6); X.lineTo(zero, top + n * rowH + 6); X.stroke(); }
    X.textBaseline = 'alphabetic';
    if (o.legend) {
      var lx = L, ly = top + n * rowH + 40;
      o.legend.forEach(function (g) {
        X.fillStyle = g[1]; rr(X, lx, ly - 16, 22, 22, 4); X.fill();
        X.fillStyle = T.ink; X.font = font(700, 22); X.textAlign = 'left'; X.fillText(g[0], lx + 30, ly + 2);
        lx += X.measureText(g[0]).width + 70;
      });
    }
    foot(X, o.src);
  }

  /* 전환 막대 — 1년 전 → 지금 (0 을 가운데 두고 점 두 개를 화살표로). rows: {n, logo, was, now} · 적자→흑자·흑자→적자가 한눈에 */
  function swing(X, o) {
    var R = X.__cardR || R0;
    head(X, o);
    var rows = o.rows, n = rows.length, top = TOP + 50, rowH = Math.min(80, (BOT - top - 20) / n);
    var sq = function (v) { return (v < 0 ? -1 : 1) * Math.sqrt(Math.abs(v)); };   // 제곱근 눈금 — 한 회사가 너무 커도 나머지 화살표가 보이게
    var mx = Math.max.apply(null, rows.map(function (r) { return Math.max(Math.abs(sq(r.was)), Math.abs(sq(r.now))); })) || 1;
    var x0 = L + 250, x1 = R - 20, z = x0 + (x1 - x0) * 0.42, k = Math.min(z - x0 - 70, x1 - z - 110) / mx;
    X.strokeStyle = T.soft; X.lineWidth = 2; X.beginPath(); X.moveTo(z, top - 12); X.lineTo(z, top + n * rowH); X.stroke();   // 0 글자 아래에서 시작 (선이 0 을 꿰뚫지 않게)
    X.fillStyle = T.soft; X.font = font(800, 21); X.textAlign = 'center'; X.textBaseline = 'alphabetic';
    X.fillText('적자', z - (z - x0) / 2, top - 22); X.fillText('흑자', z + (x1 - z) / 2, top - 22); X.fillText('0', z, top - 22);
    rows.forEach(function (r, i) {
      var cy = top + i * rowH + rowH / 2, a = z + sq(r.was) * k, b = z + sq(r.now) * k, up = r.now >= r.was, col = r.now >= 0 ? T.up : T.down;
      X.strokeStyle = T.rule; X.lineWidth = 1; X.beginPath(); X.moveTo(L, top + (i + 1) * rowH); X.lineTo(R, top + (i + 1) * rowH); X.stroke();
      logoAt(X, r.logo, L + 22, cy, 22);
      X.fillStyle = T.ink; X.textAlign = 'left'; X.textBaseline = 'middle'; var nf = 27; X.font = font(800, nf);
      while (nf > 17 && X.measureText(r.n).width > x0 - L - 70) { nf--; X.font = font(800, nf); }
      X.fillText(r.n, L + 56, cy + 1);
      X.strokeStyle = col; X.globalAlpha = 0.35; X.lineWidth = 12; X.lineCap = 'round'; X.beginPath(); X.moveTo(a, cy); X.lineTo(b, cy); X.stroke(); X.globalAlpha = 1;
      var dir = b >= a ? 1 : -1; X.fillStyle = col; X.beginPath(); X.moveTo(b + dir * 4, cy); X.lineTo(b - dir * 14, cy - 11); X.lineTo(b - dir * 14, cy + 11); X.closePath(); X.fill();   // 화살촉 = 지금
      X.fillStyle = '#B9B6AE'; X.beginPath(); X.arc(a, cy, 8, 0, 7); X.fill();                                                                            // 회색 점 = 1년 전
      var e = function (v) { return (v < 0 ? '−' : '+') + Math.abs(Math.round(v)).toLocaleString() + '억'; };
      X.font = font(900, 24); X.fillStyle = col; X.textAlign = dir > 0 ? 'left' : 'right'; X.fillText(e(r.now), b + dir * 14, cy + 1);
      X.font = font(700, 19); X.fillStyle = T.soft; X.textAlign = dir > 0 ? 'right' : 'left'; X.fillText(e(r.was), a - dir * 14, cy + 1);
      X.textBaseline = 'alphabetic'; X.lineCap = 'butt';
    });
    var ly = top + n * rowH + 40; X.textAlign = 'left';
    X.fillStyle = '#B9B6AE'; X.beginPath(); X.arc(L + 10, ly - 7, 8, 0, 7); X.fill(); X.fillStyle = T.ink; X.font = font(700, 22); X.fillText(o.wasLab || '1년 전', L + 28, ly);
    var lw = X.measureText(o.wasLab || '1년 전').width; X.fillStyle = o.up === false ? T.down : T.up; X.beginPath(); X.moveTo(L + 70 + lw, ly - 7); X.lineTo(L + 52 + lw, ly - 18); X.lineTo(L + 52 + lw, ly + 4); X.closePath(); X.fill();
    X.fillStyle = T.ink; X.fillText(o.nowLab || '지금', L + 82 + lw, ly);
    foot(X, o.src);
  }
  base.swing = swing;

  /* 면적 지도 — 막대 대신 네모 크기로 '얼마나 큰 몫인가' (rows: {n, v, lab, c, logo}) · 범례는 bars 와 같다 */
  function sq(items, x, y, w, h) {
    var out = [], rest = items.slice().sort(function (a, b) { return b.v - a.v; }), tot = rest.reduce(function (s, a) { return s + a.v; }, 0), sc = w * h / tot, row = [];
    rest.forEach(function (a) { a.__a = a.v * sc; });
    function worst(r, s) { var t = 0, mx = 0, mn = 1e18; r.forEach(function (a) { t += a.__a; mx = Math.max(mx, a.__a); mn = Math.min(mn, a.__a); }); return Math.max(s * s * mx / (t * t), t * t / (s * s * mn)); }
    function lay() { var t = row.reduce(function (s, a) { return s + a.__a; }, 0); if (w >= h) { var cw = t / h, yy = y; row.forEach(function (a) { out.push({ it: a, x: x, y: yy, w: cw, h: a.__a / cw }); yy += a.__a / cw; }); x += cw; w -= cw; } else { var ch = t / w, xx = x; row.forEach(function (a) { out.push({ it: a, x: xx, y: y, w: a.__a / ch, h: ch }); xx += a.__a / ch; }); y += ch; h -= ch; } }
    while (rest.length) { var c = rest[0], s = Math.min(w, h); if (!row.length || worst(row.concat([c]), s) <= worst(row, s)) { row.push(c); rest.shift(); } else { lay(); row = []; } }
    if (row.length) lay(); return out;
  }
  function tiles(X, o) {
    var R = X.__cardR || R0; head(X, o);
    var bot = BOT - (o.legend ? 60 : 10), cells = sq(o.rows, L, TOP, R - L, bot - TOP);
    cells.forEach(function (c) {
      var r = c.it, m = Math.min(c.w, c.h); X.fillStyle = r.c || T.up; rr(X, c.x + 3, c.y + 3, c.w - 6, c.h - 6, 8); X.fill();
      var cx = c.x + c.w / 2, cy = c.y + c.h / 2, lr = Math.min(40, m * 0.16), nf = Math.max(17, Math.min(38, m * 0.14)), vf = Math.max(18, Math.min(52, m * 0.18));
      X.textAlign = 'center'; X.textBaseline = 'middle'; X.fillStyle = '#fff';
      X.font = font(800, nf); while (nf > 12 && X.measureText(r.n).width > c.w - 10) { nf--; X.font = font(800, nf); }
      var nm = [r.n], nOk = X.measureText(r.n).width <= c.w - 10;
      if (!nOk && r.n.length > 3) { var hf = Math.ceil(r.n.length / 2); nm = [r.n.slice(0, hf), r.n.slice(hf)]; nf = 16; X.font = font(800, nf); while (nf > 12 && X.measureText(nm[0]).width > c.w - 10) { nf--; X.font = font(800, nf); } nOk = X.measureText(nm[0]).width <= c.w - 10; }   // 좁은 칸: 이름 두 줄
      var nh = nm.length * nf + (nm.length - 1) * 2, showLogo = r.logo && m > 110, hTot = (showLogo ? lr * 2 + 10 : 0) + nh + 6 + vf, y0 = cy - hTot / 2;
      if (hTot > c.h - 14) { showLogo = false; hTot = nh + 6 + vf; y0 = cy - hTot / 2; }
      if (showLogo) { logoAt(X, r.logo, cx, y0 + lr, lr); y0 += lr * 2 + 10; }
      if (nOk) nm.forEach(function (t, k) { X.fillText(t, cx, y0 + nf / 2 + k * (nf + 2)); });
      X.font = font(900, vf); if (X.measureText(r.lab).width <= c.w - 12) X.fillText(r.lab, cx, y0 + nh + 6 + vf / 2);
    });
    X.textBaseline = 'alphabetic';
    if (o.legend) { var lx = L, ly = BOT - 14; o.legend.forEach(function (g) { X.fillStyle = g[1]; rr(X, lx, ly - 16, 22, 22, 4); X.fill(); X.fillStyle = T.ink; X.font = font(700, 22); X.textAlign = 'left'; X.fillText(g[0], lx + 30, ly + 2); lx += X.measureText(g[0]).width + 70; }); }
    foot(X, o.src);
  }
  base.tiles = tiles;

  /* 시간 위의 점 — 큰 하루들이 언제 몰렸는지 (pts: {t(0~1), v, lab, c}) · ticks: [[t, '20']] */
  function timedots(X, o) {
    var R = X.__cardR || R0; head(X, o);
    var top = TOP + 40, bot = BOT - 50, x0 = L + 20, x1 = R - 150, mx = Math.max.apply(null, o.pts.map(function (p) { return Math.abs(p.v); })) * 1.08;
    var yp = function (v) { return (top + bot) / 2 - (bot - top) / 2 * v / mx; }, xp = function (t) { return x0 + (x1 - x0) * t; }, z = yp(0);
    o.ticks.forEach(function (t) { X.strokeStyle = T.rule; X.lineWidth = 1; X.beginPath(); X.moveTo(xp(t[0]), top - 10); X.lineTo(xp(t[0]), bot + 10); X.stroke(); X.fillStyle = T.soft; X.font = font(700, 19); X.textAlign = 'center'; X.fillText(t[1], xp(t[0]), bot + 40); });
    X.strokeStyle = T.soft; X.lineWidth = 2; X.beginPath(); X.moveTo(x0, z); X.lineTo(x1, z); X.stroke();
    var placed = [];
    o.pts.slice().sort(function (a, b) { return Math.abs(b.v) - Math.abs(a.v); }).forEach(function (p) {
      var x = xp(p.t), y = yp(p.v); X.strokeStyle = p.c; X.globalAlpha = 0.5; X.lineWidth = 3; X.beginPath(); X.moveTo(x, z); X.lineTo(x, y); X.stroke(); X.globalAlpha = 1;
      X.fillStyle = p.c; X.beginPath(); X.arc(x, y, 11, 0, 7); X.fill();
      X.font = font(900, 22); var w = Math.max(X.measureText(p.lab).width, (X.font = font(700, 18), X.measureText(p.d).width)), up = p.v >= 0;
      var cands = [[x + 18, y - 22], [x - 18 - w, y - 22]], col = [];   // 바로 옆 → 안 되면 오른쪽 칸에 쌓고 가는 선으로 잇는다
      for (var yy = top - 30; yy < bot; yy += 8) col.push([x1 + 26, yy]); col.sort(function (a, b) { return Math.abs(a[1] + 22 - y) - Math.abs(b[1] + 22 - y); }); cands = cands.concat(col);
      for (var i = 0; i < cands.length; i++) {
        var b = [cands[i][0], cands[i][1], w, 44]; if (b[0] < x0 - 10 || b[0] + w > R || b[1] < top - 40 || b[1] + 44 > bot + 20) continue;
        if (Math.abs(b[1] + 22 - z) < 26 && b[0] < x && b[0] + w > x - 40) continue;
        if (placed.some(function (q) { return !(b[0] + b[2] < q[0] || b[0] > q[0] + q[2] || b[1] + b[3] < q[1] || b[1] > q[1] + q[3]); })) continue;
        if (o.pts.some(function (q) { var qx = xp(q.t), qy = yp(q.v), lo = Math.min(qy, z), hi = Math.max(qy, z); return qx > b[0] - 14 && qx < b[0] + w + 14 && hi > b[1] - 14 && lo < b[1] + 58; })) continue;
        placed.push(b); if (i > 1) { X.strokeStyle = p.c; X.globalAlpha = 0.6; X.lineWidth = 1.5; X.beginPath(); X.moveTo(x + 12, y); X.lineTo(b[0] - 6, b[1] + 22); X.stroke(); X.globalAlpha = 1; }
        X.textAlign = 'left'; X.textBaseline = 'top'; X.fillStyle = p.c; X.font = font(900, 22); X.fillText(p.lab, b[0], b[1]); X.fillStyle = T.soft; X.font = font(700, 18); X.fillText(p.d, b[0], b[1] + 25); X.textBaseline = 'alphabetic'; break;
      }
    });
    foot(X, o.src);
  }
  base.timedots = timedots;

  /* 선 하나 — 기간이 길수록 (pts: {x(해), v, lab}) */
  function oneline(X, o) {
    var R = X.__cardR || R0; head(X, o);
    var top = TOP + 60, bot = BOT - 90, x0 = L + 40, x1 = R - 60, xm = o.pts[o.pts.length - 1].x, mx = Math.max.apply(null, o.pts.map(function (p) { return p.v; }));
    mx = Math.ceil(mx / 10) * 10;
    var xp = function (x) { return x0 + (x1 - x0) * (x - o.pts[0].x) / (xm - o.pts[0].x); }, yp = function (v) { return bot - (bot - top) * v / mx; };
    for (var g = 0; g <= mx; g += 10) { X.strokeStyle = g ? T.rule : T.soft; X.lineWidth = g ? 1 : 2; X.beginPath(); X.moveTo(x0, yp(g)); X.lineTo(x1, yp(g)); X.stroke(); }
    X.beginPath(); X.moveTo(xp(o.pts[0].x), yp(0)); o.pts.forEach(function (p) { X.lineTo(xp(p.x), yp(p.v)); }); X.lineTo(xp(xm), yp(0)); X.closePath(); X.globalAlpha = 0.14; X.fillStyle = o.c; X.fill(); X.globalAlpha = 1;
    X.strokeStyle = o.c; X.lineWidth = 6; X.lineJoin = 'round'; X.beginPath(); o.pts.forEach(function (p, i) { if (i) X.lineTo(xp(p.x), yp(p.v)); else X.moveTo(xp(p.x), yp(p.v)); }); X.stroke();
    o.pts.forEach(function (p) {
      var x = xp(p.x), y = yp(p.v); X.fillStyle = '#fff'; X.beginPath(); X.arc(x, y, 12, 0, 7); X.fill(); X.strokeStyle = o.c; X.lineWidth = 5; X.stroke();
      X.fillStyle = T.ink; X.font = font(900, 34); X.textAlign = 'left'; X.fillText(p.lab, x + 16, y - 18); X.textAlign = 'center';   // 선이 왼쪽 위에서 내려오므로 오른쪽 위에 쓴다
      X.fillStyle = T.soft; X.font = font(800, 24); X.fillText(p.x + '년', x, bot + 40);
    });
    if (o.legend) { X.fillStyle = o.c; rr(X, L, BOT - 30, 22, 22, 4); X.fill(); X.fillStyle = T.ink; X.font = font(700, 22); X.textAlign = 'left'; X.fillText(o.legend, L + 30, BOT - 12); }
    foot(X, o.src);
  }
  base.oneline = oneline;

  /* 대각선 산점도 — 가로 = 몸값 비중, 세로 = 이익 비중 (pts: {n, a, b}) · 대각선 위 = 몸값보다 더 번다 */
  function diag(X, o) {
    var R = X.__cardR || R0; head(X, o);
    var top = TOP + 20, bot = BOT - 80, x0 = L + 60 + ((X.__cardAR || 0) > 1.2 ? 30 : 0), x1 = R - 20, s = function (v) { return Math.sqrt(Math.max(0, v)); };   // 넓은 비율: 글자가 커져서 세로 제목과 눈금 사이를 띄운다
    var mx = s(Math.max.apply(null, o.pts.map(function (p) { return Math.max(p.a, p.b); })) * 1.08), side = Math.min(x1 - x0, bot - top);
    x1 = x0 + side; var xp = function (v) { return x0 + side * s(v) / mx; }, yp = function (v) { return bot - side * s(v) / mx; }; top = bot - side;
    X.fillStyle = 'rgba(46,158,107,0.08)'; X.beginPath(); X.moveTo(x0, bot); X.lineTo(x0, top); X.lineTo(x1, top); X.closePath(); X.fill();
    [1, 5, 10, 20, 40].forEach(function (v) { if (s(v) > mx) return; X.strokeStyle = T.rule; X.lineWidth = 1; X.beginPath(); X.moveTo(xp(v), top); X.lineTo(xp(v), bot); X.moveTo(x0, yp(v)); X.lineTo(x1, yp(v)); X.stroke();
      X.fillStyle = T.soft; X.font = font(700, 18); X.textAlign = 'center'; X.fillText(v + '%', xp(v), bot + 26); X.textAlign = 'right'; X.textBaseline = 'middle'; X.fillText(v + '%', x0 - 8, yp(v)); X.textBaseline = 'alphabetic'; });
    X.strokeStyle = T.soft; X.lineWidth = 2; X.beginPath(); X.moveTo(x0, bot); X.lineTo(x1, bot); X.moveTo(x0, bot); X.lineTo(x0, top); X.stroke();
    X.setLineDash([8, 8]); X.beginPath(); X.moveTo(x0, bot); X.lineTo(x1, top); X.stroke(); X.setLineDash([]);
    X.fillStyle = o.ca; X.font = font(800, 21); X.textAlign = 'center'; X.fillText(o.left + ' →', (x0 + x1) / 2, bot + 58);
    X.save(); X.translate(L + 4, (top + bot) / 2); X.rotate(-Math.PI / 2); X.fillStyle = o.cb; X.fillText(o.right + ' →', 0, 0); X.restore();
    var placed = [];
    o.pts.slice().sort(function (a, b) { return b.a - a.a; }).forEach(function (p) {
      var x = xp(p.a), y = yp(p.b), c = p.b >= p.a ? o.cb : o.ca; X.fillStyle = c; X.beginPath(); X.arc(x, y, 10, 0, 7); X.fill();
      X.font = font(800, 20); var w = X.measureText(p.n).width;
      var cs = [[x + 15, y - 10], [x - 15 - w, y - 10], [x - w / 2, y - 38], [x - w / 2, y + 16], [x + 13, y - 32], [x + 13, y + 10], [x - 13 - w, y - 32], [x - 13 - w, y + 10]];
      for (var i = 0; i < cs.length; i++) { var b = [cs[i][0], cs[i][1], w, 22]; if (b[0] < x0 + 2 || b[0] + w > R || b[1] < top || b[1] + 22 > bot) continue;
        if (placed.some(function (q) { return !(b[0] + b[2] < q[0] || b[0] > q[0] + q[2] || b[1] + b[3] < q[1] || b[1] > q[1] + q[3]); })) continue;
        if (o.pts.some(function (q) { var qx = xp(q.a), qy = yp(q.b); return q !== p && qx > b[0] - 10 && qx < b[0] + w + 10 && qy > b[1] - 10 && qy < b[1] + 32; })) continue;
        placed.push(b); X.textAlign = 'left'; X.textBaseline = 'top'; X.lineJoin = 'round'; X.lineWidth = 5; X.strokeStyle = 'rgba(250,250,248,0.92)'; X.strokeText(p.n, b[0], b[1]); X.fillStyle = T.ink; X.fillText(p.n, b[0], b[1]); X.textBaseline = 'alphabetic'; break; }
    });
    foot(X, o.src);
  }
  base.diag = diag;

  /* 로고 벽 — 묶음(VC 등)마다 이름 한 줄 + 로고 격자 (groups: [{n, sub, items:[{n, logo, exit}]}]) */
  // 배당 카드는 편집한 제목의 마지막 기준선부터 본문을 배치한다.
  function bodyStart(X, o, fallback, gap) {
    var line = head(X, o);
    return o.dividend ? Math.ceil(line + gap) : fallback;
  }
  function logowall(X, o) {
    var R = X.__cardR || R0; var TOP = bodyStart(X, o, /\//.test(o.h1 || '') ? TOP0 : TOP0 - 60, 42);   // 제목이 한 줄이면 격자를 그만큼 위로
    var cols = o.cols || 7, cw = (R - L) / cols, rows = 0; o.groups.forEach(function (g) { rows += Math.ceil(g.items.length / cols); });
    var heads = o.groups.filter(function (g) { return g.n; }).length, avail = BOT - TOP - 20 - heads * 46 - (o.legend ? 40 : 0), rh = Math.min(o.groups.length === 1 ? 230 : 118, avail / Math.max(1, rows)), lr = Math.min(o.groups.length === 1 ? 72 : 34, rh * 0.32, cw * 0.36), y = TOP + 10;
    var sub = o.groups.some(function (g) { return g.items.some(function (it) { return it.sub; }); }), nf0 = o.groups.length === 1 ? 22 : 17;
    nf0 = Math.max(13, Math.min(nf0, rh * 0.2));                                            // 줄이 많으면 글자도 작게
    lr = Math.max(11, Math.min(lr, (rh - 8 - (sub ? nf0 * 2 + 18 : nf0 + 12)) / 2));   // 로고 + 이름 + 숫자가 한 줄 높이 안에 — 다음 줄 로고에 닿지 않게
    if (o.groups.length === 1) { y = TOP + 10 + Math.max(0, (avail - rh * rows) / 2); }
    o.groups.forEach(function (g) {
      if (g.n) {   // 묶음 이름이 없으면(한 묶음 카드) 머리줄 없이 바로 격자
        X.textAlign = 'left'; X.fillStyle = T.ink; X.font = font(900, 26); X.fillText(g.n, L, y + 26);
        var w = X.measureText(g.n).width; X.fillStyle = T.soft; X.font = font(700, 19); X.fillText(g.sub || '', L + w + 12, y + 26);
        X.strokeStyle = T.rule; X.lineWidth = 1; X.beginPath(); X.moveTo(L, y + 38); X.lineTo(R, y + 38); X.stroke();
        y += 46;
      }
      g.items.forEach(function (it, i) {
        var nl = g.items.length % cols, lastRow = Math.floor(i / cols) === Math.floor((g.items.length - 1) / cols) && nl, cx = L + cw * (i % cols) + cw / 2 + (lastRow && !o.left ? (cols - nl) * cw / 2 : 0), cy = y + Math.floor(i / cols) * rh + lr + 6;   // 덜 찬 마지막 줄은 가운데로
        var tw = cw - 14, th = Math.min(tw * 0.5, rh - (sub ? nf0 * 2 + 18 : nf0 + 14) - 8); if (o.tiles) cy = y + Math.floor(i / cols) * rh + th / 2 + 4;   // 네모 아래에 이름이 들어갈 자리를 먼저 남긴다
        X.globalAlpha = it.exit ? 0.55 : 1;
        if (o.tiles) {   // 가로로 긴 로고(워드마크)·로고 없는 회사 — 둥근 네모 안에 로고, 없으면 이름
          X.save(); rr(X, cx - tw / 2, cy - th / 2, tw, th, 12); X.clip(); X.fillStyle = '#FFFFFF'; X.fillRect(cx - tw / 2, cy - th / 2, tw, th); X.restore();   // 흰 네모 (로고 원과 같은 바탕)
          if (it.logo) { var iw = it.logo.naturalWidth || it.logo.width, ih = it.logo.naturalHeight || it.logo.height, k = Math.min((tw - 20) / iw, (th - 16) / ih); X.drawImage(it.logo, cx - iw * k / 2, cy - ih * k / 2, iw * k, ih * k); }
          else { X.fillStyle = (window.CardTheme && CardTheme.INK_ON_COLOR) || '#111214'; X.textAlign = 'center'; X.textBaseline = 'middle'; var tf = Math.min(22, th * 0.36); X.font = font(800, tf); while (tf > 11 && X.measureText(it.n).width > tw - 12) { tf--; X.font = font(800, tf); } X.fillText(X.measureText(it.n).width > tw - 8 ? it.n.slice(0, 8) + '…' : it.n, cx, cy + 1); X.textBaseline = 'alphabetic'; }
        } else logoAt(X, it.logo, cx, cy, lr);
        X.globalAlpha = 1;
        var nf = nf0; X.fillStyle = it.exit ? T.soft : T.ink; X.textAlign = 'center';
        var nfx = nf; X.font = font(800, nfx); if (it.alt && X.measureText(it.n).width > cw - 4) it = Object.assign({}, it, { n: it.alt });   // 이름이 칸보다 길면(글자를 줄여야 하면) 티커로 while (nfx > Math.max(10, nf * 0.5) && X.measureText(it.n).width > cw - 4) { nfx--; X.font = font(800, nfx); }   // 긴 이름은 글자를 줄여서 (말줄임은 마지막에만)
        if (!(o.tiles && !it.logo)) X.fillText(fit(X, it.n, cw - 4), cx, cy + (o.tiles ? th / 2 + 4 : lr) + nf + 4);
        if (it.sub) { X.fillStyle = it.c || T.up; X.font = font(900, nf); X.fillText(it.sub, cx, cy + (o.tiles ? th / 2 + 4 : lr) + nf * 2 + 9); }   // 로고 · 이름 · 숫자(연속 배당 연수 등)
      });
      y += Math.ceil(g.items.length / cols) * rh;
    });
    if (o.legend) { X.fillStyle = T.soft; X.font = font(700, 18); X.textAlign = 'left'; X.fillText(o.legend, L, BOT - 4); }
    foot(X, o.src);
  }
  base.logowall = logowall;
  /* 로고 쌓기 — 묶음(연대 등)마다 세로 칸에 로고를 쌓는다 (cols: [{n, sub, items:[{logo, n}]}]) · 칸 높이 = 회사 수 */
  function logostack(X, o) {
    var R = X.__cardR || R0;
    var top = bodyStart(X, o, TOP + 10, 58), bot = BOT - 70, k = o.cols.length, cw = (R - L) / k, mxN = Math.max.apply(null, o.cols.map(function (c) { return c.items.length; })) || 1;
    var r = 66, per = 1, rows = mxN;
    for (; r >= 12; r--) { per = Math.max(1, Math.floor((cw - 8) / (2 * r + 4))); rows = Math.ceil(mxN / per); if (rows * (2 * r + 4) + 40 <= bot - top) break; }
    var pitch = o.dividend && rows > 1 ? (bot - top - 44 - 2 * r) / (rows - 1) : 2 * r + 4;
    o.cols.forEach(function (c, ci) {
      var cx = L + cw * ci + cw / 2, n = c.items.length, nr = Math.ceil(n / per);
      c.items.forEach(function (it, i) {
        var row = Math.floor(i / per), inRow = row === nr - 1 ? n - row * per : per, col = i % per;
        var x = cx + (col - (inRow - 1) / 2) * (2 * r + 4), y = bot - r - row * pitch;
        if (it.logo) logoAt(X, it.logo, x, y, r); else { X.fillStyle = T.rule; X.beginPath(); X.arc(x, y, r, 0, 7); X.fill(); }
      });
      var yTop = bot - (nr - 1) * pitch - 2 * r - 4;
      X.textAlign = 'center'; X.fillStyle = o.c || T.up; X.font = font(900, 30); X.fillText(n + '곳', cx, yTop - 12);
      X.fillStyle = T.ink; X.font = font(800, 24); X.fillText(c.n, cx, bot + 36);
      if (c.sub) { X.fillStyle = T.soft; X.font = font(700, 18); X.fillText(c.sub, cx, bot + 60); }
    });
    X.strokeStyle = T.soft; X.lineWidth = 2; X.beginPath(); X.moveTo(L, bot + 4); X.lineTo(R, bot + 4); X.stroke();
    foot(X, o.src);
  }
  base.logostack = logostack;

  /* 같은 연수끼리 한 줄 — 왼쪽 'N년', 막대 길이 = 연수, 막대 안에 그 연수 회사 로고들, 끝에 'M곳'. o: {rows:[{lab, v, items:[{logo}]}], mx, c} */
  function yrbars(X, o) {
    var R = X.__cardR || R0;
    var rows = o.rows, n = rows.length, top = bodyStart(X, o, TOP + 6, 52), bot = BOT - 10;
    var rowH = Math.min(78, (bot - top) / n), bh = Math.max(24, rowH * 0.8), r = bh / 2 - 3;
    X.font = font(900, Math.min(30, Math.round(rowH * 0.5))); var labW = Math.max.apply(null, rows.map(function (q) { return X.measureText(q.lab).width; }));
    var x0 = L + labW + 22, cntF = font(900, Math.min(26, Math.round(rowH * 0.44))); X.font = cntF;
    var cntW = X.measureText('00곳').width + 14, bw = R - x0 - cntW, mx = o.mx || Math.max.apply(null, rows.map(function (q) { return q.v; }));
    rows.forEach(function (q, i) {
      var cy = top + i * rowH + rowH / 2, need = q.items.length * (2 * r + 4) + 8, w = Math.max(bw * q.v / mx, need);
      var progress = X.motion ? X.motion.step(i, n, .64) : 1;
      X.save(); X.globalAlpha = 0.32; X.fillStyle = o.c || '#2E9E6B'; rr(X, x0, cy - bh / 2, w * progress, bh, bh / 2); X.fill(); X.restore();
      var nmF = font(800, Math.min(24, Math.round(rowH * 0.4))); X.font = nmF;     // 회사가 적어 자리가 남으면 로고 옆에 이름도
      var pad = o.dividend ? 15 : 24;
      var wid = function (key) { return q.items.reduce(function (t, it) { return t + 2 * r + 4 + pad + X.measureText(it[key] || it.n || '').width; }, 8); };
      var key = wid('full') <= w - 6 ? 'full' : 'n', named = wid(key) <= w - 6, x = x0 + 4;   // 긴 이름이 들어가면 긴 이름, 아니면 짧은 이름, 그래도 안 되면 로고만
      if (X.motion) { X.save(); X.globalAlpha = X.motion.ease((progress - .68) / .32); }
      q.items.forEach(function (it) { var cx = x + r;
        if (it.logo) logoAt(X, it.logo, cx, cy, r); else { X.fillStyle = T.gray; X.beginPath(); X.arc(cx, cy, r, 0, 7); X.fill(); }
        x += 2 * r + 4;
        if (named) { X.textAlign = 'left'; X.textBaseline = 'middle'; X.fillStyle = T.ink; X.font = nmF; X.fillText(it[key] || it.n || '', x + 4, cy + 1); x += X.measureText(it[key] || it.n || '').width + pad; } });
      if (X.motion) X.restore();
      X.textBaseline = 'middle'; X.textAlign = 'right'; X.fillStyle = T.ink; X.font = font(900, Math.min(30, Math.round(rowH * 0.5))); X.fillText(q.lab, x0 - 14, cy + 1);
      if (progress > .97 && q.items.length > 1) { X.textAlign = 'left'; X.fillStyle = o.c || '#2E9E6B'; X.font = cntF; X.fillText(q.items.length + '곳', x0 + w + 10, cy + 1); }   // 한 곳뿐이면 숫자 없이
    });
    X.textBaseline = 'alphabetic'; foot(X, o.src);
  }
  base.yrbars = yrbars;


  /* 전설적 투자자 — 가로: 운용 기간(년, 로그) · 세로: 연평균 수익률. 사진 대신 영문 머리글자 원. o: {pts:[{n, e, r, yrs}], c} */
  function legendmap(X, o) {
    var R = X.__cardR || R0; head(X, o);
    var top = TOP + 30, bot = BOT - 70, x0 = L + 58, x1 = R - 10, pts = o.pts;
    var KZ = (X.__cardR || R0) > 1300 ? 1.3 : 1;   /* 16:9·7:5 처럼 넓은 카드는 세로가 줄어 얼굴·글자가 작아지니 키운다 */
    var SV = true, NF = 23, SF = 17, LH = Math.round(46 * KZ);   /* 글자는 비율 틀이 알아서 키운다 — 얼굴과 줄 높이만 */   /* 이름 크게·굵게, 숫자 작게 · 세로 눈금 줄이고 옅게 · 바탕색 설명 (B안) */
    var mk = !!o.mk, qd = true;   /* mk: S&P 500 선 (옵션) */   /* 25년·20% 칸 나누기 (시장 평균선은 사용자 요청으로 뺌) */
    var ylo = mk ? 9 : 12, yhi = Math.max(40, Math.max.apply(null, pts.map(function (p) { return p.r; })) * 1.08);   /* 세로도 로그 — 66% 한 명 때문에 나머지가 눌리지 않게 */
    var lx = function (v) { return x0 + (Math.log(v) - Math.log(8)) / (Math.log(70) - Math.log(8)) * (x1 - x0); };
    var ly = function (v) { return bot - (Math.log(v) - Math.log(ylo)) / (Math.log(yhi) - Math.log(ylo)) * (bot - top); };
    X.textBaseline = 'middle'; X.lineWidth = 1;
    [15, 20, 30, 40, 50, 70].filter(function (t) { return t >= ylo && t <= yhi; }).forEach(function (t) { var yy = ly(t); X.strokeStyle = T.rule; X.beginPath(); X.moveTo(x0, yy); X.lineTo(x1, yy); X.stroke(); X.fillStyle = T.soft; X.font = font(700, 20); X.textAlign = 'right'; X.fillText(t + '%', x0 - 10, yy); });
    (SV ? [10, 20, 30, 60] : [10, 20, 30, 40, 60]).forEach(function (v) { var xx = lx(v); X.strokeStyle = T.rule; if (SV) X.globalAlpha = 0.55; X.beginPath(); X.moveTo(xx, top); X.lineTo(xx, bot); X.stroke(); X.fillStyle = T.soft; X.font = font(700, 20); X.textAlign = 'center'; X.fillText(v + '년', xx, bot + 24); }); X.globalAlpha = 1;
    X.fillStyle = T.ink; X.font = font(800, 21); X.textAlign = 'left'; X.fillText('↑ 연평균 수익률', L, top - 22);   /* 세로축 눈금 숫자와 같은 왼쪽 선에 맞춤 */ X.textAlign = 'right'; X.fillText('운용한 기간 →', x1, bot + 54);
    var rr0 = Math.round(31 * KZ), boxes = pts.map(function (p) { var cx = lx(p.yrs), cy = ly(p.r); return { x0: cx - rr0, x1: cx + rr0, y0: cy - rr0, y1: cy + rr0 }; });
    pts.forEach(function (p) { p.cx = lx(p.yrs); p.cy = ly(p.r); });
    for (var it = 0; it < 40; it++) {          // 원끼리 겹치면 조금씩 밀어 낸다 (가까운 회사 두 곳 — 루안·냅 등)
      var moved = false;
      for (var i1 = 0; i1 < pts.length; i1++) for (var i2 = i1 + 1; i2 < pts.length; i2++) {
        var A = pts[i1], Bq = pts[i2], dx = Bq.cx - A.cx, dy = Bq.cy - A.cy, d = Math.sqrt(dx * dx + dy * dy) || 0.01, need = 2 * rr0 + 6;
        if (d < need) { var m = (need - d) / 2 + 0.5, ux = dx / d, uy = dy / d; A.cx -= ux * m; A.cy -= uy * m; Bq.cx += ux * m; Bq.cy += uy * m; moved = true; }
      }
      if (!moved) break;
    }
    boxes = pts.map(function (p) { return { x0: p.cx - rr0, x1: p.cx + rr0, y0: p.cy - rr0, y1: p.cy + rr0, cx: p.cx, cy: p.cy }; });
    var touch = function (q, b) {              /* 얼굴은 동그라미 그대로 따진다 (네모로 따지면 모서리 빈 곳도 막혀 이름표가 밀려난다) */
      if (q.cx === undefined) return !(b.x1 < q.x0 || b.x0 > q.x1 || b.y1 < q.y0 || b.y0 > q.y1);
      var gx = Math.max(b.x0 - q.cx, 0, q.cx - b.x1), gy = Math.max(b.y0 - q.cy, 0, q.cy - b.y1); return gx * gx + gy * gy < (rr0 + 2) * (rr0 + 2); };
    pts.forEach(function (p) {   // 원
      if (p.face) { X.save(); X.beginPath(); X.arc(p.cx, p.cy, rr0, 0, 7); X.clip(); X.drawImage(p.face, p.cx - rr0, p.cy - rr0, 2 * rr0, 2 * rr0); X.restore(); return; }   /* 직접 그린 캐릭터 얼굴 (img/legends) */
      X.fillStyle = o.c || '#2E9E6B'; X.beginPath(); X.arc(p.cx, p.cy, rr0, 0, 7); X.fill();
      X.fillStyle = '#ffffff'; X.font = font(900, 17); X.textAlign = 'center'; X.fillText(p.e, p.cx, p.cy + 1);
    });
    var hit = function (b) { return boxes.some(function (q) { return touch(q, b); }) || b.x0 < x0 + 4 || b.x1 > R + 20 || b.y0 < top - 40 || b.y1 > bot; };
    var cross = function (p, b) {             // 이름표까지 잇는 선이 다른 원을 지나가나
      var tx = Math.max(b.x0, Math.min(p.cx, b.x1)), ty = b.y0 > p.cy ? b.y0 : b.y1;
      return pts.some(function (q) { if (q === p) return false; var vx = tx - p.cx, vy = ty - p.cy, L2 = vx * vx + vy * vy || 1, t = Math.max(0, Math.min(1, ((q.cx - p.cx) * vx + (q.cy - p.cy) * vy) / L2));
        var ex = p.cx + vx * t - q.cx, ey = p.cy + vy * t - q.cy; return ex * ex + ey * ey < (rr0 + 3) * (rr0 + 3); }) ||
        labs.some(function (q) { for (var k = 1; k < 20; k++) { var px = p.cx + (tx - p.cx) * k / 20, py = p.cy + (ty - p.cy) * k / 20; if (px > q.x0 && px < q.x1 && py > q.y0 && py < q.y1) return true; } return false; });   /* 다른 이름표도 지나가지 않게 */
    }, labs = [];
    var gap = function (q, b) { var gx = Math.max(b.x0 - q.cx, 0, q.cx - b.x1), gy = Math.max(b.y0 - q.cy, 0, q.cy - b.y1); return Math.sqrt(gx * gx + gy * gy) - rr0; };
    var closer = function (p, b) {             /* 붙인 이름표가 남의 얼굴에 더 가까우면(가장자리로도, 이름표 한가운데로도) 헷갈리니 안 씀 */
      var me = gap(p, b), mx = (b.x0 + b.x1) / 2, my = (b.y0 + b.y1) / 2, dme = Math.hypot(mx - p.cx, my - p.cy);
      return pts.some(function (q) { return q !== p && (gap(q, b) < me + 1 || Math.hypot(mx - q.cx, my - q.cy) < dme - 4); }); };   /* 붙인 이름표가 남의 얼굴에 더 가까우면 헷갈리니 안 씀 */
    if (qd) {   /* 오래·높게 칸을 옅게 칠하고 네 모서리에 짧은 이름 */
      var qx = lx(25), qy = ly(20);
      X.save(); X.globalAlpha = 0.07; X.fillStyle = o.c || '#2E9E6B'; X.fillRect(qx, top, x1 - qx, qy - top); X.restore();
      X.strokeStyle = T.soft; X.lineWidth = 1.5; X.setLineDash([6, 6]); X.beginPath(); X.moveTo(qx, top); X.lineTo(qx, bot); X.moveTo(x0, qy); X.lineTo(x1, qy); X.stroke(); X.setLineDash([]);
      X.font = font(800, 19); X.fillStyle = T.soft; X.textBaseline = 'top';
      (SV ? [] : [['짧고 굵게', x0 + 8, top + 6, 'left']]).forEach(function (t) {
        X.textAlign = t[3]; X.fillText(t[0], t[1], t[2]); var tw = X.measureText(t[0]).width; boxes.push({ x0: t[3] === 'left' ? t[1] : t[1] - tw, x1: t[3] === 'left' ? t[1] + tw : t[1], y0: t[2], y1: t[2] + 22 }); });
      X.textBaseline = 'middle';
    }
    if (mk) {   /* 같은 기간 시장 평균 (S&P 500 1965~2024 연 10.4% · 버크셔 2024 주주서한) */
      var my = ly(10.4); X.strokeStyle = '#E25C4A'; X.lineWidth = 2.5; X.setLineDash([10, 7]); X.beginPath(); X.moveTo(x0, my); X.lineTo(x1, my); X.stroke(); X.setLineDash([]);
      X.font = font(800, 19); X.fillStyle = '#E25C4A'; X.textAlign = 'right'; X.textBaseline = 'bottom'; X.lineJoin = 'round'; X.lineWidth = 7; X.strokeStyle = '#fafaf8'; X.strokeText('S&P 500 연 10.4% (1965~2024 · 배당 포함)', x1, my - 6); X.fillText('S&P 500 연 10.4% (1965~2024 · 배당 포함)', x1, my - 6); X.textBaseline = 'middle';
      var mw = X.measureText('S&P 500 연 10.4% (1965~2024 · 배당 포함)').width; boxes.push({ x0: x1 - mw, x1: x1, y0: my - 30, y1: my + 2 });
    }
    var base0 = boxes.slice();
    function place(order) {                    // 이름표 자리 정하기 (그리지 않고) — 차례를 바꿔 가며 가장 좋은 배치를 고른다
      boxes = base0.slice(); labs = []; var res = [], fail = 0, far = 0, dsum = 0;
      order.forEach(function (p) {
        X.font = font(SV ? 900 : 800, NF); var w1 = X.measureText(p.n).width; X.font = font(700, SF); var sub = p.r + '% · ' + p.yrs + '년', w2 = X.measureText(sub).width, w = Math.max(w1, w2), h = LH;
      var cand = [], g = 6;                     /* 원 바로 옆 (붙여서) — 오른쪽·왼쪽은 위아래로, 위·아래는 좌우로 밀어 보며 */
      for (var gg = 0; gg < 3; gg++) for (var sl = 0; sl <= 8; sl++) { var g = 6 + gg * 9, f = sl / 8, dy = (f - 0.5) * (h + 2 * rr0) * 0.9, dx = (f - 0.5) * (w + 2 * rr0) * 0.9;   /* 붙인 자리 + 조금 띄운 자리 두 겹 더 */
        cand.push([p.cx + rr0 + g + 3, p.cy - h / 2 + dy], [p.cx - rr0 - g - 3 - w, p.cy - h / 2 + dy],   /* 옆 자리는 이름표 여백(10)보다 조금 더 띄워야 제 얼굴과 부딪치지 않는다 */
           [p.cx - w / 2 + dx, p.cy - rr0 - g - h], [p.cx - w / 2 + dx, p.cy + rr0 + g]); }
      cand.sort(function (a, b) { return Math.abs(a[1] + h / 2 - p.cy) + Math.abs(a[0] + w / 2 - p.cx) * 0.3 - (Math.abs(b[1] + h / 2 - p.cy) + Math.abs(b[0] + w / 2 - p.cx) * 0.3); });
      var NEAR = cand.length;
      for (var dd = 1; dd <= 3; dd++) for (var ang = 0; ang < 16; ang++) { var th = ang / 16 * 2 * Math.PI, dist = rr0 + 14 + dd * 34; cand.push([p.cx + Math.cos(th) * dist - (Math.cos(th) < -0.3 ? w : Math.cos(th) > 0.3 ? 0 : w / 2), p.cy + Math.sin(th) * dist - h / 2, 'left']); }   // 그래도 없으면 둘레를 돌며 더 멀리
        for (var i = 0; i < cand.length; i++) { var c = cand[i], b = { x0: c[0] - 7, x1: c[0] + w + 7, y0: c[1] - 1, y1: c[1] + h + 1 };
          if (!hit(b) && !(i >= NEAR && cross(p, b)) && !(i < NEAR && closer(p, b))) { boxes.push(b); labs.push(b); res.push([p, c, b, i >= NEAR, sub]); if (i >= NEAR) far++; var gx = Math.max(b.x0 - p.cx, 0, p.cx - b.x1), gy = Math.max(b.y0 - p.cy, 0, p.cy - b.y1); dsum += Math.sqrt(gx * gx + gy * gy); return; } }
        fail++;
      });
      return { res: res, score: fail * 100000 + far * 5000 + dsum };   /* 다 놓고 · 선 적게 · 원 가까이 */
    }
    var orders = [pts.slice().sort(function (a, b) { return b.r - a.r; }), pts.slice().sort(function (a, b) { return a.r - b.r; }), pts.slice().sort(function (a, b) { return a.yrs - b.yrs; }), pts.slice().sort(function (a, b) { return b.yrs - a.yrs; })];
    var seed = 7; for (var k = 0; k < 200; k++) { var o2 = pts.slice(); for (var m = o2.length - 1; m > 0; m--) { seed = (seed * 9301 + 49297) % 233280; var jj = Math.floor(seed / 233280 * (m + 1)), tmp = o2[m]; o2[m] = o2[jj]; o2[jj] = tmp; } orders.push(o2); }
    var best = null; orders.forEach(function (od) { var r1 = place(od); if (!best || r1.score < best.score) best = r1; });
    /* 마무리: 선으로 이은 이름표를 얼굴 옆으로 — 막는 이름표 하나를 다른 옆자리로 옮겨 자리를 만든다 */
    function nearC(p) {
      X.font = font(SV ? 900 : 800, NF); var w = X.measureText(p.n).width; X.font = font(700, SF); w = Math.max(w, X.measureText(p.r + '% · ' + p.yrs + '년').width); var h = LH, g = 6, out = [];
      for (var gg = 0; gg < 3; gg++) for (var sl = 0; sl <= 8; sl++) { var g = 6 + gg * 9, f = sl / 8, dy = (f - 0.5) * (h + 2 * rr0) * 0.9, dx = (f - 0.5) * (w + 2 * rr0) * 0.9;   /* 붙인 자리 + 조금 띄운 자리 두 겹 더 */
        out.push([p.cx + rr0 + g + 3, p.cy - h / 2 + dy], [p.cx - rr0 - g - 3 - w, p.cy - h / 2 + dy], [p.cx - w / 2 + dx, p.cy - rr0 - g - h], [p.cx - w / 2 + dx, p.cy + rr0 + g]); }
      return out.map(function (c) { return { c: c, b: { x0: c[0] - 7, x1: c[0] + w + 7, y0: c[1] - 1, y1: c[1] + h + 1 }, d: Math.abs(c[1] + h / 2 - p.cy) + Math.abs(c[0] + w / 2 - p.cx) * 0.3 }; }).sort(function (a, b) { return a.d - b.d; });
    }
    var ov = function (a, b) { return !(a.x1 < b.x0 || a.x0 > b.x1 || a.y1 < b.y0 || a.y0 > b.y1); };
    function okBox(b, p, skip, loose) {
      if (base0.some(function (q) { return touch(q, b); }) || b.x0 < x0 + 4 || b.x1 > R + 20 || b.y0 < top - 40 || b.y1 > bot || (!loose && closer(p, b))) return false;
      return !best.res.some(function (e) { return skip.indexOf(e) < 0 && ov(e[2], b); });
    }
    for (var pass = 0; pass < 3; pass++) best.res.forEach(function (e) {
      if (!e[3]) return;
      var p = e[0], done = false;
      nearC(p).some(function (cn) {
        var block = best.res.filter(function (f) { return f !== e && ov(f[2], cn.b); });
        if (base0.some(function (q) { return touch(q, cn.b); }) || cn.b.x0 < x0 + 4 || cn.b.x1 > R + 20 || cn.b.y0 < top - 40 || cn.b.y1 > bot || closer(p, cn.b)) return false;
        if (!block.length) { e[1] = cn.c; e[2] = cn.b; e[3] = false; return (done = true); }
        if (block.length > 1) return false;
        var q = block[0], keep = [q[1], q[2], q[3]]; q[2] = { x0: -1e4, x1: -1e4, y0: -1e4, y1: -1e4 };   // 막는 이름표를 잠시 빼고
        var e2 = e[2]; e[2] = cn.b;
        var mv = nearC(q[0]).filter(function (cq) { return okBox(cq.b, q[0], [q]); })[0];
        if (mv) { q[1] = mv.c; q[2] = mv.b; q[3] = false; e[1] = cn.c; e[3] = false; return (done = true); }
        q[1] = keep[0]; q[2] = keep[1]; q[3] = keep[2]; e[2] = e2; return false;
      });
    });
    best.res.forEach(function (e) {             /* 마지막: 이름표를 막힐 때까지 제 얼굴 쪽으로 조금씩 당긴다 (가로 먼저, 다음 세로) */
      if (!e[3] && gap(e[0], e[2]) < 2) return;
      var p = e[0], up = 0;
      for (var st = 0; st < 60; st++) {
        var b0 = e[2], cx2 = (b0.x0 + b0.x1) / 2, cy2 = (b0.y0 + b0.y1) / 2, moved = false;
        var away = Math.sign(cy2 - p.cy) * 3;
        [[Math.sign(p.cx - cx2) * 3, 0], [0, Math.sign(p.cy - cy2) * 3], [Math.sign(p.cx - cx2) * 3, up < 6 ? away : 0]].forEach(function (d, k) {   /* 셋째: 얼굴 쪽 가로로 가되 살짝 비켜 (최대 18px) */
          if (moved || !d[0] && !d[1]) return;
          var nb = { x0: b0.x0 + d[0], x1: b0.x1 + d[0], y0: b0.y0 + d[1], y1: b0.y1 + d[1] };
          if (okBox(nb, p, [e], true)) { e[2] = nb; e[1] = [e[1][0] + d[0], e[1][1] + d[1]]; moved = true; if (k === 2 && d[1]) up++; }
          else if (k === 0) {                  /* 가로로 막았는데 막은 게 다른 이름표 하나면, 그 이름표를 위아래로 조금(최대 15px) 비켜 본다 */
            var bl = best.res.filter(function (f) { return f !== e && !(nb.x1 < f[2].x0 || nb.x0 > f[2].x1 || nb.y1 < f[2].y0 || nb.y0 > f[2].y1); });
            if (bl.length === 1 && (bl[0].push0 || 0) < 15) {
              var q = bl[0], sy = (q[2].y0 + q[2].y1) / 2 < (nb.y0 + nb.y1) / 2 ? -3 : 3, qb = { x0: q[2].x0, x1: q[2].x1, y0: q[2].y0 + sy, y1: q[2].y1 + sy };
              if (okBox(qb, q[0], [q, e], true) && !(qb.x1 < b0.x0 || qb.x0 > b0.x1 || qb.y1 < b0.y0 || qb.y0 > b0.y1)) {}   // 지금 자리와 부딪치면 안 됨
              else if (okBox(qb, q[0], [q, e], true) && gap(q[0], qb) < 16) { q[2] = qb; q[1] = [q[1][0], q[1][1] + sy]; q.push0 = (q.push0 || 0) + 3; moved = true; }
            }
          }
        });
        if (!moved) break;
      }
      if (gap(p, e[2]) < 14 && !closer(p, e[2])) e[3] = false;    // 얼굴에 닿을 만큼 왔고 헷갈리지 않으면 선 없이
    });
    best.res.forEach(function (e) {
      var p = e[0], c = e[1], b = e[2];
      if (e[3]) { X.strokeStyle = T.soft; X.lineWidth = 1.2; var tx2 = Math.max(b.x0, Math.min(p.cx, b.x1)), ty2 = b.y0 > p.cy ? b.y0 : b.y1, vl = Math.sqrt((tx2 - p.cx) * (tx2 - p.cx) + (ty2 - p.cy) * (ty2 - p.cy)) || 1;
        X.beginPath(); X.moveTo(p.cx + (tx2 - p.cx) / vl * (rr0 + 2), p.cy + (ty2 - p.cy) / vl * (rr0 + 2)); X.lineTo(tx2, ty2); X.stroke(); }
      X.textAlign = 'left'; X.textBaseline = 'middle'; X.lineJoin = 'round'; X.lineWidth = 7; X.strokeStyle = '#fafaf8';   /* 글자 둘레를 바탕색으로 감싸 눈금선·기준선이 글자를 지나가지 않게 */
      X.font = font(SV ? 900 : 800, NF); X.strokeText(p.n, c[0], c[1] + LH * 0.26); X.fillStyle = T.ink; X.fillText(p.n, c[0], c[1] + LH * 0.26); X.font = font(700, SF); X.strokeText(e[4], c[0], c[1] + LH * 0.78); X.fillStyle = o.c || '#2E9E6B'; X.fillText(e[4], c[0], c[1] + LH * 0.78);
    });
    if (SV) {   /* 바탕색 설명: 운용 방식 */
      var LG = [['#CFE3F5', '공모펀드'], ['#F6E7B8', '헤지펀드'], ['#CFE8DA', '투자조합'], ['#E9D9F2', '회사·기금']], lx2 = L; X.textBaseline = 'middle'; X.font = font(700, 19); X.textAlign = 'left';
      LG.forEach(function (g) { (window.CardTheme ? window.CardTheme.raw(function () { X.fillStyle = g[0]; X.beginPath(); X.arc(lx2 + 9, bot + 56, 9, 0, 7); X.fill(); }) : function () {})(); X.fillStyle = T.soft; X.fillText(g[1], lx2 + 24, bot + 57); lx2 += 24 + X.measureText(g[1]).width + 22; });
    }
    X.textBaseline = 'alphabetic'; foot(X, o.src);
  }
  base.legendmap = legendmap;

  /* 2) 돈의 흐름 (생키) — 매출 → 영업이익·영업비용 → 순이익·세금 등. o: {rev, op, ni, money(v), pct(v), period, logo} */
  function ribbon(X, xa, ya0, ya1, xb, yb0, yb1, col) {
    var m = (xa + xb) / 2;
    X.fillStyle = darkRib(col); X.beginPath(); X.moveTo(xa, ya0); X.bezierCurveTo(m, ya0, m, yb0, xb, yb0); X.lineTo(xb, yb1); X.bezierCurveTo(m, yb1, m, ya1, xa, ya1); X.closePath(); X.fill();
  }
  function sankey(X, o) {
    head(X, o);
    var GREEN = '#2E9E6B', RED = '#D9677B', GR = '#5D636D', GS = 'rgba(46,158,107,0.30)', RS = 'rgba(217,103,123,0.28)', NS = 'rgba(93,99,109,0.22)';
    var rev = o.rev, op = Math.max(o.op, 0), ni = o.ni, cost = rev - op, extra = Math.max(ni - op, 0), tax = Math.max(op - Math.max(ni, 0), 0), nip = Math.max(ni, 0);
    var top = TOP + 10, H = BOT - TOP - 20, s = H / Math.max(rev, op + extra) * 0.94, gap = 40, nw = 28;
    var xA = L + 150, xB = 490, xC = 780;
    // 노드
    var hRev = rev * s, yRev = top + (H - hRev) / 2 - 20;
    var hOp = op * s, hCost = cost * s, yOp = top, hEx = extra * s, yEx = yOp + hOp + gap * 0.5, yCost = extra > 0 ? yEx + hEx + gap * 0.7 : yOp + hOp + gap;
    var hNi = nip * s, hTax = tax * s, yNi = top - (extra ? 0 : 0), yTax = yNi + hNi + gap;
    // 리본: 매출 → 영업이익 / 영업비용
    ribbon(X, xA + nw, yRev, yRev + hOp, xB, yOp, yOp + hOp, GS);
    ribbon(X, xA + nw, yRev + hOp, yRev + hRev, xB, yCost, yCost + hCost, RS);
    // 영업이익 → 순이익 / 세금 등,  영업외 이익(있으면) → 순이익
    if (nip > 0) ribbon(X, xB + nw, yOp, yOp + Math.min(hOp, hNi), xC, yNi, yNi + Math.min(hOp, hNi), GS);
    if (hTax > 0.5) ribbon(X, xB + nw, yOp + hNi, yOp + hOp, xC, yTax, yTax + hTax, NS);
    if (extra > 0) { X.fillStyle = GREEN; X.fillRect(xB, yEx, nw, hEx); ribbon(X, xB + nw, yEx, yEx + hEx, xC, yNi + hOp, yNi + hNi, GS); }
    X.fillStyle = GR; X.fillRect(xA, yRev, nw, hRev);
    X.fillStyle = GREEN; X.fillRect(xB, yOp, nw, Math.max(hOp, 2));
    X.fillStyle = RED; X.fillRect(xB, yCost, nw, hCost);
    if (nip > 0) { X.fillStyle = GREEN; X.fillRect(xC, yNi, nw, Math.max(hNi, 2)); }
    if (hTax > 0.5) { X.fillStyle = GR; X.fillRect(xC, yTax, nw, Math.max(hTax, 2)); }
    // 이름표
    function lab(x, y, align, name, val, sub, col) {
      X.textAlign = align; X.textBaseline = 'alphabetic';
      X.fillStyle = T.soft; X.font = font(700, 22); X.fillText(name, x, y);
      X.fillStyle = col || T.ink; X.font = font(900, 34); X.fillText(val, x, y + 38);
      if (sub) { X.fillStyle = T.soft; X.font = font(700, 19); X.fillText(sub, x, y + 64); }
    }
    logoAt(X, o.logo, xA - 70, yRev + hRev / 2 - 70, 40);
    lab(xA - 16, yRev + hRev / 2 - 6, 'right', '매출', o.money(rev), o.period);
    lab(xB + nw + 14, yOp + Math.max(hOp, 0) / 2 - 20 - (hOp < 90 ? 30 : 0), 'left', o.op >= 0 ? '영업이익' : '영업손실', o.money(Math.abs(o.op)), '100원 중 ' + Math.round(o.op / rev * 100) + '원', GREEN);
    lab(xB + nw + 14, yCost + Math.min(hCost / 2, 150) - 20, 'left', '영업비용', o.money(cost), '원가·판관비', RED);
    if (nip > 0) lab(xC + nw + 14, yNi + Math.min(hNi / 2, 120) - 20 - (hNi < 90 ? 20 : 0), 'left', '순이익', o.money(Math.abs(ni)), '100원 중 ' + Math.round(ni / rev * 100) + '원', GREEN);
    else lab(xC + nw + 14, yNi + 20, 'left', '순손실', o.money(Math.abs(ni)), '', T.down);
    if (hTax > 0.5) lab(xC + nw + 14, yTax + Math.min(hTax / 2, 60) - 10 + (hTax < 60 ? 10 : 0), 'left', '세금·영업외', o.money(-tax), '', T.soft);
    if (extra > 0) { X.textAlign = 'right'; X.fillStyle = GREEN; X.font = font(800, 20); X.fillText('영업외이익 +' + o.money(extra), xB - 10, yEx + hEx / 2 + 7); }
    // 100원으로 다시 말하기
    foot(X, o.src);
  }

  /* 3) 100% 쌓은 막대 — 행: {n, logo, parts:[v...]} · o.keys:[[이름, 색, 글자색]] */
  function stack100(X, o) {
    head(X, o);
    var rows = o.rows, top = TOP + 50, rowH = Math.min(rows.length <= 6 ? 170 : 78, (BOT - top - 40) / rows.length), x0 = L + 250, w = R - x0, big = rowH >= 60;   // 줄이 많아도 카드 높이를 채운다 (예전 46px 고정 → 아래 절반이 비었다)
    // 범례
    var lx = L, ly = TOP + 10;
    o.keys.forEach(function (k) { X.fillStyle = k[1]; rr(X, lx, ly - 18, 22, 22, 4); X.fill(); X.fillStyle = T.ink; X.font = font(700, 22); X.textAlign = 'left'; X.fillText(k[0], lx + 30, ly); lx += X.measureText(k[0]).width + 62; });
    rows.forEach(function (r, i) {
      var cy = top + i * rowH + rowH / 2, x = x0, bh = Math.min(rowH * (big ? 0.62 : 0.78), 100), nm = String(r.n).split(' · ');
      logoAt(X, r.logo, L + 18, cy, big ? 20 : 17);
      X.fillStyle = T.ink; X.textAlign = 'left'; X.textBaseline = 'middle';
      if (big && nm.length === 2) {                                         // '현대차 · 189%' → 이름은 크게, 숫자는 아래 회색으로
        var nf = 24; X.font = font(800, nf); while (nf > 16 && X.measureText(nm[0]).width > x0 - L - 60) { nf--; X.font = font(800, nf); }
        X.fillText(nm[0], L + 48, cy - 11); X.fillStyle = T.soft; X.font = font(700, 18); X.fillText(nm[1], L + 48, cy + 15);
      } else { X.font = font(800, big ? 24 : 22); X.fillText(fit(X, r.n, x0 - L - 56), L + 46, cy); }
      r.parts.forEach(function (v, j) {
        var pw = w * v / 100; if (pw <= 0) return;
        X.fillStyle = o.keys[j][1]; X.fillRect(x, cy - bh / 2, pw, bh);
        if (pw > 54) { X.fillStyle = o.keys[j][2]; X.font = font(800, big ? 21 : 18); X.textAlign = 'center'; X.fillText(Math.round(v) + (o.unit || '%'), x + pw / 2, cy + 1); }
        x += pw;
      });
    });
    X.textBaseline = 'alphabetic';
    if (!o.no50) {
    // 50% 선
    X.strokeStyle = 'rgba(16,18,22,0.35)'; X.setLineDash([6, 6]); X.lineWidth = 2; X.beginPath(); X.moveTo(x0 + w / 2, top - 8); X.lineTo(x0 + w / 2, top + rows.length * rowH + 4); X.stroke(); X.setLineDash([]);
    X.fillStyle = T.soft; X.font = font(700, 18); X.textAlign = 'center'; X.fillText('50%', x0 + w / 2, top + rows.length * rowH + 28);
    }
    foot(X, o.src);
  }

  /* 4) 해마다 1등부터 꼴찌까지 (수익률 퀼트) — o.cols:[라벨], o.assets:[{n, c, ink, years:[v|null]}] */
  function quilt(X, o) {
    head(X, o);
    var nc = o.cols.length, na = o.assets.length, top = TOP + 30, cw = (R - L) / nc, ch = Math.min(100, (BOT - 10 - top) / na);
    X.textAlign = 'center'; X.fillStyle = T.soft; X.font = font(800, 22);
    o.cols.forEach(function (c, i) { X.fillText(c, L + cw * i + cw / 2, top - 16); });
    o.cols.forEach(function (c, i) {
      var col = o.assets.map(function (a) { return { a: a, v: a.years[i] }; }).filter(function (x) { return x.v != null; }).sort(function (p, q) { return q.v - p.v; });
      col.forEach(function (x, j) {
        var cx = L + cw * i, cy = top + j * ch;
        X.fillStyle = x.a.c; rr(X, cx + 2, cy + 2, cw - 4, ch - 4, 8); X.fill();
        X.fillStyle = x.a.ink || '#111214'; X.textAlign = 'center'; X.textBaseline = 'middle';
        X.font = font(800, 18); X.fillText(fit(X, x.a.s || x.a.n, cw - 8), cx + cw / 2, cy + ch / 2 - 13);
        X.font = font(900, 19); X.fillText((x.v > 0 ? '+' : '') + (Math.abs(x.v) >= 100 ? Math.round(x.v) : Math.abs(x.v) < 0.5 && x.v !== 0 ? x.v.toFixed(1) : x.v.toFixed(0)) + '%', cx + cw / 2, cy + ch / 2 + 13);
      });
    });
    X.textBaseline = 'alphabetic';
    X.textAlign = 'left'; X.fillStyle = T.soft; X.font = font(700, 20);
    foot(X, o.src);
  }

  /* 5) 성장 곡선 — o.cols:[라벨], o.series:[{n, c, vals:[원]}], 로그 눈금 */
  function growth(X, o) {
    var R = X.__cardR || R0;          // 넓은 비율: 선을 오른쪽 끝까지 (card-ratio.js)
    head(X, o);
    var top = TOP + 10, bot = BOT - 44, x1 = R - 200, all = [];
    o.series.forEach(function (s) { s.vals.forEach(function (v) { if (v) all.push(v); }); });
    var lo = Math.min.apply(null, all) * 0.9, hi = Math.max.apply(null, all) * 1.1, LL = Math.log(lo), LH = Math.log(hi);
    var xp = function (i) { return x0 + (x1 - x0) * i / (o.cols.length - 1); }, yp = function (v) { return bot - (bot - top) * (Math.log(v) - LL) / (LH - LL); };
    var ticks = [50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000].map(function (m) { return m * 1e4; }).filter(function (v) { return v >= lo && v <= hi; });
    X.font = font(700, 18); var x0 = L + 10 + Math.max.apply(null, ticks.map(function (v) { return X.measureText(o.money(v)).width; }).concat([40]));   // 세로 눈금 글자 폭만큼
    ticks.forEach(function (v) {
      var y = yp(v); X.strokeStyle = v === 1e6 ? 'rgba(16,18,22,0.45)' : T.rule; X.lineWidth = v === 1e6 ? 2 : 1; X.beginPath(); X.moveTo(x0, y); X.lineTo(x1, y); X.stroke();
      X.fillStyle = T.soft; X.font = font(700, 18); X.textAlign = 'right'; X.textBaseline = 'middle'; X.fillText(o.money(v), x0 - 10, y);
    });
    X.textAlign = 'center'; X.textBaseline = 'alphabetic';
    o.cols.forEach(function (c, i) { if (i % 2 === 0 || i === o.cols.length - 1) { X.fillStyle = T.soft; X.font = font(700, 19); X.fillText(c, xp(i), bot + 34); } });
    o.series.slice().reverse().forEach(function (s) {
      X.strokeStyle = s.c; X.lineWidth = 6; X.lineJoin = 'round'; X.lineCap = 'round'; X.beginPath();
      s.vals.forEach(function (v, i) { if (i === 0) X.moveTo(xp(i), yp(v)); else X.lineTo(xp(i), yp(v)); }); X.stroke();
    });
    // 끝 이름표 (겹치지 않게 아래로 민다)
    var ends = o.series.map(function (s) { var v = s.vals[s.vals.length - 1]; return { s: s, v: v, y: yp(v) }; }).sort(function (a, b) { return a.y - b.y; });
    var GAP = X.__cardR ? 64 : 54, DY = X.__cardR ? 3 : 0;   // 넓은 비율은 글자가 커진다 (card-ratio.js) — 줄 사이를 더 벌린다
    for (var k = 1; k < ends.length; k++) if (ends[k].y - ends[k - 1].y < GAP) ends[k].y = ends[k - 1].y + GAP;
    var over = ends.length ? ends[ends.length - 1].y - (bot + 10) : 0; if (over > 0) ends.forEach(function (e) { e.y -= over; });
    ends.forEach(function (e) {
      X.fillStyle = e.s.c; X.beginPath(); X.arc(xp(o.cols.length - 1), yp(e.v), 9, 0, 7); X.fill();
      logoAt(X, e.s.logo, x1 + 34, e.y, 17);
      X.textAlign = 'left'; X.textBaseline = 'middle'; X.fillStyle = T.ink; X.font = font(800, 20); X.fillText(fit(X, e.s.n, 150), x1 + 58, e.y - 11 - DY);
      X.fillStyle = e.s.c; X.font = font(900, 22); X.fillText(o.money(e.v), x1 + 58, e.y + 13 + DY);
    });
    X.textBaseline = 'alphabetic';
    foot(X, o.src);
  }

  /* 6) 와플 (100칸) — o.items:[{n, w(%), c, logo}] 남는 칸은 '그 외' */
  /* 넓은 비율 범례 — 색 칸 · 로고 · 이름 · (16:9 는 비중 막대) · 비중. 마지막 줄은 '그 외' */
  function wideLegend(X, o, x0, x1, top, h) {
    var rows = o.items.concat([{ n: '그 외', w: Math.max(0, 100 - o.items.reduce(function (s, x) { return s + x.w; }, 0)), c: T.gray, etc: 1 }]);
    var n = rows.length, rh = Math.min(96, h / n), y0 = top + (h - rh * n) / 2, nf = Math.round(Math.min(36, rh * 0.42)), pf = Math.round(Math.min(40, rh * 0.46));
    var bar = (X.__cardAR || 0) > 1.6, NW = 0, PW = 0, mx = Math.max.apply(null, o.items.map(function (x) { return x.w; }).concat([0.01]));
    rows.forEach(function (it) { X.font = font(800, nf); NW = Math.max(NW, (it.logo ? 86 : 44) + X.measureText(it.n).width); X.font = font(900, pf); PW = Math.max(PW, X.measureText(it.w.toFixed(1) + '%').width); });
    NW = Math.min(NW, (x1 - x0) * 0.5);
    rows.forEach(function (it, i) {
      var cy = y0 + rh * i + rh / 2;
      X.fillStyle = it.c; rr(X, x0, cy - 14, 28, 28, 6); X.fill();
      if (it.logo) logoAt(X, it.logo, x0 + 60, cy, Math.min(22, rh * 0.28));
      var tx = x0 + (it.logo ? 94 : 44); X.textBaseline = 'middle';
      X.fillStyle = it.etc ? T.soft : T.ink; X.font = font(800, nf); X.textAlign = 'left'; X.fillText(fit(X, it.n, (bar ? x0 + NW : x1 - PW - 30) - tx), tx, cy + 1);
      X.fillStyle = T.ink; X.font = font(900, pf); X.textAlign = 'right'; X.fillText(it.w.toFixed(1) + '%', x1, cy + 1);
      if (bar && !it.etc) { var b0 = x0 + NW + 40, b1 = x1 - PW - 30, bh = Math.min(22, rh * 0.26); if (b1 - b0 > 60) { X.fillStyle = it.c; rr(X, b0, cy - bh / 2, Math.max(4, (b1 - b0) * it.w / mx), bh, bh / 2); X.fill(); } }
      if (i < n - 1) { X.strokeStyle = T.rule; X.lineWidth = 1; X.beginPath(); X.moveTo(x0, y0 + rh * (i + 1)); X.lineTo(x1, y0 + rh * (i + 1)); X.stroke(); }
    });
    X.textBaseline = 'alphabetic'; X.textAlign = 'left';
  }
  function waffle(X, o) {
    head(X, o);
    var gx = L, cell = X.__cardR ? (BOT - TOP + 6) / 10 - 6 : 58, g = 6, side = 10 * (cell + g) - g, gy = TOP + Math.max(0, (BOT - TOP - side) / 2), cells = [], used = 0;
    o.items.forEach(function (it, i) { var k = Math.round(it.w); if (used + k > 100) k = 100 - used; for (var j = 0; j < k; j++) cells.push(it.c); used += k; });
    while (cells.length < 100) cells.push(T.gray);
    for (var i = 0; i < 100; i++) { var cx = gx + (i % 10) * (cell + g), cy = gy + Math.floor(i / 10) * (cell + g); X.fillStyle = cells[i]; rr(X, cx, cy, cell, cell, 8); X.fill(); }
    var RW = X.__cardR || 0;            // 넓은 비율(7:5·16:9): 네모를 세로 높이만큼 크게 그렸다 — 목록은 오른쪽 끝까지 큰 글씨로
    if (RW) { wideLegend(X, o, gx + side + 80, RW, gy, side); foot(X, o.src); return; }
    var lx = gx + side + 28, rowH = Math.min(64, side / (o.items.length + 1)), ly = gy + (side - rowH * (o.items.length + 1)) / 2;
    o.items.concat([{ n: '그 외', w: Math.max(0, 100 - o.items.reduce(function (s, x) { return s + x.w; }, 0)), c: T.gray }]).forEach(function (it, i) {
      var cy = ly + i * rowH + rowH / 2;
      X.fillStyle = it.c; rr(X, lx, cy - 13, 26, 26, 6); X.fill();
      if (it.logo) logoAt(X, it.logo, lx + 52, cy, 17);
      var tx = lx + (it.logo ? 78 : 40); X.fillStyle = T.ink; X.font = font(800, 21); X.textAlign = 'left'; X.textBaseline = 'middle';
      X.fillText(fit(X, it.n, R - tx), tx, cy - 11);
      X.font = font(900, 22); X.fillText(it.w.toFixed(1) + '%', tx, cy + 13);
    });
    X.textBaseline = 'alphabetic';
    var by = gy + 10 * (cell + g) + 46;
    foot(X, o.src);
  }

  /* 7) 맞수 비교 — o.pairs:[{cat, a:{n,cap,v,logo,c}, b:{...}}] 원 넓이 = 시총 */
  function rivals(X, o) {
    head(X, o);
    var top = TOP, rowH = Math.min(150, (BOT - TOP) / o.pairs.length), mx = 0;
    o.pairs.forEach(function (p) { mx = Math.max(mx, p.a.v, p.b.v); });
    var rmax = rowH * 0.36, rad = function (v) { return Math.max(5, rmax * Math.sqrt(v / mx)); };
    var xa = 350, xb = 600;
    o.pairs.forEach(function (p, i) {
      var y = top + i * rowH, cy = y + rowH / 2 + 10;
      X.fillStyle = T.up; X.font = font(800, 20); X.textAlign = 'left'; X.textBaseline = 'alphabetic'; X.fillText(p.cat, L, y + 26);
      [[p.a, xa, 'right'], [p.b, xb, 'left']].forEach(function (q) {
        var it = q[0], x = q[1], r = rad(it.v);
        X.fillStyle = it.c; X.beginPath(); X.arc(x, cy, r, 0, 7); X.fill();
        if (r > 26) logoAt(X, it.logo, x, cy, Math.min(r * 0.55, 30)); else logoAt(X, it.logo, x + (q[2] === 'right' ? -r - 22 : r + 22), cy, 16);
        var tx = q[2] === 'right' ? x - Math.max(r, 40) - 16 - (r > 26 ? 0 : 0) : x + Math.max(r, 40) + 16;
        if (r <= 26) tx = q[2] === 'right' ? x - r - 48 : x + r + 48;
        X.textAlign = q[2]; X.textBaseline = 'middle'; X.fillStyle = T.ink; X.font = font(800, 23); X.fillText(it.n, tx, cy - 13);
        X.fillStyle = T.soft; X.font = font(800, 20); X.fillText(it.cap, tx, cy + 15);
      });
      var big = p.a.v >= p.b.v ? p.a : p.b, sm = big === p.a ? p.b : p.a, k = big.v / sm.v;
      X.textAlign = 'right'; X.fillStyle = T.ink; X.font = font(900, 40); X.fillText((k >= 10 ? Math.round(k) : k.toFixed(1)) + '배', R, cy - 6);
      X.fillStyle = T.soft; X.font = font(700, 18); X.fillText(big.n + '가 더 큼', R, cy + 26);
      if (i < o.pairs.length - 1) { X.strokeStyle = T.rule; X.lineWidth = 1; X.beginPath(); X.moveTo(L, y + rowH); X.lineTo(R, y + rowH); X.stroke(); }
    });
    X.textBaseline = 'alphabetic';
    X.textAlign = 'center'; X.fillStyle = T.soft; X.font = font(800, 20); X.fillText('미국', xa, top + 4); X.fillText('한국', xb, top + 4);
    foot(X, o.src);
  }

  base.bars = bars; base.sankey = sankey; base.stack100 = stack100; base.quilt = quilt; base.growth = growth; base.waffle = waffle; base.rivals = rivals;
})();
/* 돈의 흐름 (세부) — 매출 → 매출총이익·매출원가 → 영업이익·판관비(연구개발·판매관리 등) → 순이익·법인세·영업외 */
(function () {
  var darkRib = function (c) { return window.__darkRib ? window.__darkRib(c) : c; };   // 다크 모드 리본 진하기 — 아래 묶음에 있는 걸 빌려 쓴다 (예전엔 여기서 없어서 오류)
  var L = 100, R = 980, TOP = 330, BOT = 1140;
  var T = { ink: '#101216', soft: '#6B7078' };
  var FF = "'Noto Sans KR', sans-serif";
  function font(w, px) { return w + ' ' + px + 'px ' + FF; }
  var base = window.__vc;
  function ribbon(X, xa, ya0, ya1, xb, yb0, yb1, col) {
    var m = (xa + xb) / 2;
    X.fillStyle = darkRib(col); X.beginPath(); X.moveTo(xa, ya0); X.bezierCurveTo(m, ya0, m, yb0, xb, yb0); X.lineTo(xb, yb1); X.bezierCurveTo(m, yb1, m, ya1, xa, ya1); X.closePath(); X.fill();
  }
  function logoAt(X, im, x, y, r) { if (!im) return; X.save(); X.beginPath(); X.arc(x, y, r, 0, 7); X.clip(); X.fillStyle = '#fff'; X.fillRect(x - r, y - r, 2 * r, 2 * r); X.drawImage(im, x - r, y - r, 2 * r, 2 * r); X.restore(); }
  var G1 = '#2E9E6B', GS = 'rgba(46,158,107,0.28)', RD = ['#D9677B', '#E58C6B', '#C77DB5', '#E3A35A'], RS = 'rgba(217,103,123,0.24)', GR = '#7A808A', GRS = 'rgba(122,128,138,0.24)';
  function sankey2(X, o) {
    base.grainOnly(X); X.fillStyle = T.ink; window.__vcTitle(X, o.h1);
    var d = o.d, rev = d.rev, op = d.op, ni = d.ni, money = o.money, p100 = function (v) { return '100원 중 ' + Math.round(v / rev * 100) + '원'; };
    var hasG = d.cogs != null && d.cogs > 0 && d.gross > 0;
    var gross = hasG ? d.gross : rev, cogs = hasG ? d.cogs : 0;
    // 영업비용 쪼개기
    var ox = [];
    if (d.rnd) ox.push(['연구개발비', d.rnd]);
    if (d.sga) ox.push([d.rnd ? '판매·관리비' : '판관비', d.sga]);
    else { if (d.sm) ox.push(['마케팅비', d.sm]); if (d.ga) ox.push(['일반관리비', d.ga]); }
    var used = ox.reduce(function (s, x) { return s + x[1]; }, 0), etc = gross - op - used;
    if (etc > rev * 0.01) ox.push([ox.length ? '기타 영업비용' : '영업비용', etc]);
    else if (etc < -rev * 0.01 && ox.length) { var sc = (gross - op) / used; ox.forEach(function (x) { x[1] *= sc; }); }   // 기타 영업이익이 있으면 비례로 맞춘다
    var tax = Math.max(0, d.tax || 0), nonop = op - tax - ni;   // + 면 영업외 손실, - 면 영업외 이익
    var top = TOP + 10, gap = 16, H = BOT - top - 10;
    var cnt3 = 1 + ox.length, s = (H - gap * Math.max(cnt3, 2)) / Math.max(rev, gross + Math.max(0, -nonop));
    var nw = 22, xA = L + 120, xB = L + 330, xC = L + 555, xD = L + 760;
    // 노드 위치
    var hRev = rev * s, yRev = top;
    var yG = top, hG = gross * s, yC = yG + hG + gap, hC = cogs * s;
    var yOp = top, hOp = op * s, nodes3 = [], y = yOp + hOp + gap;
    ox.forEach(function (x, i) { var h = x[1] * s; nodes3.push({ n: x[0], v: x[1], y: y, h: h, c: RD[i % RD.length] }); y += h + gap * 0.6; });
    var yNi = top, hNi = Math.max(0, ni) * s, n4 = [], y4 = yNi + hNi + gap;
    if (tax > 0) { n4.push({ n: '법인세', v: tax, y: y4, h: tax * s, c: GR }); y4 += tax * s + gap * 0.6; }
    if (nonop > rev * 0.002) { n4.push({ n: '영업외손실', v: nonop, y: y4, h: nonop * s, c: GR }); }
    // 리본: 매출 → 매출총이익 / 매출원가
    if (hasG) { ribbon(X, xA + nw, yRev, yRev + hG, xB, yG, yG + hG, GS); ribbon(X, xA + nw, yRev + hG, yRev + hRev, xB, yC, yC + hC, RS); }
    var srcX = hasG ? xB : xA, srcY = hasG ? yG : yRev;
    // 매출총이익 → 영업이익 / 영업비용들
    ribbon(X, srcX + nw, srcY, srcY + hOp, xC, yOp, yOp + hOp, GS);
    var cur = srcY + hOp; nodes3.forEach(function (n) { ribbon(X, srcX + nw, cur, cur + n.h, xC, n.y, n.y + n.h, RS); cur += n.h; });
    // 영업이익 → 순이익 / 법인세 / 영업외
    var cu = yOp, take = Math.min(hNi, hOp);
    if (take > 0) ribbon(X, xC + nw, cu, cu + take, xD, yNi, yNi + take, GS); cu += take;
    n4.forEach(function (n) { ribbon(X, xC + nw, cu, cu + n.h, xD, n.y, n.y + n.h, GRS); cu += n.h; });
    var yEx = null;
    if (nonop < -rev * 0.002) {                   // 영업외 이익이 순이익으로 들어온다
      var hEx = -nonop * s; yEx = yOp + hOp + gap * 0.4;
      ribbon(X, xC + nw, yEx, yEx + hEx, xD, yNi + take, yNi + hNi, GS);
      X.fillStyle = G1; X.fillRect(xC, yEx, nw, hEx);
      nodes3.forEach(function (n) { if (n.y < yEx + hEx + gap * 0.6) { var sh = yEx + hEx + gap * 0.6 - n.y; n.y += sh; } });
    }
    // 노드 막대
    X.fillStyle = '#5D636D'; X.fillRect(xA, yRev, nw, hRev);
    if (hasG) { X.fillStyle = G1; X.fillRect(xB, yG, nw, hG); X.fillStyle = RD[0]; X.fillRect(xB, yC, nw, Math.max(2, hC)); }
    X.fillStyle = G1; X.fillRect(xC, yOp, nw, Math.max(2, hOp));
    nodes3.forEach(function (n) { X.fillStyle = n.c; X.fillRect(xC, n.y, nw, Math.max(2, n.h)); });
    if (hNi > 0) { X.fillStyle = G1; X.fillRect(xD, yNi, nw, hNi); }
    n4.forEach(function (n) { X.fillStyle = n.c; X.fillRect(xD, n.y, nw, Math.max(2, n.h)); });
    // 이름표 — 한 열 안에서 겹치지 않게 아래로 민다
    function labels(list, x, maxW) {
      list.sort(function (a, b) { return a.y - b.y; });
      var last = -1e9;
      list.forEach(function (t) {
        var h = t.sub ? 82 : 58, y0 = Math.max(t.y - h / 2, last + 6); last = y0 + h;
        X.textAlign = 'left'; X.textBaseline = 'alphabetic';
        X.fillStyle = T.soft; X.font = font(700, 20); X.fillText(t.n, x, y0 + 20);
        X.fillStyle = t.c || T.ink; var fs = t.big ? 32 : 27; X.font = font(900, fs); while (fs > 18 && X.measureText(t.v).width > maxW) { fs -= 1; X.font = font(900, fs); }
        X.fillText(t.v, x, y0 + 20 + fs + 2);
        if (t.sub) { X.fillStyle = T.soft; X.font = font(700, 18); X.fillText(t.sub, x, y0 + 20 + fs + 26); }
      });
    }
    logoAt(X, o.logo, xA - 60, yRev + hRev / 2 - 70, 34);
    X.textAlign = 'right'; X.fillStyle = T.soft; X.font = font(700, 20); X.fillText('매출', xA - 12, yRev + hRev / 2 - 16);
    var rf = 34; X.fillStyle = T.ink; X.font = font(900, rf); while (rf > 22 && X.measureText(money(rev)).width > xA - L - 16) { rf -= 2; X.font = font(900, rf); } X.fillText(money(rev), xA - 12, yRev + hRev / 2 + 20);
    X.fillStyle = T.soft; X.font = font(700, 18); X.fillText(o.period, xA - 12, yRev + hRev / 2 + 46);
    if (hasG) labels([{ n: '매출총이익', v: money(gross), sub: p100(gross), y: yG + Math.min(hG, 160) / 2, c: G1, big: 1 }, { n: '매출원가', v: money(cogs), y: yC + Math.min(hC, 140) / 2, c: RD[0] }], xB + nw + 10, xC - xB - nw - 20);
    var l3 = [{ n: '영업이익', v: money(op), sub: p100(op), y: yOp + Math.min(hOp, 140) / 2, c: G1, big: 1 }];
    nodes3.forEach(function (n) { l3.push({ n: n.n, v: money(n.v), y: n.y + Math.min(n.h, 120) / 2, c: n.c }); });
    if (yEx != null) l3.push({ n: '영업외이익', v: '+' + money(-nonop), y: yEx + (-nonop * s) / 2, c: G1 });
    labels(l3, xC + nw + 10, xD - xC - nw - 20);
    var l4 = [{ n: ni >= 0 ? '순이익' : '순손실', v: money(Math.abs(ni)), sub: p100(ni), y: yNi + Math.min(hNi, 140) / 2, c: G1, big: 1 }];
    n4.forEach(function (n) { l4.push({ n: n.n, v: '-' + money(n.v), y: n.y + n.h / 2, c: T.soft }); });
    labels(l4, xD + nw + 10, R - xD - nw - 10);
    window.__vcFoot(X, o.src);
  }
  base.sankey2 = sankey2;
})();
/* 돈의 흐름 (레퍼런스 배치) — 왼쪽 매출 종류(파랑) → 총 매출 → 위로 이익(초록) 계단, 아래로 비용(빨강) 갈래
   o: {segs:[{n,v}], rev, cogs, op, opex, items:[{n,v}] (영업비용 세부), ni, tax, nonop(+ 손실 / - 이익), money, period, logo} */
(function () {
  var L = 100, R = 980, TOP = 330, BOT = 1140;
  var FF = "'Noto Sans KR', sans-serif";
  function font(w, px) { return w + ' ' + px + 'px ' + FF; }
  var base = window.__vc;
  var REC = null, GID = 0;
  var RB = [], BB = [], TB = [], WIDE = false;   // 지금 그리는 카드의 리본·막대·글자 상자 — 이름표 자리를 고를 때 피한다   // 글자 크기 고르기용 시험 그리기 — 글자·막대 상자를 모은다
  var BL = '#3E74D6', BLS = 'rgba(62,116,214,0.26)', GN = '#2E9E6B', GNS = 'rgba(46,158,107,0.30)', RD = '#C8434F', RDS = 'rgba(200,67,79,0.26)', INK = '#101216', SOFT = '#6B7078';
  // 다크 모드: 옅은 리본은 검정 바탕에서 거의 안 보이니 진하기(불투명도)만 올린다 — 색은 그대로
  window.__darkRib = darkRib;
  function darkRib(col) {
    var k = window.__ribK != null ? window.__ribK : 1.9;
    if (!(window.CardTheme && CardTheme.isDark && CardTheme.isDark()) || k === 1) return col;
    var mm = /^rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)$/.exec(col);
    if (!mm) return col;
    var RV = window.__ribV != null ? window.__ribV : 0.5;
    if (RV) {                                                // 선명하게: 채도는 올리고 밝기는 중간 이상으로 (흰색을 섞지 않아 탁해지지 않게)
      var v = vivid(+mm[1], +mm[2], +mm[3], RV);
      return 'rgba(' + v[0] + ',' + v[1] + ',' + v[2] + ',' + Math.min(0.85, +mm[4] * k).toFixed(3) + ')';
    }
    var L = window.__ribL != null ? window.__ribL : 0, f = function (v) { return Math.round(+v + (255 - v) * L); };   // 색을 흰색 쪽으로 L 만큼 밝게 (검정에 섞여 탁해지지 않게)
    return 'rgba(' + f(mm[1]) + ',' + f(mm[2]) + ',' + f(mm[3]) + ',' + Math.min(0.85, +mm[4] * k).toFixed(3) + ')';
  }
  function vivid(r, g, b, lv) {
    r /= 255; g /= 255; b /= 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn, h = 0, s = 0;
    if (d) { s = d / (1 - Math.abs(2 * l - 1)); h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360; }
    if (s > 0.15) s = Math.max(s, 0.72);
    l = Math.max(l, lv + (h > 195 && h < 265 ? 0.1 : 0));              // 파랑은 같은 밝기여도 어둡게 보여서 한 단계 더 밝게
    var C = (1 - Math.abs(2 * l - 1)) * s, x = C * (1 - Math.abs((h / 60) % 2 - 1)), m = l - C / 2;
    var q = h < 60 ? [C, x, 0] : h < 120 ? [x, C, 0] : h < 180 ? [0, C, x] : h < 240 ? [0, x, C] : h < 300 ? [x, 0, C] : [C, 0, x];
    return [Math.round((q[0] + m) * 255), Math.round((q[1] + m) * 255), Math.round((q[2] + m) * 255)];
  }
  function darkBar(col) {                                               // 다크 모드: 막대 색도 한 단계 밝게 (같은 색 계열)
    var BV = window.__barV != null ? window.__barV : 0.58;
    if (BV && window.CardTheme && CardTheme.isDark && CardTheme.isDark() && /^#[0-9a-f]{6}$/i.test(col)) {
      var v = vivid(parseInt(col.substr(1, 2), 16), parseInt(col.substr(3, 2), 16), parseInt(col.substr(5, 2), 16), BV);
      return '#' + v.map(function (z) { return ('0' + z.toString(16)).slice(-2); }).join('');
    }
    var L = window.__barL != null ? window.__barL : 0;
    if (!L || !(window.CardTheme && CardTheme.isDark && CardTheme.isDark()) || !/^#[0-9a-f]{6}$/i.test(col)) return col;
    var h = function (i) { var v = parseInt(col.substr(i, 2), 16); return ('0' + Math.round(v + (255 - v) * L).toString(16)).slice(-2); };
    return '#' + h(1) + h(3) + h(5);
  }
  function rib(X, xa, ya0, ya1, xb, yb0, yb1, col) {
    var m = (xa + xb) / 2;
    X.fillStyle = darkRib(col); X.beginPath(); X.moveTo(xa, ya0); X.bezierCurveTo(m, ya0, m, yb0, xb, yb0); X.lineTo(xb, yb1); X.bezierCurveTo(m, yb1, m, ya1, xa, ya1); X.closePath(); X.fill();
    if (window.__sankeyDbg) window.__sankeyDbg.ribs.push([xa, ya0, ya1, xb, yb0, yb1]);
    var rr = { rib: 1, xa: xa, xb: xb, ya0: ya0, ya1: ya1, yb0: yb0, yb1: yb1 };
    if (Math.max(Math.abs(ya1 - ya0), Math.abs(yb1 - yb0)) > 0.4) { RB.push(rr); if (REC) REC.push(rr); }
  }
  /* 이름표 자리 고르기 — 후보 자리를 차례로 재 보고, 리본·막대·다른 글자·데드존에 닿지 않는 첫 자리에 그린다.
     lines: [글, 굵기, 크기, 색, 기준점에서 y 차이]  cands: [x, y, 정렬] */
  function boxOf(X, lines, c) {
    var bx = null;
    lines.forEach(function (l) {
      X.font = font(l[1], l[2]); X.textAlign = c[2] || 'center';
      var mm = X.measureText(l[0]), x = c[0], y = c[1] + l[4];
      var b0 = [x - mm.actualBoundingBoxLeft, y - mm.actualBoundingBoxAscent, x + mm.actualBoundingBoxRight, y + mm.actualBoundingBoxDescent];
      bx = bx ? [Math.min(bx[0], b0[0]), Math.min(bx[1], b0[1]), Math.max(bx[2], b0[2]), Math.max(bx[3], b0[3])] : b0;
    });
    return { x0: bx[0], y0: bx[1], x1: bx[2], y1: bx[3] };
  }
  function clash(a, all) {                                            // 0 = 깨끗. all 이면 몇 군데 닿는지 센다 (가장 덜 나쁜 자리 고르기용)
    var n = 0, k = REC ? 0 : 2;     // 실제 그릴 때는 2px 여유 — 시험 그리기와 글자 폭이 1px 다르게 재지는 일이 있어, 시험에서 고른 자리가 그대로 뽑히게
    if (a.x0 < L - 4 - k || a.x1 > R + 4 + k || a.y0 < TOP + 34 - k || a.y1 > BOT + 22 + k) { if (!all) return 1; n += 5; }   // 위쪽은 범례 줄보다 아래
    var ov = function (c, p) { return Math.min(a.x1, c.x1) - Math.max(a.x0, c.x0) > -p && Math.min(a.y1, c.y1) - Math.max(a.y0, c.y0) > -p; };
    for (var i = 0; i < BB.length; i++) if (ov(BB[i], 3 - k)) { if (!all) return 1; n += 3; }
    for (i = 0; i < TB.length; i++) if (ov(TB[i], 6 - k)) { if (!all) return 1; n += 3; }
    for (i = 0; i < RB.length; i++) if (ribHit(RB[i], a, 3 - k)) { if (!all) return 1; n += 1; }
    return n;
  }
  // 막대 이름표: 후보를 '자기 막대에서 가까운 순서'로 — 앞 후보들이 다 막히면 멀리 떠 있던 것 (동원F&B 영업비용, 2026-12)
  function gap(b, r) { var dx = Math.max(r[0] - b.x1, b.x0 - r[2], 0), dy = Math.max(r[1] - b.y1, b.y0 - r[3], 0); return Math.sqrt(dx * dx + dy * dy); }
  function near(X, lines, cands, bar) {
    return cands.map(function (c, i) { return [gap(boxOf(X, lines, c), bar) + i * 0.01, c]; })
      .sort(function (p, q) { return p[0] - q[0]; }).map(function (p) { return p[1]; });
  }
  function group(X, lines, cands, bar, tag) {
    if (bar) cands = near(X, lines, cands, bar);
    var pick = cands[0];
    var found = false;
    for (var i = 0; i < cands.length; i++) if (!clash(boxOf(X, lines, cands[i]))) { pick = cands[i]; found = true; break; }
    if (!found && WIDE) {                                                // (가장 작은 글자로도 안 될 때만) 첫 자리 둘레를 가까운 순서로 넓게 훑는다
      var ring = [];
      for (var dx = -90; dx <= 90; dx += 10) for (var dy = -110; dy <= 60; dy += 10) ring.push([dx, dy, dx * dx + dy * dy * 1.5]);
      ring.sort(function (p, q) { return p[2] - q[2]; });
      for (i = 0; i < ring.length; i++) { var c = [cands[0][0] + ring[i][0], cands[0][1] + ring[i][1], cands[0][2]]; if (!clash(boxOf(X, lines, c))) { pick = c; found = true; break; } }
    }
    if (!found) {                                                        // 어디도 깨끗하지 않으면 가장 덜 닿는 후보
      var bs = 1e9;
      for (i = 0; i < cands.length; i++) { var sc = clash(boxOf(X, lines, cands[i]), 1) + i * 0.001; if (sc < bs) { bs = sc; pick = cands[i]; } }
    }
    if (bar && tag) { var gd = gap(boxOf(X, lines, pick), bar); if (gd > 40) (window.__farLab = window.__farLab || []).push(tag + ' ' + Math.round(gd)); }
    GID++;
    lines.forEach(function (l) { txt(X, l[0], pick[0], pick[1] + l[4], l[1], l[2], l[3], pick[2] || 'center'); });
    return pick;
  }
  // 막대 위 이름표 후보: 제자리 → 오른쪽·왼쪽으로 조금씩 → 위로 조금씩 (기둥 사이 범위 안)
  function aboveCands(x, y, w, xl, xr) {
    // 막대 바로 위에서만 고른다 — 이름표가 늘 자기 막대 위를 덮고 있어야 어느 막대 이름인지 헷갈리지 않는다 (WIDE 일 때만 더 멀리)
    var out = [], dys = WIDE ? [0, -10, -20, -32, -46, -62, -80, -100, -124] : [0, -10, -20, -32, -46, -62, -80, -100], dxs = WIDE ? [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9, 1.2, -1.2] : [0, 0.3, -0.3, 0.6, -0.6, 0.85, -0.85];
    dys.forEach(function (dy) { dxs.forEach(function (k) { out.push([x + k * w, y + dy, 'center']); }); });   // 겹침 여부는 clash 가 다 본다
    return out;
  }
  // 글자 상자가 리본(굽은 띠)과 겹치는지 — 띠의 위·아래 곡선은 같은 x(t)를 쓰므로 t 를 촘촘히 훑는다
  function ribHit(r, a, p) {
    for (var i = 0; i <= 48; i++) {
      var t = i / 48, u = 1 - t, bx = u * u * u * r.xa + 3 * u * u * t * ((r.xa + r.xb) / 2) + 3 * u * t * t * ((r.xa + r.xb) / 2) + t * t * t * r.xb;
      if (bx < a.x0 - p || bx > a.x1 + p) continue;
      var e = u * u * u + 3 * u * u * t, f = 3 * u * t * t + t * t * t;           // 위·아래 곡선의 y 가중치
      var y0 = e * r.ya0 + f * r.yb0, y1 = e * r.ya1 + f * r.yb1;
      if (Math.min(y1, a.y1 + p) - Math.max(y0, a.y0 - p) > 0) return true;
    }
    return false;
  }
  function bar(X, x, y, w, h, col, v) { BB.push({ x0: x, x1: x + w, y0: y, y1: y + h }); if (REC) REC.push({ bar: 1, x0: x, x1: x + w, y0: y, y1: y + h }); X.fillStyle = darkBar(col); X.fillRect(x, y, w, h); if (window.__sankeyDbg) window.__sankeyDbg.bars.push([x, y, w, h, v == null ? null : v]); }
  function logoAt(X, im, x, y, r) { if (!im) return; X.save(); X.beginPath(); X.arc(x, y, r, 0, 7); X.clip(); X.fillStyle = '#fff'; X.fillRect(x - r, y - r, 2 * r, 2 * r); X.drawImage(im, x - r, y - r, 2 * r, 2 * r); X.restore(); }
  function txt(X, s, x, y, w, px, col, align, maxW) {
    X.font = font(w, px); if (maxW) while (px > 14 && X.measureText(s).width > maxW) { px -= 1; X.font = font(w, px); }
    X.fillStyle = col; X.textAlign = align || 'left';
    var m0 = X.measureText(s); TB.push({ x0: x - m0.actualBoundingBoxLeft, x1: x + m0.actualBoundingBoxRight, y0: y - m0.actualBoundingBoxAscent, y1: y + m0.actualBoundingBoxDescent });
    if (REC) { var mm = m0; REC.push({ g: GID, t: s, x0: x - mm.actualBoundingBoxLeft, x1: x + mm.actualBoundingBoxRight, y0: y - mm.actualBoundingBoxAscent, y1: y + mm.actualBoundingBoxDescent }); return px; }
    X.fillText(s, x, y); return px;
  }
  /* 영업손실인 회사 — 영업비용이 매출총이익보다 크다. 모자란 만큼(영업손실)을 위에서 들여와 영업비용을 채운다 */
  /* 매출 종류 이름표 — 막대 옆에. 많아서 아래로 밀리면 간격·글자를 줄이고, 바닥을 넘지 않게 위로 되민다 */
  /* 매출 구분 → 총 매출 리본. 부문 합이 총매출보다 크면(부문끼리 사고판 내부 거래) 줄여 그리지 않고,
     넘치는 만큼을 총 매출 막대 밑 회색 '내부거래 제거' 막대로 흘려 보낸다 — 막대 높이 = 금액 그대로 */
  function segFlow(X, segs, s, g, x0, x1, nw, ys, gapS, rev, elim) {
    var tS = segs.reduce(function (a, x) { return a + x.v; }, 0), E = elim ? Math.max(0, tS - rev) : 0, kS = E > 0 ? 1 : rev / tS;
    var cur = g.yR, cum = 0, sy = g.yR + g.hR + 22, sc = sy;
    segs.forEach(function (sg) {
      var h = sg.v * s * kS, p1 = Math.max(0, Math.min(h, g.hR - cum)), p2 = h - p1; sg.y = ys; sg.h = h;
      if (p1 > 0) rib(X, x0 + nw, ys, ys + p1, x1, cur, cur + p1, BLS);
      if (p2 > 0.01) { rib(X, x0 + nw, ys + p1, ys + h, x1, sc, sc + p2, 'rgba(150,155,165,0.32)'); sc += p2; }
      cum += h; cur += p1; ys += h + gapS;
    });
    return E > 0 ? { y: sy, h: E * s, v: E } : null;
  }
  function elimDraw(X, el, x1, nw, m, FS) {
    if (!el) return;
    bar(X, x1, el.y, nw, Math.max(2, el.h), '#9aa0a8', el.v);
    var cx = x1 + nw / 2, by = el.y + Math.max(2, el.h) + 22 * FS;
    var lnI = [['내부거래 제거', 700, Math.round(17 * FS), SOFT, 0], ['−' + m(el.v), 900, Math.round(22 * FS), SOFT, 26 * FS]], cI = [];
    [0, 14, 28, 44].forEach(function (dy) { cI.push([cx, by + dy, 'center']); cI.push([x1 - 8, by - 10 + dy, 'right']); cI.push([cx - 30, by + dy, 'center']); });
    group(X, lnI, cI);
  }
  // 한 줄에 안 들어가는 이름을 두 줄로 — '…용 | 세라믹STF', 띄어쓰기, 한글↔영문 경계 순으로 가운데에 가까운 자리
  function split2(X, s, px, mw) {
    X.font = font(700, px); if (X.measureText(s).width <= mw || s.length < 6) return [s];
    var best = null;
    for (var i = 2; i < s.length - 1; i++) {
      var a = s.slice(0, i), b = s.slice(i), sc = Math.abs(a.length - b.length);
      if (s[i - 1] === ',') sc -= 9;                                                  // 쉼표 뒤가 가장 좋다 ('screenprinter, / ballplacer등')
      else if (s[i - 1] === '용' || s[i - 1] === ' ' || s[i - 1] === '·') sc -= 6;
      else if (/[A-Za-z]/.test(s[i - 1]) && /[A-Za-z]/.test(s[i])) sc += 20;          // 영어 낱말 가운데는 자르지 않는다
      else if (/[가-힣]/.test(s[i - 1]) !== /[가-힣]/.test(s[i])) sc -= 3;
      if (!best || sc < best[0]) best = [sc, a.trim(), b.trim()];
    }
    return [best[1], best[2]];
  }
  function segLabels(X, segs, x0, top, bot, m, FS) {
    FS = FS || 1;
    var two = segs.some(function (sg) { return split2(X, sg.n, Math.round(21 * FS), x0 - L - 12).length > 1; });   // 두 줄 이름이 있으면 칸을 그만큼 높게
    var U = two ? 84 : 60, n = segs.length, H0 = U * FS, step = Math.min(H0, (bot - top) / n), k = step / U, ys = [];
    segs.forEach(function (sg, i) { ys[i] = Math.max(sg.y + sg.h / 2 - 12 * k, i ? ys[i - 1] + step : top + 18 + (two ? 24 * k : 0)); });
    for (var i = n - 1; i >= 0; i--) {                                  // 바닥 넘으면 위로
      var lim = (i === n - 1 ? bot - 32 * k : ys[i + 1] - step);
      if (ys[i] > lim) ys[i] = lim;
    }
    segs.forEach(function (sg, i) {
      GID++; var kk = Math.min(FS, Math.max(0.62, k * 0.94));                  // 줄 간격(step)보다 글자가 크면 겹친다 — 간격에 맞춰 줄인다
      var px = Math.round(21 * kk), mw = x0 - L - 12, ln = split2(X, sg.n, px, mw);
      if (ln.length > 1) {                                                      // 긴 이름은 두 줄로 (줄이기보다 읽히게) — 첫 줄을 위로 올려 금액 자리는 그대로
        txt(X, ln[0], x0 - 10, ys[i] - 24 * kk, 700, px, BL, 'right', mw);
        txt(X, ln[1], x0 - 10, ys[i], 700, px, BL, 'right', mw);
      } else txt(X, sg.n, x0 - 10, ys[i], 700, px, BL, 'right', mw);
      txt(X, m(sg.v), x0 - 10, ys[i] + 31 * kk, 900, Math.round(26 * kk), BL, 'right', mw);
    });
  }
  function LMODE() { return window.__lossMode || 'B'; }   // 적자 모양: 'B' 나안(영업비용 막대 안에 못 채운 부분을 빗금) — 기본 / 'A' 가안(모자란 돈 막대)
  function sankeyLoss(X, o) {
    if (LMODE() && (o.cogs || 0) > o.rev) {                         // 매출원가가 매출보다 크면: 원가+영업비용을 한 기둥(총비용)으로 — 매출이 위를 채우고 나머지가 영업손실
      var sga0 = o.rev - o.cogs - o.op, it0 = (o.items || []).filter(function (x) { return x.v > 0; });
      o = Object.assign({}, o, { cogs: 0, __total: 1, items: [{ n: '매출원가', v: o.cogs }].concat(it0.length ? it0 : [{ n: '판매·관리비', v: sga0 }]) });
    }
    var m = o.money, rev = o.rev, cogs = Math.max(0, o.cogs || 0), gross = rev - cogs, op = o.op, L0 = -op, opex = gross - op, ni = o.ni, OPXN = o.__total ? '총비용' : '영업비용';
    var segs = (o.segs || []).filter(function (x) { return x.v > rev * 0.002; }), items = (o.items || []).filter(function (x) { return x.v > opex * 0.004; });
    var hasSeg = segs.length >= 2, hasG = cogs > rev * 0.005 && gross > 0, hasItems = items.length >= 2, DK = '#8E2430', DKS = 'rgba(142,36,48,0.30)';
    var lx = L, ly = TOP + 2;
    [['매출', BL], ['이익', GN], ['비용·손실', RD]].forEach(function (k) { X.fillStyle = k[1]; X.fillRect(lx, ly - 4, 30, 6); X.fillStyle = SOFT; X.font = font(700, 20); X.textAlign = 'left'; X.fillText(k[0], lx + 38, ly + 4); lx += k[0].length > 2 ? 134 : 104; });
    if (o.fxNote) { X.fillStyle = SOFT; X.font = font(700, 20); X.textAlign = 'right'; X.fillText(o.fxNote, R, ly + 4); }
    var FS = o.__FS || 1.18;
    function tw(s, w, px) { X.font = font(w, px); return X.measureText(s).width; }
    var segW = hasSeg ? Math.min(230, Math.max.apply(null, segs.map(function (sg) { return Math.max(tw(sg.n, 700, 21 * FS), tw(m(sg.v), 900, 26 * FS)); }))) : 0;
    var rightW = Math.min(210, Math.max(96, Math.max.apply(null, (hasItems ? items : [{ n: '영업비용', v: opex }]).map(function (it) { return Math.max(tw(it.n, 700, 19 * FS), tw(m(it.v), 900, 26 * FS)); }))));
    var nw = 20, x0 = hasSeg ? L + segW + 14 : L, x1 = hasSeg ? x0 + 150 : L + Math.max(40, tw(m(rev), 900, 30 * FS) / 2 + 4), x4 = R - rightW - nw - 12, x2 = x1 + (x4 - x1) * 0.36, x3 = x1 + (x4 - x1) * 0.68;
    var top = TOP + 100, bot = BOT - 8, LH = Math.max(62, 54 * FS);
    // 위 이름표(총 매출 · 영업손실 · 영업비용)가 옆끼리 겹칠 만큼 기둥이 가까우면, 겹치는 수만큼 맨 위 자리를 더 비운다
    var HHl = 13 + 56 * FS + (window.__flowMargin ? 26 * FS : 0), lwl = function (nm, v) { return Math.max(tw(nm, 800, Math.round(22 * FS)), tw(v, 900, Math.round(30 * FS)), window.__flowMargin ? tw('이익률 -00%', 700, Math.round(17 * FS)) : 0) / 2 + 6; };
    var wRl = lwl('총 매출', m(rev)), wLl = lwl('영업손실', m(Math.abs(op))), wEl = lwl('영업비용', m(opex)), lev = 1 + (x2 - x1 < wRl + wLl ? 1 : 0) + (x3 - x2 < wLl + wEl ? 1 : 0);
    var LB = LMODE() === 'B';                                        // 나안: 모자란 돈 막대 없이 영업비용 막대 안에 '못 채운 부분'을 빗금으로
    var LDOWN = LB || (window.__flowDir || 'down') === 'down';
    function place(s) {
      var g = { s: s, hR: rev * s, hG: Math.max(0, gross) * s, hC: cogs * s, hL: L0 * s, hE: opex * s };
      if (LDOWN) {                                                                             // 내려가는 배치: 총 매출 맨 위 → 매출총이익·영업비용 한 칸씩 아래, 영업손실은 매출총이익 밑에서 영업비용 아래쪽을 채운다
        g.yR = Math.max(top + 40, TOP + 30 + HHl * (hasG && x2 - x1 < wRl + lwl('매출총이익', m(gross)) ? 2 : 1)); g.yG = g.yR + (hasG ? 30 : 0); g.yE = g.yG + 40;   // 이름표가 옆으로 겹치면 한 줄 더 비운다
        g.yL = hasG && LMODE() === 'A' ? g.yG + g.hG + 14 : g.yG + g.hG + HHl + 10;   // 가안(상장사): 영업손실 막대를 매출총이익 바로 밑에 붙여 둘이 함께 영업비용으로
        g.yC = LB ? g.yG + g.hG + 50 : g.yL + g.hL + 50;
      } else {
        g.yL = Math.max(top + 40, TOP + 30 + HHl * lev);                                          // 영업손실(모자란 돈) — 맨 위
        g.yG = g.yL + g.hL + 50; g.yR = g.yG; g.yC = g.yG + g.hG + 50; g.yE = g.yL;
      }
      var y = g.yE; g.right = [];
      if (hasItems) {
        var sum = items.reduce(function (a, x) { return a + Math.max(x.v * s, LH); }, 0), slot = Math.min(40, Math.max(8, (bot - y - sum) / items.length));
        items.forEach(function (it) { var h = it.v * s; g.right.push({ n: it.n, v: it.v, y: y + Math.max(0, (LH - h) / 2), h: h }); y += Math.max(h, LH) + slot; });
      }
      g.low = Math.max(g.yR + g.hR, hasG ? g.yC + g.hC + 60 : 0, g.yE + g.hE + 60, y - 10);
      return g;
    }
    var sc = (bot - top) * 0.6 / Math.max(rev, L0 + gross), g = place(sc);
    for (var k = 0; k < 16 && g.low > bot; k++) { sc *= 0.92; g = place(sc); }
    for (k = 0; k < 12 && g.low < bot - 60; k++) { var g2 = place(sc * 1.06); if (g2.low > bot) break; sc *= 1.06; g = g2; }
    var s = g.s;
    if (hasSeg) {
      var nS = segs.length, gapS = Math.max(Math.min(30, (bot - top - g.hR) / (nS + 1)), Math.min((66 * nS - g.hR) / Math.max(1, nS - 1), (bot - top - g.hR) / Math.max(1, nS - 1))), tot = g.hR * (o.segElim ? Math.max(1, segs.reduce(function (a, x) { return a + x.v; }, 0) / rev) : 1) + gapS * (nS - 1), ys = Math.min(Math.max(top, g.yR + g.hR / 2 - tot / 2), bot - tot), cur = g.yR;   // 이름표가 막대 옆에 들어갈 만큼 막대 사이를 띄운다
      var EL = segFlow(X, segs, s, g, x0, x1, nw, ys, gapS, rev, o.segElim);
    }
    if (hasG) { rib(X, x1 + nw, g.yR, g.yR + g.hG, x2, g.yG, g.yG + g.hG, GNS); rib(X, x1 + nw, g.yR + g.hG, g.yR + g.hR, x2, g.yC, g.yC + g.hC, RDS); }
    var gx = hasG ? x2 : x1;
    if (LDOWN) {
      if (g.hG > 0) rib(X, gx + nw, g.yG, g.yG + g.hG, x3, g.yE, g.yE + g.hG, hasG ? GNS : BLS);          // 매출총이익(원가 없으면 매출) → 영업비용 위쪽
      if (!LB) rib(X, x2 + nw, g.yL, g.yL + g.hL, x3, g.yE + g.hG, g.yE + g.hE, DKS);                    // 영업손실 → 영업비용 아래쪽
    } else {
      rib(X, x2 + nw, g.yL, g.yL + g.hL, x3, g.yE, g.yE + g.hL, DKS);                         // 영업손실 → 영업비용 위쪽
      if (g.hG > 0) rib(X, gx + nw, g.yG, g.yG + g.hG, x3, g.yE + g.hL, g.yE + g.hE, hasG ? GNS : BLS);   // 매출총이익(원가 없으면 매출) → 영업비용 아래쪽
    }
    var need = g.right.reduce(function (a, r) { return a + r.h; }, 0), kE = need > 0 ? g.hE / need : 1, ce = g.yE;
    g.right.forEach(function (r) { var h = r.h * kE; rib(X, x3 + nw, ce, ce + h, x4, r.y, r.y + r.h, RDS); ce += h; });
    if (hasSeg) segs.forEach(function (sg) { bar(X, x0, sg.y, nw, Math.max(2, sg.h), BL, sg.v); });
    bar(X, x1, g.yR, nw, g.hR, BL, rev);
    if (hasSeg) elimDraw(X, EL, x1, nw, m, FS);
    if (hasG) { bar(X, x2, g.yG, nw, Math.max(2, g.hG), GN, gross); bar(X, x2, g.yC, nw, Math.max(2, g.hC), RD, cogs); }
    if (!LB) bar(X, x2, g.yL, nw, Math.max(2, g.hL), DK, -op);
    bar(X, x3, g.yE, nw, Math.max(2, g.hE), RD, opex);
    if (LB && !o.__dry && g.hL > 0) {                                             // 영업비용 중 매출로 못 채운 부분 = 영업손실 (빗금)
      var hh0 = Math.max(8, g.hL), hy0 = Math.min(g.yE + g.hG, g.yE + Math.max(2, g.hE) - hh0);   // 얇아도 보이게 최소 8px
      X.save(); X.beginPath(); X.rect(x3, hy0, nw, hh0); X.clip(); X.fillStyle = darkBar(DK); X.fillRect(x3, hy0, nw, hh0);
      X.strokeStyle = 'rgba(255,255,255,0.55)'; X.lineWidth = 3;
      for (var hy = hy0 - nw; hy < hy0 + hh0 + nw; hy += 11) { X.beginPath(); X.moveTo(x3, hy + nw); X.lineTo(x3 + nw, hy); X.stroke(); }
      X.restore();
    }
    g.right.forEach(function (r) { bar(X, x4, r.y, nw, Math.max(2, r.h), RD, r.v); });
    X.textBaseline = 'alphabetic';
    if (hasSeg) segLabels(X, segs, x0, top, bot, m, FS);
    var MG = !!window.__flowMargin, pc = function (v) { var p = v / rev * 100; return (Math.abs(p) < 1 && p !== 0 ? p.toFixed(1) : Math.round(p)) + '%'; };
    var lboxes = [];
    function above(x, y, name, val, col, sub, more, small) {           // small: 법인세·연구개발비와 같은 크기 (영업비용)
      GID++;
      var nP = small ? 19 : 22, vP = small ? 26 : 30, nW = small ? 700 : 800, gap = small ? 28 : 36;
      var w = Math.max(tw(name, nW, Math.round(nP * FS)), tw(val, 900, Math.round(vP * FS)), sub ? tw(sub, 700, Math.round(17 * FS)) : 0) / 2 + 6, hh = 13 + (gap + 20) * FS + (sub ? 26 * FS : 0);
      var x00 = x, y00 = y, hitAt = function (xx) { return lboxes.some(function (bx) { return xx - w < bx[1] && xx + w > bx[0] && y - hh < bx[3] && y > bx[2]; }); };
      if (hitAt(x)) {                                                   // 옆 이름표와 겹치면 먼저 옆으로 조금 비킨다 — 위로 멀리 올리면 어느 막대 이름인지 헷갈린다
        var xs = [];
        lboxes.forEach(function (bx) { xs.push(bx[1] + w + 4, bx[0] - w - 4); });
        xs = xs.filter(function (xx) { return xx - w >= L && xx + w <= R && Math.abs(xx - x00) <= w * 2.6 && !hitAt(xx); }).sort(function (a, b) { return Math.abs(a - x00) - Math.abs(b - x00); });
        if (xs.length) x = xs[0];
        else { lboxes.forEach(function (bx) { if (x - w < bx[1] && x + w > bx[0] && y - hh < bx[3] && y > bx[2]) y = bx[2] - 4; }); if (y00 - y > 40) (window.__flowLift = window.__flowLift || []).push(name); }
      }
      GID--;
      var d0 = sub ? 26 * FS : 0, ln = (sub ? [[sub, 700, Math.round(17 * FS), SOFT, -12]] : []).concat([[val, 900, Math.round(vP * FS), col, -13 - d0], [name, nW, Math.round(nP * FS), col, -13 - gap * FS - d0]]);
      var cs = aboveCands(x, y, w).concat(x !== x00 ? aboveCands(x00, y00, w) : []);
      if (more) cs = cs.slice(0, 30).concat(more(ln, d0)).concat(cs.slice(30));
      var pk = group(X, ln, cs);
      if (!REC && y00 - pk[1] > 70) (window.__flowLift = window.__flowLift || []).push(name);
      if (REC && y00 - pk[1] > 70) REC.push({ far: 1, t: name });   // 막대에서 멀리 떴다 — 글자 크기 고를 때 감점
      lboxes.push([pk[0] - w, pk[0] + w, pk[1] - hh, pk[1]]);
    }
    above(x1 + nw / 2, g.yR, '총 매출', m(rev), BL);
    if (LB) {                                                               // 나안: 빗금 옆에 영업손실 → 그 밑에 순손실
      var lnB = [['영업손실', 800, Math.round(22 * FS), DK, -36 * FS], [m(Math.abs(op)), 900, Math.round(30 * FS), DK, 0]];
      var txB = o.tax || 0, exB = ni != null ? ni + txB - op : 0;            // 영업외 손익 = 순이익 + 법인세 − 영업이익 (공시 숫자끼리 더하고 뺀 값)
      if (ni != null && ni >= 0 && exB > 0) {                                  // 영업손실인데 순이익: 무엇으로 메웠는지 한 줄씩
        lnB.push(['영업외이익 +' + m(exB), 800, Math.round(20 * FS), GN, 36 * FS]);
        var dyB = 64;
        if (Math.abs(txB) >= rev * 0.002) { lnB.push([(txB > 0 ? '법인세 −' : '법인세 환급 +') + m(Math.abs(txB)), 700, Math.round(18 * FS), txB > 0 ? RD : GN, dyB * FS]); dyB += 28; }
        lnB.push(['= 순이익 ' + m(ni), 900, Math.round(22 * FS), GN, (dyB + 4) * FS]);
      } else if (ni != null) lnB.push([(ni >= 0 ? '순이익 ' : '순손실 ') + m(Math.abs(ni)), 800, Math.round(20 * FS), ni >= 0 ? GN : DK, 36 * FS]);
      var cB = [], yH = g.yE + g.hG, hL1 = Math.max(8, g.hL), sideL = function (k) { return [x3 - 12, yH + hL1 * k + 18 * FS, 'right']; }, sideR = function (k) { return [x3 + nw + 12, yH + hL1 * k + 18 * FS, 'left']; };
      var ks = [0.5, 0.35, 0.65, 0.2, 0.8, 0, 1];
      if (!hasItems) ks.forEach(function (k) { cB.push(sideR(k)); });   // 오른쪽(세부 항목 자리)이 비었으면 빗금 오른쪽 먼저 — 왼쪽 매출원가 이름표와 헷갈리지 않게
      ks.forEach(function (k) { cB.push(sideL(k)); });
      if (hasItems) ks.forEach(function (k) { cB.push(sideR(k)); });
      [0, 30, 60, 90].forEach(function (dy) { cB.push([x3 + nw / 2, yH + hL1 + 50 * FS + dy, 'center']); cB.push([x3 - 12, yH + hL1 + 50 * FS + dy, 'right']); cB.push([x3 + nw + 12, yH + hL1 + 40 * FS + dy, 'left']); });
      group(X, lnB, cB);
    } else if (LMODE() === 'A') {                                  // 가안: 영업손실 막대 옆에 영업손실 → 그 밑에 순손실 (한 덩어리)
      var lnA = [['영업손실', 800, Math.round(22 * FS), DK, -36 * FS], [m(Math.abs(op)), 900, Math.round(30 * FS), DK, 0], ['매출로 못 채운 비용', 700, Math.round(17 * FS), SOFT, 26 * FS]];
      if (ni != null) lnA.push([(ni >= 0 ? '순이익 ' : '순손실 ') + m(Math.abs(ni)), 800, Math.round(22 * FS), ni >= 0 ? GN : DK, 66 * FS]);
      var cA = [], hLA = Math.max(2, g.hL);
      [0.3, 0.15, 0.5, 0, 0.7].forEach(function (k) { cA.push([x2 - 10, g.yL + hLA * k + 36 * FS, 'right']); cA.push([x2 + nw + 10, g.yL + hLA * k + 36 * FS, 'left']); });
      [0, 30, 60].forEach(function (dy) { cA.push([x2 + nw / 2, g.yL + hLA + 50 * FS + dy, 'center']); cA.push([x2 - 10, g.yL + hLA + 50 * FS + dy, 'right']); });
      group(X, lnA, cA);
    } else
    above(x2 + nw / 2, g.yL, '영업손실', m(Math.abs(op)), DK, (LMODE() ? '매출로 못 채운 비용' : '') + (MG ? (LMODE() ? ' · ' : '') + '이익률 ' + pc(op) : ''), function (ln, d0) {   // 영업손실 막대 왼쪽·아래 자리도 본다 (막대 위는 리본이 지나가는 일이 많다)
      var out = [], hL = Math.max(2, g.hL), top0 = 13 + 36 * FS + d0 + 22 * FS;
      if (LMODE() === 'A') [0.5, 0.3, 0.7].forEach(function (k) { out.unshift([x2 + nw + 10, g.yL + hL * k + top0 / 2 - 8, 'left']); });   // 가안: 막대 오른쪽(영업비용 쪽) 먼저
      [0.5, 0.3, 0.7, 0.15, 0.85].forEach(function (k) { out.push([x2 - 10, g.yL + hL * k + top0 / 2 - 8, 'right']); });
      [0, 20, 40].forEach(function (dy) { out.push([x2 + nw / 2, g.yL + hL + top0 + 10 + dy, 'center']); });
      [0, 16, 32, 52, 76].forEach(function (dy) { out.push([x2 + nw + 10, g.yL + hL + top0 / 2 + dy, 'left']); out.push([x2 - 10, g.yL + hL + top0 / 2 + dy, 'right']); });   // 막대 오른쪽·왼쪽 아래
      return out;
    });
    if (hasG && LDOWN) {                                                     // 내려가는 배치: 매출총이익 이름표는 막대 위, 매출원가는 막대 오른쪽
      above(x2 + nw / 2, g.yG, '매출총이익', m(gross), GN, MG ? '이익률 ' + pc(gross) : '');
      var lnC2 = [['매출원가', 700, Math.round(19 * FS), RD, 0], [m(cogs), 900, Math.round(26 * FS), RD, 28 * FS]], cC2 = [], cy2 = g.yC + Math.min(g.hC, 220) / 2;
      [0, 20, 40, -20, 64, 90].forEach(function (dy) { cC2.push([x2 + nw + 12, cy2 + dy, 'left']); });
      [0, 30].forEach(function (dy) { cC2.push([x2 - 10, cy2 + dy, 'right']); cC2.push([x2 + nw / 2, g.yC + Math.max(2, g.hC) + 30 * FS + dy, 'center']); });
      group(X, lnC2, cC2);
    } else if (hasG) {
      var gw = Math.max(tw('매출총이익', 800, Math.round(22 * FS)), tw(m(gross), 900, Math.round(28 * FS))), gl = gw > x3 - (x2 + nw + 12) - 8 && x2 - 10 - gw > x1 + nw + 8;   // 영업비용 막대까지 자리가 없으면 막대 왼쪽에
      var gxx = gl ? x2 - 10 : x2 + nw + 12, gal = gl ? 'right' : 'left';
      GID++; txt(X, '매출총이익', gxx, g.yG + Math.min(g.hG, 120) / 2 + 4, 800, Math.round(22 * FS), GN, gal); txt(X, m(gross), gxx, g.yG + Math.min(g.hG, 120) / 2 + 4 + 32 * FS, 900, Math.round(28 * FS), GN, gal);
      if (MG) txt(X, '이익률 ' + pc(gross), gxx, g.yG + Math.min(g.hG, 120) / 2 + 4 + 56 * FS, 700, Math.round(17 * FS), SOFT, gal);
      var cyl = g.yC + Math.min(g.hC, 220) / 2;
      if (!gl) cyl = Math.max(cyl, g.yG + Math.min(g.hG, 120) / 2 + 4 + (MG ? 56 : 32) * FS + 10 + 24 * FS);   // 매출총이익 이름표 밑으로
      GID++; txt(X, '매출원가', x2 + nw + 12, cyl, 700, Math.round(19 * FS), RD, 'left'); txt(X, m(cogs), x2 + nw + 12, cyl + 28 * FS, 900, Math.round(26 * FS), RD, 'left');
    }
    above(x3 + nw / 2, g.yE, OPXN, m(opex), RD, '', null, 1);
    var rx = x4 + nw + 10, mw = R - rx, lastR = -1e9;
    // 오른쪽 이름표 — 위에서부터 쌓고, 바닥(데드존)을 넘으면 아래에서부터 다시 밀어 올린다
    var ys = g.right.map(function (r) { var y0 = Math.max(r.y + r.h / 2 - 27 * FS, lastR + 4); lastR = y0 + 54 * FS; return y0; });
    for (var k = ys.length - 1, lim = BOT + 6 - 54 * FS; k >= 0; k--) { if (ys[k] > lim) ys[k] = lim; lim = ys[k] - 4 - 54 * FS; }
    lastR = ys.length ? ys[ys.length - 1] + 54 * FS : lastR;
    g.right.forEach(function (r, k) { GID++; var y0 = ys[k]; txt(X, r.n, rx, y0 + 18.6 * FS, 700, Math.round(19 * FS), RD, 'left', mw); txt(X, m(r.v), rx, y0 + 46.6 * FS, 900, Math.round(26 * FS), RD, 'left', mw); });
    if (false) { GID++; txt(X, '영업비용', x3 + nw + 12, g.yE + Math.min(g.hE, 200) / 2, 800, Math.round(23 * FS), RD, 'left'); }
    // 순이익(손실)은 숫자로만 — 영업이익이 없어 흐름으로 이어 그릴 곳이 없다
    // 순이익(손실) 글 — 오른쪽 막대들 아래에 자리가 있으면 거기, 없으면 막대 왼쪽에
    var rb = Math.max.apply(null, g.right.map(function (r) { return r.y + Math.max(2, r.h); }).concat([lastR, g.low])), nx = R, ny = rb + 34 * FS;
    if (ny > BOT + 12) { nx = x4 - 12; ny = Math.max(g.low + 20, bot - 40); ny = Math.min(bot - 4, ny); }
    if (ni != null && !LMODE()) {                                             // 리본·다른 글자를 피해 자리 고르기
      var lnN = [[m(Math.abs(ni)), 900, Math.round(30 * FS), ni >= 0 ? GN : DK, 0], [ni >= 0 ? '순이익' : '순손실', 800, Math.round(22 * FS), ni >= 0 ? GN : DK, -36 * FS]].concat(MG ? [['이익률 ' + pc(ni), 700, Math.round(17 * FS), SOFT, 26 * FS]] : []), cN = [];   // 영업이익과 같은 크기
      if (LMODE() === 'A') { var hL0 = Math.max(2, g.hL); [0, 16, 32].forEach(function (dy) { cN.push([x2 + nw / 2, g.yL + hL0 + 60 * FS + dy, 'center']); cN.push([x2 - 10, g.yL + hL0 + 56 * FS + dy, 'right']); cN.push([x2 + nw + 10, g.yL + hL0 + 56 * FS + dy, 'left']); }); }   // 가안: 순손실은 영업손실 막대 바로 밑
      [0, 16, 32, -16, -32, 48].forEach(function (dy) { cN.push([nx, ny + dy, 'right']); });
      [0, 20, 40].forEach(function (dy) { cN.push([R, BOT + 4 - dy, 'right']); cN.push([x4 - 12, Math.min(bot - 4, Math.max(g.low + 20, bot - 40)) - dy, 'right']); cN.push([x3 + nw / 2, g.yE + Math.max(2, g.hE) + 40 * FS + dy, 'center']); });
      group(X, lnN, cN);
    }
    if (!o.__dry) window.__vcFoot(X, o.src);
  }
  /* 글자 크기 고르기 — 큰 글자부터 시험 삼아 그려 보고(글자 상자만 잼), 겹침·데드존 넘침이 없는 가장 큰 크기로 그린다 */
  var trialCv = null;
  function sankey3(X, o) {
    if (!trialCv) { trialCv = document.createElement('canvas'); trialCv.width = 1080; trialCv.height = 1350; }
    var TX = trialCv.getContext('2d'), best = null, dbg = window.__sankeyDbg, why = window.__fsWhy = [];
    window.__sankeyDbg = null;
    var TRY = [];
    // 큰 글자 + 막대 바로 위 → 큰 글자 + 조금 넓게 → 작은 글자 + 막대 바로 위 → 작은 글자 + 조금 넓게
    [[1.34, 1.26, 1.18, 1.1], [1.02, 0.94, 0.88]].forEach(function (fl) { [false, true].forEach(function (wd) { fl.forEach(function (fs) { TRY.push([fs, wd]); }); }); });
    TRY.some(function (tr) {
      var fs = tr[0]; WIDE = tr[1]; var fsT = fs + (WIDE ? 'w' : '');
      REC = []; o.__FS = fs; o.__dry = true;
      try { sankey3c(TX, o); } catch (e) { REC = null; o.__dry = false; window.__sankeyDbg = dbg; throw e; }
      var b = REC, bad = 0, P = 6;    // 글자끼리·글자와 막대는 6px 넘게 떨어져야 한다
      if (o.__span && o.__span < 118) { bad += 2; why.push(fsT + ' 좁은 기둥 ' + Math.round(o.__span)); }
      if (o.__hR != null && o.__hR < 200) { bad += 2; why.push(fsT + ' 그래프가 너무 작음 ' + Math.round(o.__hR)); }   // 글자를 키우느라 막대가 쪼그라들면 안 된다   // 글자를 키우느라 그래프가 너무 좁아지면 안 된다
      b.forEach(function (a, i) {
        if (a.rib) return;
        if (a.far) { bad++; why.push(fsT + ' FAR ' + a.t); return; }
        if (a.bar) { if (a.y1 > BOT + 4 || a.y0 < TOP + 20) { bad += 3; why.push(fsT + ' 막대 넘침'); } return; }
        for (var q = 0; q < b.length; q++) if (b[q].rib && ribHit(b[q], a, 2)) { bad++; why.push(fsT + ' RIB ' + a.t); break; }   // 글자가 리본 위에 올라가면 안 된다
        if (a.x0 < L - 4 || a.x1 > R + 4 || a.y0 < TOP + 24 || a.y1 > BOT + 22) { bad++; why.push(fsT + ' OUT ' + a.t); }
        for (var j = 0; j < b.length; j++) {
          var c = b[j]; if (j === i || c.rib || c.far || (!c.bar && j < i)) continue;
          var p = c.bar ? 3 : c.g === a.g ? 1 : P; if (Math.min(a.x1, c.x1) - Math.max(a.x0, c.x0) > -p && Math.min(a.y1, c.y1) - Math.max(a.y0, c.y0) > -p) { bad++; why.push(fsT + ' OVL ' + a.t + [a.x0, a.y0, a.x1, a.y1].map(Math.round) + '×' + (c.bar ? '막대' + [c.x0, c.y0, c.x1, c.y1].map(Math.round) : c.t)); }
        }
      });
      if (!best || bad < best.bad) best = { fs: fs, bad: bad, wide: WIDE };
      return bad === 0;
    });
    REC = null; o.__dry = false; o.__FS = best.fs; WIDE = best.wide; window.__sankeyDbg = dbg;
    if (window.__sankeyDbg) window.__sankeyDbg.fs = best.fs + (best.wide ? 'w' : '');
    sankey3c(X, o); WIDE = false;
  }
  function sankey3c(X, o) {
    RB = []; BB = []; TB = [];
    if (window.__sankeyDbg) { window.__sankeyDbg.ribs = []; window.__sankeyDbg.bars = []; window.__sankeyDbg.o = o; }
    if (!o.__dry) { base.grainOnly(X); X.fillStyle = INK; window.__vcTitle(X, o.h1, o.logo, { tail: /[은는]$/ }); }
    if (o.op <= 0) { sankeyLoss(X, o); return; }
    var m = o.money, rev = o.rev, cogs = Math.max(0, o.cogs || 0), gross = rev - cogs, op = o.op, opex = gross - op, ni = o.ni, tax = Math.max(0, o.tax || 0);
    var shows = function (v) { return /[1-9]/.test(String(m(Math.abs(v)))); };   // 반올림해서 '0억'으로 찍히는 값은 그리지 않는다 (에프앤가이드 영업외손실 0.3억이 혼자 떨어져 있던 것)
    var taxIn = (o.tax || 0) < 0 && shows(o.tax) ? -o.tax : 0;          // 법인세 환급(공시의 법인세비용이 마이너스) — 공시대로 따로 들어오는 돈으로
    var nonop = op - (taxIn ? o.tax : tax) - ni, exIn0 = nonop < -rev * 0.002 && shows(nonop) ? -nonop : 0, exIn = exIn0 + taxIn, exOut = nonop > rev * 0.002 && shows(nonop) ? nonop : 0;
    var EXN = taxIn ? (exIn0 ? '영업외이익 ' + m(exIn0) + ' · 법인세 환급 ' + m(taxIn) : '법인세 환급') : '영업외이익';   // 둘 다 들어오면 각각 공시 숫자를 이름에   // 영업외 손익은 작아도 그린다 — 안 그리면 막대 높이가 안 맞아 리본이 끊긴다 (0억으로 보일 만큼 작으면 차이가 1px 도 안 된다)
    var segs = (o.segs || []).filter(function (x) { return x.v > rev * 0.002; }), items = (o.items || []).filter(function (x) { return x.v > rev * 0.002; });
    var hasSeg = segs.length >= 2, hasG = cogs > rev * 0.005, hasItems = items.length >= 2;
    // 범례 · 로고
    var lx = L, ly = TOP + 2;
    [['매출', BL], ['이익', GN], ['비용', RD]].forEach(function (k) { X.fillStyle = k[1]; X.fillRect(lx, ly - 4, 30, 6); X.fillStyle = SOFT; X.font = font(700, 20); X.textAlign = 'left'; X.fillText(k[0], lx + 38, ly + 4); lx += 104; });
    if (o.fxNote) { X.fillStyle = SOFT; X.font = font(700, 20); X.textAlign = 'right'; X.fillText(o.fxNote, R, ly + 4); }   // 해외 회사: 원화로 바꾼 환율
    // 글자를 키우고(×1.18), 양옆 이름표 폭을 실제 글자 길이로 재서 그래프를 데드존(L·R) 끝까지 넓힌다
    var FS = o.__FS || 1.18;
    function tw(s, w, px) { X.font = font(w, px); return X.measureText(s).width; }
    var segW = hasSeg ? Math.min(230, Math.max.apply(null, segs.map(function (sg) { return Math.max(Math.max.apply(null, split2(X, sg.n, Math.round(21 * FS), 230).map(function (t) { return tw(t, 700, 21 * FS); })), tw(m(sg.v), 900, 26 * FS)); }))) : 0;   // 두 줄로 나눌 이름은 긴 줄 폭만큼만 — 남는 폭은 그래프로
    var rNames = [].concat(tax > 0 ? ['법인세', m(tax)] : []).concat(exOut > 0 ? ['영업외손실', m(exOut)] : [])
      .concat(hasItems ? items.reduce(function (a, it) { return a.concat([it.n, m(it.v)]); }, []) : []);
    var rightW = Math.min(210, Math.max(96, Math.max.apply(null, rNames.map(function (s2, ix) { return tw(s2, ix % 2 ? 900 : 700, (ix % 2 ? 26 : 19) * FS); }).concat([tw(ni >= 0 ? '순이익' : '순손실', 800, 22 * FS), tw(m(ni), 900, 30 * FS)]))));   // 순이익은 영업이익과 같은 크기
    var nw = 20, x0 = hasSeg ? L + segW + 14 : L, x1 = hasSeg ? x0 + 150 : L + Math.max(40, tw(m(rev), 900, 30 * FS) / 2 + 4), x4 = R - rightW - nw - 12, x2 = x1 + (x4 - x1) * 0.33, x3 = hasG ? x1 + (x4 - x1) * 0.66 : x1 + (x4 - x1) * 0.45, xm = (window.__flowDir || 'down') === 'down' ? Math.max((x3 + x4) / 2, x4 - nw - 46) : (x3 + x4) / 2;   // 내려가는 배치: 영업외 이익 막대를 순이익 막대 바로 옆에 — 영업이익→순이익 흐름 위에 놓이지 않게
    o.__span = hasG ? Math.min(x2 - x1, x3 - x2, x4 - x3) : Math.min(x3 - x1, x4 - x3);
    var top = TOP + 60, bot = BOT - 8, HH = 13 + 56 * FS + (window.__flowMargin ? 26 * FS : 0);   // 위 이름표 높이
    // 기둥 사이가 좁아 위 이름표끼리 옆으로 겹치면 계단을 이름표 높이만큼 벌린다
    var lw = function (nm, v) { return Math.max(tw(nm, 800, Math.round(22 * FS)), tw(v, 900, Math.round(30 * FS)), window.__flowMargin ? tw('이익률 00%', 700, Math.round(17 * FS)) : 0) / 2 + 8; };
    var wR = lw('총 매출', m(rev)), wG = lw('매출총이익', m(gross)), wO = lw('영업이익', m(op));
    var stGO = hasG ? (x3 - x2 < wG + wO ? HH + 6 : 40) : 40, stGR = hasG ? (x2 - x1 < wR + wG ? HH + 6 : 40) : (x3 - x1 < wR + wO ? HH + 6 : 40);
    // 자리 잡기 — 맨 아래가 바닥을 넘으면 배율을 줄여 다시
    function place(s) {
      var g = { s: s };
      g.hR = rev * s; g.hG = gross * s; g.hC = cogs * s; g.hO = Math.max(0, op) * s; g.hE = opex * s; g.hEx = exIn * s; g.hN = Math.max(0, ni) * s;
      var DIR = window.__flowDir || 'down', base = Math.max(top + 70, TOP + 34 + HH), exRoom = exIn ? g.hEx + Math.max(110, HH + 10) : 0;
      if (DIR === 'down') {                                                    // 총 매출이 맨 위 → 오른쪽으로 갈수록 한 칸씩 내려간다
        g.yR = base; g.yG = g.yR + stGR; g.yO = g.yG + stGO;
      } else if (DIR === 'flat') {                                             // 윗선을 한 줄로 맞춘다
        g.yR = g.yG = g.yO = base + exRoom;
      } else {
        g.yO = base + exRoom;                                                  // 영업이익: 위 (영업외 이익이 있으면 그 아래)
        g.yG = g.yO + stGO; g.yR = g.yG + stGR;                                // 매출총이익·총 매출은 한 칸씩 아래 (계단)
      }
      g.yC = g.yG + g.hG + 50; g.yE = g.yO + g.hO + 50;
      g.yX = g.yO - g.hEx - Math.max(110, HH + 10); g.yN = Math.max(top + 10, (exIn ? g.yX : g.yO) - 10);
      if (DIR === 'down') { g.yN = base; g.yX = base; }      // 내려가는 배치: 순이익은 맨 위, 영업외 이익은 순이익 윗부분과 같은 높이 — 법인세로 가는 흐름과 엇갈리지 않게
      var LH = Math.max(62, 54 * FS);                                                          // 오른쪽 이름표 한 칸 높이 — 막대가 얇아도 이름표가 막대 옆에 오도록
      var y = g.yN + Math.max(g.hN, 62) + 14; g.right = [];
      if (tax > 0) { g.right.push({ n: '법인세', v: tax, y: y + Math.max(0, (LH - tax * s) / 2), h: tax * s, from: 'op' }); y += Math.max(tax * s, LH) + 10; }
      if (exOut > 0) { g.right.push({ n: '영업외손실', v: exOut, y: y + Math.max(0, (LH - exOut * s) / 2), h: exOut * s, from: 'op' }); y += Math.max(exOut * s, LH) + 10; }
      if (hasItems) {
        y = Math.max(y + 10, g.yE - 30);
        var sum = items.reduce(function (t, x) { return t + Math.max(x.v * s, LH); }, 0), slot = Math.min(40, Math.max(8, (bot - y - sum) / items.length));
        items.forEach(function (it) { var h = it.v * s; g.right.push({ n: it.n, v: it.v, y: y + Math.max(0, (LH - h) / 2), h: h, from: 'ex' }); y += Math.max(h, LH) + slot; });
      }
      g.low = Math.max(g.yR + g.hR, hasG ? g.yC + g.hC + 60 : 0, g.yE + g.hE + 50, y - 10);
      return g;
    }
    function fit() {
      var sc = (bot - top) * 0.7 / Math.max(rev, gross + exIn), g = place(sc);
      for (var k = 0; k < 40 && g.low > bot; k++) { sc *= 0.92; g = place(sc); }
      for (k = 0; k < 12 && g.low < bot - 60; k++) { var g2 = place(sc * 1.06); if (g2.low > bot) break; sc *= 1.06; g = g2; }   // 남는 아래 공간은 키워서 채운다
      return g;
    }
    var EXPUSH = true, g = fit();
    o.__hR = null;
    if (exIn) { EXPUSH = false; var gNo = fit(); if (g.s < gNo.s * 0.8) g = gNo; else { EXPUSH = true; g = fit(); } }   // 영업외 이익 자리 때문에 그래프가 20% 넘게 작아지면 그 자리 비우기를 포기
    var s = g.s; o.__hR = g.hR;
    // ---- 리본
    if (hasSeg) {
      var nS = segs.length, gapS = Math.max(Math.min(30, (bot - top - g.hR) / (nS + 1)), Math.min((66 * nS - g.hR) / Math.max(1, nS - 1), (bot - top - g.hR) / Math.max(1, nS - 1))), tot = g.hR * (o.segElim ? Math.max(1, segs.reduce(function (a, x) { return a + x.v; }, 0) / rev) : 1) + gapS * (nS - 1), ys = Math.min(Math.max(top, g.yR + g.hR / 2 - tot / 2), bot - tot), cur = g.yR;   // 이름표가 막대 옆에 들어갈 만큼 막대 사이를 띄운다
      var EL = segFlow(X, segs, s, g, x0, x1, nw, ys, gapS, rev, o.segElim);
    }
    var sx = hasG ? x2 : x1, sy = hasG ? g.yG : g.yR;
    if (hasG) { rib(X, x1 + nw, g.yR, g.yR + g.hG, x2, g.yG, g.yG + g.hG, GNS); rib(X, x1 + nw, g.yR + g.hG, g.yR + g.hR, x2, g.yC, g.yC + g.hC, RDS); }
    rib(X, sx + nw, sy, sy + g.hO, x3, g.yO, g.yO + g.hO, GNS);
    rib(X, sx + nw, sy + g.hO, sy + g.hO + g.hE, x3, g.yE, g.yE + g.hE, RDS);
    /* 이익 쪽 나눠 주기 — 들어오는 곳: 영업외 이익(위) · 영업이익. 나가는 곳: 순이익 · 법인세 · 영업외 손실 (위에서부터).
       순서대로 채워서 막대마다 들어오고 나가는 양이 꼭 맞게 한다 (세금이 영업이익보다 큰 지주회사도). */
    var pools = [], outs = [{ y: g.yN, h: g.hN, c: GNS }];
    if (exIn) pools.push({ x: xm + nw, y: g.yX, h: g.hEx });
    if (g.hO > 0) pools.push({ x: x3 + nw, y: g.yO, h: g.hO });
    g.right.forEach(function (r) { if (r.from === 'op') outs.push({ y: r.y, h: r.h, c: RDS }); });
    var supply = pools.reduce(function (a, p) { return a + p.h; }, 0), demand = outs.reduce(function (a, o) { return a + o.h; }, 0);
    var NL = LMODE() && ni < 0 && demand > supply + 1 ? demand - supply : 0;   // 영업이익은 냈는데 순손실: 영업이익으로 못 채운 나가는 몫 = 순손실
    if (NL && LMODE() === 'A') {                                // 가안: 순손실 막대를 따로 세워 모자란 몫을 채운다
      var lastO = outs[outs.length - 1], yNL = lastO.y + lastO.h - NL;
      pools.push({ x: xm + nw, y: yNL, h: NL, nl: 1 }); supply += NL;
    }
    var kD = NL ? 1 : (demand > 0 && supply > 0 ? supply / demand : 1);   // 반올림·적자로 어긋나면 나가는 쪽을 비율로 맞춘다
    var pi = 0, pu = 0;
    outs.forEach(function (o) {
      var need = o.h * kD, yo = o.y, oh = o.h;
      while (need > 0.2 && pi < pools.length) {
        var p = pools[pi], h = Math.min(need, p.h - pu);
        if (h > 0.2) rib(X, p.x, p.y + pu, p.y + pu + h, x4, yo, yo + h / kD, p.nl ? 'rgba(142,36,48,0.30)' : o.c);
        need -= h; pu += h; yo += h / kD;
        if (p.h - pu < 0.2) { pi++; pu = 0; }
      }
    });
    var ce = g.yE;
    var needE = g.right.reduce(function (t, r) { return t + (r.from === 'ex' ? r.h : 0); }, 0), kE = needE > 0 ? g.hE / needE : 1;
    g.right.forEach(function (r) {
      if (r.from === 'ex') { var h2 = r.h * kE; rib(X, x3 + nw, ce, ce + h2, x4, r.y, r.y + r.h, RDS); ce += h2; }
    });
    // ---- 막대
    if (hasSeg) segs.forEach(function (sg) { bar(X, x0, sg.y, nw, Math.max(2, sg.h), BL, sg.v); });
    bar(X, x1, g.yR, nw, g.hR, BL, rev);
    if (hasSeg) elimDraw(X, EL, x1, nw, m, FS);
    if (hasG) { bar(X, x2, g.yG, nw, g.hG, GN, gross); bar(X, x2, g.yC, nw, Math.max(2, g.hC), RD, cogs); }
    bar(X, x3, g.yO, nw, Math.max(2, g.hO), GN, op); bar(X, x3, g.yE, nw, Math.max(2, g.hE), RD, opex);
    if (exIn) bar(X, xm, g.yX, nw, Math.max(2, g.hEx), GN, exIn);
    if (g.hN > 0) bar(X, x4, g.yN, nw, g.hN, GN, ni);
    g.right.forEach(function (r) { bar(X, x4, r.y, nw, Math.max(2, r.h), RD, r.v); });
    if (NL) {
      var lo = outs[outs.length - 1], NLh = Math.max(8, NL), hy0 = lo.y + Math.max(2, lo.h) - NLh;
      if (LMODE() === 'B' && !o.__dry) {                          // 나안: 나가는 막대 중 영업이익으로 못 채운 부분 = 순손실 (빗금)
        X.save(); X.beginPath(); X.rect(x4, hy0, nw, NLh); X.clip(); X.fillStyle = darkBar('#8E2430'); X.fillRect(x4, hy0, nw, NLh);
        X.strokeStyle = 'rgba(255,255,255,0.55)'; X.lineWidth = 3;
        for (var hy = hy0 - nw; hy < hy0 + NLh + nw; hy += 11) { X.beginPath(); X.moveTo(x4, hy + nw); X.lineTo(x4 + nw, hy); X.stroke(); }
        X.restore();
      }
      if (LMODE() === 'A') bar(X, xm, hy0, nw, Math.max(2, NL), '#8E2430', -ni);
    }
    // ---- 이름표
    X.textBaseline = 'alphabetic';
    var pc = function (v) { var p = v / rev * 100; return (Math.abs(p) < 1 && p !== 0 ? p.toFixed(1) : Math.round(p)) + '%'; };
    if (hasSeg) {
      var lastY = -1e9;
      segLabels(X, segs, x0, top, bot, m, FS);
    }
    var MG = !!window.__flowMargin, mg = function (lab, v) { return MG ? lab + ' ' + pc(v) : ''; };
    var boxes = [];
    function above(x, y, name, val, sub, col, xr, xl) {
      GID++;
      // 옆 기둥 이름표와 겹치면 위로 올린다 (기둥 사이가 좁은 회사)
      var w = Math.max(tw(name, 800, Math.round(22 * FS)), tw(val, 900, Math.round(30 * FS)), sub ? tw(sub, 700, Math.round(17 * FS)) : 0) / 2 + 6;
      var x00 = x, y00 = y;
      if (xr && x + w > xr) x = xr - w;            // 오른쪽 기둥(더 높이 솟은 막대)에 닿지 않게 왼쪽으로
      if (xl && x - w < xl) x = xl + w;
      var hh = 13 + 56 * FS + (sub ? 26 * FS : 0);
      // 옆 이름표와 부딪히면 먼저 옆으로 조금 비켜 막대 바로 위에 둔다 — 위로 멀리 올리면 어느 막대 이름인지 헷갈린다
      var hitAt = function (xx) { return boxes.some(function (bx) { return xx - w < bx[1] && xx + w > bx[0] && y - hh < bx[3] && y > bx[2]; }); };
      if (hitAt(x)) {
        var xs = [];
        boxes.forEach(function (bx) { xs.push(bx[1] + w + 4, bx[0] - w - 4); });
        xs = xs.filter(function (xx) { return (!xr || xx + w <= xr) && (!xl || xx - w >= xl) && Math.abs(xx - x00) <= w * 2.6 && !hitAt(xx); })
               .sort(function (a, b) { return Math.abs(a - x00) - Math.abs(b - x00); });
        if (xs.length) x = xs[0];
        else { boxes.forEach(function (bx) { if (x - w < bx[1] && x + w > bx[0] && y - hh < bx[3] && y > bx[2]) y = bx[2] - 4; }); if (y00 - y > 40) (window.__flowLift = window.__flowLift || []).push(name); }   // 점검용: 막대에서 멀리 올라간 이름표
      }
      GID--;
      var d0 = sub ? 26 * FS : 0, ln = (sub ? [[sub, 700, Math.round(17 * FS), SOFT, -12]] : []).concat([[val, 900, Math.round(30 * FS), col, -13 - d0], [name, 800, Math.round(22 * FS), col, -13 - 36 * FS - d0]]);
      var pk = group(X, ln, aboveCands(x, y, w, xl, xr).concat(y !== y00 || x !== x00 ? aboveCands(x00, y00, w) : []));
      if (!REC && y00 - pk[1] > 70) (window.__flowLift = window.__flowLift || []).push(name);
      if (REC && y00 - pk[1] > 70) REC.push({ far: 1, t: name });   // 이름표가 막대에서 멀리 떴다 — 글자 크기 고를 때 감점 (작은 글자로 막대 곁에 두는 편을 고르게)
      boxes.push([pk[0] - w, pk[0] + w, pk[1] - hh, pk[1]]);
    }
    above(x1 + nw / 2, g.yR, '총 매출', m(rev), '', BL, (hasG ? x2 : x3) - 4, hasSeg ? x0 + nw + 4 : 0);
    if (hasG) {
      above(x2 + nw / 2, g.yG, '매출총이익', m(gross), mg('이익률', gross), GN, x3 - 4, x1 + nw + 4);
    }
    above(x3 + nw / 2, g.yO, '영업이익', m(op), mg('이익률', op), GN, exIn ? 0 : x4 - 4, (hasG ? x2 : x1) + nw + 4);
    var ey = g.yE + Math.min(g.hE, 180) / 2 + 2, ew = Math.max(tw('영업비용', 700, Math.round(19 * FS)), tw(m(opex), 900, Math.round(26 * FS))), ex = x3 - 10, ea = 'right';
    if (ew > x3 - 10 - (x2 + nw) - 12) { ex = x3 + nw / 2; ea = 'center'; ey = g.yE + g.hE + 26 * FS; }   // 기둥 사이가 좁으면 영업비용 막대 아래로
    var lnE = [['영업비용', 700, Math.round(19 * FS), RD, 0], [m(opex), 900, Math.round(26 * FS), RD, 28 * FS]], cE = [];   // 법인세·연구개발비와 같은 크기
    [0, 16, -16, 32, -32, 50, -50, 72, -72, 96, 120].forEach(function (dy) { cE.push([ex, ey + dy, ea]); });
    [0, 20, 44, 70].forEach(function (dy) { [0, 0.5, -0.5, 1, -1].forEach(function (k) { cE.push([x3 + nw / 2 + k * ew / 2, g.yE + g.hE + 26 * FS + dy, 'center']); }); });   // 영업비용 막대 바로 아래
    [0, 20, 44].forEach(function (dy) { cE.push([x3 + nw, g.yE + g.hE + 26 * FS + dy, 'right']); cE.push([x3 - 6, g.yE + g.hE + 26 * FS + dy, 'right']); });   // 막대 아래 왼쪽으로 (오른쪽은 세부 비용 리본이 내려간다)
    [0, 0.25, 0.5].forEach(function (k) { cE.push([x3 - 10, g.yE + 19 * FS + k * g.hE, 'right']); });   // 막대 왼쪽 위쪽
    group(X, lnE, cE, [x3, g.yE, x3 + nw, g.yE + Math.max(2, g.hE)], '영업비용');
    if (hasG) {   // 매출원가 이름표 — 영업비용 이름표와 부딪히면 그 아래로
      var cy = g.yC + Math.min(g.hC, 220) / 2, cw = Math.max(tw('매출원가', 700, Math.round(19 * FS)), tw(m(cogs), 900, Math.round(26 * FS)));
      var down = (window.__flowDir || 'down') === 'down', cx = x2 + nw + 12, ca = 'left';
      cy = Math.max(cy, g.yG + 30 * FS);                                  // 매출총이익 이름표(막대 위)와 겹치지 않게
      if (down && x2 - 10 - cw > x1 + nw + 8) { cx = x2 - 10; ca = 'right'; cy = Math.max(cy, g.yR + g.hR + 24 * FS + 8); }   // 내려가는 배치: 매출원가 막대 왼쪽(총 매출 막대 아래)에
      else if (down) { cx = x2 + nw / 2; ca = 'center'; cy = g.yC + Math.max(2, g.hC) + 30 * FS; }                    // 왼쪽 자리가 없으면 매출원가 막대 바로 아래
      else if (x2 + nw + 12 + cw > (ea === 'right' ? x3 - 10 - ew : x3 + nw / 2 - ew / 2) && cy < ey + 32 * FS + 40 * FS && cy + 36 * FS > ey - 24 * FS) cy = ey + 32 * FS + 34 * FS;
      var lnC = [['매출원가', 700, Math.round(19 * FS), RD, 0], [m(cogs), 900, Math.round(26 * FS), RD, 28 * FS]], cC = [];
      [0, 20, 40, 64, 90, 120, -20].forEach(function (dy) { cC.push([cx, cy + dy, ca]); });
      [0, 20, 44].forEach(function (dy) { [0, -0.5, 0.5].forEach(function (k) { cC.push([x2 + nw / 2 + k * cw / 2, g.yC + Math.max(2, g.hC) + 30 * FS + dy, 'center']); }); });   // 매출원가 막대 바로 아래
      [0, 30, 60].forEach(function (dy) { cC.push([x2 - 10, Math.max(cy, g.yR + g.hR + 24 * FS + 8) + dy, 'right']); });
      group(X, lnC, cC, [x2, g.yC, x2 + nw, g.yC + Math.max(2, g.hC)], '매출원가');
    }
    var rx = x4 + nw + 10, mw = R - rx, lastR = -1e9;
    var rl = (NL ? [] : [{ n: ni >= 0 ? '순이익' : '순손실', v: m(Math.abs(ni)), sub: mg('이익률', ni), y: g.yN + Math.min(g.hN, 120) / 2, c: ni >= 0 ? GN : RD, big: 1 }]).concat(g.right.map(function (r) { return { n: r.n, v: m(r.v), y: r.y + r.h / 2, c: RD, from: r.from }; }));
    if (!NL && ni < 0 && rl.length > 1) {      // 순손실(막대 없음)은 나가는 항목들 밑에 — 영업이익 → 법인세·영업외손실 → 순손실 순서로 읽히게 (헤이딜러, 2026-12)
      var nlT = rl.shift(), lastT = rl[rl.length - 1]; nlT.y = lastT.y + 60 * FS; rl.push(nlT);
    }
    if (NL && LMODE() !== 'A') {                // 순손실 이름표 — 빗금(못 메운 몫)이 있는 오른쪽 막대 바로 아래 줄에, 다른 항목과 같은 줄에 놓는다
      var kNL = -1; rl.forEach(function (t, i) { if (t.from === 'op') kNL = i; });
      var loNL = outs[outs.length - 1];
      rl.splice(kNL + 1, 0, { n: '순손실', v: m(Math.abs(ni)), y: loNL.y + loNL.h - NL / 2, c: '#E0606E', big: 1, nl: 1 });
    }
    // 위에서부터 쌓고, 바닥(데드존)을 넘으면 아래에서부터 밀어 올린다
    var rh = function (t) { return (t.big ? (t.sub ? 88 : 62) : (t.sub ? 80 : 54)) * FS; };   // 순이익 줄은 영업이익 크기라 더 높다
    var ry = rl.map(function (t) { var h = rh(t), y0 = Math.max(t.y - h / 2, lastR + 4); lastR = y0 + h; return y0; });
    for (var k2 = rl.length - 1, lim2 = BOT + 6; k2 >= 0; k2--) { var hh2 = rh(rl[k2]); if (ry[k2] + hh2 > lim2) ry[k2] = lim2 - hh2; lim2 = ry[k2] - 4; }
    if (NL && LMODE() === 'A') {                                          // 가안: 순손실 막대 옆 이름표 (나안은 오른쪽 목록에 넣었다)
      GID++;
      var lnNL = [['순손실', 800, Math.round(22 * FS), '#8E2430', -36 * FS], [m(Math.abs(ni)), 900, Math.round(30 * FS), '#8E2430', 0]], cNL = [], xa = LMODE() === 'A' ? xm : x4, yc = outs[outs.length - 1].y + outs[outs.length - 1].h - NL / 2;
      [0, 20, -20, 40, 60, 90].forEach(function (dy) { cNL.push([xa - 12, yc + 14 * FS + dy, 'right']); });
      [0, 30, 60].forEach(function (dy) { cNL.push([xa + nw / 2, yc + NL / 2 + 60 * FS + dy, 'center']); });
      group(X, lnNL, cNL);
    }
    rl.forEach(function (t, k) {
      GID++;
      var y0 = ry[k];
      if (t.big) {                                                       // 순이익: 영업이익 이름표와 같은 크기 (800/22 · 900/30 · 이익률 700/17)
        txt(X, t.n, rx, y0 + 20 * FS, 800, Math.round(22 * FS), t.c, 'left', mw); txt(X, t.v, rx, y0 + 54 * FS, 900, Math.round(30 * FS), t.c, 'left', mw);
        if (t.sub) txt(X, t.sub, rx, y0 + 80 * FS, 700, Math.round(17 * FS), SOFT, 'left', mw);
        return;
      }
      txt(X, t.n, rx, y0 + 18.6 * FS, 700, Math.round(19 * FS), t.c, 'left', mw); txt(X, t.v, rx, y0 + 46.6 * FS, 900, Math.round(26 * FS), t.c, 'left', mw);
      if (t.sub) txt(X, t.sub, rx, y0 + 73 * FS, 700, Math.round(16 * FS), SOFT, 'left', mw);
    });
    // 영업외 이익 이름표는 오른쪽 이름표까지 다 놓은 뒤에 — 그래야 그 글자들도 피한다
    if (exIn) { var wx = Math.max(tw(EXN, 800, Math.round(22 * FS)), tw('+' + m(exIn), 900, Math.round(30 * FS))) / 2;   // 순이익 막대에 닿지 않게 왼쪽으로
      if ((window.__flowDir || 'down') === 'down') {     // 내려가는 배치: 늘 막대 위 (맨 위라 순이익 막대와 안 닿는다) — 글자는 오른쪽 항목들과 같은 크기
        var wx2 = Math.max(tw(EXN, 700, Math.round(19 * FS)), tw('+' + m(exIn), 900, Math.round(26 * FS))) / 2, ex2 = Math.min(xm + nw / 2, x4 + nw - wx2);
        var eyb = g.yX - 14, eyt = eyb - 28 * FS - 19 * FS;
        var hitE = function (cx) { return boxes.some(function (bx) { return cx - wx2 - 8 < bx[1] && cx + wx2 + 8 > bx[0] && eyt - 6 < bx[3] && eyb + 6 > bx[2]; }); };   // 6~8px 띄움
        if (hitE(ex2)) { if (!hitE(x4 + nw - wx2)) ex2 = x4 + nw - wx2; else if (!hitE(R - wx2) && eyb + 8 < g.yN + Math.min(g.hN, 120) / 2 - (MG ? 80 : 54) * FS / 2) ex2 = R - wx2; else eyb = g.yX + Math.max(2, g.hEx) + 52 * FS; }   // 순이익 막대 끝 → 오른쪽 끝(순이익 글자보다 위)까지 밀어 본다   // 부딪히면 오른쪽(순이익 막대 끝)까지 밀고, 그래도 안 되면 막대 아래로
        if (window.__sankeyDbg) window.__sankeyDbg.ex = { mode: eyb > g.yX ? 'below' : 'above', yX: g.yX, yN: g.yN, h: g.hEx };
        var lnX = [['+' + m(exIn), 900, Math.round(26 * FS), GN, 0], [EXN, 700, Math.round(19 * FS), GN, -28 * FS]], cX = [];
        [0, -12, -26, -42].forEach(function (dy) { [ex2, x4 + nw - wx2, R - wx2, ex2 - wx2 * 0.5].forEach(function (xx) { cX.push([xx, eyb + dy, 'center']); }); });
        [0, 20].forEach(function (dy) { cX.push([ex2, g.yX + Math.max(2, g.hEx) + 52 * FS + dy, 'center']); });
        var EP = window.__exPos != null ? window.__exPos : 'bar', bc = xm + nw / 2;   // 기본: 막대 바로 위 가운데
        if (EP === 'bar') {                                              // (시안) 막대 바로 위 가운데
          var cB = []; [0, -10, -20, -32, -46].forEach(function (dy) { [0, -0.3, -0.6, 0.2].forEach(function (k) { cB.push([bc + k * wx2, g.yX - 12 + dy, 'center']); }); });
          cX = cB.concat(cX);
          // 왼쪽 글자(영업이익)에 막혀 위로 멀리 뜨게 되면, 오른쪽으로 비켜 막대 가까이 놓을 자리를 먼저 본다 (티앤엘 법인세 환급, 2026-12)
          // 깨끗한 자리일 때만 — 어디도 깨끗하지 않을 때의 '덜 닿는 자리' 고르기는 예전 그대로 둔다
          var f0 = cX.filter(function (c) { return !clash(boxOf(X, lnX, c)); })[0];
          if (!f0 || f0[1] < g.yX - 12 - 10) {
            var cR = []; [0, -10].forEach(function (dy) { [0.5, 0.8, 1].forEach(function (k) { if (bc + (k + 1) * wx2 <= R) cR.push([bc + k * wx2, g.yX - 12 + dy, 'center']); }); });
            var fR = cR.filter(function (c) { return !clash(boxOf(X, lnX, c)); })[0];
            if (fR && (!f0 || fR[1] > f0[1])) cX = [fR].concat(cX);
          }
        } else if (EP === 'left') {                                      // (시안) 막대 왼쪽에 한 줄로
          lnX = [['영업외이익 +' + m(exIn), 800, Math.round(20 * FS), GN, 0]];
          var cL = []; [0, -8, 8, -16, 16].forEach(function (dy) { cL.push([xm - 10, g.yX + Math.max(2, g.hEx) / 2 + 7 * FS + dy, 'right']); });
          cX = cL.concat(cX.map(function (c) { return [c[0], c[1], c[2]]; }));
        } else if (EP === 'col') {                                       // (시안) 오른쪽 글자 줄에 맞춰 순이익 위에 (왼쪽 정렬)
          var cC = []; [0, -10, -20, -32].forEach(function (dy) { cC.push([rx, ry[0] - 10 + dy, 'left']); });
          cX = cC.concat(cX);
        }
        group(X, lnX, cX);
      }
      else if (x4 - 8 - (x3 + nw + 6) >= 2 * wx) above(Math.max(x3 + nw + 6 + wx, Math.min(xm + nw / 2, x4 - 8 - wx)), g.yX, EXN, '+' + m(exIn), '', GN);
      else if ((window.__flowDir || 'down') === 'down') {   // 내려가는 배치: 자리가 좁으면 막대 바로 아래 (순이익 막대에 닿지 않게 왼쪽으로)
        var bx = Math.min(xm + nw / 2, x4 - 8 - wx), by = g.yX + Math.max(2, g.hEx) + 24 * FS + 4;
        GID++; txt(X, EXN, bx, by, 800, Math.round(22 * FS), GN, 'center'); txt(X, '+' + m(exIn), bx, by + 32 * FS, 900, Math.round(30 * FS), GN, 'center');
      } else {   // 자리가 좁으면 막대 왼쪽에 (영업이익 이름표보다 위)
        var vb = g.yX + Math.max(g.hEx, 0) + 2 - 6;
        GID++; txt(X, '+' + m(exIn), xm - 8, vb, 900, Math.round(30 * FS), GN, 'right'); txt(X, EXN, xm - 8, vb - 32 * FS, 800, Math.round(22 * FS), GN, 'right');
      } }
    if (!o.__dry) window.__vcFoot(X, o.src);
  }
  base.sankey3 = sankey3;

})();
