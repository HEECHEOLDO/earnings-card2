/* 카드별 실제 렌더러를 공유하는 동영상 미리보기. 화면과 PNG 캔버스에는 그리지 않는다. */
(() => {
  'use strict';
  const tab = document.currentScript.dataset.tab;
  const png = document.querySelector('#btn-png, #c-dl, #dl');
  const display = document.querySelector('canvas#card-canvas, canvas#card, canvas#cv');
  if (!png || !display || !window.CardRatio || !window.CardVideo) return;
  const clamp = x => Math.max(0, Math.min(1, x));
  function ease(x) { x = clamp(x); return x * x * (3 - 2 * x); }
  function motion(p) {
    return {
      p, ease,
      step(i, n, span = .35) { return ease((p - (1 - span) * i / Math.max(1, n - 1)) / span); },
      trace(g, x, w, start = 0, duration = .92) {
        const t = clamp((p - start) / duration);
        g.save(); g.beginPath(); g.rect(x, -100, w * (.68 * t + .32 * ease(t)), 1600); g.clip();
      }
    };
  }
  function canvas(w, h) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
  }
  // 이미 계산된 원의 위치와 크기를 써서 겹치지 않게 안쪽에서부터 키운다.
  function bubbles(g, image, points, p, backdrop) {
    g.drawImage(backdrop, 0, 0);
    points.forEach(([x, y, r], i) => {
      const k = motion(p).step(i, points.length, .44);
      if (!k) return;
      g.save(); g.translate(x, y); g.scale(k, k);
      g.beginPath(); g.arc(0, 0, r + 1, 0, 2 * Math.PI); g.clip(); g.drawImage(image, -x, -y); g.restore();
    });
  }
  // 복합 도표는 원 그림의 위치를 유지한다. 제목과 기준일은 고정하고 본문만 순서대로 공개한다.
  function reveal(g, image, kind, p, top, bottom, backdrop) {
    if (backdrop) { top = 0; bottom = image.height; }
    const w = image.width, h = bottom - top;
    g.drawImage(image, 0, 0);
    if (backdrop) g.globalCompositeOperation = 'destination-out';
    const across = /^(flow|line|lines|oneline|sankey.*|growth|underwater|rank|slope|timedots|trend|columns|yrbars)$/.test(kind);
    const split = /^(compare|finance|pair|rival)$/.test(kind);
    const up = /^(barsUp|hist)$/.test(kind);
    const t = p * .55 + ease(p) * .45;
    const length = across ? w : h, edge = length * (t * 1.14 - .07);
    const grad = across ? g.createLinearGradient(0, 0, w, 0) :
      g.createLinearGradient(0, up ? bottom : top, 0, up ? top : bottom);
    grad.addColorStop(clamp(edge / length - .07), 'transparent');
    grad.addColorStop(clamp(edge / length + .07), g.fillStyle);
    if (split) {
      for (let i = 0; i < 2; i++) {
        g.globalAlpha = 1 - ease((p - i * .38) / .58);
        g.fillRect(w / 2 * i, top, w / 2, h);
      }
    } else if (/^(calendar|tiles|heatgrid|logowall|grid|waffle)$/.test(kind)) {
      const cols = 6, rows = 5;
      for (let i = 0; i < cols * rows; i++) {
        const x = i % cols, y = Math.floor(i / cols);
        g.globalAlpha = 1 - motion(p).step(i, cols * rows, .24);
        g.fillRect(Math.floor(x * w / cols), Math.floor(top + y * h / rows), Math.ceil(w / cols), Math.ceil(h / rows));
      }
    } else {
      g.fillStyle = grad; g.fillRect(0, top, w, h);
    }
    if (backdrop) {
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'destination-over';
      g.drawImage(backdrop, 0, 0);
    }
  }
  function build(source, key) {
    const [w, h] = CardRatio.sizes[key];
    let reset;
    const points = [];
    function setup(g) {
      reset = CardRatio.prepareMotion(g);
      g.motionBubble = (x, y, r) => {
        const tr = g.getTransform();
        points.push([x * tr.a + tr.e, y * tr.d + tr.f, r * tr.d]);
      };
    }
    const image = source.capture ? source.capture(setup) : canvas(w, h);
    if (!image || image.width !== w || image.height !== h) throw Error('카드를 다시 불러온 뒤 시도해 주세요.');
    const c = image.getContext('2d');
    function draw(p) {
      reset(); c.save(); c.motion = p === 1 ? null : motion(p);
      try { source.draw(c, p); } finally { c.restore(); c.motion = null; }
    }
    if (!source.capture) { setup(c); draw(1); }
    delete c.motionBubble;
    const px = c.getImageData(Math.floor(w / 2), 4, 1, 1).data;
    const paper = px[3] ? 'rgb(' + [...px.slice(0, 3)].join(',') + ')' : '#f7f6f2';
    const full = canvas(w, h), original = full.getContext('2d');
    const raw = window.CardTheme ? CardTheme.raw : fn => fn;
    raw(() => { original.fillStyle = paper; original.fillRect(0, 0, w, h); original.drawImage(image, 0, 0); })();
    const tr = c.getTransform();
    const scaleY = source.capture && !reset ? h / 1350 : tr.d;
    const top = Math.round((source.top || 306) * scaleY + tr.f);
    const bottom = Math.min(h, Math.round((source.bottom || 1162) * scaleY + tr.f));
    let backdrop = null;
    if (!source.animate && source.backdrop) {
      reset(); c.save();
      try { if (source.backdrop(c)) backdrop = image; } finally { c.restore(); }
    }
    return (out, fraction) => {
      const p = clamp(fraction / .77);
      if (source.animate && p < 1) draw(p);
      raw(() => {
        const g = out.getContext('2d');
        g.save();
        try {
          g.setTransform(out.width / w, 0, 0, out.height / h, 0, 0);
          g.fillStyle = paper;
          if (p >= 1) g.drawImage(full, 0, 0);
          else if (source.animate) { g.fillRect(0, 0, w, h); g.drawImage(image, 0, 0); }
          else if (points.length && backdrop) bubbles(g, full, points, p, backdrop);
          else reveal(g, full, source.kind, p, top, bottom, backdrop);
        } finally { g.restore(); }
      })();
    };
  }
  // iOS 등 WebCodecs를 쓸 수 없는 환경에서는 현재 프레임만 메모리에 둔다.
  async function record(P, seconds, progress, signal) {
    const mime = ['video/mp4;codecs=avc1.42E01E', 'video/mp4'].find(m => window.MediaRecorder && MediaRecorder.isTypeSupported(m));
    if (!mime || !P.canvas.captureStream) throw Error('이 브라우저는 MP4 저장을 지원하지 않아요. GIF를 선택해 주세요.');
    P.paint(0);
    const stream = P.canvas.captureStream(30);
    try {
      return await new Promise((resolve, reject) => {
        const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8000000 }), chunks = [];
        let frame;
        const stop = () => { cancelAnimationFrame(frame); if (rec.state !== 'inactive') rec.stop(); };
        rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
        rec.onerror = () => { stop(); reject(Error('MP4 녹화 실패')); };
        rec.onstop = () => {
          signal.removeEventListener('abort', stop);
          if (!chunks.length || signal.aborted) reject(Error('녹화가 중단됐어요.'));
          else resolve({ blob: new Blob(chunks, { type: 'video/mp4' }) });
        };
        signal.addEventListener('abort', stop, { once: true });
        rec.start(500);
        const start = performance.now();
        function tick(now) {
          if (signal.aborted) return stop();
          const t = Math.max(0, (now - start) / 1000);
          try {
            P.paint(Math.min(t, seconds)); progress(clamp(t / seconds));
            if (t >= seconds) stop(); else frame = requestAnimationFrame(tick);
          } catch (e) { stop(); reject(e); }
        }
        frame = requestAnimationFrame(tick);
      });
    } finally { stream.getTracks().forEach(t => t.stop()); }
  }
  async function encode(scene, key, format, seconds, signal, progress) {
    // H.264만 짝수 크기가 필요하다. GIF는 4:5도 정확한 절반인 540×675로 보낸다.
    const gif = format === 'gif', [width, height] = CardRatio.sizes[key];
    const { w, h } = gif ? { w: width * CardVideo.GIF_SCALE, h: height * CardVideo.GIF_SCALE } : CardVideo.size(key);
    const out = canvas(w, h);
    if (gif) out.getContext('2d', { willReadFrequently: true });
    function paint(t) {
      if (signal.aborted) throw new DOMException('취소', 'AbortError');
      scene(out, t / seconds); return out;
    }
    const P = { w, h, canvas: out, fps: 30, paint, cancelled: () => signal.aborted };
    if (gif) return CardVideo.gif(paint, w, h, seconds, progress);
    if (window.VideoEncoder && window.VideoFrame) {
      try { return await CardVideo.mp4(P, seconds, progress); }
      catch (e) { if (signal.aborted) throw e; }
    }
    return record(P, seconds, progress, signal);
  }
  function mount() {
    const button = document.createElement('button');
    button.type = 'button'; button.id = 'motion-open'; button.textContent = '▶  영상 미리보기 · MP4 / GIF';
    display.insertAdjacentElement('afterend', button);
    function sync() { button.disabled = png.disabled; }
    new MutationObserver(sync).observe(png, { attributes: true, attributeFilter: ['disabled'] });
    sync();
    const modal = document.createElement('dialog');
    modal.id = 'motion-player';
    modal.setAttribute('aria-label', '카드 영상 만들기');
    modal.innerHTML = `
      <div class="mv-head"><strong>영상 미리보기</strong><span data-ratio></span><button type="button" data-close>닫기</button></div>
      <canvas aria-label="카드 영상"></canvas>
      <div class="mv-controls"><button type="button" data-play>재생</button>
        <input aria-label="재생 위치" type="range" min="0" max="1000" step="1" value="0">
        <output aria-live="off"></output></div>
      <div class="mv-controls"><select aria-label="영상 길이" data-time></select>
        <select aria-label="재생 방식" data-loop><option value="once">한 번</option><option value="loop">반복</option></select>
        <button type="button" data-end>완성 컷</button></div>
      <div class="mv-options"><select data-effect aria-label="움직임" hidden></select>
        <select aria-label="저장 형식" data-format><option value="mp4">MP4</option><option value="gif">GIF</option></select>
        <button type="button" data-save>영상 저장</button></div>
      <div class="mv-msg" role="status"></div><a hidden data-file>파일 다시 저장</a>`;
    document.body.appendChild(modal);
    const q = s => modal.querySelector(s);
    const cv = q('canvas'), time = q('[data-time]'), format = q('[data-format]'), effect = q('[data-effect]');
    const scrub = q('input'), play = q('[data-play]'), save = q('[data-save]'), msg = q('.mv-msg'), file = q('[data-file]');
    for (let i = 3; i <= 30; i++) time.add(new Option(i + '초', i));
    time.value = '7';
    let scene, key, source, t = 0, request = 0, job = null, generation = 0;
    function clearFile() {
      if (file.href) URL.revokeObjectURL(file.href);
      file.removeAttribute('href'); file.hidden = true; msg.textContent = '';
    }
    function pause() {
      cancelAnimationFrame(request); request = 0; play.textContent = '재생';
    }
    function stopJob() {
      if (job) job.abort();
      job = null; save.textContent = '영상 저장';
      for (const ctl of modal.querySelectorAll('input, select, [data-play], [data-end]')) ctl.disabled = false;
    }
    function render() {
      if (!scene) return;
      scene(cv, t);
      scrub.value = Math.round(t * 1000);
      const stamp = (t * time.value).toFixed(1) + ' / ' + time.value + '초';
      q('output').textContent = stamp; scrub.setAttribute('aria-valuetext', stamp);
    }
    function problem(e) {
      pause(); msg.textContent = e.message || '현재 카드를 그릴 수 없어요.';
      save.disabled = true; play.disabled = true;
    }
    function toggle() {
      if (!scene || job) return;
      if (request) return pause();
      if (t >= 1) t = 0;
      const start = performance.now() - t * time.value * 1000;
      play.textContent = '멈춤';
      function tick(now) {
        t = clamp((now - start) / (time.value * 1000));
        try { render(); } catch (e) { return problem(e); }
        if (t === 1) {
          pause();
          if (q('[data-loop]').value === 'loop') toggle();
        } else request = requestAnimationFrame(tick);
      }
      request = requestAnimationFrame(tick);
    }
    function load() {
      pause(); clearFile();
      source.effect = effect.value;
      scene = build(source, key);
      t = 1; render(); save.disabled = false; play.disabled = false;
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) toggle();
    }
    button.onclick = async () => {
      if (modal.open || png.disabled) return;
      const id = ++generation;
      key = CardRatio.get();
      const [w, h, ratio] = CardRatio.sizes[key];
      cv.width = w; cv.height = h; cv.style.aspectRatio = w + '/' + h;
      q('[data-ratio]').textContent = ratio;
      effect.hidden = true; effect.replaceChildren(); clearFile();
      save.disabled = play.disabled = true;
      modal.showModal(); msg.textContent = '카드를 준비하고 있어요…';
      try {
        if (document.fonts) await document.fonts.ready;
        if (id !== generation || !modal.open) return;
        source = window.cardMotionSource();
        if (!source || png.disabled) throw Error('먼저 카드에 표시할 자료를 선택해 주세요.');
        for (const [value, label] of source.effects || []) effect.add(new Option(label, value));
        effect.hidden = !effect.options.length;
        load();
      } catch (e) { problem(e); }
    };
    q('[data-close]').onclick = () => modal.close();
    modal.onclose = () => {
      ++generation; pause(); stopJob(); clearFile(); source = scene = null; cv.width = cv.height = 1;
    };
    function interrupt() {
      if (!modal.open) return;
      pause();
      if (job) { stopJob(); msg.textContent = '저장을 중단했어요. 이 화면에서 다시 저장해 주세요.'; }
    }
    document.addEventListener('visibilitychange', () => { if (document.hidden) interrupt(); });
    window.addEventListener('cardratio', () => { if (modal.open) modal.close(); });
    cv.onclick = play.onclick = toggle;
    scrub.oninput = () => { pause(); t = +scrub.value / 1000; render(); };
    q('[data-end]').onclick = () => { pause(); t = 1; render(); };
    time.onchange = () => { const again = !!request; pause(); clearFile(); render(); if (again) toggle(); };
    effect.onchange = () => { try { load(); } catch (e) { problem(e); } };
    format.onchange = clearFile;
    save.onclick = async () => {
      if (job) { interrupt(); return; }
      if (!scene || !source) return;
      pause(); clearFile();
      const control = job = new AbortController(), ext = format.value;
      const filename = (source.name || tab).replace(/[\\/:*?"<>|]/g, '_').slice(0, 80) + '_' + CardRatio.sizes[key][2].replace(':', 'x') + '_' + time.value + '초.' + ext;
      save.textContent = '취소';
      for (const ctl of modal.querySelectorAll('select, input, [data-play], [data-end]')) ctl.disabled = true;
      const progress = p => { if (job === control) msg.textContent = ext.toUpperCase() + ' 만드는 중 ' + Math.round(p * 100) + '%'; };
      progress(0);
      try {
        const result = await encode(scene, key, ext, +time.value, control.signal, progress);
        if (job !== control || !modal.open) return;
        if (!result.blob.size) throw Error('빈 파일이라 저장을 중단했어요.');
        file.href = URL.createObjectURL(result.blob); file.download = filename; file.hidden = false;
        msg.textContent = ext.toUpperCase() + ' 준비 완료 · ' + (result.blob.size / 1048576).toFixed(1) + 'MB';
        file.click();
      } catch (e) {
        if (job === control) msg.textContent = e.message || '영상을 만들지 못했어요.';
      } finally {
        if (job === control) stopJob();
      }
    };
  }
  const css = document.createElement('link');
  css.rel = 'stylesheet'; css.href = './assets/styles/card-motion.css?v=1231motion'; document.head.appendChild(css);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
