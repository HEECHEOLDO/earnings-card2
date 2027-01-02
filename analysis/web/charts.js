import { valid, consecutive, digits, scale, unit, value, fields, shareParts } from './model.js';
const darkPalette = ['#37d8b0', '#639aff', '#b192ff', '#ffb25b', '#758399'];
export const colors = darkPalette.map((hex, i) => 'var(--series' + i + ', ' + hex + ')');
// A canvas has no CSS cascade. Keep the original dark palette for PNG files.
export const pngColor = color => darkPalette[colors.indexOf(color)] || color;
export const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[x],
  );
export const dot = (c) => '<i class="dot" style="background:' + c + '"></i>';
export const pt = (t) => (t.includes('Q') ? t.slice(2, 4) + '년 ' + t.at(-1) + '분기' : t + '년');
function chunks(pts, times) {
  const out = [];
  let part = [];
  for (const [i, p] of pts.entries()) {
    if (i && part.length && !consecutive(times[i - 1], times[i])) {
      out.push(part);
      part = [];
    }
    if (p) part.push(p);
    else if (part.length) {
      out.push(part);
      part = [];
    }
  }
  if (part.length) out.push(part);
  return out;
}
export function spark(list, key, i) {
  const v = list.map((r) => value(r, key)),
    ok = v.filter(valid);
  if (ok.length < 2) return '';
  const lo = Math.min(...ok),
    range = Math.max(...ok) - lo || 1;
  const coords = v.map((n, j) =>
    valid(n) ? [3 + (84 * j) / (v.length - 1), 31 - (26 * (n - lo)) / range] : null,
  );
  return `<svg viewBox="0 0 90 40" class="spark" aria-hidden="true"><defs><linearGradient id="sh${i}" x2="0" y2="1"><stop stop-color="${colors[i]}" stop-opacity=".25"/><stop offset="1" stop-color="${colors[i]}" stop-opacity="0"/></linearGradient></defs>${chunks(
    coords,
    list.map((r) => r.t),
  )
    .map(
      (a) =>
        `<path d="M${a.join('L')}V40H${a[0][0]}Z" fill="url(#sh${i})"/><polyline points="${a.join(' ')}" stroke="${colors[i]}" stroke-width="2.1" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
    )
    .join('')}</svg>`;
}
export function donut(parts, rev, total, label) {
  const data = shareParts(parts, rev);
  if (!data.length) return '';
  let offset = 0;
  const rings = data
    .map(({ p }, i) => {
      const svg = `<circle transform="rotate(-90 100 100)" pathLength="100" r="85" cx="100" cy="100" stroke-width="25" fill="none" stroke="${colors[i]}" stroke-dasharray="${Math.max(0.01, p - Math.min(0.45, p * 0.25))} 100" stroke-dashoffset="-${offset}" />`;
      offset += p;
      return svg;
    })
    .join('');
  return `<div class="ring"><svg viewBox="0 0 200 200" aria-hidden="true">${rings}</svg><div><small>${label}</small><strong>${total}</strong></div></div><div class="parts">${data.map((d, i) => `<div>${dot(colors[i])}<span>${esc(d.label)}</span><b>${digits(d.p)}%</b></div>`).join('')}</div>`;
}
// series entries share a single unit and scale. Missing observations create gaps.
// Wait for touch intent. On a phone a vertical scroll usually starts inside a chart.
export function trackPointer(box, read) {
  let touch;
  box.onpointerdown = e => {
    if (e.pointerType !== 'touch') return read(e);
    touch = e.isPrimary === false ? null : { id:e.pointerId, x:e.clientX, y:e.clientY };
  };
  box.onpointercancel = () => { touch = null; };
  function move(e, end) {
    if (e.pointerType !== 'touch') {
      if (!end) read(e);
      return;
    }
    if (!touch || e.pointerId !== touch.id) return;
    const dx = Math.abs(e.clientX - touch.x), dy = Math.abs(e.clientY - touch.y);
    if (!touch.horizontal) {
      if (dy >= 8 && dy >= dx) { touch = null; return; }
      if (dx >= 8 && dx > dy) touch.horizontal = true;
      else if (!end) return;
    }
    if (end) touch = null;
    read(e);
  }
  box.onpointermove = e => move(e,false);
  box.onpointerup = e => move(e,true);
}

// Shade from the first selected observation to the last, behind the data and inside the axes.
export function intervalBand(interval, position, top, bottom) {
  if (!interval) return '';
  const [a,b] = interval.map(position);
  if (![a,b].every(valid) || b <= a) return '';
  return `<g class="intervalBand" pointer-events="none"><rect x="${a}" y="${top}" width="${b-a}" height="${bottom-top}" fill="var(--mint)" opacity=".085"/><path d="M${a} ${bottom}V${top}H${b}V${bottom}" fill="none" stroke="var(--mint)" stroke-dasharray="4 3" opacity=".75"/></g>`;
}
export function plot(el, { c, times, labels, series, kind, line, onSelect, selected, inspect, interval }) {
  const w = Math.round(el.clientWidth),
    h = Math.round(el.clientHeight);
  if (w < 50 || h < 50) return;
  const vals = series.flatMap((s) => s.vals).filter(valid);
  if (!vals.length) {
    el.textContent = '해당 기간에 확인된 값이 없습니다.';
    return;
  }
  const [u, f] = unit(c, vals, kind),
    ticks = scale(vals.map((v) => v / f)),
    span = ticks[0] - ticks.at(-1);
  const precision = Math.max(0, Math.min(10, -Math.floor(Math.log10(span / ticks.length)) + 1));
  const fmt = (v) => new Intl.NumberFormat('ko-KR', { maximumFractionDigits: precision }).format(v);
  const font = inspect ? 15 : w < 350 ? 13 : 14;
  el.style?.setProperty('--axis', font + 'px');
  const gradient = inspect ? 'detailBar' : 'bar';
  const l = Math.max(29, ...ticks.map((v) => fmt(v).length * font * 0.65 + 13)),
    r = w - (times[0].includes('Q') ? 24 : 20),
    top = 12,
    b = h - 30;
  const step = (r - l) / times.length,
    y = (v) => top + ((ticks[0] - v) * (b - top)) / span,
    x = (i) => l + (i + 0.5) * step;
  const barW = Math.min(38, (step * 0.69) / series.length),
    gap = Math.min(3, barW * 0.16);
  let svg = `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><defs>${series.map((s, i) => `<linearGradient id="${gradient}${i}" x2="0" y2="1"><stop stop-color="${s.color}"/><stop offset="100%" stop-color="${s.color}" stop-opacity=".78"/></linearGradient>`).join('')}</defs>`;
  svg += intervalBand(interval,x,top,b);
  ticks.forEach((t) => {
    svg += `<line x1="${l}" y1="${y(t)}" x2="${r}" y2="${y(t)}" stroke="${t === 0 ? 'var(--quiet)' : 'var(--grid)'}" ${t !== 0 ? 'stroke-dasharray="4 4"' : ''}/><text x="${l - 9}" y="${y(t) + 4}" text-anchor="end">${fmt(t)}</text>`;
  });
  const stride = Math.ceil((times[0].includes('Q') ? 56 : 46) / step);
  times.forEach((t, i) => {
    if ((times.length - i - 1) % stride === 0)
      svg += `<text x="${x(i)}" y="${h - 4}" text-anchor="middle">${t.includes('Q') ? t.slice(2, 4) + '.' + t.at(-1) + 'Q' : step < 36 ? '’' + t.slice(2) : t}</text>`;
  });
  series.forEach((s, j) => {
    if (line) {
      const pts = s.vals.map((v, i) => (valid(v) ? [x(i), y(v / f)] : null));
      for (const part of chunks(pts, times))
        svg +=
          `<polyline points="${part.join(' ')}" stroke="${s.color}" fill="none" stroke-linejoin="round" stroke-width="2.6"/>` +
          part.filter((_, i) => step >= 11 || !i || i === part.length - 1)
            .map(
              ([a, d]) =>
                `<circle r="3.5" fill="var(--panel)" stroke-width="2" stroke="${s.color}" cx="${a}" cy="${d}"/>`,
            )
            .join('');
    } else
      s.vals.forEach((v, i) => {
        if (!valid(v) || v === 0) return;
        const x0 = x(i) + (j - series.length / 2) * barW + gap / 2,
          width = barW - gap;
        const sign = v < 0 ? 1 : -1,
          H = Math.max(0.65, Math.abs(y(v / f) - y(0))),
          radius = Math.min(H / 2, 3, width / 3);
        svg += `<path fill="url(#${gradient}${j})" d="M${x0} ${y(0)}v${sign * (H - radius)} q0 ${sign * radius} ${radius} ${sign * radius} h${width - 2 * radius} q${radius} 0 ${radius} ${-sign * radius} V${y(0)}Z"/>`;
      });
  });
  if (onSelect || inspect)
    svg +=
      '<line class="cursorMark" x1="0" x2="0" y1="' +
      top +
      '" y2="' +
      b +
      '" stroke="var(--sub)" stroke-dasharray="3 5" opacity="0.7" />';
  el.innerHTML = svg + '</svg><div class="tip" role="status" hidden></div>';
  const tip = el.lastElementChild;
  let focus = times.includes(selected) ? times.indexOf(selected) : times.length - 1;
  function mark() {
    const cursor = el.querySelector('.cursorMark');
    if (cursor) cursor.setAttribute('transform', 'translate(' + x(focus) + ' 0)');
  }
  mark();
  el.onclick = onSelect
    ? (e) => {
        if (e.detail) show(Math.floor((e.clientX - el.getBoundingClientRect().left - l) / step));
        mark();
        onSelect(times[focus]);
      }
    : null;
  function show(i) {
    focus = Math.max(0, Math.min(i, times.length - 1));
    if (inspect) {
      mark();
      const values = series.map((s) =>
        '<span>' + dot(s.color) + esc(s.name) + ' <b>' +
        (valid(s.vals[focus]) ? digits(s.vals[focus] / f, 2) + u : '—') + '</b></span>').join('');
      inspect(focus, labels?.[focus] || pt(times[focus]), values, x(focus));
      return;
    }
    tip.innerHTML =
      '<strong>' +
      esc(labels?.[focus] || pt(times[focus])) +
      '</strong>' +
      series
        .map(
          (s) =>
            `<div>${dot(s.color)}${esc(s.name)}<b>${valid(s.vals[focus]) ? digits(s.vals[focus] / f, 2) + u : '—'}</b></div>`,
        )
        .join('');
    tip.hidden = false;
    tip.style.left =
      Math.max(
        0,
        Math.min(w - tip.offsetWidth, x(focus) + (x(focus) > w * 0.52 ? -tip.offsetWidth - 8 : 8)),
      ) + 'px';
  }
  if (inspect) {
    el.inspect = show;
    el.bounds = [l, 0];
    show(focus);
  }
  trackPointer(el, e => show(Math.floor((e.clientX - el.getBoundingClientRect().left - l) / step)));
  el.onpointerleave = el.onblur = () => (tip.hidden = true);
  el.onkeydown = (e) => {
    if (e.key === 'Escape') tip.hidden = true;
    if (['ArrowLeft', 'ArrowRight', 'Enter'].includes(e.key)) {
      e.preventDefault();
      show(focus + (e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0));
      if (e.key === 'Enter' && onSelect) {
        mark();
        onSelect(times[focus]);
      }
    }
  };
}
