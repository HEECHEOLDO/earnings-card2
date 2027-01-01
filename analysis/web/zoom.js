import { esc, plot } from './charts.js';
import { paint } from './board.js';
import { valid } from './model.js';

const expandIcon = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/></svg>';

// Keep the original chart, its selection and the page scroll position intact.
export function enableZoom(root, company, observer, graph, other) {
  for (const panel of root.querySelectorAll('.boardCard, .trend, .breakdown, .snapshots')) {
    if (panel.querySelector('.chartExpand')) continue;
    const dual = panel.querySelector('.dual');
    const board = dual && observer?.chartFor?.(dual);
    const series = panel.querySelector('.plot') && graph?.series.some(s => s.vals.some(valid)) ? graph : null;
    if (!board && !series && !panel.querySelector('.ring,.alt,.amountRow,.bridgeBody')) continue;
    const title = panel.querySelector('h2,h3');
    const name = title.textContent.trim();
    let row = title.closest('.row');
    if (!row) {
      row = document.createElement('div');
      row.className = 'row';
      title.before(row);
      row.append(title);
    }
    row.classList.add('chartHeading');
    const button = document.createElement('button');
    button.className = 'chartExpand';
    button.type = 'button';
    button.setAttribute('aria-label', name + ' 확대');
    button.setAttribute('aria-haspopup', 'dialog');
    button.title = '크게 보기';
    button.innerHTML = expandIcon + '<span>확대</span>';
    (row.querySelector('.rtools') || row).append(button);
    const open = (returnTo, stamp) => {
      const label = series?.companyLabel || (other ? company.n + ' · ' + other.n : company.n);
      const dialog = document.querySelector('#chartView');
      dialog.innerHTML = `<div class="zoomHead"><div><small>${esc(label)}</small><h2 id="chartTitle">${esc(name)}</h2></div>
        <button type="button" class="zoomClose" aria-label="확대 닫기" autofocus>닫기 <svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m5 5 14 14M5 19 19 5"/></svg></button></div><div class="zoomBody"></div>`;
      const body = dialog.querySelector('.zoomBody');
      const resize = board || series ? timeChart(body, panel, company, board, series, stamp) : snapshot(body, panel);
      dialog.querySelector('.zoomClose').onclick = () => dialog.close();
      dialog.onclick = e => {
        if (e.target === dialog) dialog.close();
      };
      dialog.onclose = () => {
        resize?.disconnect();
        dialog.replaceChildren();
        dialog.onclose = dialog.onclick = null;
        if (returnTo.isConnected) returnTo.focus({ preventScroll: true });
      };
      dialog.showModal();
      dialog.scrollTop = 0;
    };
    button.onclick = () => open(button);
    if (dual && board) {
      for (const trigger of root.querySelectorAll('[data-focus-plot="' + dual.dataset.board + '"]'))
        trigger.onclick = () => open(trigger, trigger.closest('.headlines').dataset.stamp);
    }
  }
}

function snapshot(body, panel) {
  const when = panel.querySelector('.row small, :scope > small, .metricValue + .row small');
  if (when) body.append(when.cloneNode(true));
  const content = document.createElement('div');
  content.className = 'zoomSnapshot';
  for (const el of panel.querySelectorAll('.ring,.parts,.alt,.amountRow,.bridgeBody'))
    content.append(el.cloneNode(true));
  body.append(content);
}

function timeChart(body, panel, c, board, series, requested) {
  const stamps = board ? board.data.map(r => r.t) : series.times;
  const stamp = requested || (board ? panel.querySelector('.dual').dataset.stamp || board.initial : series.selected);
  let current = stamps.includes(stamp) ? stamps.indexOf(stamp) : stamps.length - 1;
  const legend = panel.querySelector('.lineLegend');
  body.innerHTML = `<div class="zoomTools">
    ${legend ? legend.outerHTML : '<span class="zoomUnit"></span>'}
    <div class="zoomLevels" role="group" aria-label="가로 확대">
      ${[1, 1.5, 2, 3].map(x => '<button type="button" aria-pressed="' + (x === 1) + '" data-scale="' + x + '">' + (x === 1 ? '맞춤' : x + '배') + '</button>').join('')}
    </div></div>
    <div class="zoomSurface"><div class="zoomScroll"><div class="${board ? 'dual' : 'plot'}" tabindex="0" role="group" aria-label="좌우 방향키로 시점 선택"></div></div></div>
    <div class="zoomReadout">
      <div class="timeStep"><button type="button" aria-label="이전 기간">‹</button><output aria-live="polite"></output><button type="button" aria-label="다음 기간">›</button></div>
      <input aria-label="조회 시점" type="range" min="0" max="${stamps.length - 1}" step="1" ${stamps.length < 2 ? 'disabled' : ''}>
    </div><div class="boardStats"></div>`;
  const q = s => body.querySelector(s);
  if (!legend) q('.zoomUnit').textContent = panel.querySelector('.legend small, .metricValue + .row small:last-child')?.textContent || '';
  const scroll = q('.zoomScroll'), box = scroll.firstElementChild;
  const prev = q('.timeStep button'), next = q('.timeStep button:last-child'), slider = q('input');
  let position = 0;
  function inspect(i, label, values, x) {
    current = i;
    position = x;
    slider.value = String(i);
    slider.setAttribute('aria-valuetext', label);
    q('output').textContent = label;
    q('.boardStats').innerHTML = values;
    prev.disabled = i === 0;
    next.disabled = i === stamps.length - 1;
  }
  let left = 0, right = 0;
  function reveal(center = false) {
    if (center || position < scroll.scrollLeft + left + 8 ||
        position > scroll.scrollLeft + scroll.clientWidth - right - 8)
      scroll.scrollLeft = Math.max(0, position - scroll.clientWidth / 2);
  }
  function select(index) {
    box.inspect?.(index);
    reveal();
  }
  slider.oninput = () => select(Number(slider.value));
  prev.onclick = () => select(current - 1);
  next.onclick = () => select(current + 1);
  box.addEventListener('keydown', () => queueMicrotask(() => reveal()));
  const levels = body.querySelectorAll('[data-scale]');
  for (const button of levels) button.onclick = () => {
    for (const item of levels) item.setAttribute('aria-pressed', String(item === button));
    box.style.width = Number(button.dataset.scale) * 100 + '%';
  };
  const resize = new ResizeObserver(() => {
    if (!box.isConnected || box.clientWidth < 120) return;
    if (board) {
      box.dataset.stamp = stamps[current];
      paint(box, c, board, inspect);
    } else {
      plot(box, { ...series, selected: stamps[current], onSelect: null, inspect });
    }
    // The scale belongs to the viewport, not the scrolled part of a wide series.
    const surface = scroll.parentNode;
    surface.querySelectorAll('.fixedScale').forEach(node => node.remove());
    left = right = 0;
    if (box.clientWidth > scroll.clientWidth && box.bounds) {
      [left, right] = box.bounds;
      fixedScale(surface, box, left, false);
      if (right) fixedScale(surface, box, right, true);
    }
    reveal(true);
  });
  resize.observe(box);
  return resize;
}

function fixedScale(surface, box, size, right) {
  const svg = box.querySelector('svg');
  const scale = svg.cloneNode(false);
  scale.setAttribute('class', 'fixedScale');
  scale.setAttribute('width', size);
  scale.setAttribute('viewBox', [right ? box.clientWidth - size : 0, 0, size, box.clientHeight].join(' '));
  scale.style[right ? 'right' : 'left'] = '0';
  for (const t of svg.querySelectorAll('text:not([text-anchor="middle"])')) {
    if ((+t.getAttribute('x') > box.clientWidth / 2) === right) scale.append(t.cloneNode(true));
  }
  surface.append(scale);
}
