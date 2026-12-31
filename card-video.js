/* 카드 영상 내려받기 — 공통 (2026-11)
   탭은 '시각 t 에 카드를 그리는 함수'만 주면, 비율(4:5·1:1·7:5·16:9)·미리보기·MP4 만들기는 여기서 한다.
   비율은 card-ratio.js 의 frame() 으로 PNG 와 똑같이 옮겨 그린다 (글자·여백 규칙이 같다).

   CardVideo.mount({
     mount: 요소,                     // 이 요소 안 맨 끝에 '영상으로 내려받기' 칸을 붙인다
     display: 화면 카드 canvas,        // 미리보기를 이 자리에서 보여 준다
     controls: [{ id, label, min, max, step, value, unit }],   // 속도 같은 조절 막대
     note: '설명 한 줄',
     ready: function () { return '' 또는 '먼저 종목을 고르세요' },
     duration: function (v) { return 초 },        // v: 조절 막대 값 { id: 값 } (끝 정지 hold 포함)
     draw: function (ctx, t, v) { ... },           // 1080×1350 기준으로 시각 t(초)의 카드를 그린다
     name: function () { return '파일 이름' }
   }) */
(function () {
  'use strict';
  var IS_PHONE = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
                 (navigator.maxTouchPoints > 1 && Math.min(screen.width, screen.height) < 900);
  var VFPS = IS_PHONE ? 30 : 60, VBITRATE = IS_PHONE ? 10e6 : 16e6, VSCALE = IS_PHONE ? 2 / 3 : 1;   // 폰은 30fps · 2/3 크기 (인코더가 약하다)
  var RATIOS = [['45', '4:5'], ['11', '1:1'], ['75', '7:5'], ['169', '16:9']];

  var GIF_SCALE = 0.5, GIF_FPS = 20;            // GIF: 절반 크기 · 20fps (용량 때문에)
  function size(key, sc) {
    var r = (window.CardRatio && window.CardRatio.sizes[key]) || [1080, 1350], k = sc || VSCALE;
    return { w: Math.round(r[0] * k / 2) * 2, h: Math.round(r[1] * k / 2) * 2 };   // H.264 는 짝수
  }
  // 한 프레임: 비율 캔버스에 그리고 → 출력 크기로 줄여 옮긴다
  function painter(key, drawFn, sc) {
    var fr = window.CardRatio && window.CardRatio.frame ? window.CardRatio.frame(key) : null, sz = size(key, sc);
    var out = document.createElement('canvas'); out.width = sz.w; out.height = sz.h;
    var octx = out.getContext('2d');
    if (!fr) {                                        // card-ratio.js 가 없으면 4:5 만
      return { canvas: out, w: sz.w, h: sz.h, paint: function (t) { octx.setTransform(sz.w / 1080, 0, 0, sz.h / 1350, 0, 0); drawFn(octx, t); } };
    }
    return { canvas: out, w: sz.w, h: sz.h, paint: function (t) {
      var c = fr.begin(); c.save(); drawFn(c, t); c.restore();
      octx.setTransform(1, 0, 0, 1, 0, 0); octx.drawImage(fr.canvas, 0, 0, fr.canvas.width, fr.canvas.height, 0, 0, sz.w, sz.h);
    } };
  }

  // 왼쪽→오른쪽으로 걷히는 장면 (돈의 흐름): 다 그린 카드(full)와 제목·바닥만 있는 카드(blank)를 한 번씩만 그려 두고,
  //   프레임마다 경계를 부드럽게(전체 폭의 7%) 옮겨 가며 겹친다 — 카드는 움직이지 않으니 매번 다시 그릴 필요가 없다
  function wipePainter(key, o, v, sc) {
    var A = painter(key, function (c) { o.draw(c, 0, v, 'full'); }, sc), B = painter(key, function (c) { o.draw(c, 0, v, 'blank'); }, sc);
    var w = A.w, h = A.h, full = null, blank = null;
    function mk() { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
    var out = mk(), tmp = mk(), octx = out.getContext('2d'), tctx = tmp.getContext('2d');
    return { canvas: out, w: w, h: h, paint: function (t) {
      if (!full) {
        A.paint(0); full = mk(); full.getContext('2d').drawImage(A.canvas, 0, 0);
        B.paint(0); blank = mk(); blank.getContext('2d').drawImage(B.canvas, 0, 0);
      }
      var p = Math.max(0, Math.min(1, o.wipe(t, v)));
      octx.globalCompositeOperation = 'source-over'; octx.drawImage(p >= 1 ? full : blank, 0, 0);
      if (p <= 0 || p >= 1) return;
      var fe = w * 0.07, x0 = w * (o.wipeFrom || 0.04) - fe, x1 = w * (o.wipeTo || 0.97) + fe, xw = x0 + (x1 - x0) * p;
      tctx.globalCompositeOperation = 'source-over'; tctx.clearRect(0, 0, w, h); tctx.drawImage(full, 0, 0);
      var g = tctx.createLinearGradient(xw - fe, 0, xw, 0); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      tctx.globalCompositeOperation = 'destination-in'; tctx.fillStyle = g; tctx.fillRect(0, 0, w, h);
      octx.drawImage(tmp, 0, 0);
    } };
  }
  function makePainter(key, o, v, sc) { return o.wipe ? wipePainter(key, o, v, sc) : painter(key, function (c, t) { o.draw(c, t, v); }, sc); }

  // 이미 배포하는 로컬 라이브러리 사용. 실패 시 다음 시도에서 다시 로드한다.
  var loadingMuxer;
  function muxerLib() {
    if (window.Mp4Muxer) return Promise.resolve(window.Mp4Muxer);
    if (!loadingMuxer) loadingMuxer = new Promise(function (resolve, reject) {
      var script = document.createElement('script');
      script.src = './lib/mp4-muxer.js';
      script.onload = function () { if (window.Mp4Muxer) resolve(window.Mp4Muxer); else script.onerror(); };
      script.onerror = function () { loadingMuxer = null; reject(new Error('MP4 모듈을 불러오지 못했어요')); };
      document.head.appendChild(script);
    });
    return loadingMuxer;
  }
  function encodeWebCodecs(P, total, onProgress) {
    var fps = P.fps || VFPS;
    return muxerLib().then(function (M) {
      var codecs = ['avc1.640033', 'avc1.64002A', 'avc1.4D4028', 'avc1.42E028', 'avc1.42E01E'], cfg = null;
      function tryCodec(k) {
        if (k >= codecs.length) throw new Error('H.264 인코더 미지원');
        var c = { codec: codecs[k], width: P.w, height: P.h, bitrate: VBITRATE, framerate: fps };
        return VideoEncoder.isConfigSupported(c).then(function (sup) { if (sup && sup.supported) { cfg = c; return; } return tryCodec(k + 1); });
      }
      return tryCodec(0).then(function () {
        var muxer = new M.Muxer({ target: new M.ArrayBufferTarget(), video: { codec: 'avc', width: P.w, height: P.h, frameRate: fps }, fastStart: 'in-memory' });
        var failed = null;
        var enc = new VideoEncoder({ output: function (ch, meta) { muxer.addVideoChunk(ch, meta); }, error: function (e) { failed = e; } });
        try { enc.configure(cfg); } catch (e) { enc.close(); throw e; }
        var n = Math.ceil(total * fps), i = 0;
        function step() {
          return new Promise(function (res, rej) {
            if (failed) return rej(failed);
            if (P.cancelled && P.cancelled()) return rej(new DOMException('취소', 'AbortError'));
            if (enc.encodeQueueSize > 4) return setTimeout(function () { res(step()); }, 10);   // 인코더가 밀리면 잠깐
            if (i >= n) return res();
            P.paint(Math.min(i / fps, total));
            var f = new VideoFrame(P.canvas, { timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps) });
            try { enc.encode(f, { keyFrame: i % (fps * 2) === 0 }); } finally { f.close(); }
            i++;
            if (i % 3 === 0) onProgress(i / n);
            setTimeout(function () { res(step()); }, 0);                                     // 화면이 멈춘 것처럼 보이지 않게
          });
        }
        return step().then(function () { return enc.flush(); }).then(function () {
          muxer.finalize(); return { blob: new Blob([muxer.target.buffer], { type: 'video/mp4' }), mp4: true };
        }).finally(function () { if (enc.state !== "closed") enc.close(); });
      });
    });
  }
  // GIF: 팔레트 하나(처음·중간·끝 장면에서 뽑은 255색)로 모든 장면을 칠하고, 앞 장면과 같은 점은 투명으로 둬서 용량을 줄인다
  //   paint(t) 는 그 시각의 장면이 그려진 캔버스를 돌려준다
  function encodeGif(paint, w, h, total, onProgress) {
    var fps = GIF_FPS, n = Math.max(1, Math.ceil(total * fps)), delay = Math.round(100 / fps);   // GIF 시간 단위는 1/100초
    function grab(t) { return paint(t).getContext('2d').getImageData(0, 0, w, h).data; }
    // 팔레트: 처음·중간·끝 장면에서 많이 쓰인 색 255개 (색을 15비트로 묶어 센다)
    var cnt = new Uint32Array(32768);
    [0.15, 0.4, 0.7, 1].forEach(function (f) { var d = grab(Math.max(0, total * f - 0.001)); for (var k = 0; k < d.length; k += 4) cnt[(d[k] >> 3) << 10 | (d[k + 1] >> 3) << 5 | d[k + 2] >> 3]++; });
    var keys = []; for (var q = 0; q < 32768; q++) if (cnt[q]) keys.push(q);
    keys.sort(function (x, y) { return cnt[y] - cnt[x]; });
    var pal = [];
    for (var j = 0; j < keys.length && pal.length < 255; j++) {            // 너무 비슷한 색은 건너뛰어 고르게
      var c = [(keys[j] >> 10 & 31) * 8 + 4, (keys[j] >> 5 & 31) * 8 + 4, (keys[j] & 31) * 8 + 4], near = false;
      for (var m = 0; m < pal.length && !near; m++) { var dr = pal[m][0] - c[0], dg = pal[m][1] - c[1], db = pal[m][2] - c[2]; if (dr * dr + dg * dg + db * db < 48) near = true; }
      if (!near) pal.push(c);
    }
    while (pal.length < 255) pal.push([0, 0, 0]);
    var TI = 255; pal.push([255, 0, 255]);                                 // 투명 자리
    var LUT = new Int16Array(32768).fill(-1);
    function idxOf(key) {
      var v = LUT[key]; if (v >= 0) return v;
      var r = (key >> 10 & 31) * 8 + 4, g = (key >> 5 & 31) * 8 + 4, b = (key & 31) * 8 + 4, best = 0, bd = 1e9;
      for (var i = 0; i < 255; i++) { var p = pal[i], d = (p[0] - r) * (p[0] - r) * 2 + (p[1] - g) * (p[1] - g) * 4 + (p[2] - b) * (p[2] - b) * 3; if (d < bd) { bd = d; best = i; } }
      LUT[key] = best; return best;
    }
    var out = [], prev = null;
    function bytes(a) { for (var i = 0; i < a.length; i++) out.push(a[i]); }
    function u16(v) { out.push(v & 255, v >> 8 & 255); }
    bytes([71, 73, 70, 56, 57, 97]); u16(w); u16(h); bytes([0xF7, 0, 0]);   // GIF89a · 전역 팔레트 256색
    pal.forEach(function (p) { bytes(p); });
    bytes([0x21, 0xFF, 11]); bytes('NETSCAPE2.0'.split('').map(function (ch) { return ch.charCodeAt(0); })); bytes([3, 1, 0, 0, 0]);   // 계속 반복
    function lzw(ix) {                                                     // 8비트 LZW
      var clear = 256, eoi = 257, size = 9, next = 258, dict = new Map(), buf = 0, bits = 0, blk = [];
      function emit(code) { buf |= code << bits; bits += size; while (bits >= 8) { blk.push(buf & 255); buf >>>= 8; bits -= 8; } }
      emit(clear); var cur = ix[0];
      for (var i = 1; i < ix.length; i++) {
        var k = ix[i], key = cur * 256 + k, f = dict.get(key);
        if (f !== undefined) { cur = f; continue; }
        emit(cur);
        if (next < 4096) { dict.set(key, next++); if (next > (1 << size) && size < 12) size++; }
        else { emit(clear); dict.clear(); size = 9; next = 258; }
        cur = k;
      }
      emit(cur); emit(eoi); if (bits > 0) blk.push(buf & 255);
      out.push(8);
      for (var s0 = 0; s0 < blk.length; s0 += 255) { var e = Math.min(blk.length, s0 + 255); out.push(e - s0); for (var t = s0; t < e; t++) out.push(blk[t]); }
      out.push(0);
    }
    return new Promise(function (resolve, reject) {
      var i = 0;
      (function step() {
        try {
          var d = grab(Math.min(i / fps, total)), ix = new Uint8Array(w * h);
          for (var k = 0, p = 0; k < d.length; k += 4, p++) ix[p] = idxOf((d[k] >> 3) << 10 | (d[k + 1] >> 3) << 5 | d[k + 2] >> 3);
          var fr = ix;
          if (prev) { fr = new Uint8Array(ix.length); for (var z = 0; z < ix.length; z++) fr[z] = ix[z] === prev[z] ? TI : ix[z]; }
          bytes([0x21, 0xF9, 4, prev ? 0x05 : 0x04]); u16(delay); bytes([prev ? TI : 0, 0]);   // 그대로 두기 · 투명
          bytes([0x2C]); u16(0); u16(0); u16(w); u16(h); out.push(0);
          lzw(fr); prev = ix; i++;
          if (i % 2 === 0) onProgress(i / n);
          if (i < n) return setTimeout(step, 0);
          out.push(0x3B);
          resolve({ blob: new Blob([new Uint8Array(out)], { type: 'image/gif' }), gif: true });
        } catch (e) { reject(e); }
      })();
    });
  }
  function pickMime() {
    var c = ['video/mp4;codecs=avc1.42E01E', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    for (var i = 0; i < c.length; i++) { try { if (MediaRecorder.isTypeSupported(c[i])) return c[i]; } catch (e) { /* 다음 */ } }
    return '';
  }
  // 예비: 프레임을 먼저 그림으로 다 만들어 두고, 일정하게 보여 주며 녹화한다 (폰이 실시간으로 못 따라가 프레임이 빠지지 않게)
  function recordFallback(P, total, onProgress) {
    return new Promise(function (resolve, reject) {
      if (typeof MediaRecorder === 'undefined') return reject(new Error('이 브라우저는 영상 만들기를 지원하지 않아요'));
      var mime = pickMime(); if (!mime) return reject(new Error('지원하는 영상 형식이 없어요'));
      var fps = 30, n = Math.ceil(total * fps), frames = new Array(n), i = 0;
      function renderNext() {
        if (i >= n) return Promise.resolve();
        P.paint(Math.min(i / fps, total));
        return new Promise(function (res) {
          P.canvas.toBlob(function (b) { frames[i] = b; i++; if (i % 5 === 0) onProgress(0.6 * i / n, '프레임 만드는 중'); setTimeout(function () { res(renderNext()); }, 0); }, 'image/jpeg', 0.92);
        });
      }
      function play() {
        var out = document.createElement('canvas'); out.width = P.w; out.height = P.h;
        var o = out.getContext('2d'), stream = out.captureStream(fps), track = stream.getVideoTracks()[0];
        var rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: VBITRATE }), chunks = [];
        rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
        rec.onstop = function () { resolve({ blob: new Blob(chunks, { type: mime.split(';')[0] }), mp4: mime.indexOf('mp4') >= 0 }); };
        var k = 0;
        function show(idx) { return createImageBitmap(frames[idx]).then(function (bm) { o.drawImage(bm, 0, 0); if (bm.close) bm.close(); if (track && track.requestFrame) track.requestFrame(); }); }
        show(0).then(function () {
          rec.start(100); var t0 = performance.now();
          (function tick() {
            var nx = Math.min(n - 1, Math.floor((performance.now() - t0) / 1000 * fps)), p = Promise.resolve();
            if (nx > k) { k = nx; p = show(k); }
            p.then(function () { if (k % 5 === 0) onProgress(0.6 + 0.4 * k / Math.max(1, n - 1), '녹화 중'); if (k < n - 1) requestAnimationFrame(tick); else setTimeout(function () { rec.stop(); }, 200); });
          })();
        });
      }
      renderNext().then(play).catch(reject);
    });
  }

  function mount(o) {
    var box = document.createElement('div'); box.className = 'card-video';
    box.style.cssText = 'margin-top:14px;padding-top:14px;border-top:1px solid var(--border,#e5e5e5);display:flex;flex-direction:column;gap:10px';
    var key = '45', fmt = 'mp4';
    try { if (localStorage.getItem('cardVideoFmt') === 'gif') fmt = 'gif'; } catch (e) { /* 기본 */ }
    if (window.CardRatio && /^(45|11|75|169)$/.test(window.CardRatio.get())) key = window.CardRatio.get();   // 비율은 사진 '비율'과 하나
    var bs = 'font:inherit;font-size:13px;font-weight:700;min-height:36px;padding:0 12px;border-radius:8px;border:1px solid var(--border-strong,#ccc);background:var(--bg,#fff);color:var(--text,#111);cursor:pointer';
    var h = '<div style="font-weight:800;font-size:15px">영상으로 내려받기</div>' +
      '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><span style="font-weight:700;font-size:13px;min-width:64px">비율</span>' +
      RATIOS.map(function (r) { return '<button type="button" data-r="' + r[0] + '" style="' + bs + '">' + r[1] + '</button>'; }).join('') + '</div>' +
      '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><span style="font-weight:700;font-size:13px;min-width:64px">형식</span>' +
      '<button type="button" data-f="mp4" style="' + bs + '">MP4 영상</button><button type="button" data-f="gif" style="' + bs + '">GIF</button></div>';
    (o.controls || []).forEach(function (c) {
      h += '<label style="display:flex;align-items:center;gap:8px;font-weight:700;font-size:13px"><span style="min-width:64px">' + c.label + '</span>' +
        '<input type="range" data-c="' + c.id + '" min="' + c.min + '" max="' + c.max + '" step="' + c.step + '" value="' + c.value + '" style="flex:1;min-width:0">' +
        '<span data-v="' + c.id + '" style="min-width:52px;text-align:right;font-variant-numeric:tabular-nums"></span></label>';
    });
    h += '<div style="display:flex;gap:8px"><button type="button" class="btn" data-act="pv" style="' + bs + ';flex:0 0 auto">미리보기</button>' +
      '<button type="button" class="btn btn-primary" data-act="dl" style="flex:1;min-height:40px">영상 내려받기 (MP4)</button></div>' +
      '<p class="hint" style="margin:0;font-size:12px;opacity:.75">' + (o.note || '') + ' · 소리 없음 · ' + VFPS + 'fps</p><div data-msg style="font-size:13px;min-height:18px"></div>';
    box.innerHTML = h; o.mount.appendChild(box);
    var msg = box.querySelector('[data-msg]');
    function say(t, bad) { msg.textContent = t || ''; msg.style.color = bad ? '#C0392B' : ''; }
    function vals() { var v = {}; Array.prototype.forEach.call(box.querySelectorAll('input[data-c]'), function (i) { v[i.dataset.c] = +i.value; }); return v; }
    function sync() {
      Array.prototype.forEach.call(box.querySelectorAll('[data-r]'), function (b) { var on = b.dataset.r === key; b.style.background = on ? 'var(--accent,#1F4E8C)' : 'var(--bg,#fff)'; b.style.color = on ? '#fff' : 'var(--text,#111)'; });
      (o.controls || []).forEach(function (c) { var i = box.querySelector('input[data-c="' + c.id + '"]'); box.querySelector('[data-v="' + c.id + '"]').textContent = (+i.value).toFixed(c.step < 1 ? 1 : 0) + (c.unit || '초'); });
      Array.prototype.forEach.call(box.querySelectorAll('[data-f]'), function (b) { var on = b.dataset.f === fmt; b.style.background = on ? 'var(--accent,#1F4E8C)' : 'var(--bg,#fff)'; b.style.color = on ? '#fff' : 'var(--text,#111)'; });
      var sz = size(key, fmt === 'gif' ? GIF_SCALE : 0); say('');
      box.querySelector('[data-act="dl"]').textContent = (fmt === 'gif' ? 'GIF 내려받기 (' : '영상 내려받기 (MP4 · ') + sz.w + '×' + sz.h + ' · ' + o.duration(vals()).toFixed(1) + '초)';
    }
    Array.prototype.forEach.call(box.querySelectorAll('[data-r]'), function (b) { b.addEventListener('click', function () { key = b.dataset.r; if (window.CardRatio && window.CardRatio.choose) window.CardRatio.choose(key); sync(); }); });
    window.addEventListener('cardratio', function (e) { if (/^(45|11|75|169)$/.test(e.detail)) { key = e.detail; sync(); } });
    Array.prototype.forEach.call(box.querySelectorAll('input[data-c]'), function (i) { i.addEventListener('input', sync); });
    Array.prototype.forEach.call(box.querySelectorAll('[data-f]'), function (b) { b.addEventListener('click', function () { fmt = b.dataset.f; try { localStorage.setItem('cardVideoFmt', fmt); } catch (e) { /* 무시 */ } sync(); }); });

    // 미리보기: 화면 카드 자리에 영상 캔버스를 잠깐 띄운다 (비율 미리보기 그림이 떠 있으면 그것도 잠깐 숨긴다)
    var playing = 0;
    function preview() {
      var bad = o.ready(); if (bad) return say(bad, true);
      if (playing) { playing = 0; return; }
      var v = vals(), total = o.duration(v), P = makePainter(key, o, v);
      var d = o.display, hid = [];
      [d, d.nextSibling].forEach(function (el) { if (el && el.nodeType === 1 && (el === d || el.alt === '저장될 카드 미리보기') && el.style.display !== 'none') { hid.push([el, el.style.display]); el.style.display = 'none'; } });
      var cv = P.canvas; cv.style.cssText = 'width:100%;height:auto;display:block;border-radius:' + (getComputedStyle(d).borderRadius || '0');
      d.parentNode.insertBefore(cv, d);
      var t0 = performance.now(); playing = 1; say('미리보기 재생 중 (' + total.toFixed(1) + '초) · 다시 누르면 멈춰요');
      (function f(now) {
        var t = (now - t0) / 1000;
        if (playing && t < total) { P.paint(t); requestAnimationFrame(f); return; }
        playing = 0; cv.remove(); hid.forEach(function (x) { x[0].style.display = x[1]; }); say('');
      })(t0);
    }
    function download() {
      var bad = o.ready(); if (bad) return say(bad, true);
      var btn = box.querySelector('[data-act="dl"]'); btn.disabled = true;
      var v = vals(), total = o.duration(v), P = makePainter(key, o, v, fmt === 'gif' ? GIF_SCALE : 0);
      function save(r) {
        var a = document.createElement('a'); a.href = URL.createObjectURL(r.blob);
        a.download = (o.name() || 'card') + '_' + RATIOS.filter(function (x) { return x[0] === key; })[0][1].replace(':', 'x') + (r.gif ? '.gif' : r.mp4 ? '.mp4' : '.webm');
        if (r.gif) { document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 10000); return say('GIF 로 저장했어요 (' + (r.blob.size / 1048576).toFixed(1) + 'MB)'); }
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 10000);
        say((r.mp4 ? 'MP4' : 'WebM') + ' 로 저장했어요 (' + (r.blob.size / 1048576).toFixed(1) + 'MB)' + (r.mp4 ? '' : ' · 인스타그램은 MP4 만 받아요'));
      }
      var can = typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined';
      var job = (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(function () {
        if (fmt === 'gif') { say('GIF 만드는 중…'); return encodeGif(function (t) { P.paint(t); return P.canvas; }, P.w, P.h, total, function (p) { say('GIF 만드는 중 ' + Math.round(p * 100) + '%'); }); }
        if (can) {
          say('인코딩 준비 중…');
          return encodeWebCodecs(P, total, function (p) { say('만드는 중 ' + Math.round(p * 100) + '%'); }).catch(function (e) {
            say('고화질 인코더를 못 써서 녹화로 바꿔요 (' + e.message + ')');
            return recordFallback(P, total, function (p, l) { say((l || '녹화 중') + ' ' + Math.round(p * 100) + '%'); });
          });
        }
        return recordFallback(P, total, function (p, l) { say((l || '녹화 중') + ' ' + Math.round(p * 100) + '%'); });
      });
      job.then(save).catch(function (e) { say('영상을 만들지 못했어요: ' + (e && e.message || e), true); }).then(function () { btn.disabled = false; });
    }
    box.querySelector('[data-act="pv"]').addEventListener('click', preview);
    box.querySelector('[data-act="dl"]').addEventListener('click', download);
    sync();
    function fromPng() { if (window.CardRatio && /^(45|11|75|169)$/.test(window.CardRatio.get()) && key !== window.CardRatio.get()) { key = window.CardRatio.get(); sync(); } }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(fromPng, 0); }); else setTimeout(fromPng, 0);   // card-ratio.js 가 뒤에 실리는 탭
    window.__cardVideoTest = function (k, t) { var v = vals(), P = makePainter(k, o, v); P.paint(t); return P.canvas.toDataURL('image/jpeg', 0.85); };   // 확인용
    return { refresh: sync, box: box };
  }
  // 시간 → 0~1 (at 부터 dur 동안)
  function prog(t, at, dur) { return Math.max(0, Math.min(1, (t - at) / dur)); }
  function easeOut(p) { return 1 - Math.pow(1 - p, 3); }
  function backOut(p) { var c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2); }   // 살짝 튀어나왔다 자리 잡기
  window.CardVideo = { mp4: encodeWebCodecs, muxerLib: muxerLib, gif: encodeGif, GIF_SCALE: GIF_SCALE, mount: mount, painter: painter, size: size, prog: prog, easeOut: easeOut, backOut: backOut, FPS: VFPS, SCALE: VSCALE };
})();
