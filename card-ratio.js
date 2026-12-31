/* 카드 PNG 저장 비율 — 4:5(기본) · 1:1 · 7:5 · 16:9 (2026-11)
   모든 탭의 저장은 '1080·S × 1350·S 캔버스를 만들고 ctx.scale(S,S) 한 뒤 1080×1350 기준으로 그린다'.
   그 scale(S,S) 순간을 잡아, 고른 비율이 4:5가 아니면 캔버스 크기를 바꾸고 그리기를 그 비율에 맞게 옮긴다.
     · 가로는 넓게(sx), 세로는 sy 로 — 글자·원·로고·선 굵기는 sy 하나로만 키워 찌그러지지 않는다
     · 제목(위)·출처(아래) 줄은 펼치지 않고 왼쪽 끝에 붙인다
     · 1:1 은 출처·@돈굴돈굴 없이, 7:5·16:9 는 @돈굴돈굴만 뺀다 (인스타그램용이 아니라 데드존 없이 꽉)
     · 원형 그래프 탭은 window.CARD_RATIO_CAP = 1 로 가로를 펼치지 않는다
   각 탭은 이 파일만 불러오면 되고, 저장 단추 옆에 '비율' 고르기가 붙는다. */
(function () {
  'use strict';
  var R = { '45': [1080, 1350, '4:5'], '11': [1080, 1080, '1:1'], '75': [1512, 1080, '7:5'], '169': [1920, 1080, '16:9'] };
  var cur = '45';
  try { var sv = localStorage.getItem('cardRatio'); if (R[sv]) cur = sv; } catch (e) { /* 저장소를 못 쓰면 기본 */ }
  var P = CanvasRenderingContext2D.prototype, O = {};
  ['setTransform', 'resetTransform', 'getTransform', 'scale', 'fillText', 'strokeText', 'measureText', 'arc', 'drawImage', 'stroke', 'fillRect', 'putImageData'].forEach(function (n) { O[n] = P[n]; });
  var M = new WeakMap();            // 바꿔 그리는 중인 ctx → 설정
  var DONE = new WeakSet();          // 비율을 바꾼 캔버스 — 저장할 때 빈 곳(원형 그림 탭의 양옆 등)을 바탕색으로 채운다
  function filled(cv) {
    var t = document.createElement('canvas'); t.width = cv.width; t.height = cv.height; var g = t.getContext('2d');
    var px = cv.getContext('2d').getImageData(Math.round(cv.width / 2), 4, 1, 1).data;
    g.fillStyle = px[3] ? 'rgb(' + px[0] + ',' + px[1] + ',' + px[2] + ')' : '#F7F6F2'; O.fillRect.call(g, 0, 0, t.width, t.height);
    O.drawImage.call(g, cv, 0, 0); return t;
  }
  var tb0 = HTMLCanvasElement.prototype.toBlob, tu0 = HTMLCanvasElement.prototype.toDataURL;
  HTMLCanvasElement.prototype.toBlob = function () { return tb0.apply(DONE.has(this) ? filled(this) : this, arguments); };
  HTMLCanvasElement.prototype.toDataURL = function () { return tu0.apply(DONE.has(this) ? filled(this) : this, arguments); };

  function setup(ctx, S) {
    var r = R[cur], W = r[0], H = r[1], one = cur === '11', cap = +window.CARD_RATIO_CAP || 99;
    var x0 = 70, x1 = 1010, y0 = 95, y1 = one ? 1165 : 1235, m = 40, TB = window.CARD_RATIO_TB || 285, FB = 1165;
    var sy = (H - 2 * m) / (y1 - y0), sx = Math.min((W - 2 * m) / (x1 - x0), sy * cap);
    var tx = W / 2 - (x0 + x1) / 2 * sx;
    if (window.CARD_RATIO_FLEX && !one) {          // 넓은 폭을 아는 그림(가로 막대 등): 펼치지 않고 그 그림이 오른쪽 끝을 넓혀 그린다
      sx = sy; tx = m - x0 * sy;
      ctx.__cardR = (W - m - tx) / sx - (x1 - 980);
    } else ctx.__cardR = 0;
    ctx.__cardAR = W / H; ctx.__cardBoost = 0; ctx.__cardK = sy / sx;   // 가로 1 이 세로 1 의 몇 배로 그려지는지 (원·간격을 맞출 때)                           // 그리는 쪽이 넓은 비율인지 알 수 있게 (두 열로 나누기 등)
    var c = { boxes: [], boost: W / H > 1.2 && !(+window.CARD_RATIO_CAP) && !window.CARD_RATIO_NOBOOST, edge: true, S: S, W: W, H: H, one: one, sx: sx, sy: sy, k: sy / sx, tx: tx, ty: m - y0 * sy, x0: x0, m: m, TB: TB, FB: FB, y1: y1 };
    var cv = ctx.canvas; cv.width = W * S; cv.height = H * S;         // 크기를 바꾸면 그리기 상태가 처음으로 돌아간다
    M.set(ctx, c); DONE.add(cv); base(ctx, c, 1, 0, 0, 1, 0, 0);
  }
  function base(ctx, c, a, b, cc, d, e, f) {      // 1080×1350 기준 변환 → 실제 픽셀
    var S = c.S; O.setTransform.call(ctx, S * c.sx * a, S * c.sy * b, S * c.sx * cc, S * c.sy * d, S * (c.sx * e + c.tx), S * (c.sy * f + c.ty));
  }
  // 지금 변환에서 (x, y) 가 제목·바닥 줄이면 펼치지 않은 x 로 바꾼다. ly: 1080×1350 기준 세로 위치
  // (x, y) 가 제목·바닥 줄인지 — ly: 1080×1350 기준 세로 위치
  function band(ctx, c, x, y, isText) {
    var t = O.getTransform.call(ctx), dy = t.b * x + t.d * y + t.f;
    var ly = (dy / c.S - c.ty) / c.sy, fpx = +((/(\d+(?:\.\d+)?)px/.exec(ctx.font) || [])[1] || 0);
    c.edge = ly < c.TB || ly > c.FB || (isText && window.CARD_RATIO_BIGTITLE !== false && ly < 340 && fpx >= 40);   // 큰 글자의 둘째 줄 제목도 제목으로
    c.ly = ly;
    return c.edge;
  }
  // 제목·바닥 줄은 펼치지 않는다: 지금 변환 앞에 '가로를 세로 배율로 되돌리고 왼쪽 끝에 붙이는' 변환을 얹어 원래 함수로 그린다
  // (회전·원·국기 그림도 그대로 맞는다)
  function asEdge(ctx, c, fn, args) {
    var t = O.getTransform.call(ctx), k = c.k, e0 = c.S * (c.m - c.x0 * c.sy) - k * c.S * c.tx;
    ctx.save(); O.setTransform.call(ctx, k * t.a, t.b, k * t.c, t.d, k * t.e + e0, t.f);
    var r = fn.apply(ctx, args); ctx.restore(); return r;
  }
  P.scale = function (a, b) {
    var cv = this.canvas, S = a;
    if (cur !== '45' && a === b && a >= 2 && a <= 4 && cv && cv.width === 1080 * S && cv.height === 1350 * S && !M.has(this) && cv !== window.__cardRatioSkip) { setup(this, S); return; }
    return O.scale.apply(this, arguments);
  };
  P.setTransform = function () {
    var c = M.get(this); if (!c) return O.setTransform.apply(this, arguments);
    var a = arguments; if (a.length === 1) { var t = a[0]; a = [t.a, t.b, t.c, t.d, t.e, t.f]; }
    if (a[0] === 1 && a[3] === 1 && !a[1] && !a[2] && !a[4] && !a[5]) return base(this, c, 1, 0, 0, 1, 0, 0);
    base(this, c, a[0] / c.S, a[1] / c.S, a[2] / c.S, a[3] / c.S, a[4] / c.S, a[5] / c.S);   // 이미 S배로 준 변환
  };
  P.resetTransform = function () { var c = M.get(this); if (!c) return O.resetTransform.call(this); base(this, c, 1, 0, 0, 1, 0, 0); };
  // 넓은 비율(7:5·16:9)은 세로가 1080 이라 글자가 4:5 의 88% 로 줄어든다. 큰 글자(제목·큰 숫자)는 그래도 충분하지만
  // 축 눈금·날짜·작은 숫자(30px 이하)는 15~16px 까지 내려가 읽기 어렵다 → 작은 글자만 키운다 (26px 이상 14% · 18px 이하 38%).
  // 그림이 가로로 넓어져 자리가 남는다. 제목 줄(꼬리표 글자 등 바탕 칸이 따로 있는 글자)은 건드리지 않는다.
  function boostPx(px) { return px <= 30 ? px * (1.14 + 0.24 * Math.max(0, Math.min(1, (26 - px) / 8))) : px; }   // 4:5 와 같은 크기(÷0.88)에 더해 작은 글자일수록 더 — 18px 은 38%, 22px 은 26%, 26px 이상은 14%
  function boosted(ctx, c) {
    if (!c.boost) return null;
    var f = ctx.font, m = /(\d+(?:\.\d+)?)px/.exec(f); if (!m) return null;
    var px = +m[1], nx = boostPx(px); if (nx === px) return null;
    ctx.font = f.replace(m[0], (Math.round(nx * 10) / 10) + 'px'); return f;
  }
  // ---- 바닥 글 고치기 (2026-11): 모든 탭의 왼쪽 아래(기준)·오른쪽 아래(@돈굴돈굴)를 사용자가 바꾼다
  //   카드마다 바닥 줄 그리는 코드가 달라서, 글자를 그리는 순간 '바닥 줄 왼쪽 글'·'@돈굴돈굴'을 알아보고 바꿔 그린다.
  //   왼쪽 글이 여러 조각(기준 + 자료)이면 첫 조각 자리에 고친 글 하나만 그린다. 비우면 원래대로(자동).
  var FT = { L: '', R: null };
  try { var hv = localStorage.getItem('cardHandle'); if (hv != null && hv !== '@돈굴돈굴') FT.R = hv; } catch (e) { /* 기본 */ }
  var FTDONE = new WeakSet(), LIN = null, AUTO = [], CUR = [], ORIG = null;
  function footLy(ctx, x, y) {                   // 1080×1350 기준 세로 위치와 가로 위치 (카드가 아니면 null)
    var t = O.getTransform.call(ctx), cv = ctx.canvas, c = M.get(ctx);
    var dx = t.a * x + t.c * y + t.e, dy = t.b * x + t.d * y + t.f;
    if (c) return [(dy / c.S - c.ty) / c.sy, (dx / c.S - c.tx) / c.sx];
    if (!cv || !cv.height || Math.abs(cv.width / cv.height - 0.8) > 0.01) return null;
    var k = cv.height / 1350; return [dy / k, dx / k];
  }
  function footSwap(ctx, t, x, y) {              // 바꿔 그릴 글 · false 면 그리지 않는다 · undefined 면 그대로
    if (!FT.L && FT.R == null && !LIN) return undefined;
    var s = String(t);
    if (/^@돈굴돈굴$/.test(s)) {
      var cv0 = ctx.canvas;
      if (FT.L && !FTDONE.has(cv0) && ctx.textAlign === 'right') {     // 왼쪽 아래 글이 없는 카드(그때 샀다면 등)는 @돈굴돈굴과 같은 줄 왼쪽 끝에
        var q0 = footLy(ctx, x, y), q1 = footLy(ctx, x + 10, y);
        if (q0 && q1 && q0[0] >= 1195 && q1[1] !== q0[1]) {
          FTDONE.add(cv0); Promise.resolve().then(function () { FTDONE.delete(cv0); });
          var al = ctx.textAlign; ctx.textAlign = 'left'; FTIN = 1;
          try { FTME.call(ctx, FT.L, x - (2 * q0[1] - 1080) * 10 / (q1[1] - q0[1]), y); } finally { FTIN = 0; ctx.textAlign = al; }
        }
      }
      if (FT.R != null) return M.has(ctx) ? false : (FT.R || false);   // 7:5·16:9 는 원래도 오른쪽 아래를 뺀다
      return undefined;
    }
    if (/@돈굴/.test(s) || !(ctx.textAlign === 'left' || ctx.textAlign === 'start')) return undefined;
    if (!FT.L && !LIN) return undefined;
    var p = footLy(ctx, x, y); if (!p || p[0] < 1195 || p[0] > 1340 || p[1] > 540) return undefined;
    if (!FT.L) {                                 // 고치지 않았으면 지금 카드의 글을 입력칸에 그대로 보여 준다 (거기서 고치면 된다)
      if (!AUTO.length) Promise.resolve().then(function () { var v = AUTO.join('').trim(); AUTO = []; ORIG = v; if (LIN && !FT.L && document.activeElement !== LIN && v) LIN.value = v; });
      AUTO.push(s); return undefined;
    }
    if (!CUR.length) Promise.resolve().then(function () {   // 고친 뒤 회사·기간이 바뀌어 원래 글이 달라지면 고친 글을 버리고 새 글로
      var v = CUR.join('').trim(); CUR = [];
      if (ORIG == null) ORIG = v;
      else if (v !== ORIG && FT.L) { FT.L = ''; ORIG = null; if (LIN) LIN.value = v; redraw(); }
    });
    CUR.push(s);
    var cv = ctx.canvas; if (FTDONE.has(cv)) return false;
    FTDONE.add(cv); Promise.resolve().then(function () { FTDONE.delete(cv); });   // 이번 그리기에서 첫 조각만
    return FT.L;
  }
  // 4:5 기본 카드와 고해상도 PNG의 작은 글리프 돌출만 보정한다.
  // 넓은 비율·별도 편집 레이어·안전 영역보다 큰 문구는 원래 배치대로 둔다.
  function insetText(ctx, text, x, y, mw) {
    var cv = ctx.canvas, k = cv.height / 1350;
    if (k < 1 || cv.width !== 1080 * k || (!cv.id && k === 1) || FTIN) return;
    var t = O.getTransform.call(ctx), det = t.a * t.d - t.b * t.c;
    if (!det) return;
    var m = ctx.measureText(text), scale = mw && mw < m.width ? mw / m.width : 1;
    var l = x - m.actualBoundingBoxLeft * scale, r = x + m.actualBoundingBoxRight * scale;
    var u = y - m.actualBoundingBoxAscent, b = y + m.actualBoundingBoxDescent;
    var min = Math.min, max = Math.max;
    var left = t.e + min(t.a*l,t.a*r) + min(t.c*u,t.c*b), right = t.e + max(t.a*l,t.a*r) + max(t.c*u,t.c*b);
    var top = t.f + min(t.b*l,t.b*r) + min(t.d*u,t.d*b), bottom = t.f + max(t.b*l,t.b*r) + max(t.d*u,t.d*b);
    if (right-left > 880*k || bottom-top > 1080*k) return;
    var dx = max(0,100*k-left) - max(0,right-980*k), dy = max(0,135*k-top) - max(0,bottom-1215*k);
    if ((!dx && !dy) || max(Math.abs(dx),Math.abs(dy)) > 18*k) return;
    // 글꼴의 소수점 반올림을 고려해 실제 위반 방향에만 여유를 둔다.
    dx += Math.sign(dx) * k;
    dy += Math.sign(dy) * k;
    return [x + (dx*t.d-dy*t.c)/det, y + (dy*t.a-dx*t.b)/det];
  }
  var FTIN = 0;
  function txt(fn) {
    var me = function (t, x, y, mw) {
      if (this.canvas === DISP) poke();
      var sw = FTIN ? undefined : footSwap(this, t, x, y);
      if (sw === false) return;
      if (sw !== undefined) { FTIN = 1; try { return me.call(this, sw, x, y); } finally { FTIN = 0; } }   // 고친 글은 최대 폭 없이 (줄이지 않게)
      var c = M.get(this);
      if (!c) {
        var pt = insetText(this, t, x, y, mw);
        if (pt) { arguments[1] = pt[0]; arguments[2] = pt[1]; }
        return fn.apply(this, arguments);
      }
      if (/@돈굴/.test(String(t))) return;
      if (band(this, c, x, y, true)) {
        if (c.one && c.ly > c.FB) return;                                                     // 1:1 은 출처 줄도 뺀다
        var f0 = c.ly > c.FB ? boosted(this, c) : null, lift = c.ly > c.y1 - 8 ? c.y1 - 8 - c.ly : 0;   // 바닥 출처 줄은 키운다
        if (lift) { this.save(); this.translate(0, lift); }        // 4:5 맨 아래(1318 등)에 적은 출처는 넓은 비율에서 화면 밖 — 안으로 올린다 (주주 탭)
        var r0 = asEdge(this, c, fn, arguments); if (lift) this.restore();
        if (f0) this.font = f0; return r0;
      }
      var f1 = boosted(this, c);
      if (c.boost && String(t).trim()) {   // 글자 자리를 적어 둔다 — 키운 글자끼리 겹치면 저장할 때 키우지 않고 다시 그린다 (CardRatio.overlap)
        var tf = O.getTransform.call(this);
        if (Math.abs(tf.b) < 1e-6 && Math.abs(tf.c) < 1e-6) {
          var px = +((/(\d+(?:\.\d+)?)px/.exec(this.font) || [])[1] || 0), ww = O.measureText.call(this, String(t)).width * c.k, al = this.textAlign, bl = this.textBaseline;
          var bx0 = al === 'center' ? x - ww / 2 : (al === 'right' || al === 'end') ? x - ww : x;
          var by0 = bl === 'top' ? y : bl === 'middle' ? y - px / 2 : bl === 'bottom' ? y - px : y - px * 0.8;
          var p0 = [tf.a * bx0 + tf.e, tf.d * by0 + tf.f], p1 = [tf.a * (bx0 + ww) + tf.e, tf.d * (by0 + px * 0.95) + tf.f];
          c.boxes.push([Math.min(p0[0], p1[0]), Math.min(p0[1], p1[1]), Math.max(p0[0], p1[0]), Math.max(p0[1], p1[1]), String(t)]);
        }
      }
      this.save(); this.translate(x, y); O.scale.call(this, c.k, 1);
      fn.call(this, t, 0, 0, mw == null ? undefined : mw / c.k); this.restore();
      if (f1) this.font = f1;
    };
    return me;
  }
  // 넓은 비율 저장: 키운 글자끼리 겹쳤는지 (같은 글을 두 번 그린 그림자·테두리는 뺀다)
  function overlapOf(ctx) {
    var c = M.get(ctx); if (!c || !c.boost) return false; var B = c.boxes, seen = {};
    B = B.filter(function (b) { var k = b[4] + '|' + Math.round(b[0]) + '|' + Math.round(b[1]); if (seen[k]) return false; seen[k] = 1; return true; });
    for (var i = 0; i < B.length; i++) for (var j = i + 1; j < B.length; j++) {
      var a = B[i], b = B[j], ix = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), iy = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
      if (ix > 2 && iy > 1 && ix * iy > 0.02 * Math.min((a[2] - a[0]) * (a[3] - a[1]), (b[2] - b[0]) * (b[3] - b[1]))) return true;
    }
    return false;
  }
  var FTME = null;
  P.fillText = FTME = txt(O.fillText); P.strokeText = txt(O.strokeText);
  P.measureText = function (t) {
    var c = M.get(this); if (!c || c.edge) return O.measureText.call(this, t);
    var f1 = boosted(this, c), r = O.measureText.call(this, t); if (f1) this.font = f1;   // 키워 그릴 글자는 키운 폭으로 잰다 (자리 맞춤·줄이기가 맞게)
    var w = r.width * c.k;
    return new Proxy(r, { get: function (tg, p) { return p === 'width' ? w : (typeof tg[p] === 'function' ? tg[p].bind(tg) : tg[p]); } });
  };
  P.arc = function (x, y, rad, a0, a1, ccw) {
    var c = M.get(this); if (!c) return O.arc.apply(this, arguments);
    if (band(this, c, x, y)) return asEdge(this, c, O.arc, arguments);
    this.ellipse(x, y, rad * c.k, rad, 0, a0, a1, ccw);
  };
  P.drawImage = function () {
    if (this.canvas === DISP) poke();
    var c = M.get(this), a = Array.prototype.slice.call(arguments); if (!c) return O.drawImage.apply(this, a);
    if (a.length === 3) { var im0 = a[0]; a.push(im0.width || im0.naturalWidth || 0, im0.height || im0.naturalHeight || 0); }   // drawImage(그림, x, y) 도 크기를 붙여서 (종이결 바탕이 이 꼴)
    var n = a.length, dw = a[n - 2], dh = a[n - 1];
    if (dw >= 900 && dh >= 1100) { this.save(); O.setTransform.call(this, 1, 0, 0, 1, 0, 0); a[n - 4] = 0; a[n - 3] = 0; a[n - 2] = c.W * c.S; a[n - 1] = c.H * c.S; O.drawImage.apply(this, a); this.restore(); return; }   // 종이결 바탕은 펼친다
    if (band(this, c, a[n - 4] + dw / 2, a[n - 3] + dh / 2)) { if (c.one && c.ly > c.FB) return; return asEdge(this, c, O.drawImage, a); }
    var cx = a[n - 4] + dw / 2, nw = dw * c.k;
    a[n - 4] = cx - nw / 2; a[n - 2] = nw; return O.drawImage.apply(this, a);
  };
  P.fillRect = function (x, y, w, h) {
    if (this.canvas === DISP) poke();
    var c = M.get(this); if (!c) return O.fillRect.apply(this, arguments);
    if (w >= 1000 && h >= 1100 || w >= c.W * c.S * 0.9) { this.save(); O.setTransform.call(this, 1, 0, 0, 1, 0, 0); O.fillRect.call(this, 0, 0, c.W * c.S, c.H * c.S); this.restore(); return; }
    if (c.one && h <= 3 && band(this, c, x, y) && c.ly > c.FB) return;
    if (band(this, c, x + w / 2, y + h / 2) && h <= 80 && w <= 700) { if (c.one && c.ly > c.FB) return; return asEdge(this, c, O.fillRect, arguments); }   // 제목 옆 작은 칸(꼬리표 등)도 제목과 같이 · 1:1 은 바닥 가는 선도 뺀다
    return O.fillRect.apply(this, arguments);
  };
  // 제목 옆 꼬리표 바탕(둥근 칸)도 글자와 같이 왼쪽 끝에 붙인다 — 길에 넣는 순간의 변환으로 점이 정해지므로 asEdge 로 감싸면 된다
  // (예: '그때 샀다면' 제목 옆 '2016 ~ 2026년' 바탕이 글자와 떨어져 길게 늘어나던 것)
  if (P.roundRect) {
    O.roundRect = P.roundRect;
    P.roundRect = function (x, y, w, h) {
      var c = M.get(this); if (!c) return O.roundRect.apply(this, arguments);
      if (band(this, c, x + w / 2, y + h / 2) && h <= 80 && w <= 700) return asEdge(this, c, O.roundRect, arguments);
      return O.roundRect.apply(this, arguments);
    };
  }
  P.putImageData = function (im, x, y) {
    var c = M.get(this); if (!c || im.width < 1000) return O.putImageData.apply(this, arguments);
    var t = document.createElement('canvas'); t.width = im.width; t.height = im.height; t.getContext('2d').putImageData(im, 0, 0);
    this.save(); O.setTransform.call(this, 1, 0, 0, 1, 0, 0); O.drawImage.call(this, t, 0, 0, c.W * c.S, c.H * c.S); this.restore();
  };
  P.stroke = function () {
    var c = M.get(this); if (!c) return O.stroke.apply(this, arguments);
    this.save(); var t = O.getTransform.call(this); O.setTransform.call(this, t.a * c.k, 0, 0, t.d, 0, 0); O.stroke.apply(this, arguments); this.restore();   // 선 굵기는 세로 배율로만
  };

  // ---- 미리보기: 4:5 가 아니면 화면 카드 대신 '저장될 그림'을 보여 준다
  //   저장 단추를 몰래 눌러 만든 그림(내려받기는 막는다)을 화면 카드 자리에 띄운다. 카드가 다시 그려지면 잠시 뒤 다시 만든다.
  var DISP = null, IMG = null, BTN = null, CAP = 0, busy = 0, tmr = 0;
  var aclick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (CAP && /\.png$/i.test(this.download)) { CAP = 0; show(this.href); if (pend) setTimeout(refresh, 50); return; }
    return aclick.apply(this, arguments);
  };
  // 미리보기가 완성되기 전에는 원본을 유지한다. 늦게 온 이전 비율은 표시하지 않는다.
  var generation = 0, retry;
  function original(failed) {
    generation++;
    if (IMG) { IMG.style.display = 'none'; IMG.removeAttribute('src'); }
    if (DISP) DISP.style.display = '';
    if (retry) retry.hidden = !failed;
  }
  function show(url) {
    if (!IMG || cur === '45' || BTN.disabled) return;
    var id = ++generation, im = new Image();
    im.onload = function () {
      if (id !== generation || cur === '45' || BTN.disabled) return;
      IMG.src = im.src; IMG.style.display = 'block'; DISP.style.display = 'none';
      retry.hidden = true; busy = Date.now();
    };
    im.onerror = function () { if (id === generation) original(true); };
    im.src = url;
  }
  function poke() {
    if (cur === '45' || !BTN || BTN.disabled) return;
    if (CAP) { pend = 1; return; }
    if (!BTN.renderPreview && Date.now() - busy < 700) return;
    clearTimeout(tmr); tmr = setTimeout(refresh, 450);
  }
  var pend = 0;
  function refresh() {
    if (cur === '45' || !BTN || BTN.disabled) return;
    // 인포그래픽은 저장용 3배 PNG와 다운로드 동작 없이 동일한 좌표계로 한 번만 그린다.
    if (BTN.renderPreview) {
      clearTimeout(tmr);
      try {
        var cv = BTN.renderPreview(function (ctx) { setup(ctx, 1); });
        if (!cv) return original(false);
        show(cv.toDataURL('image/png'));
      } catch (e) { original(true); }
      return;
    }
    if (CAP) { pend = 1; return; }                // 만드는 중이면 끝난 뒤 한 번 더
    var tok = CAP = Date.now(); busy = tok; pend = 0;
    try { BTN.click(); } catch (e) { CAP = 0; }
    setTimeout(function () { if (CAP === tok) CAP = 0; if (pend) refresh(); }, 20000);   // 영상 미리보기 등으로 바쁠 때 늦게 끝나도 진짜 내려받기로 새지 않게 (예전 4초)
  }
  function view() {
    if (!DISP) return;
    var on = cur !== '45';
    if (!IMG) {
      IMG = document.createElement('img'); IMG.alt = '저장될 카드 미리보기';
      IMG.className = DISP.className; IMG.style.cssText = DISP.style.cssText;
      IMG.style.width = '100%'; IMG.style.height = 'auto'; IMG.style.display = 'none';
      DISP.parentNode.insertBefore(IMG, DISP.nextSibling);
    }
    clearTimeout(tmr); original(false);
    if (on) refresh();
  }

  // ---- 저장 단추 옆 '비율' 고르기
  function mount() {
    var btn = document.getElementById('btn-png') || document.getElementById('c-dl') || document.getElementById('dl');
    if (!btn || document.getElementById('card-ratio')) return;
    var w = document.createElement('label'); w.className = 'card-ratio'; w.style.cssText = 'display:flex;align-items:center;gap:8px;font-weight:700;font-size:14px;margin:6px 0';
    w.innerHTML = '비율 <select id="card-ratio" style="flex:1;min-height:38px;border-radius:6px;padding:4px 8px;font:inherit">' +
      Object.keys(R).map(function (k) { return '<option value="' + k + '"' + (k === cur ? ' selected' : '') + '>' + R[k][2] + ' (' + R[k][0] + '×' + R[k][1] + ')' + (k === '45' ? ' · 기본' : k === '11' ? ' · 출처 없이' : '') + '</option>'; }).join('') + '</select>';
    btn.parentNode.insertBefore(w, btn);
    BTN = btn;
    // 자료를 다시 받는 동안에는 직전 종목의 미리보기를 남기지 않는다.
    new MutationObserver(function () {
      if (cur === '45') return;
      if (btn.disabled) {
        clearTimeout(tmr); original(false);
      } else {
        clearTimeout(tmr);
        tmr = setTimeout(refresh, 450);
      }
    }).observe(btn, { attributes: true, attributeFilter: ['disabled'] });
    DISP = ['card', 'card-canvas', 'cv'].map(function (id) { return document.getElementById(id); }).filter(function (c) { return c && c.tagName === 'CANVAS'; })[0] || null;
    var note = document.createElement('div'); note.style.cssText = 'font-size:12px;opacity:.7;margin:-2px 0 6px'; note.textContent = '4:5 가 아니면 미리보기도 그 비율로 보여요 · 사진 위치 옮기기는 4:5 에서';
    btn.parentNode.insertBefore(note, btn);
    retry = document.createElement('button'); retry.type = 'button'; retry.hidden = true;
    retry.textContent = '원본 4:5 표시 중 · 선택한 비율 다시 보기';
    retry.onclick = refresh;
    if (DISP) DISP.parentNode.insertBefore(retry, DISP.nextSibling);
    w.querySelector('select').addEventListener('change', function () { choose(this.value); });
    // 사진 비율과 영상 비율은 하나로 움직인다 — 어느 쪽에서 바꿔도 같이 (2026-11)
    choose = function (k, quiet) {
      if (!R[k] || k === cur) return;
      cur = k; try { localStorage.setItem('cardRatio', cur); } catch (e) { /* 무시 */ }
      var sel = document.getElementById('card-ratio'); if (sel && sel.value !== k) sel.value = k;
      label(); view();
      if (!quiet) try { window.dispatchEvent(new CustomEvent('cardratio', { detail: k })); } catch (e) { /* 무시 */ }
    };
    function label() {     // 단추 글자의 크기 표시도 고른 비율로
      var r = R[cur], m = btn.textContent.match(/\((\d+)×(\d+)\)/);
      if (m) btn.textContent = btn.textContent.replace(m[0], '(' + r[0] * 3 + '×' + r[1] * 3 + ')');
    }
    label();
    if (cur !== '45') setTimeout(view, 1500);   // 처음 그릴 때까지 기다렸다가
    footUI(btn);
  }
  // 바닥 글 입력칸 — 탭에 이미 있는 칸(돈의 흐름·인포그래픽의 '왼쪽 아래 글', 실적 탭의 '@돈굴돈굴' 칸)은 그대로 두고 없는 것만
  function redraw() {
    if (typeof window.__cardRedraw === 'function') return window.__cardRedraw();
    var b = document.getElementById('btn-mode'), r = document.documentElement; if (!b) return;
    r.setAttribute('data-mode', r.getAttribute('data-mode') === 'dark' ? 'light' : 'dark'); b.click();   // 모드 단추는 '바꾸고 다시 그리기' — 미리 뒤집어 두면 그대로인 채 다시 그린다
  }
  function footUI(btn) {
    var hasL = document.getElementById('c-src') || document.getElementById('f-basis'), hasR = document.getElementById('handle');
    if (hasL && hasR) return;
    var box = document.createElement('div'); box.className = 'card-foot'; box.style.cssText = 'display:flex;flex-wrap:wrap;align-items:flex-start;gap:8px;margin:6px 0;flex:1 1 100%;width:100%;box-sizing:border-box';
    var css = 'flex:none;width:100%;box-sizing:border-box;height:38px;border-radius:6px;padding:4px 8px;font:inherit;font-size:14px;border:1px solid var(--border-strong,#ccc);background:var(--bg,#fff);color:var(--text,#111)';
    function field(lab, ph, val, on) {
      var l = document.createElement('label'); l.style.cssText = 'display:flex;flex-direction:column;align-items:stretch;gap:4px;flex:1 1 200px;min-width:0;font-weight:700;font-size:13px';
      l.textContent = lab; var i = document.createElement('input'); i.type = 'text'; i.autocomplete = 'off'; i.placeholder = ph; i.value = val; i.style.cssText = css;
      var tm = 0; i.addEventListener('input', function () { on(i.value); clearTimeout(tm); tm = setTimeout(redraw, 120); });
      l.appendChild(i); box.appendChild(l); return i;
    }
    if (!hasL) { LIN = field('왼쪽 아래 글', '비우면 처음 글(기준 날짜)로', '', function (v) { FT.L = v.trim(); if (FT.L === ORIG) FT.L = ''; }); redraw(); }
    if (!hasR) field('오른쪽 아래 글', '비우면 안 보임', FT.R == null ? '@돈굴돈굴' : FT.R, function (v) {
      FT.R = v === '@돈굴돈굴' ? null : v.trim();
      try { if (FT.R == null) localStorage.removeItem('cardHandle'); else localStorage.setItem('cardHandle', FT.R); } catch (e) { /* 무시 */ }
    });
    btn.parentNode.insertBefore(box, btn);
  }
  // 영상용: 고른 비율(key)로 프레임을 거듭 그리는 캔버스 — 첫 프레임에 비율을 바꾸고, 다음부터는 같은 변환으로 다시 그린다
  //   begin() 이 돌려준 ctx 에 1080×1350 기준으로 그리면 된다. canvas 크기는 W·2 × H·2 (4:5 는 2160×2700)
  function frame(key) {
    if (!R[key]) key = '45';
    var cv = document.createElement('canvas'); cv.width = 2160; cv.height = 2700;
    var ctx = cv.getContext('2d'), first = true;
    return { canvas: cv, key: key, W: R[key][0], H: R[key][1], begin: function () {
      if (key === '45') { O.setTransform.call(ctx, 2, 0, 0, 2, 0, 0); return ctx; }
      if (first) { first = false; O.setTransform.call(ctx, 1, 0, 0, 1, 0, 0); var k0 = cur; cur = key; try { ctx.scale(2, 2); } finally { cur = k0; } }
      else ctx.setTransform(1, 0, 0, 1, 0, 0);
      return ctx;
    } };
  }
  var choose = function (k) { if (R[k]) cur = k; };
  // 내려받기/화면 캔버스를 건드리지 않고 같은 좌표계로 1배 영상 표면을 만든다.
  function prepareMotion(ctx) {
    ctx.canvas.width = 1080; ctx.canvas.height = 1350;
    if (cur !== '45') setup(ctx, 1);
    return function () {
      var c = M.get(ctx);
      if (c) c.boxes.length = 0;
      FTDONE.delete(ctx.canvas);
    };
  }
  window.CardRatio = { prepareMotion: prepareMotion, overlap: overlapOf, get: function () { return cur; }, set: function (k) { if (R[k]) cur = k; }, choose: function (k, q) { choose(k, q); }, sizes: R, frame: frame };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
