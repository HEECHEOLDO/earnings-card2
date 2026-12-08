/* 휴대폰에서 카드 받기 → 사진 앱에 바로 (2026-12)
   사파리는 웹페이지가 사진 앱에 직접 넣는 걸 막아 두어서, 보통의 '다운로드'는 '파일' 앱으로 간다.
   대신 휴대폰의 공유 창(navigator.share)으로 그림을 넘기면 '이미지 저장'(동영상은 '비디오 저장')을 한 번 눌러 사진 앱에 들어간다.

   각 탭의 받기 코드는 손대지 않는다: <a download="….png"> 를 누르는 순간을 가로채
     - 휴대폰이고 공유 창이 그림 파일을 받을 수 있으면 → 공유 창을 연다
     - 공유 창이 '누른 직후'가 아니라서 거절되면 → 화면에 [사진 앱에 저장] 단추를 띄워 한 번 더 누르게 한다
     - 컴퓨터·지원 안 하는 브라우저·CSV 등은 → 원래대로 내려받기 */
(function () {
  'use strict';
  if (window.__savePhoto) return;
  window.__savePhoto = true;
  var ua = navigator.userAgent || '';
  var mobile = /iPhone|iPad|iPod|Android/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!mobile || !navigator.share || !navigator.canShare || typeof File === 'undefined') return;

  var TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', mp4: 'video/mp4', webm: 'video/webm' };
  var click0 = HTMLAnchorElement.prototype.click;
  // 받기 코드가 누르자마자 주소(blob:)를 지우는 경우가 있어, 지우기를 1분 늦춘다 (공유 창이 읽을 시간)
  var revoke0 = URL.revokeObjectURL.bind(URL);
  URL.revokeObjectURL = function (u) { setTimeout(function () { revoke0(u); }, 60000); };

  function toFile(href, name, type) {
    return fetch(href).then(function (r) { return r.blob(); }).then(function (b) { return new File([b], name, { type: type }); });
  }
  function fallback(a) { a.__noShare = true; click0.call(a); }

  function sheet(file, a) {   // 공유 창이 거절됐을 때: 사람이 한 번 더 눌러 주는 단추
    var old = document.getElementById('sp-sheet'); if (old) old.remove();
    var w = document.createElement('div');
    w.id = 'sp-sheet';
    w.setAttribute('style', 'position:fixed;left:0;right:0;bottom:0;z-index:99999;padding:16px 16px calc(16px + env(safe-area-inset-bottom));background:rgba(20,22,28,.96);display:flex;gap:10px;box-shadow:0 -6px 24px rgba(0,0,0,.35)');
    var b1 = document.createElement('button'), b2 = document.createElement('button');
    b1.textContent = '사진 앱에 저장';
    b2.textContent = '파일로 받기';
    var bs = 'flex:1;border:0;border-radius:12px;padding:15px 0;font:700 16px/1 system-ui,-apple-system,sans-serif;';
    b1.setAttribute('style', bs + 'background:#fff;color:#111');
    b2.setAttribute('style', bs + 'flex:0 0 34%;background:#3a3d46;color:#fff');
    b1.onclick = function () { w.remove(); navigator.share({ files: [file] }).catch(function (e) { if (e && e.name !== 'AbortError') fallback(a); }); };
    b2.onclick = function () { w.remove(); fallback(a); };
    w.appendChild(b1); w.appendChild(b2);
    document.body.appendChild(w);
    setTimeout(function () { if (w.parentNode) w.remove(); }, 20000);
  }

  HTMLAnchorElement.prototype.click = function () {
    var a = this, name = a.download || '', ext = (name.split('.').pop() || '').toLowerCase(), type = TYPES[ext];
    if (a.__noShare || !type || !a.href) return click0.apply(a, arguments);
    toFile(a.href, name, type).then(function (file) {
      if (!navigator.canShare({ files: [file] })) return fallback(a);
      navigator.share({ files: [file] }).catch(function (e) {
        if (e && e.name === 'AbortError') return;          // 공유 창을 그냥 닫음
        sheet(file, a);                                    // '누른 직후'가 아니라 거절 → 단추로 다시
      });
    }).catch(function () { fallback(a); });
  };
})();
