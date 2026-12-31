// 공통 좌표·눈금·글자 배치. 금액 표시는 각 시장의 환산 방식에 맡긴다.
window.createEarningsCharts = function (TOKENS, fmtAmount, options) {
  'use strict';
  var unlisted = !!options.unlisted;
  function font(w, s) { return w + ' ' + s + 'px "Noto Sans KR"'; }

  function niceStep(range, target) {
    var raw = (range || 1) / Math.max(1, target);
    var mag = Math.pow(10, Math.floor(Math.log10(raw)));
    var n = raw / mag, sm;
    if (n <= 1) sm = 1; else if (n <= 2) sm = 2; else if (n <= 2.5) sm = 2.5;
    else if (n <= 5) sm = 5; else sm = 10;
    return sm * mag;
  }

  function axisFor(values, targetTicks) {
    var mx = Math.max.apply(null, values.concat([0]));
    var mn = Math.min.apply(null, values.concat([0]));
    var span = (mx - mn) || 1;
    var top = mx + span * 0.14;
    var bot = mn < 0 ? mn - span * 0.14 : 0;
    var step = niceStep(top - bot, targetTicks || 4);
    var ticks = [];
    for (var k = Math.ceil(bot / step); k <= Math.floor(top / step); k++) ticks.push(k * step || 0);   // -0 이 '-0' 으로 찍히지 않게
    if (ticks.length < 3 && (targetTicks || 4) < 32) return axisFor(values, (targetTicks || 4) * 2);           // 눈금이 하나·둘뿐이면 더 촘촘히 (토스 영업이익률 0.0% 하나만 나오던 것)
    return { min: bot, max: top, step: step, ticks: ticks };
  }

  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // 비상장 카드의 밝은 바탕에서 값의 색 대비를 유지한다.
  function onPaper(c) {
    if (!/^#[0-9a-f]{6}$/i.test(c)) return c;
    function lin(v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
    var rgb = [1, 3, 5].map(function (k) { return parseInt(c.substr(k, 2), 16); }), ink = [16, 18, 22], paper = 0.955;
    for (var t = 0; t < 12; t++) {
      var L = 0.2126 * lin(rgb[0]) + 0.7152 * lin(rgb[1]) + 0.0722 * lin(rgb[2]);
      if ((paper + 0.05) / (L + 0.05) >= 3) break;
      rgb = rgb.map(function (v, i) { return v + (ink[i] - v) * 0.15; });
    }
    return '#' + rgb.map(function (v) { return ('0' + Math.round(v).toString(16)).slice(-2); }).join('');
  }

  function drawCardChart(ctx, ox, oy, W, H, rows, colors, unit, spec, showLine) {
    var T = TOKENS.card;
    var padT = 10, padB = 62;
    var barDefs = spec.bars, nBars = barDefs.length;
    var lineKey = spec.line.key;

    var barVals = [];
    rows.forEach(function (r) {
      barDefs.forEach(function (b) { barVals.push(r[b.key] || 0); });
    });
    var A = axisFor(barVals, 4);
    var B = axisFor(rows.map(function (r) { return r[lineKey]; }), 3);

    ctx.font = font(600, T.type.tick);
    var lw = 0, rw = 0;
    A.ticks.forEach(function (t) { lw = Math.max(lw, ctx.measureText(fmtAmount(t, unit)).width); });
    if (showLine) {
      B.ticks.forEach(function (t) { rw = Math.max(rw, ctx.measureText(spec.line.fmt(t)).width); });
    }
    var padL = Math.ceil(lw) + 16, padR = showLine ? Math.ceil(rw) + 16 : 12;

    var plotL = ox + padL, plotR = ox + W - padR;
    var plotT = oy + padT, plotB = oy + H - padB;
    var plotW = plotR - plotL, plotH = plotB - plotT;
    var n = rows.length, slot = plotW / n;
    var gw = Math.min(slot * (nBars === 1 ? 0.46 : 0.62),
                      T.barMaxGroup * (nBars === 1 ? 0.55 : 1));
    var bw = gw / nBars;
    var allVals = n <= T.valueLabelMax, showVals = true;   // 구간이 많으면 맨 끝(최신) 막대에만 값을 적는다 (2026-12)

    function yA(v) { return plotB - ((v - A.min) / (A.max - A.min)) * plotH; }
    function yB(v) { return plotB - ((v - B.min) / (B.max - B.min)) * plotH; }
    var zero = yA(0);

    ctx.save();
    ctx.strokeStyle = T.grid; ctx.lineWidth = 1.5;
    A.ticks.forEach(function (t) {
      if (Math.abs(t) < 1e-9) return;
      var gy = yA(t);
      ctx.beginPath(); ctx.moveTo(plotL, gy); ctx.lineTo(plotR, gy); ctx.stroke();
    });
    ctx.restore();

    ctx.save();
    ctx.font = font(600, T.type.tick);
    ctx.fillStyle = T.tick;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'right';
    A.ticks.forEach(function (t) { ctx.fillText(fmtAmount(!unlisted && Math.abs(t) < 1e-9 ? 0 : t, unit), plotL - 10, yA(t)); });
    if (showLine) {
      ctx.textAlign = 'left';
      B.ticks.forEach(function (t) { ctx.fillText(spec.line.fmt(t), plotR + 10, yB(t)); });
    }
    ctx.restore();
    ctx.textBaseline = 'alphabetic';

    rows.forEach(function (r, i) {
      var gx = plotL + slot * i + (slot - gw) / 2;
      barDefs.forEach(function (b, j) {
        if (r[b.key] == null) return;                                              // 빈 값(영업이익을 공시하지 않은 해)은 막대·숫자를 그리지 않는다
        var v = r[b.key] || 0, y = yA(v);
        var top = v >= 0 ? y : zero, h = Math.abs(zero - y);
        if (h < 1) h = 1;
        ctx.fillStyle = colors[b.color];
        if (!unlisted) ctx.globalAlpha = r.partial ? 0.55 : 1;                      // 올해 누적(아직 1년이 안 찬 막대)은 옅게
        if (ctx.motion) {
          h *= ctx.motion.step(i, rows.length, .43);
          if (!h) { ctx.globalAlpha = 1; return; }
          top = v >= 0 ? zero - h : zero;
        }
        roundRect(ctx, gx + bw * j, top, bw - (nBars === 1 ? 0 : 4), h, 4);
        ctx.fill();
        if (!unlisted) ctx.globalAlpha = 1;
      });
    });

    // 구간이 적으면 막대 위에 값을 적는다 — 옆 막대·보조 선·다른 글자와 겹치면 자리를 옮긴다 (2026-11)
    // 후보: 막대 바로 위 → 바깥쪽(왼쪽 막대는 왼쪽, 오른쪽 막대는 오른쪽)으로 비켜서 → 한두 칸 더 위. 다 걸리면 적지 않는다
    var labelOps = [];          // 값 글자는 보조 선을 그린 뒤에 얹는다 (바탕을 깐 글자가 선에 가리지 않게)
    if (showVals) {
      // 글자 크기는 예전 화면 그대로 (T.type.valueLabel 은 없는 값이라 눈금 글자 크기로 그려지고 있었다)
      ctx.font = font(700, T.type.tick);
      var vh = T.type.tick * 0.82 + 4;
      var bars = [], lsegs = [], lpts = [], placedB = [];
      rows.forEach(function (r, i) {
        var gx = plotL + slot * i + (slot - gw) / 2;
        barDefs.forEach(function (b, j) {
          if (r[b.key] == null) return;
          var v = r[b.key] || 0, y = yA(v), top = v >= 0 ? y : zero, h = Math.max(1, Math.abs(zero - y));
          bars.push({ i: i, j: j, x: gx + bw * j, y: top, w: bw - (nBars === 1 ? 0 : 4), h: h });
        });
      });
      if (showLine) {
        var prevP = null;
        rows.forEach(function (r, i) {
          var v = r[lineKey];
          if (v === null || v === undefined || isNaN(v)) { prevP = null; return; }
          var p = [plotL + slot * i + slot / 2, yB(v)];
          lpts.push(p);
          if (prevP) lsegs.push([prevP[0], prevP[1], p[0], p[1]]);
          prevP = p;
        });
      }
      var hitSeg = function (sg, b) {
        var x1 = sg[0], y1 = sg[1], x2 = sg[2], y2 = sg[3];
        var L = b[0] - 5, R = b[0] + b[2] + 5, Tt = b[1] - 5, B = b[1] + b[3] + 5;
        if (Math.max(x1, x2) < L || Math.min(x1, x2) > R || Math.max(y1, y2) < Tt || Math.min(y1, y2) > B) return false;
        var t0 = 0, t1 = 1, dx = x2 - x1, dy = y2 - y1;
        var P = [-dx, dx, -dy, dy], Q = [x1 - L, R - x1, y1 - Tt, B - y1];
        for (var k = 0; k < 4; k++) {
          if (P[k] === 0) { if (Q[k] < 0) return false; continue; }
          var tt = Q[k] / P[k];
          if (P[k] < 0) { if (tt > t1) return false; if (tt > t0) t0 = tt; }
          else { if (tt < t0) return false; if (tt < t1) t1 = tt; }
        }
        return true;
      };
      // 양쪽 눈금 글자 자리 — 값 글자는 이 글자들만 피하면 그래프 밖 여백(눈금 사이)까지 나갈 수 있다
      var tickB = [];
      (function () {
        var f0 = ctx.font; ctx.font = font(600, T.type.tick);
        A.ticks.forEach(function (t) { var s = fmtAmount(Math.abs(t) < 1e-9 ? 0 : t, unit), tw = ctx.measureText(s).width; tickB.push([plotL - 10 - tw, yA(t) - T.type.tick * 0.6, tw, T.type.tick * 1.2]); });
        if (showLine) B.ticks.forEach(function (t) { var s = spec.line.fmt(t), tw = ctx.measureText(s).width; tickB.push([plotR + 10, yB(t) - T.type.tick * 0.6, tw, T.type.tick * 1.2]); });
        ctx.font = f0;
      })();
      var freeB = function (b, self) {
        if (b[1] < oy - 4 || b[1] + b[3] > plotB + 2) return false;
        if (b[0] < plotL - 70 || b[0] + b[2] > plotR + 70) return false;
        if (tickB.some(function (q) { return b[0] < q[0] + q[2] + 6 && b[0] + b[2] + 6 > q[0] && b[1] < q[1] + q[3] + 2 && b[1] + b[3] + 2 > q[1]; })) return false;
        if (bars.some(function (q) { return q !== self && b[0] < q.x + q.w + 3 && b[0] + b[2] > q.x - 3 && b[1] < q.y + q.h && b[1] + b[3] > q.y - 3; })) return false;
        if (placedB.some(function (q) { return b[0] < q[0] + q[2] + 4 && b[0] + b[2] + 4 > q[0] && b[1] < q[1] + q[3] && b[1] + b[3] > q[1]; })) return false;
        if (lpts.some(function (d) { return d[0] > b[0] - 10 && d[0] < b[0] + b[2] + 10 && d[1] > b[1] - 10 && d[1] < b[1] + b[3] + 10; })) return false;
        return !lsegs.some(function (sg) { return hitSeg(sg, b); });
      };
      ctx.textAlign = 'left';
      bars.forEach(function (q) {
        if (!allVals && q.i !== n - 1) return;
        var r = rows[q.i], bdef = barDefs[q.j], v = r[bdef.key] || 0;
        var txt = fmtAmount(v, unit), w = ctx.measureText(txt).width;
        var cx = q.x + q.w / 2, out = nBars === 1 ? 0 : (q.j === 0 ? -1 : 1);
        var base = v >= 0 ? q.y - 8 - vh : q.y + q.h + 8;
        var step = v >= 0 ? -vh : vh;
        var cands = [[cx - w / 2, base]];
        if (out) cands.push([out < 0 ? q.x + q.w - w : q.x, base]);        // 바깥쪽으로 비켜서 (막대 끝에 맞춤)
        for (var k = 1; k <= 5; k++) {                                     // 한 칸씩 더 위로 (보조 선을 피해)
          cands.push([cx - w / 2, base + step * k]);
          if (out) cands.push([out < 0 ? q.x + q.w - w : q.x, base + step * k]);
        }
        for (var k2 = 0; k2 <= 5; k2++) cands.push([Math.min(cx - w / 2, plotR - 4 - w), base + step * k2]);   // 맨 오른쪽 막대: 눈금 글자 앞에서 멈춤
        // 그래도 자리가 없으면(바로 옆 막대가 훨씬 높을 때) 같은 묶음 위쪽 빈 곳까지 올라가며 찾는다
        for (var yy = base + step * 6; v >= 0 ? yy > oy - 4 : yy + vh < plotB; yy += step / 2) {
          [q.x, cx - w / 2, q.x + q.w - w, plotR - 4 - w].forEach(function (xx) { cands.push([xx, yy]); });
        }
        // 자기 막대에서 멀리 떨어진 자리는 버린다 — 첫해 값이 맨 오른쪽에 가 붙어 다른 해 값처럼 보이던 것 (퓨리오사 '22 영업이익, 2026-12)
        var near = q.w / 2 + w / 2 + 14;
        cands = cands.filter(function (cd) { return Math.abs(cd[0] + w / 2 - cx) <= near; });
        // 막대 끝 바로 옆(한 칸 안)이 보조 선에만 걸리면 — 멀리 올라가지 말고 거기에 종이색 바탕을 깔고 둔다 (씨싸이트 '26 매출·브랜디 '25 매출이 선 위로 떠 있던 것)
        var closeC = cands.filter(function (cd) { return Math.abs(cd[1] - base) <= Math.abs(step) + 0.5; });
        var lineOk0 = function (b2) { var s0 = lsegs, p0 = lpts; lsegs = []; lpts = []; var ok = freeB(b2, q); lsegs = s0; lpts = p0; return ok; };
        // 막대 바로 위 자리가 꺾은선 점·선에만 걸리면 — 한 칸 위로 띄우지 말고 바깥쪽으로 조금씩 비켜 본다 (인텔 '26.3Q 매출 21.9가 점 위로 떠 있던 것)
        var dirX = out || -1;
        var dotOk = function (b3) { var p0 = lpts; lpts = []; var ok = freeB(b3, q) && !p0.some(function (d) { return d[0] > b3[0] - 4 && d[0] < b3[0] + b3[2] + 4 && d[1] > b3[1] - 4 && d[1] < b3[1] + b3[3] + 4; }); lpts = p0; return ok; };   // 점은 바짝 비켜도 된다
        for (var sh = 0; sh <= w / 2 + 8; sh += 2) {
          var bs = [cx - w / 2 + dirX * sh, base, w, vh];
          if (dotOk(bs)) { placedB.push(bs); labelOps.push([txt, bs, colors[bdef.color], false]); return; }
        }
        if (!unlisted && lineOk0([cx - w / 2, base, w, vh])) { var bl = [cx - w / 2, base, w, vh]; placedB.push(bl); labelOps.push([txt, bl, colors[bdef.color], true]); return; }   // 그래도 걸리면 막대 바로 위에 바탕을 깔고
        // 비상장 가로형은 확대된 숫자가 점을 덮을 수 있어 바탕을 깔기 전에 반 칸 더 확인한다.
        if (unlisted) closeC.push([cx - w / 2, base + step * 1.5]);
        for (var c0 = 0; c0 < closeC.length; c0++) {
          var b0 = [closeC[c0][0], closeC[c0][1], w, vh];
          if (freeB(b0, q)) { placedB.push(b0); labelOps.push([txt, b0, colors[bdef.color], false]); return; }
        }
        for (var c1 = 0; c1 < closeC.length; c1++) {
          var b1 = [closeC[c1][0], closeC[c1][1], w, vh];
          if (lineOk0(b1)) { placedB.push(b1); labelOps.push([txt, b1, colors[bdef.color], true]); return; }
        }
        for (var c = 0; c < cands.length; c++) {
          var b = [cands[c][0], cands[c][1], w, vh];
          if (!freeB(b, q)) continue;
          if (window.__farDbg && Math.abs(b[1] - base) > vh * 1.5) window.__farDbg.push(txt + ' ' + Math.round(Math.abs(b[1] - base) / vh * 10) / 10);   // 점검용 — 막대에서 멀리 놓인 값
          placedB.push(b);
          labelOps.push([txt, b, colors[bdef.color], false]);
          return;
        }
        // 어디에 놓아도 보조 선이 지나가면: 막대 바로 위에 두고 글자 뒤에 종이색 바탕을 깐다 (선 위에 그린다)
        var lineOk = function (b2) { var s0 = lsegs, p0 = lpts; lsegs = []; lpts = []; var ok = freeB(b2, q); lsegs = s0; lpts = p0; return ok; };
        for (var c2 = 0; c2 < cands.length; c2++) {
          var b2 = [cands[c2][0], cands[c2][1], w, vh];
          if (!lineOk(b2)) continue;
          placedB.push(b2);
          labelOps.push([txt, b2, colors[bdef.color], true]);
          return;
        }
        (window.__valMiss = window.__valMiss || []).push(txt);      // 점검용 — 자리를 못 찾아 빠진 값
      });
      ctx.textAlign = 'left';
    }

    if (showLine) {
      ctx.save();
      if (ctx.motion) ctx.motion.trace(ctx, plotL, plotR - plotL, .25, .7);
      ctx.strokeStyle = colors.line; ctx.lineWidth = 5;
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      // 값이 없는 칸(올해 누적 막대의 배당 등)은 선을 거기서 멈춘다
      var has = function (r) { var v = r[lineKey]; return v !== null && v !== undefined && !isNaN(v); };
      var open = false;
      rows.forEach(function (r, i) {
        var cx = plotL + slot * i + slot / 2;
        if (!has(r)) { if (open) { ctx.stroke(); open = false; } return; }
        if (!open) { ctx.beginPath(); ctx.moveTo(cx, yB(r[lineKey])); open = true; }
        else ctx.lineTo(cx, yB(r[lineKey]));
      });
      if (open) ctx.stroke();
      rows.forEach(function (r, i) {
        if (!has(r)) return;
        var cx = plotL + slot * i + slot / 2;
        ctx.fillStyle = colors.line;
        ctx.beginPath();
        ctx.arc(cx, yB(r[lineKey]), i === rows.length - 1 ? 9 : 6, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    }

    if (showLine && ctx.motion) ctx.restore();
    if (labelOps.length) {
      ctx.save();
      ctx.font = font(700, T.type.tick);
      ctx.textAlign = 'left';
      labelOps.forEach(function (op) {
        var b = op[1];
        if (ctx.motion) {
          var column = Math.max(0, Math.min(rows.length - 1, Math.floor((b[0] + b[2] / 2 - plotL) / slot)));
          ctx.globalAlpha = ctx.motion.ease((ctx.motion.step(column, rows.length, .43) - .75) * 4);
        }
        if (op[3]) {
          ctx.fillStyle = T.paper;
          roundRect(ctx, b[0] - 5, b[1] - 1, b[2] + 10, b[3] + 2, 6);
          ctx.fill();
        }
        ctx.fillStyle = unlisted ? onPaper(op[2]) : op[2];
        ctx.fillText(op[0], b[0], b[1] + b[3] - 4);
      });
      ctx.restore();
    }

    ctx.beginPath();
    ctx.strokeStyle = T.axis; ctx.lineWidth = 3;
    ctx.moveTo(plotL, zero); ctx.lineTo(plotR, zero); ctx.stroke();

    ctx.textAlign = 'center';
    rows.forEach(function (r, i) {
      var cx = plotL + slot * i + slot / 2, last = i === rows.length - 1;
      ctx.font = font(last ? 800 : 600, last ? T.type.periodLast : T.type.period);
      ctx.fillStyle = last ? colors.bar2 : T.inkSoft;
      ctx.fillText(r.short, cx, plotB + 32);
      if (r.yearMark) {
        ctx.font = font(600, T.type.year);
        ctx.fillStyle = T.tick;
        // 가로 저장에서 커지는 분기 글자와 연도 사이의 간격을 확보한다.
        ctx.fillText(r.yearMark, cx, plotB + (ctx.canvas.width > ctx.canvas.height ? 69 : 58));
      }
    });
    ctx.textAlign = 'left';
  }

  function drawLineChart(ctx, ox, oy, W, H, rows, colors, unit, spec) {
    var T = TOKENS.card;
    var padT = 46, padB = 62;
    var ser = spec.bars;
    var vals = [];
    rows.forEach(function (r) { ser.forEach(function (s) { var v = r[s.key]; if (v != null && !isNaN(v)) vals.push(v); }); });
    var A = axisFor(vals, 4);

    ctx.font = font(600, T.type.tick);
    var lw = 0;
    A.ticks.forEach(function (t) { lw = Math.max(lw, ctx.measureText(fmtAmount(t, unit)).width); });
    // 마지막 점의 값은 선 끝 오른쪽에 붙여 적는다 — 그 자리를 비워 둔다
    var fs = Math.round((T.valueLabel || 30) * 0.9), lh = fs * 0.82, gapY = 16;
    var lastR = rows[rows.length - 1] || {};
    ctx.font = font(800, fs);
    var endW = 0;
    ser.forEach(function (s) { var v = lastR[s.key]; if (v != null && !isNaN(v)) endW = Math.max(endW, ctx.measureText(fmtAmount(v, unit)).width); });
    var padL = Math.ceil(lw) + 16;
    var n = rows.length;
    var slot0 = (W - padL - 12) / n;
    var padR = Math.max(12, Math.ceil(endW) + 22 - slot0 / 2);
    var plotL = ox + padL, plotR = ox + W - padR;
    var plotT = oy + padT, plotB = oy + H - padB;
    var plotH = plotB - plotT;
    var slot = (plotR - plotL) / n;
    function yA(v) { return plotB - ((v - A.min) / (A.max - A.min)) * plotH; }
    function xA(i) { return plotL + slot * i + slot / 2; }
    var zero = yA(0);

    ctx.save();
    ctx.strokeStyle = T.grid; ctx.lineWidth = 1.5;
    A.ticks.forEach(function (t) {
      if (Math.abs(t) < 1e-9) return;
      var gy = yA(t);
      ctx.beginPath(); ctx.moveTo(plotL, gy); ctx.lineTo(plotR, gy); ctx.stroke();
    });
    ctx.font = font(600, T.type.tick);
    ctx.fillStyle = T.tick; ctx.textBaseline = 'middle'; ctx.textAlign = 'right';
    A.ticks.forEach(function (t) { ctx.fillText(fmtAmount(Math.abs(t) < 1e-9 ? 0 : t, unit), plotL - 10, yA(t)); });
    ctx.restore();
    ctx.textBaseline = 'alphabetic';

    ctx.beginPath();
    ctx.strokeStyle = T.axis; ctx.lineWidth = 3;
    ctx.moveTo(plotL, zero); ctx.lineTo(plotR, zero); ctx.stroke();

    var has = function (r, k) { var v = r[k]; return v !== null && v !== undefined && !isNaN(v); };
    // 진한 선(영업이익)이 맨 위에 오게: 중간 톤 → 금색 → 진한 색 순서로 긋는다
    var rank = { mid: 0, bar1: 0, ni: 1, line: 1, bar2: 2 };
    var order = ser.slice().sort(function (a, b) { return (rank[a.color] || 0) - (rank[b.color] || 0); });
    if (ctx.motion) ctx.motion.trace(ctx, plotL, plotR - plotL);
    order.forEach(function (s) {
      var col = colors[s.color];
      ctx.save();
      ctx.strokeStyle = col; ctx.lineWidth = 6; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      var prev = null;
      rows.forEach(function (r, i) {
        if (!has(r, s.key)) { prev = null; return; }
        var p = [xA(i), yA(r[s.key])];
        if (prev) {
          ctx.setLineDash(r.partial ? [4, 14] : []);
          ctx.beginPath(); ctx.moveTo(prev[0], prev[1]); ctx.lineTo(p[0], p[1]); ctx.stroke();
        }
        prev = p;
      });
      ctx.setLineDash([]);
      rows.forEach(function (r, i) {
        if (!has(r, s.key)) return;
        var x = xA(i), y = yA(r[s.key]), last = i === n - 1, rad = last ? 11 : 7;
        ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2);
        if (r.partial) {
          ctx.fillStyle = T.paper; ctx.fill(); ctx.lineWidth = 4; ctx.stroke();
        } else {
          ctx.fillStyle = col; ctx.fill();
          if (last) { ctx.lineWidth = 4; ctx.strokeStyle = T.paper; ctx.stroke(); ctx.strokeStyle = col; }
        }
      });
      ctx.restore();
    });

    if (ctx.motion) ctx.restore();

    // 값 라벨
    ctx.font = font(800, fs);
    ctx.textAlign = 'left';
    // 끝값: 점 오른쪽, 세로로 겹치면 아래로 밀어 낸다
    (function () {
      if (ctx.motion && ctx.motion.p < .89) return;
      var x = xA(n - 1) + 18;
      var its = ser.filter(function (s) { return has(lastR, s.key); })
                   .map(function (s) { return { s: s, v: lastR[s.key], c: yA(lastR[s.key]) + lh / 2 }; })
                   .sort(function (a, b) { return a.c - b.c; });
      for (var k = 1; k < its.length; k++) if (its[k].c - its[k - 1].c < lh + 10) its[k].c = its[k - 1].c + lh + 10;
      var over = its.length ? its[its.length - 1].c - (plotB - 4) : 0;    // 바닥 밖으로 밀리면 전체를 올린다
      if (over > 0) its.forEach(function (it) { it.c -= over; });
      its.forEach(function (it) {
        ctx.fillStyle = colors[it.s.color];
        ctx.fillText(fmtAmount(it.v, unit), x, it.c);
      });
    })();
    // 점 위 값: 선·점·다른 글자와 겹치지 않는 자리를 후보 중에서 고른다 (2026-11 — 실리콘투 '6,915' 가 선에 걸쳤다).
    // 후보: 위 → 아래 → 위 오른쪽/왼쪽 → 아래 오른쪽/왼쪽 → 한 칸 더 위/아래. 다 걸리면 그 값은 적지 않는다
    var segs = [], dots = [];
    ser.forEach(function (s) {
      var prev = null;
      rows.forEach(function (r, i) {
        if (!has(r, s.key)) { prev = null; return; }
        var p = [xA(i), yA(r[s.key])];
        dots.push(p);
        if (prev) segs.push([prev[0], prev[1], p[0], p[1]]);
        prev = p;
      });
    });
    function segHits(sg, b) {                       // 선분이 상자(선 두께만큼 넓힌)를 지나가나
      var x1 = sg[0], y1 = sg[1], x2 = sg[2], y2 = sg[3];
      var L = b[0] - 5, R = b[0] + b[2] + 5, Tt = b[1] - 5, B = b[1] + b[3] + 5;
      if (Math.max(x1, x2) < L || Math.min(x1, x2) > R || Math.max(y1, y2) < Tt || Math.min(y1, y2) > B) return false;
      var t0 = 0, t1 = 1, dx = x2 - x1, dy = y2 - y1;
      var P = [-dx, dx, -dy, dy], Q = [x1 - L, R - x1, y1 - Tt, B - y1];
      for (var k = 0; k < 4; k++) {
        if (P[k] === 0) { if (Q[k] < 0) return false; continue; }
        var tt = Q[k] / P[k];
        if (P[k] < 0) { if (tt > t1) return false; if (tt > t0) t0 = tt; }
        else { if (tt < t0) return false; if (tt < t1) t1 = tt; }
      }
      return true;
    }
    var placed = [];
    // 끝값 상자도 장애물로 넣는다
    (function () {
      var x = xA(n - 1) + 18;
      ser.forEach(function (s) {
        if (!has(lastR, s.key)) return;
        var w = ctx.measureText(fmtAmount(lastR[s.key], unit)).width, c = yA(lastR[s.key]) + lh / 2;
        placed.push([x, c - lh - 2, w, lh + 6]);
      });
    })();
    function free(b) {
      if (b[1] < oy || b[1] + b[3] > plotB - 2 || b[0] < ox || b[0] + b[2] > ox + W) return false;
      if (placed.some(function (q) { return b[0] < q[0] + q[2] + 4 && b[0] + b[2] + 4 > q[0] && b[1] < q[1] + q[3] && b[1] + b[3] > q[1]; })) return false;
      if (dots.some(function (d) { return d[0] > b[0] - 10 && d[0] < b[0] + b[2] + 10 && d[1] > b[1] - 10 && d[1] < b[1] + b[3] + 10; })) return false;
      return !segs.some(function (sg) { return segHits(sg, b); });
    }
    // 숫자가 '자기 선' 쪽에 붙어 있어야 읽힌다 (2026-11 — 실리콘투 '22 매출 숫자가 매출 선 아래, 영업이익 위에 놓여
    // 영업이익 숫자처럼 보였고, 영업이익 숫자는 자리를 잃었다).
    // 규칙: 숫자 상자는 자기 선과 이웃 선 '사이'에만 — 위쪽에 둘 때는 자기 선보다 위이면서 바로 위 선보다는 아래,
    // 아래쪽에 둘 때는 자기 선보다 아래이면서 바로 아래 선보다는 위. 어느 선이든 위쪽부터, 위에 틈이 없을 때만 아래.
    // 가운데 맞춤 → 오른쪽·왼쪽으로 비켜서 → 한 칸 더 떨어져서 순서로 빈 곳을 찾는다
    function lineY(s, px) {
      var pts = [];
      rows.forEach(function (r, i) { if (has(r, s.key)) pts.push([xA(i), yA(r[s.key])]); });
      for (var k = 0; k + 1 < pts.length; k++) {
        if (px >= pts[k][0] && px <= pts[k + 1][0]) {
          var t = (px - pts[k][0]) / ((pts[k + 1][0] - pts[k][0]) || 1);
          return pts[k][1] + (pts[k + 1][1] - pts[k][1]) * t;
        }
      }
      if (pts.length && px < pts[0][0]) return pts[0][1];
      if (pts.length && px > pts[pts.length - 1][0]) return pts[pts.length - 1][1];
      return null;
    }
    function sideOK(b, own, up) {
      var xs = [b[0], b[0] + b[2] / 2, b[0] + b[2]];
      for (var q = 0; q < xs.length; q++) {
        var oyv = lineY(own, xs[q]);
        if (oyv === null) continue;
        if (up ? b[1] + b[3] > oyv - 4 : b[1] < oyv + 4) return false;
        for (var z = 0; z < ser.length; z++) {
          var o = ser[z];
          if (o === own) continue;
          var syv = lineY(o, xs[q]);
          if (syv === null) continue;
          if (up && syv < oyv && b[1] < syv + 4) return false;         // 위 이웃 선을 넘으면 안 된다
          if (!up && syv > oyv && b[1] + b[3] > syv - 4) return false; // 아래 이웃 선을 넘으면 안 된다
        }
      }
      return true;
    }
    rows.forEach(function (r, i) {
      if (!(n <= T.valueLabelMax) || i === n - 1) return;
      var x = xA(i);
      var items = ser.filter(function (s) { return has(r, s.key); })
                     .map(function (s) { return { s: s, v: r[s.key], y: yA(r[s.key]) }; })
                     .sort(function (a, b) { return a.y - b.y; });
      var colPlaced = [];                               // 이 칸에 이미 적은 숫자 [값, 상자 가운데 y]
      items.forEach(function (it, k) {
        var txt = fmtAmount(it.v, unit), w = ctx.measureText(txt).width, h = lh + 4, side = 16;
        // 같은 칸에서는 큰 값의 숫자가 늘 위에 (실리콘투 '23: 순이익 380 이 영업이익 478 보다 위에 적혔다)
        var orderOK = function (b) {
          var c = b[1] + b[3] / 2;
          return colPlaced.every(function (pc) {
            return pc[0] === it.v || (pc[0] > it.v ? pc[1] < c - 2 : pc[1] > c + 2);
          });
        };
        // 기본은 늘 '점 위' (사용자 요청 2026-11-12). 위에 둘 틈이 없을 때만 아래로
        var order = [true, false];
        var tryPlace = function (allowSeg, sideOnly, upOnly) {
          for (var o = 0; o < order.length; o++) {
            var up = order[o];
            if (up !== upOnly) continue;
            // 점 바로 위 가운데가 먼저 — 선이 걸리면 조금 더 올려서 가운데, 그래도 안 되면 옆으로 비켜서
            // (실리콘투 '22 매출 1,653 이 오르막 선을 피해 왼쪽으로 비켜 적혀 다른 해 숫자처럼 보였다)
            var spots = [];
            if (!sideOnly) for (var d = 0; d < 3; d++) spots.push([x - w / 2, d]);
            else for (var d2 = 0; d2 < 3; d2++) { spots.push([x + side, d2]); spots.push([x - side - w, d2]); }
            for (var sIdx = 0; sIdx < spots.length; sIdx++) {
              {
                var dd = spots[sIdx][1];
                var yy = up ? it.y - gapY - h - dd * h * 0.6 : it.y + gapY + dd * h * 0.6;
                var b = [spots[sIdx][0], yy, w, h];
                if (!sideOK(b, it.s, up) || !orderOK(b)) continue;
                var keep = segs;
                if (allowSeg) segs = [];
                var ok = free(b);
                segs = keep;
                if (!ok) continue;
                return b;
              }
            }
          }
          return null;
        };
        // 순서: 가운데(깨끗) → 가운데(선이 스치면 종이색 바탕) → 옆(깨끗) → 옆(바탕). 숫자는 되도록 점 바로 위에
        // 위쪽을 다 해 본 뒤에야 아래쪽 (위: 가운데 → 가운데+바탕 → 옆 → 옆+바탕, 아래도 같은 순서)
        var b = null, halo = false;
        [true, false].some(function (upSide) {
          return [[false, false], [true, false], [false, true], [true, true]].some(function (m) {
            b = tryPlace(m[0], m[1], upSide);
            halo = !!b && m[0];
            return !!b;
          });
        });
        if (!b) return;                                   // 자기 선 쪽에 자리가 없으면 적지 않는다 (엉뚱한 선에 붙지 않게)
        placed.push(b);
        colPlaced.push([it.v, b[1] + b[3] / 2]);
        if (ctx.motion && ctx.motion.p < (i + .55) / n * .94) return;
        if (halo) {
          ctx.fillStyle = T.paper;
          roundRect(ctx, b[0] - 5, b[1] - 1, b[2] + 10, b[3] + 2, 6);
          ctx.fill();
        }
        ctx.fillStyle = colors[it.s.color];
        ctx.fillText(txt, b[0], b[1] + lh + 1);
      });
    });

    ctx.textAlign = 'center';
    rows.forEach(function (r, i) {
      var cx = xA(i), last = i === n - 1;
      ctx.font = font(last ? 800 : 600, last ? T.type.periodLast : T.type.period);
      ctx.fillStyle = last ? colors.bar2 : T.inkSoft;
      ctx.fillText(r.short, cx, plotB + 32);
      if (r.yearMark) {
        ctx.font = font(600, T.type.year);
        ctx.fillStyle = T.tick;
        // 가로 저장에서 커지는 분기 글자와 연도 사이의 간격을 확보한다.
        ctx.fillText(r.yearMark, cx, plotB + (ctx.canvas.width > ctx.canvas.height ? 69 : 58));
      }
    });
    ctx.textAlign = 'left';
  }

  return { drawCardChart, drawLineChart, font, roundRect, axisFor };
};
