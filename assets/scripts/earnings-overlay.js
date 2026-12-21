// 세 실적 화면의 이미지 편집 상태를 카드별로 분리한다. 디코딩·배경 제거는 card-overlay.js에서 처리한다.
window.createEarningsOverlay = function (canvas, CW, CH, drawPreview) {
  'use strict';
  var overlays = [];
  var selected = -1;
  var ovEdit = document.getElementById('overlay-edit');
  var ovSize = document.getElementById('ov-size');
  var ovRot = document.getElementById('ov-rot');
  var ovOpacity = document.getElementById('ov-opacity');

  function syncOverlayUI() {
    saveOverlays();
    var ov = overlays[selected];
    if (!ov) {
      ovEdit.style.display = 'none';
      document.getElementById('ov-size-val').textContent = '–';
      document.getElementById('ov-rot-val').textContent = '–';
      document.getElementById('ov-opacity-val').textContent = '–';
      return;
    }
    ovEdit.style.display = 'flex';
    document.getElementById('ov-bg-undo').style.display = ov.orig ? '' : 'none';
    ovSize.value = Math.round(ov.w);
    document.getElementById('ov-size-val').textContent = Math.round(ov.w / CW * 100) + '%';
    var deg = Math.round((ov.rot || 0) * 180 / Math.PI);
    ovRot.value = deg;
    document.getElementById('ov-rot-val').textContent = deg + '°';
    var op = ov.opacity == null ? 1 : ov.opacity;
    ovOpacity.value = Math.round(op * 100);
    document.getElementById('ov-opacity-val').textContent = Math.round(op * 100) + '%';
  }

  function drawSelection(ctx) {
    var ov = overlays[selected];
    if (!ov) return;
    ctx.save();
    ctx.translate(ov.cx, ov.cy);
    ctx.rotate(ov.rot || 0);
    ctx.strokeStyle = '#2E6FD9';
    ctx.lineWidth = 4;
    ctx.setLineDash([12, 9]);
    ctx.strokeRect(-ov.w / 2, -ov.h / 2, ov.w, ov.h);
    ctx.restore();
  }

  function toCanvasXY(e) {
    var r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (CW / r.width), y: (e.clientY - r.top) * (CH / r.height) };
  }

  function hitTest(p) {
    for (var i = overlays.length - 1; i >= 0; i--) {
      var ov = overlays[i];
      var dx = p.x - ov.cx, dy = p.y - ov.cy, a = -(ov.rot || 0);
      var lx = dx * Math.cos(a) - dy * Math.sin(a);
      var ly = dx * Math.sin(a) + dy * Math.cos(a);
      if (Math.abs(lx) <= ov.w / 2 && Math.abs(ly) <= ov.h / 2) return i;
    }
    return -1;
  }

  /* 카드는 가로 1080이라 원본 해상도를 그대로 들고 있을 이유가 없다.
     폰 사진(1200만~5000만 화소)을 그대로 두면 배경 지우기에서 메모리가
     터져 브라우저가 탭을 죽이고 새로고침한다. 미리 줄여 둔다. */
  /* ---- 새로고침에 대비한 보관 ----
     배경 지우기는 모델과 런타임만으로 200MB 넘게 쓴다. 폰 브라우저는
     한도를 넘으면 탭을 통째로 버리고 다시 연다. 이건 페이지가 막을 수
     없는 동작이라, 대신 사진이 날아가지 않게 해 둔다.
     넣은 사진을 세션 저장소에 담아두고, 다시 열리면 되살린다. */
  var BUILD = '1002';            // 폰에 뜬 게 어느 판인지 확인용
  var OV_KEY  = 'fincard.ov.' + location.pathname;
  var BG_FLAG = 'fincard.bg.' + location.pathname;
  var SAVE_MAX = 560;                     // 보관용은 작게 (저장소가 5MB쯤이다)

  function thumbUrl(img, cut) {
    try {
      var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
      var s = Math.min(1, SAVE_MAX / Math.max(w, h));
      var c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(w*s)); c.height = Math.max(1, Math.round(h*s));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      return cut ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.85);
    } catch (e) { return null; }          // 다른 출처 이미지 등
  }

  var _saveT = null, _restoring = false;
  function saveOverlays(delay) {
    if (_restoring) return;          // 복구가 끝나기 전에 보관본을 지우면 안 된다
    if (_saveT) clearTimeout(_saveT);
    _saveT = setTimeout(storeOverlays, delay || 400);
  }
  function storeOverlays() {
    _saveT = null;
    try {
      var out = [];
      for (var i = 0; i < overlays.length; i++) {
        var ov = overlays[i];
        if (!ov.keep) ov.keep = thumbUrl(ov.img, ov.cut);
        if (!ov.keep) continue;
        out.push({ d:ov.keep, aspect:ov.aspect, layer:ov.layer, opacity:ov.opacity,
                   rot:ov.rot, w:ov.w, h:ov.h, cx:ov.cx, cy:ov.cy, cut:!!ov.cut });
      }
      if (out.length) sessionStorage.setItem(OV_KEY, JSON.stringify(out));
      else sessionStorage.removeItem(OV_KEY);
    } catch (e) { /* 용량 초과면 보관을 포기한다 */ }
  }
  // 새로고침 직전 크기·회전 변경도 다음 화면에 복원한다.
  window.addEventListener('pagehide', function () {
    if (_saveT !== null && !_restoring) {
      clearTimeout(_saveT);
      storeOverlays();
    }
  });

  function restoreOverlays() {
    var raw = null, arr = null, died = null;
    try {
      raw = sessionStorage.getItem(OV_KEY);
      died = sessionStorage.getItem(BG_FLAG);
      sessionStorage.removeItem(BG_FLAG);
    } catch (e) { return; }
    if (!raw) { if (died) bgDiedNotice(died); return; }
    try { arr = JSON.parse(raw); } catch (e) { return; }
    if (!arr || !arr.length) { if (died) bgDiedNotice(died); return; }

    var box = new Array(arr.length), left = arr.length;
    _restoring = true;
    arr.forEach(function (o, i) {
      var img = new Image();
      function fin() {
        if (--left) return;
        for (var k = 0; k < box.length; k++) if (box[k]) overlays.push(box[k]);
        if (overlays.length) selected = 0;
        _restoring = false;
        syncOverlayUI();
        if (died) bgDiedNotice(died);     // 그림 그리다 실패해도 안내는 뜨게
        drawPreview();
      }
      img.onload = function () {
        box[i] = { img:img, keep:o.d, src:null, aspect:o.aspect, layer:o.layer,
                   opacity:o.opacity, rot:o.rot, w:o.w, h:o.h, cx:o.cx, cy:o.cy, cut:o.cut };
        fin();
      };
      img.onerror = fin;
      img.src = o.d;
    });
  }

  function bgDiedNotice(info) {
    var q = '';
    try { q = (JSON.parse(info) || {}).q || ''; } catch (e) {}
    var tip = q && q !== 'isnet_quint8' ? " '빠름'으로 바꿔 다시 해보세요."
                                        : ' 사진을 더 작게 잘라 넣으면 나아집니다.';
    bgStatus('배경을 지우다 메모리가 모자라 페이지가 다시 열렸습니다.' + tip);
  }

  var OV_MAX = 1600;
  function loadImage(blob) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      var url = URL.createObjectURL(blob);
      img.onload = function () { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('이미지 읽기 실패')); };
      img.src = url;
    });
  }

  function fitOverlay(file, done, fail) {
    // 큰 폰 사진을 원본 크기로 풀지 않고 줄여서 푼다 · 여러 장은 한 장씩 (card-overlay.js)
    _fitQ = _fitQ.then(function () {
      return window.CardBg.decodeSmall(file, OV_MAX).then(function (d) {
        return new Promise(function (res) {
          var c = d; if (!c.toBlob) { c = document.createElement('canvas'); c.width = d.width; c.height = d.height; c.getContext('2d').drawImage(d, 0, 0); if (d.close) d.close(); }
          c.toBlob(res, 'image/png');
        });
      }).then(function (blob) {
        return loadImage(blob).then(function (img) { done(img, blob); });
      }).catch(function () { fail(); });
    });
  }
  var _fitQ = Promise.resolve();
  document.getElementById('ov-input').addEventListener('change', function (e) {
    var files = e.target.files ? Array.prototype.slice.call(e.target.files) : [];
    var self = this;
    files.forEach(function (file, idx) {
      fitOverlay(file, function (img, blob) {
        var aspect = img.naturalWidth / img.naturalHeight || 1;
        var w = Math.max(90, Math.min(CW * 0.25, img.naturalWidth));
        overlays.push({
          img: img, src: blob, aspect: aspect, layer: 'front', opacity: 1, rot: 0,
          w: w, h: w / aspect,
          cx: CW / 2 + idx * 30, cy: CH / 2 + idx * 30
        });
        selected = overlays.length - 1;
        syncOverlayUI();
        drawPreview();
        if (idx === 0) {
          try { canvas.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
          catch (x) { canvas.scrollIntoView(true); }
        }
      }, function () { alert('이미지를 불러오지 못했습니다.'); });
    });
    self.value = '';
  });

  document.getElementById('ov-clear').addEventListener('click', function () {
    overlays.length = 0; selected = -1; syncOverlayUI(); drawPreview();
  });

  /* ============================================================
     배경 지우기 — 브라우저 안에서 AI 모델로 누끼를 딴다
     (사진이 밖으로 나가지 않는다. 첫 사용 때 모델 약 40MB 내려받음)
     ============================================================ */
  function bgStatus(t) {
    var el = document.getElementById('ov-bg-status');
    if (el) { el.textContent = t || ''; el.style.display = t ? '' : 'none'; }
  }

  function removeBackground() {
    var ov = overlays[selected];
    if (!ov || !ov.img) return;
    var btn = document.getElementById('ov-bg');
    btn.disabled = true;
    var qLabel = { isnet_quint8: '빠름 · 약 40MB', isnet_fp16: '보통 · 약 80MB', isnet: '최고 · 약 160MB' }[
      document.getElementById('ov-bg-q').value] || '';
    bgStatus('준비 중… (' + qLabel + ' — 처음이면 내려받는 데 시간이 걸립니다) [' + BUILD + ']');

    // 원본은 남겨둔다 — 잘못 따지면 되돌릴 수 있게
    if (!ov.orig) { ov.orig = ov.img; ov.origSrc = ov.src; ov.origKeep = ov.keep; }

    // 여기서 탭이 죽으면 다음에 열릴 때 이유를 알려준다
    try {
      sessionStorage.setItem(BG_FLAG, JSON.stringify({
        t: Date.now(), q: document.getElementById('ov-bg-q').value,
        w: ov.orig.naturalWidth, h: ov.orig.naturalHeight }));
    } catch (e) {}
    saveOverlays();

    var q = document.getElementById('ov-bg-q').value;
    function onProgress(key, cur, total) {
      if (/fetch/.test(key)) {
        bgStatus('모델 내려받는 중 ' + (total ? Math.round(cur / total * 100) : 0) + '%');
      } else {
        bgStatus('배경 지우는 중…');
      }
    }

    // 먼저 워커에서 시도한다. 끝나면 워커를 없애 메모리를 되돌려준다.
    // 워커가 안 되는 환경이면 예전처럼 페이지 안에서 돌린다.
    window.CardBg.remove(ov.origSrc || ov.orig, q, onProgress).then(loadImage).then(function (img) {
      ov.img = img;
      ov.cut = true;
      ov.keep = null;                    // 보관본을 새로 뜬다 (투명 PNG)
      bgStatus('');
      syncOverlayUI();
      // 배경 지우기 직후가 메모리상 가장 아슬아슬하다.
      // 보관본 만들기는 한숨 돌린 뒤로 미룬다. (업로드 직후는 그대로 빠르게)
      saveOverlays(1500);
      drawPreview();
    }).catch(function (e) {
      bgStatus('배경을 지우지 못했습니다: ' + (e && e.message || e));
      setTimeout(function () { bgStatus(''); }, 4000);
    }).then(function () {
      btn.disabled = false;
      try { sessionStorage.removeItem(BG_FLAG); } catch (e) {}
    });
  }

  function restoreBackground() {
    var ov = overlays[selected];
    if (!ov || !ov.orig) return;
    ov.img = ov.orig;
    ov.src = ov.origSrc;
    ov.keep = ov.origKeep;
    ov.cut = false;
    syncOverlayUI(); drawPreview();
  }

  // 폰은 메모리·데이터가 빠듯하다 — 빠름을 기본으로 하고 최고는 숨긴다
  (function () {
    var sel = document.getElementById('ov-bg-q');
    if (sel && window.CardBg && window.CardBg.applyPolicy) window.CardBg.applyPolicy(sel);   // 폰도 GPU(WebGPU)가 있으면 '보통'이 기본 · 없으면 '빠름'만 (card-overlay.js)
  })();

  document.getElementById('ov-bg').addEventListener('click', removeBackground);
  document.getElementById('ov-bg-undo').addEventListener('click', restoreBackground);

  // 탭이 다시 열렸다면 넣어 둔 사진을 되살린다
  restoreOverlays();

  document.getElementById('ov-delete').addEventListener('click', function () {
    if (selected < 0) return;
    overlays.splice(selected, 1); selected = -1; syncOverlayUI(); drawPreview();
  });
  document.getElementById('ov-front').addEventListener('click', function () {
    if (selected < 0) return;
    var ov = overlays.splice(selected, 1)[0];
    ov.layer = 'front'; overlays.push(ov);
    selected = overlays.length - 1; syncOverlayUI(); drawPreview();
  });
  document.getElementById('ov-back').addEventListener('click', function () {
    if (selected < 0) return;
    var ov = overlays.splice(selected, 1)[0];
    ov.layer = 'back'; overlays.unshift(ov);
    selected = 0; syncOverlayUI(); drawPreview();
  });
  ovSize.addEventListener('input', function () {
    var ov = overlays[selected]; if (!ov) return;
    ov.w = parseFloat(this.value); ov.h = ov.w / ov.aspect;
    document.getElementById('ov-size-val').textContent = Math.round(ov.w / CW * 100) + '%';
    saveOverlays();
    drawPreview();
  });
  ovRot.addEventListener('input', function () {
    var ov = overlays[selected]; if (!ov) return;
    var deg = parseFloat(this.value);
    ov.rot = deg * Math.PI / 180;
    document.getElementById('ov-rot-val').textContent = Math.round(deg) + '°';
    saveOverlays();
    drawPreview();
  });
  document.getElementById('ov-rot-reset').addEventListener('click', function () {
    var ov = overlays[selected]; if (!ov) return;
    ov.rot = 0; ovRot.value = 0;
    document.getElementById('ov-rot-val').textContent = '0°';
    saveOverlays();
    drawPreview();
  });
  ovOpacity.addEventListener('input', function () {
    var ov = overlays[selected]; if (!ov) return;
    ov.opacity = parseFloat(this.value) / 100;
    document.getElementById('ov-opacity-val').textContent = Math.round(ov.opacity * 100) + '%';
    saveOverlays();
    drawPreview();
  });

  var dragOffset = null;
  canvas.addEventListener('pointerdown', function (e) {
    var hit = hitTest(toCanvasXY(e));
    if (hit >= 0) {
      selected = hit;
      var p = toCanvasXY(e), ov = overlays[hit];
      dragOffset = { dx: p.x - ov.cx, dy: p.y - ov.cy };
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = 'grabbing';
      e.preventDefault();
    } else {
      selected = -1;
    }
    syncOverlayUI();
    drawPreview();
  }, { passive: false });
  canvas.addEventListener('pointermove', function (e) {
    if (dragOffset && selected >= 0) {
      var p = toCanvasXY(e), ov = overlays[selected];
      ov.cx = Math.max(0, Math.min(CW, p.x - dragOffset.dx));
      ov.cy = Math.max(0, Math.min(CH, p.y - dragOffset.dy));
      drawPreview();
      e.preventDefault();
    } else if (overlays.length) {
      canvas.style.cursor = hitTest(toCanvasXY(e)) >= 0 ? 'grab' : 'default';
    }
  });
  function endDrag(e) {
    if (!dragOffset) return;
    dragOffset = null;
    saveOverlays();
    canvas.style.cursor = 'grab';
    try { canvas.releasePointerCapture(e.pointerId); } catch (err) {}
  }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  return { items: overlays, drawSelection: drawSelection };
};
