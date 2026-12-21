/* 카드 틀 — 다른 탭(국내 실적·주가 추이·주주 현황)과 같은 디자인 시스템.
   인스타그램 데드존: 위·아래 135px, 좌우 100px 안에만 글자를 둔다 (index.html TOKENS.card.safe)
   제목: 첫 줄 900/최대 92px, 둘째 줄 900/최대 60px — 쉼표(', ')나 ' / ' 에서 나눈다
   바닥: 구분선 + '자료 …'(왼쪽) · '@돈굴돈굴'(오른쪽) 700/27px, 4:5 기준선 1207 */
window.__VC = { L: 100, R: 980, TOP: 330, BOT: 1140, SAFE: 135 };
window.__vcTitle = function (X, h1, logo, opt) {   // opt.tail: 첫 줄 끝 조사(은/는)를 둘째 줄 크기로
  var B = window.__VC, W = B.R - B.L;
  h1 = String(h1 || ''); var i = h1.indexOf(' / '), k = i >= 0 ? 3 : 2;
  if (i < 0) i = h1.indexOf(', ');
  var lines = i > 0 ? [h1.slice(0, i), h1.slice(i + k)] : [h1];
  var f = function (p) { return '900 ' + p + "px 'Noto Sans KR', sans-serif"; };
  function fit(s, mx, mn) { var p = mx; X.font = f(p); while (p > mn && X.measureText(s).width > W) { p -= 2; X.font = f(p); } return p; }
  var track = 'letterSpacing' in X;
  if (track) X.letterSpacing = '-0.02em';
  if (lines.length === 1) {                       // 한 줄인데 52px 로도 넘치면 가운데 빈칸에서 나눈다
    X.font = f(52);
    if (X.measureText(h1).width > W) {
      var best = -1, mid = h1.length / 2;
      for (var j = 0; j < h1.length; j++) if (h1[j] === ' ' && (best < 0 || Math.abs(j - mid) < Math.abs(best - mid))) best = j;
      if (best > 0) lines = [h1.slice(0, best), h1.slice(best + 1)];
    }
  }
  X.textAlign = 'left'; X.textBaseline = 'alphabetic';
  var tail = '', s2t = 60;
  if (opt && opt.tail && lines.length === 2) {
    var mt = lines[0].match(opt.tail); if (mt && mt.index > 0) { tail = mt[0]; lines[0] = lines[0].slice(0, mt.index); }
    if (track) X.letterSpacing = '0px'; s2t = fit(lines[1], 60, 34); if (track) X.letterSpacing = '-0.02em';
  }
  var tw = function () { if (!tail) return 0; var o = X.font; X.font = f(s2t); var w = X.measureText(tail).width + 4; X.font = o; return w; };
  var s1 = 92; X.font = f(s1); while (s1 > 40 && X.measureText(lines[0]).width + tw() > W) { s1 -= 2; X.font = f(s1); }
  // 이모지의 잉크 경계가 advance 폭보다 조금 넓을 때에만 제목을 한 단계 줄인다.
  if (!logo && X.canvas.width * 5 === X.canvas.height * 4 && X.measureText(lines[0]).actualBoundingBoxRight + tw() > W && s1 > 40) {
    s1 -= 2; X.font = f(s1);
  }
  var y = B.SAFE + s1 * 0.86, lx = B.L;
  if (logo) {                                    // 국내·해외 실적 카드처럼 (로고) 회사명 — 지름 0.84·간격 0.22·중심 0.37 (글자 크기 대비)
    var p = 92; X.font = f(p); while (p > 40 && X.measureText(lines[0]).width + tw() > W - p * 1.06) { p -= 2; X.font = f(p); } s1 = p; y = B.SAFE + s1 * 0.86;
    var d = s1 * 0.84, cy = y - s1 * 0.37;
    X.save(); if (track) X.letterSpacing = '0px';
    X.beginPath(); X.arc(B.L + d / 2, cy, d / 2, 0, 7); X.clip(); X.drawImage(logo, B.L, cy - d / 2, d, d); X.restore();
    X.save(); X.beginPath(); X.arc(B.L + d / 2, cy, d / 2, 0, 7); X.lineWidth = 1.5; X.strokeStyle = 'rgba(0,0,0,0.08)'; X.stroke(); X.restore();
    lx = B.L + d + s1 * 0.22;
  }
  // 색상 이모지가 글꼴의 예상 윗선을 넘을 수 있다. 두 줄을 함께 옮긴다.
  if (X.canvas.width * 5 === X.canvas.height * 4) y = Math.max(y, B.SAFE + (X.measureText(lines[0]).actualBoundingBoxAscent || 0) + 1);
  X.fillText(lines[0], lx, y);
  if (tail) { var w0 = X.measureText(lines[0]).width; X.font = f(s2t); X.fillText(tail, lx + w0 + 4, y); X.font = f(s1); }
  if (lines.length === 2) {
    if (track) X.letterSpacing = '0px';
    var s2 = fit(lines[1], 60, 34); X.font = f(s1); var dsc = X.measureText(lines[0]).actualBoundingBoxDescent || 0; X.font = f(s2); y += Math.max(s1 * (/[gjpqy]/.test(lines[0]) ? 0.34 : 0.22), dsc + 6) + s2 * 0.86; X.font = f(s2); var ink0 = X.fillStyle; X.fillStyle = '#4B4F58';   // 둘째 줄은 중간 회색 — 이름이 먼저 읽히게
     X.fillText(lines[1], B.L, y); X.fillStyle = ink0;   // 영문 g·y 꼬리가 둘째 줄에 닿지 않게
  }
  if (track) X.letterSpacing = '0px';
  return y;
};
window.__vcFoot = function (X, src) {
  var B = window.__VC, BR = X.__cardR || B.R, base = 1350 - B.SAFE - (X.canvas.width * 5 === X.canvas.height * 4 ? 8 : 4), rule = Math.round(base - 27 * 0.85 - 18);
  X.strokeStyle = '#E6E4DD'; X.lineWidth = 2; X.beginPath(); X.moveTo(B.L, rule); X.lineTo(BR, rule); X.stroke();
  X.fillStyle = '#3A3E46'; X.font = "700 27px 'Noto Sans KR', sans-serif"; X.textBaseline = 'alphabetic';
  var hw = X.measureText('@돈굴돈굴').width + 30, fs = 27;          // 자료 줄이 길면 글자를 줄여 손잡이와 안 겹치게
  while (fs > 17 && X.measureText(src || '').width > BR - B.L - hw) { fs -= 1; X.font = "700 " + fs + "px 'Noto Sans KR', sans-serif"; }
  X.textAlign = 'left'; X.fillText(src || '', B.L, base);
  X.font = "700 27px 'Noto Sans KR', sans-serif";
  X.textAlign = 'right'; X.fillText('@돈굴돈굴', BR, base); X.textAlign = 'left';
};
/* Visual Capitalist 느낌 시안 — 트리맵(업종·종목) · 순위 막대 */
(function () {
  var CW = 1080, CH = 1350, L = 100, R = 980, TOP = 330, BOT = 1140;
  var T = { paper: '#fafaf8', ink: '#101216', soft: '#6B7078', rule: '#E6E4DD', up: '#D6362C', down: '#2B6CD9' };
  var FF = "'Noto Sans KR', sans-serif";
  function font(w, px) { return w + ' ' + px + 'px ' + FF; }
  var G = null;
  function grain(X) {
    if (!G) {
      G = document.createElement('canvas'); G.width = CW; G.height = CH; G.__noTheme = true;   // 질감은 늘 밝은 종이로 만들고, 다크 모드면 card-theme.js 가 쓸 때 어두운 판으로 바꾼다
      var g = G.getContext('2d'); g.fillStyle = T.paper; g.fillRect(0, 0, CW, CH);
      var im = g.getImageData(0, 0, CW, CH), d = im.data, s = 7;
      for (var i = 0; i < d.length; i += 4) { s = (s * 16807) % 2147483647; var k = (s / 2147483647 - 0.5) * 14; d[i] += k; d[i + 1] += k; d[i + 2] += k; }
      g.putImageData(im, 0, 0);
    }
    X.drawImage(G, 0, 0);
  }
  function rr(X, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); X.beginPath(); X.moveTo(x + r, y); X.arcTo(x + w, y, x + w, y + h, r); X.arcTo(x + w, y + h, x, y + h, r); X.arcTo(x, y + h, x, y, r); X.arcTo(x, y, x + w, y, r); X.closePath(); }

  // 정사각형에 가깝게 나누는 트리맵 (squarified)
  function squarify(items, x, y, w, h) {
    var out = [], rest = items.slice().sort(function (a, b) { return b.v - a.v; });
    var total = rest.reduce(function (s, a) { return s + a.v; }, 0), scale = w * h / total;
    rest.forEach(function (a) { a.area = a.v * scale; });
    function worst(row, side) {
      var s = row.reduce(function (t, a) { return t + a.area; }, 0), mx = 0, mn = 1e18;
      row.forEach(function (a) { mx = Math.max(mx, a.area); mn = Math.min(mn, a.area); });
      return Math.max(side * side * mx / (s * s), s * s / (side * side * mn));
    }
    var row = [];
    while (rest.length) {
      var side = Math.min(w, h), c = rest[0];
      if (!row.length || worst(row.concat([c]), side) <= worst(row, side)) { row.push(c); rest.shift(); continue; }
      lay(); row = [];
    }
    if (row.length) lay();
    function lay() {
      var s = row.reduce(function (t, a) { return t + a.area; }, 0);
      if (w >= h) { var cw = s / h, yy = y; row.forEach(function (a) { var ch = a.area / cw; out.push({ it: a, x: x, y: yy, w: cw, h: ch }); yy += ch; }); x += cw; w -= cw; }
      else { var chh = s / w, xx = x; row.forEach(function (a) { var cww = a.area / chh; out.push({ it: a, x: xx, y: y, w: cww, h: chh }); xx += cww; }); y += chh; h -= chh; }
    }
    return out;
  }
  // 올해 수익률 → 색 (한국식: 오르면 빨강, 내리면 파랑)
  function retColor(y) {
    var t = Math.max(-1, Math.min(1, y / 120));
    var a = t >= 0 ? [214, 54, 44] : [43, 108, 217], k = Math.pow(Math.abs(t), 0.6), n = [214, 210, 202];
    return 'rgb(' + a.map(function (v, i) { return Math.round(n[i] + (v - n[i]) * (0.25 + 0.75 * k)); }).join(',') + ')';
  }
  function head(X, kicker, h1) { X.fillStyle = T.ink; window.__vcTitle(X, h1); }
  function foot(X, src) { window.__vcFoot(X, src); }

  /* A) 업종 트리맵 */
  function treemap(X, o) {
    grain(X); head(X, o.kicker, o.h1);
    var top = TOP, bot = BOT - 84, gx = L, gw = R - L;
    var groups = squarify(o.groups, gx, top, gw, bot - top);
    groups.forEach(function (gc) {
      var g = gc.it, pad = 3, hb = 34;
      var cells = squarify(g.kids, gc.x + pad, gc.y + hb, gc.w - pad * 2, gc.h - hb - pad);
      X.fillStyle = '#2A2D33'; X.fillRect(gc.x, gc.y, gc.w, gc.h);
      cells.forEach(function (c) {
        var it = c.it;
        X.fillStyle = it.other || it.nodata ? '#C9C6BC' : retColor(it.y / (o.k || 1)); X.fillRect(c.x + 1, c.y + 1, c.w - 2, c.h - 2);
        var m = Math.min(c.w, c.h);
        if (it.logo && m > 90) {
          var r = Math.min(m * 0.22, 46), lx = c.x + c.w / 2, ly = c.y + c.h / 2 - (m > 150 ? 26 : 12);
          X.save(); X.beginPath(); X.arc(lx, ly, r, 0, 7); X.clip(); X.fillStyle = '#fff'; X.fillRect(lx - r, ly - r, 2 * r, 2 * r); X.drawImage(it.logo, lx - r, ly - r, 2 * r, 2 * r); X.restore();
          X.fillStyle = '#fff'; X.textAlign = 'center';
          var f0 = Math.max(16, Math.min(28, m * 0.15)); X.font = font(800, f0); while (f0 > 15 && X.measureText(it.n).width > c.w - 12) { f0--; X.font = font(800, f0); } if (X.measureText(it.n).width <= c.w - 12) X.fillText(it.n, lx, ly + r + Math.min(30, m * 0.15));
          if (!it.nodata) { X.font = font(900, Math.max(17, Math.min(30, m * 0.15))); X.fillText(it.lab != null ? it.lab : (it.y >= 0 ? '+' : '') + Math.round(it.y) + '%', lx, ly + r + Math.min(62, m * 0.31)); }
        } else if (m > 54 && c.w > 70) {
          X.fillStyle = it.other || it.nodata ? '#3A3E46' : '#fff'; X.textAlign = 'center'; X.textBaseline = 'middle';
          var nf = 20; X.font = font(800, nf); while (nf > 15 && X.measureText(it.n).width > c.w - 10) { nf--; X.font = font(800, nf); }
          var nmOk = X.measureText(it.n).width <= c.w - 10; if (nmOk) X.fillText(it.n, c.x + c.w / 2, c.y + c.h / 2 - (it.other ? 0 : 11));
          if (!it.other && !it.nodata) { X.font = font(900, 20); X.fillText(it.lab != null ? it.lab : (it.y >= 0 ? '+' : '') + Math.round(it.y) + '%', c.x + c.w / 2, c.y + c.h / 2 + (nmOk ? 13 : 0)); }
          X.textBaseline = 'alphabetic';
        }
      });
      // 업종 이름띠
      X.fillStyle = '#fff'; X.textAlign = 'left'; var gf = gc.w > 200 ? 22 : 19; X.font = font(800, gf);
      var lab = g.n + (gc.w > 260 ? '  ' + g.capTxt : '');
      if (X.measureText(lab).width > gc.w - 14) lab = g.n;                                  // 금액부터 뺀다
      while (gf > 15 && X.measureText(lab).width > gc.w - 14) { gf--; X.font = font(800, gf); }   // 이름은 자르지 않고 줄인다 — 그래도 안 되면 띠 이름 없이
      if (X.measureText(lab).width <= gc.w - 14) X.fillText(lab, gc.x + 8, gc.y + 24);
    });
    // 색 범례
    var ly0 = BOT - 58, lx0 = L;
    X.fillStyle = T.soft; X.font = font(700, 22); X.textAlign = 'left'; X.fillText(o.legendTitle || '올해 수익률', lx0, ly0 + 18); var lw = X.measureText(o.legendTitle || '올해 수익률').width;
    (o.stops || [-60, -20, 0, 20, 60, 120]).forEach(function (v, i) {
      var x = lx0 + Math.max(140, lw + 20) + i * 90; X.fillStyle = retColor(v / (o.k || 1)); X.fillRect(x, ly0, 84, 24);
      X.fillStyle = T.soft; X.font = font(700, 18); X.textAlign = 'center'; X.fillText((v > 0 ? '+' : '') + v + '%', x + 42, ly0 + 48);
    });
    foot(X, o.src);
  }

  /* B) 순위 막대 (로고 + 업종 꼬리표) */
  function ranked(X, o) {
    grain(X); head(X, o.kicker, o.h1);
    // 업종 범례를 먼저 줄 나눔해 본다 — 오른쪽 끝(R)을 넘으면 다음 줄로 (카드 밖으로 잘리지 않게)
    X.font = font(700, 22); var LG = [[]], lw0 = 0;
    (o.legend || []).forEach(function (g) { var w = 30 + X.measureText(g[0]).width; if (lw0 && L + lw0 + w > R) { LG.push([]); lw0 = 0; } LG[LG.length - 1].push(g); lw0 += w + 40; });
    var lgN = (o.legend || []).length ? LG.length : 0;
    var top = TOP, rowH = Math.min(o.rows.length <= 10 ? 76 : 61, (BOT - 50 - 34 * Math.max(0, lgN - 1) - TOP) / o.rows.length), max = Math.max.apply(null, o.rows.map(function (r) { return Math.abs(r.v); })) || 1, x0 = L + 300, bw = R - 100 - x0;   // 적게 고르면 줄을 넓게 · 내린 순이면 음수
    o.rows.forEach(function (r, i) {
      var y = top + i * rowH, cy = y + rowH / 2;
      X.fillStyle = T.soft; X.font = font(800, 22); X.textAlign = 'right'; X.textBaseline = 'middle'; X.fillText(i + 1, L + 26, cy);
      if (r.logo) { X.save(); X.beginPath(); X.arc(L + 62, cy, 22, 0, 7); X.clip(); X.fillStyle = '#fff'; X.fillRect(L + 40, cy - 22, 44, 44); X.drawImage(r.logo, L + 40, cy - 22, 44, 44); X.restore(); }
      X.textAlign = 'left'; X.fillStyle = T.ink; var nf = rowH >= 56 ? 28 : 26; X.font = font(800, nf);
      while (nf > 16 && X.measureText(r.n).width > x0 - L - 110) { nf -= 1; X.font = font(800, nf); }   // 이름은 자르지 않고 줄인다
      X.fillText(r.n, L + 96, cy + 1);
      var w = bw * Math.abs(r.v) / max;
      X.fillStyle = r.c; rr(X, x0, cy - 17, w, 34, 6); X.fill();
      X.fillStyle = T.ink; X.font = font(900, 26); X.textAlign = 'left'; X.fillText((r.v < 0 ? '−' : '+') + Math.abs(Math.round(r.v)) + '%', x0 + w + 10, cy + 1);
      X.strokeStyle = T.rule; X.lineWidth = 1; X.beginPath(); X.moveTo(L, y + rowH); X.lineTo(R, y + rowH); X.stroke();
    });
    X.textBaseline = 'alphabetic';
    // 업종 범례
    var ly = top + o.rows.length * rowH + 40;
    LG.forEach(function (line) {
      var lx = L;
      line.forEach(function (g) {
        X.fillStyle = g[1]; rr(X, lx, ly - 16, 22, 22, 4); X.fill();
        X.fillStyle = T.ink; X.font = font(700, 22); X.textAlign = 'left'; X.fillText(g[0], lx + 30, ly + 2);
        lx += X.measureText(g[0]).width + 70;
      });
      ly += 34;
    });
    foot(X, o.src);
  }
  window.__vc = { treemap: treemap, ranked: ranked, grainOnly: grain };
})();
(function () {
  var CW = 1080, CH = 1350, L = 100, R = 980, TOP = 330, BOT = 1140;
  var T = { ink: '#101216', soft: '#6B7078', rule: '#E6E4DD', up: '#D6362C', down: '#2B6CD9', faint: '#D9D6CE' };
  var FF = "'Noto Sans KR', sans-serif";
  function font(w, px) { return w + ' ' + px + 'px ' + FF; }
  var base = window.__vc;
  function logoAt(X, im, x, y, r) {
    if (!im) return;
    X.save(); X.beginPath(); X.arc(x, y, r, 0, 7); X.clip(); X.fillStyle = '#fff'; X.fillRect(x - r, y - r, 2 * r, 2 * r); X.drawImage(im, x - r, y - r, 2 * r, 2 * r); X.restore();
    X.strokeStyle = 'rgba(0,0,0,0.1)'; X.lineWidth = 2; X.beginPath(); X.arc(x, y, r, 0, 7); X.stroke();
  }
  function head(X, kicker, h1) { X.fillStyle = T.ink; window.__vcTitle(X, h1); }
  function foot(X, src) { window.__vcFoot(X, src); }

  /* C) 순위 변천 (bump chart) */
  function bump(X, o) {
    base.grainOnly(X); head(X, o.kicker, o.h1);
    var cols = o.cols, n = cols.length, x0 = L + 50, top = TOP + 40, rowH = (BOT - 30 - top) / 9, N = 10;
    // 오른쪽 이름 자리 — 가장 긴 이름(+NEW 꼬리표)이 데드존 안에 들어오게 그래프 끝을 당긴다
    var nmW = 0; o.series.forEach(function (s) { var rk = s.ranks[n - 1]; if (!(rk && rk <= N)) return; X.font = font(s.hi ? 800 : 700, 22); var w = X.measureText(s.n).width; if (s.isNew) { X.font = font(900, 15); w += X.measureText('NEW').width + 24; } nmW = Math.max(nmW, w); });
    var x1 = Math.max(R - 300, Math.min(R - 200, R - 74 - nmW));
    function xp(i) { return x0 + (x1 - x0) * i / (n - 1); }
    function yp(rk) { return top + (rk - 1) * rowH; }
    // 연도 눈금
    X.fillStyle = T.soft; X.font = font(700, 22); X.textAlign = 'center';
    cols.forEach(function (c, i) { X.fillText(c.label, xp(i), top - 40); });
    for (var k = 1; k <= N; k++) { X.fillStyle = T.soft; X.font = font(700, 20); X.textAlign = 'right'; X.fillText(k, L + 24, yp(k) + 7); }
    // 선 (흐린 것 먼저)
    var order = o.series.slice().sort(function (a, b) { return (a.hi ? 1 : 0) - (b.hi ? 1 : 0); });
    order.forEach(function (s) {
      X.strokeStyle = s.hi ? s.c : T.faint; X.lineWidth = s.hi ? 9 : 5; X.lineJoin = 'round'; X.lineCap = 'round';
      var seg = [];
      function flush() { if (seg.length > 1) { X.beginPath(); seg.forEach(function (p, j) { if (!j) X.moveTo(p[0], p[1]); else { var q = seg[j - 1], mx = (q[0] + p[0]) / 2; X.bezierCurveTo(mx, q[1], mx, p[1], p[0], p[1]); } }); X.stroke(); } seg = []; }
      s.ranks.forEach(function (rk, i) { if (rk && rk <= N) seg.push([xp(i), yp(rk)]); else flush(); });
      flush();
      s.ranks.forEach(function (rk, i) {
        if (!(rk && rk <= N)) return;
        X.fillStyle = s.hi ? s.c : T.faint; X.beginPath(); X.arc(xp(i), yp(rk), s.hi ? 12 : 8, 0, 7); X.fill();
      });
    });
    // 오른쪽 끝: 로고 + 이름
    o.series.forEach(function (s) {
      var rk = s.ranks[n - 1]; if (!(rk && rk <= N)) return;
      var x = xp(n - 1) + 40, y = yp(rk);
      logoAt(X, s.logo, x, y, 22);
      X.fillStyle = s.hi ? T.ink : T.soft; X.font = font(s.hi ? 800 : 700, 22); X.textAlign = 'left'; X.textBaseline = 'middle';
      X.fillText(s.n, x + 30, y + 1);
      if (s.isNew) {                                         // 처음 TOP 10 에 든 회사 — 이름 옆 작은 꼬리표
        var nx = x + 30 + X.measureText(s.n).width + 10; X.font = font(900, 15);
        var w = X.measureText('NEW').width + 14; X.fillStyle = '#D6362C'; X.beginPath(); X.arc(nx + 12, y, 12, Math.PI / 2, Math.PI * 1.5); X.arc(nx + w - 12, y, 12, -Math.PI / 2, Math.PI / 2); X.closePath(); X.fill();
        X.fillStyle = '#FFFFFF'; X.textAlign = 'center'; X.fillText('NEW', nx + w / 2, y + 1);
      }
      X.textBaseline = 'alphabetic';
    });
    // 주석
    (o.notes || []).forEach(function (t) {
      var x = xp(t.i), y = yp(t.rk) + t.dy;
      X.fillStyle = t.c; X.font = font(800, 21); X.textAlign = t.align || 'center'; X.fillText(t.text, x, y);
    });
    foot(X, o.src);
  }

  /* D) 연초 → 지금 (dumbbell) */
  function dumbbell(X, o) {
    base.grainOnly(X); head(X, o.kicker, o.h1);
    var top = TOP + 30, rowH = Math.min(62, (BOT - 50 - top) / o.rows.length), x0 = L + 230, x1 = R - 60, max = o.max;
    function xp(v) { return x0 + (x1 - x0) * Math.sqrt(v / max); }   // 큰 차이가 많아 제곱근 눈금
    [10, 50, 100, 300, 600, 1000].forEach(function (t) {
      if (t > max) return; var x = xp(t);
      X.strokeStyle = T.rule; X.lineWidth = 1; X.beginPath(); X.moveTo(x, top - 20); X.lineTo(x, top + rowH * o.rows.length); X.stroke();
      X.fillStyle = T.soft; X.font = font(700, 18); X.textAlign = 'center'; X.fillText(t.toLocaleString() + '조', x, top - 30);
    });
    o.rows.forEach(function (r, i) {
      var cy = top + i * rowH + rowH / 2, a = xp(r.v0), b = xp(r.v1), up = r.v1 >= r.v0, col = up ? T.up : T.down;
      logoAt(X, r.logo, L + 20, cy, 20);
      X.fillStyle = T.ink; X.font = font(800, 23); X.textAlign = 'left'; X.textBaseline = 'middle'; X.fillText(r.n, L + 50, cy);
      X.strokeStyle = col; X.globalAlpha = 0.35; X.lineWidth = 10; X.lineCap = 'round'; X.beginPath(); X.moveTo(a, cy); X.lineTo(b, cy); X.stroke(); X.globalAlpha = 1;
      X.fillStyle = '#B9B6AE'; X.beginPath(); X.arc(a, cy, 9, 0, 7); X.fill();
      X.fillStyle = col; X.beginPath(); X.arc(b, cy, 12, 0, 7); X.fill();
      X.font = font(900, 21); X.fillStyle = col; X.textAlign = up ? 'left' : 'right';
      X.fillText((up ? '+' : '') + Math.round(r.y) + '%', up ? b + 18 : b - 18, cy + 1);
      X.textBaseline = 'alphabetic';
    });
    var ly = top + o.rows.length * rowH + 40;
    X.fillStyle = '#B9B6AE'; X.beginPath(); X.arc(L + 10, ly - 7, 9, 0, 7); X.fill();
    X.fillStyle = T.soft; X.font = font(700, 22); X.textAlign = 'left'; X.fillText('연초 시총', L + 28, ly);
    X.fillStyle = T.up; X.beginPath(); X.arc(L + 170, ly - 7, 12, 0, 7); X.fill();
    X.fillStyle = T.soft; X.fillText('지금 시총', L + 192, ly);
    foot(X, o.src);
  }
  base.bump = bump; base.dumbbell = dumbbell;
})();
(function () {
  var CW = 1080, CH = 1350, L = 100, R = 980, TOP = 330, BOT = 1140;
  var T = { ink: '#101216', soft: '#6B7078', rule: '#E6E4DD', up: '#D6362C', down: '#2B6CD9', faint: '#D9D6CE' };
  var FF = "'Noto Sans KR', sans-serif";
  function font(w, px) { return w + ' ' + px + 'px ' + FF; }
  var base = window.__vc;
  function head(X, kicker, h1) { X.fillStyle = T.ink; window.__vcTitle(X, h1); }
  function foot(X, src) { window.__vcFoot(X, src); }
  function logoAt(X, im, x, y, r) {
    if (!im) return;
    X.save(); X.beginPath(); X.arc(x, y, r, 0, 7); X.clip(); X.fillStyle = '#fff'; X.fillRect(x - r, y - r, 2 * r, 2 * r); X.drawImage(im, x - r, y - r, 2 * r, 2 * r); X.restore();
  }
  function mix(c, k) { var h = c.replace('#', ''), a = [0, 2, 4].map(function (i) { return parseInt(h.substr(i, 2), 16); }); return 'rgb(' + a.map(function (v) { return Math.round(v + (255 - v) * k); }).join(',') + ')'; }
  function poly(X, p) { X.beginPath(); p.forEach(function (q, i) { X[i ? 'lineTo' : 'moveTo'](q[0], q[1]); }); X.closePath(); }
  function cen(p) { var a = 0, x = 0, y = 0; for (var i = 0; i < p.length; i++) { var q = p[i], r = p[(i + 1) % p.length], f = q[0] * r[1] - r[0] * q[1]; a += f; x += (q[0] + r[0]) * f; y += (q[1] + r[1]) * f; } return [x / (3 * a), y / (3 * a)]; }
  function inr(p, c) {                 // 가운데에서 가장 가까운 변까지 거리 (글자 넣을 여유)
    var m = 1e9;
    for (var i = 0; i < p.length; i++) {
      var a = p[i], b = p[(i + 1) % p.length], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((c[0] - a[0]) * dx + (c[1] - a[1]) * dy) / (dx * dx + dy * dy)));
      m = Math.min(m, Math.hypot(c[0] - a[0] - t * dx, c[1] - a[1] - t * dy));
    }
    return m;
  }

  /* E) 보로노이: 업종 → 종목 */
  function voronoi(X, o) {
    base.grainOnly(X); head(X, o.kicker, o.h1);
    o.cells.forEach(function (g) {
      var col = o.colors[g.g] || '#7A8794';
      g.kids.forEach(function (k, i) {
        if (k.poly.length < 3) return;
        poly(X, k.poly); X.fillStyle = mix(col, Math.min(0.55, i * 0.07)); X.fill();
        X.strokeStyle = '#fff'; X.lineWidth = 2; X.stroke();
      });
      poly(X, g.poly); X.strokeStyle = '#fff'; X.lineWidth = 7; X.stroke();
    });
    o.cells.forEach(function (g) {
      g.kids.forEach(function (k) {
        if (k.poly.length < 3) return;
        var c = cen(k.poly), rr = inr(k.poly, c);
        if (rr < 24) return;
        var big = rr > 60, lr = Math.min(rr * 0.42, 40);
        X.textAlign = 'center'; X.textBaseline = 'middle'; X.fillStyle = '#fff';
        if (big && k.logo) {   // 아래 금액 글자 상자가 칸 밖(경계선 위)으로 나가면 묶음을 조금씩 올린다
          var pin = function (x, y) { var q = k.poly, ins = false; for (var i = 0, j = q.length - 1; i < q.length; j = i++) { if ((q[i][1] > y) !== (q[j][1] > y) && x < (q[j][0] - q[i][0]) * (y - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) ins = !ins; } return ins; };
          X.font = font(900, Math.min(28, rr * 0.32)); var hw = X.measureText(k.cap).width / 2 + 6;
          for (var up = 0; up < rr * 0.6; up += 4) { var yb = c[1] - up + lr * 0.75 + 30 + 16; if (pin(c[0] - hw, yb) && pin(c[0] + hw, yb)) break; }
          if (up < rr * 0.6) c = [c[0], c[1] - up];
          logoAt(X, k.logo, c[0], c[1] - lr * 0.7, lr);
        }
        var nm = k.ko || k.n, nf = big ? Math.min(26, rr * 0.3) : Math.min(19, rr * 0.45); X.font = font(800, nf);
        while (nf > 14 && X.measureText(nm).width > rr * 1.8) { nf--; X.font = font(800, nf); }   // 이름은 자르지 않고 줄인다 · 14보다 작아질 칸은 이름 없이
        if (nf >= 14 && X.measureText(nm).width <= rr * 1.8) X.fillText(nm, c[0], big && k.logo ? c[1] + lr * 0.75 : c[1] - (rr > 34 ? 9 : 0));
        if (rr > 34) { X.font = font(900, big ? Math.min(28, rr * 0.32) : 17); X.fillText(k.cap, c[0], big && k.logo ? c[1] + lr * 0.75 + 30 : c[1] + 12); }
      });
    });
    // 업종 범례
    // 범례 — 줄 수를 먼저 세어 바닥(꼬리말) 위에서 끝나게 위로 쌓는다. 두 줄을 넘으면 글자를 줄인다
    var lfz = 22, nLines = function (fz) { var x = L, n = 1; o.legend.forEach(function (s) { X.font = font(800, fz); var w = X.measureText(s[0] + ' ' + s[1]).width + 44; if (x + w > R) { x = L; n++; } x += w + 14; }); return n; };
    while (lfz > 17 && nLines(lfz) > 2) lfz--;
    var lx = L, ly = BOT - 26 - (nLines(lfz) - 1) * (lfz + 10);
    o.legend.forEach(function (s) {
      X.font = font(800, lfz); var w = X.measureText(s[0] + ' ' + s[1]).width + 44;
      if (lx + w > R) { lx = L; ly += lfz + 10; }
      X.fillStyle = o.colors[s[0]]; X.beginPath(); X.arc(lx + 9, ly - 7, 9 * lfz / 22, 0, 7); X.fill();
      X.fillStyle = T.ink; X.textAlign = 'left'; X.textBaseline = 'alphabetic'; X.fillText(s[0], lx + 24, ly);
      X.fillStyle = T.soft; X.font = font(700, lfz); X.fillText(s[1], lx + 30 + X.measureText(s[0]).width + 2, ly);
      lx += w + 14;
    });
    foot(X, o.src);
  }

  /* F) 원형 막대: TOP 20 올해 수익률 */
  function radial(X, o) {
    base.grainOnly(X); head(X, o.kicker, o.h1);
    var cx = CW / 2, cy = 765, r0 = 105, r1 = 236, n = o.rows.length, mx = o.max;   // 막대 끝 + 이름표가 카드 안에 들도록
    var RW = X.__cardR || 0;             // 넓은 비율(7:5·16:9): 원은 왼쪽, 오른쪽에 수익률 순 목록
    if (RW) cx = L + 440;
    var step = Math.PI * 2 / (n + 1);    // 맨 위 한 칸은 비워 눈금 글자(+50% · +100%) 자리로
    // 0 고리, 눈금 고리
    function rv(v) { return r0 + (r1 - r0) * Math.sqrt(Math.min(Math.max(0, v), mx) / mx); }   // 제곱근 눈금 (큰 값이 너무 길지 않게)
    [0, 50, 100, 200].forEach(function (t) { X.strokeStyle = t ? T.rule : '#B9B6AE'; X.lineWidth = t ? 1 : 2; X.setLineDash(t ? [6, 6] : []); X.beginPath(); X.arc(cx, cy, rv(t), 0, 7); X.stroke(); X.setLineDash([]); });
    X.fillStyle = T.soft; X.font = font(700, 19); X.textAlign = 'center';
    [50, 100].forEach(function (t) { X.fillText('+' + t + '%', cx, cy - rv(t) + 18); });
    o.rows.forEach(function (r, i) {
      var a = -Math.PI / 2 + (i + 1) * step, w = step * 0.62, up = r.v >= 0;
      var ra = up ? rv(r.v) : r0 - Math.min(80, 80 * Math.sqrt(Math.abs(r.v) / 60));
      X.fillStyle = up ? r.c : T.down;
      X.beginPath(); X.arc(cx, cy, Math.max(ra, r0), a - w / 2, a + w / 2); X.arc(cx, cy, Math.min(ra, r0), a + w / 2, a - w / 2, true); X.closePath(); X.fill();
      // 바깥 이름표 (막대 끝 바깥, 글자는 바깥 방향으로)
      var tr = Math.max(ra, r0) + 14, LR = r.logo ? 15 : 0;              // 막대 끝 바로 밖에 둥근 로고, 그 바깥에 이름·수익률
      if (r.logo) { var lx2 = cx + Math.cos(a) * (tr + LR), ly2 = cy + Math.sin(a) * (tr + LR); X.save(); X.beginPath(); X.arc(lx2, ly2, LR, 0, 7); X.clip(); X.fillStyle = '#fff'; X.fillRect(lx2 - LR, ly2 - LR, LR * 2, LR * 2); X.drawImage(r.logo, lx2 - LR, ly2 - LR, LR * 2, LR * 2); X.restore(); tr += LR * 2 + 8; }
      X.save(); X.translate(cx + Math.cos(a) * tr, cy + Math.sin(a) * tr);
      var flip = Math.cos(a) < 0; X.rotate(flip ? a + Math.PI : a);
      X.textAlign = flip ? 'right' : 'left'; X.textBaseline = 'middle';
      X.fillStyle = T.ink; X.font = font(800, 20); X.fillText(r.n + '  ' + (up ? '+' : '') + Math.round(r.v) + '%', 0, 0);
      X.restore();
    });
    X.textAlign = 'center'; X.textBaseline = 'middle';
    X.fillStyle = T.soft; X.font = font(700, 24); X.fillText(o.centerTop, cx, cy - 26);
    X.fillStyle = T.ink; X.font = font(900, 46); X.fillText(o.centerBig, cx, cy + 22);
    X.textBaseline = 'alphabetic';
    if (RW) {                                                   // 수익률 높은 순 두 열 (열마다 10줄까지)
      var rows = o.rows.slice().sort(function (p, q) { return q.v - p.v; }), x0 = cx + r1 + 230, gap = 50;
      var two = (RW - x0 - gap) / 2 >= 440, per = two ? Math.ceil(rows.length / 2) : rows.length;    // 7:5 는 폭이 좁아 한 열
      var cw = two ? (RW - x0 - gap) / 2 : RW - x0, rh = Math.min(84, (BOT - TOP) / per), y0 = TOP + ((BOT - TOP) - rh * per) / 2, fz = Math.min(30, rh * 0.62);
      rows.forEach(function (r, i) {
        var col = Math.floor(i / per), k = i % per, xa = x0 + col * (cw + gap), xb = xa + cw, y = y0 + rh * k + rh / 2;
        X.textBaseline = 'middle'; X.fillStyle = T.soft; X.font = font(800, Math.min(24, fz * 0.8)); X.textAlign = 'right'; X.fillText(i + 1, xa + 30, y);
        X.fillStyle = r.v >= 0 ? (r.c || T.up) : T.down; X.beginPath(); X.arc(xa + 52, y, 9, 0, 7); X.fill();
        X.fillStyle = T.ink; X.font = font(800, fz); X.textAlign = 'left';
        var nm = r.n, mw = cw - 72 - fz * 4.6; while (nm.length > 1 && X.measureText(nm).width > mw) nm = nm.slice(0, -1);
        X.fillText(nm === r.n ? nm : nm + '…', xa + 72, y);
        X.fillStyle = r.v >= 0 ? T.up : T.down; X.font = font(900, fz + 2); X.textAlign = 'right'; X.fillText((r.v >= 0 ? '+' : '') + Math.round(r.v) + '%', xb, y);
        if (k < per - 1) { X.strokeStyle = T.rule; X.lineWidth = 1; X.beginPath(); X.moveTo(xa, y0 + rh * (k + 1)); X.lineTo(xb, y0 + rh * (k + 1)); X.stroke(); }
      });
      X.textBaseline = 'alphabetic'; X.textAlign = 'left';
    }
    foot(X, o.src);
  }

  /* G) 그때 vs 지금: 1995 TOP 10 → 2026 TOP 10 (기울기) */
  function thenNow(X, o) {
    base.grainOnly(X); head(X, o.kicker, o.h1);
    var top = TOP + 50, rowH = (BOT - 40 - top) / 9, xl = L + 230;
    X.font = font(800, 26); var rW = Math.max.apply(null, o.right.map(function (r) { return X.measureText(r.n).width; }).concat([0]));
    var xr = Math.max(R - 300, Math.min(R - 240, R - 76 - rW));      // 오른쪽 이름이 데드존을 넘지 않게
    X.fillStyle = T.soft; X.font = font(800, 30); X.textAlign = 'center';
    X.fillText(o.leftLabel, xl - 110, top - 40); X.fillText(o.rightLabel, xr + 110, top - 40);
    var same = {}; o.right.forEach(function (r, i) { same[r.key] = i; });
    o.left.forEach(function (l, i) {
      var y = top + i * rowH, j = same[l.key];
      X.textAlign = 'right'; X.textBaseline = 'middle';
      X.fillStyle = j !== undefined ? T.ink : T.soft; X.font = font(j !== undefined ? 800 : 700, 26); X.fillText(l.n, xl - 20, y - 8);
      X.fillStyle = T.soft; X.font = font(700, 18); X.fillText(l.cap, xl - 20, y + 20);
      X.fillStyle = j !== undefined ? T.up : '#C9C6BC'; X.beginPath(); X.arc(xl, y, 10, 0, 7); X.fill();
      if (j !== undefined) {
        var y2 = top + j * rowH; X.strokeStyle = T.up; X.lineWidth = 5;
        X.beginPath(); X.moveTo(xl + 12, y); X.bezierCurveTo((xl + xr) / 2, y, (xl + xr) / 2, y2, xr - 12, y2); X.stroke();
      } else { X.strokeStyle = '#D9D6CE'; X.lineWidth = 3; X.beginPath(); X.moveTo(xl + 12, y); X.lineTo(xl + 70, y); X.stroke(); X.fillStyle = '#B9B6AE'; X.font = font(700, 18); X.textAlign = 'left'; X.fillText(l.fate || '', xl + 78, y + 1); }
    });
    o.right.forEach(function (r, i) {
      var y = top + i * rowH, old = o.left.some(function (l) { return l.key === r.key; });
      X.fillStyle = old ? T.up : T.ink; X.beginPath(); X.arc(xr, y, 10, 0, 7); X.fill();
      if (r.logo) logoAt(X, r.logo, xr + 42, y, 20);
      X.textAlign = 'left'; X.textBaseline = 'middle'; X.fillStyle = T.ink; X.font = font(800, 26); X.fillText(r.n, xr + 72, y - 8);
      X.fillStyle = T.soft; X.font = font(700, 18); X.fillText(r.cap, xr + 72, y + 20);
    });
    X.textBaseline = 'alphabetic';
    foot(X, o.src);
  }

  /* H) 크기 비교: 원 넓이 = 시총 — 위 줄 큰 둘, 아래 줄 작은 것들 */
  // 넓은 비율: 원을 한 줄로 나란히 (밑을 맞춰), 크기는 세로 높이에 맞춘다. 작은 원 이름은 원 아래에
  function compareWide(X, o, RW) {
    var gap = 50, sq = o.items.map(function (it) { return Math.sqrt(it.v); }), mxs = Math.max.apply(null, sq), sum = sq.reduce(function (s0, v) { return s0 + v; }, 0);
    var k = Math.min((BOT - TOP - 110) / (2 * mxs), (RW - L - gap * (o.items.length - 1)) / (2 * sum));
    var tot = sum * 2 * k + gap * (o.items.length - 1), x = L + (RW - L - tot) / 2, base = TOP + 2 * mxs * k + 20 + ((BOT - TOP) - (2 * mxs * k + 110)) / 2;
    o.items.forEach(function (it, i) {
      var r = k * sq[i], cx = x + r, cy = base - r; x += 2 * r + gap;
      X.fillStyle = it.c; X.beginPath(); X.arc(cx, cy, r, 0, 7); X.fill();
      X.textAlign = 'center'; X.textBaseline = 'middle';
      if (r > 70) {
        if (it.logo) logoAt(X, it.logo, cx, cy - r * 0.32, Math.min(60, r * 0.24));
        X.fillStyle = '#fff'; X.font = font(800, Math.min(36, r * 0.13)); X.fillText(it.n, cx, cy + (it.logo ? r * 0.08 : -r * 0.1));
        X.font = font(900, Math.min(56, r * 0.2)); X.fillText(it.cap, cx, cy + (it.logo ? r * 0.3 : r * 0.14));
        if (it.times) { X.fillStyle = T.soft; X.font = font(800, 28); X.fillText(it.times, cx, base + 40); }
      } else {
        if (it.logo) logoAt(X, it.logo, cx, cy, Math.min(r * 0.55, 40));
        X.fillStyle = T.ink; X.font = font(800, 26); X.fillText(it.n + '  ' + it.cap, cx, base + 36);
        if (it.times) { X.fillStyle = T.soft; X.font = font(700, 24); X.fillText(it.times, cx, base + 70); }
      }
      X.textBaseline = 'alphabetic';
    });
    foot(X, o.src);
  }
  function compare(X, o) {
    base.grainOnly(X); head(X, o.kicker, o.h1);
    var a = o.items[0], b = o.items[1], gap = 30;
    if (X.__cardR) return compareWide(X, o, X.__cardR);
    var k = (R - L - gap) / (2 * (Math.sqrt(a.v) + Math.sqrt(b.v)));
    var ra = k * Math.sqrt(a.v), rb = k * Math.sqrt(b.v), y1 = TOP + ra + 10;
    var pos = [[L + ra, y1], [R - rb, y1 - ra + rb + 40]];
    var x = R, y2 = Math.max(pos[0][1] + ra, pos[1][1] + rb) + 40;
    o.items.slice(2).forEach(function (it) { var r = k * Math.sqrt(it.v); x -= r; pos.push([x, y2 + r]); x -= r + 24; });
    var low = Math.max.apply(null, o.items.map(function (it, i) { return pos[i][1] + k * Math.sqrt(it.v) + (it.times ? 40 : 0); })), dy = Math.max(0, (BOT - low) / 2);
    pos.forEach(function (p) { p[1] += dy; });   // 남는 높이는 위아래로 나눠 가운데에
    o.items.forEach(function (it, i) {
      var r = k * Math.sqrt(it.v), cx = pos[i][0], cy = pos[i][1];
      X.fillStyle = it.c; X.beginPath(); X.arc(cx, cy, r, 0, 7); X.fill();
      X.textAlign = 'center'; X.textBaseline = 'middle';
      if (it.logo && r > 70) logoAt(X, it.logo, cx, cy - r * 0.32, Math.min(60, r * 0.24));
      if (r > 70) {
        X.fillStyle = '#fff'; X.font = font(800, Math.min(34, r * 0.13)); X.fillText(it.n, cx, cy + (it.logo ? r * 0.08 : -r * 0.1));
        X.font = font(900, Math.min(52, r * 0.2)); X.fillText(it.cap, cx, cy + (it.logo ? r * 0.3 : r * 0.14));
        if (it.times && r > 150) { X.font = font(800, Math.min(28, r * 0.11)); X.fillStyle = 'rgba(255,255,255,0.85)'; X.fillText(it.times, cx, cy + r * 0.38); }
        else if (it.times) { X.fillStyle = T.soft; X.font = font(800, 24); X.fillText(it.times, cx, cy + r + 28); }
      } else {
        if (it.logo) logoAt(X, it.logo, cx, cy, Math.min(r * 0.55, 40));
        X.fillStyle = T.ink; X.font = font(800, 24); X.textAlign = 'right'; X.fillText(it.n + '  ' + it.cap, cx - r - 14, cy - 4);
        if (it.times) { X.fillStyle = T.soft; X.font = font(700, 20); X.fillText(it.times, cx - r - 14, cy + 24); }
      }
      X.textBaseline = 'alphabetic';
    });
    foot(X, o.src);
  }
  base.voronoi = voronoi; base.radial = radial; base.thenNow = thenNow; base.compare = compare;
})();
