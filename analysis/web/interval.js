// A pinned interval uses original observations, never rounded labels or indexed chart values.
import { valid, unit, digits, consecutive } from './model.js';
import { esc, dot, pt } from './charts.js';

export function intervalDelta(rows, kind, independent = false) {
  const first = rows[0], last = rows.at(-1);
  if (rows.length < 2 || rows.some(r => !r || r.partial || !valid(r.amount)))
    return { reason: '수치 미확인' };
  if (rows.some((r,i) => i && (r.t <= rows[i-1].t || r.t.length !== first.t.length)))
    return { reason: '기간 확인 필요' };
  const bases = new Set(rows.map(r => r.basis || ''));
  if (!independent && bases.size > 1) {
    const incomplete = bases.size === 2 && bases.has('');
    return { reason: incomplete ? '기준 일부 미확인' : '회계 기준 차이' };
  }
  const delta = last.amount - first.amount;
  if (!valid(delta)) return { reason: '수치 확인 필요' };
  const rate = kind !== '%' && first.amount > 0 ? delta / first.amount * 100 : null;
  return {
    delta, rate: valid(rate) ? rate : null,
    unknown: !independent && bases.has(''),
    gaps: rows.some((r,i) => i && !consecutive(rows[i-1].t, r.t)),
  };
}

export function bounds(times, token) {
  if (times.length < 2 || !/^\d{4}(?:Q[1-4])?_\d{4}(?:Q[1-4])?$/.test(token)) return null;
  const [i,j] = token.split('_').map(t => times.indexOf(t));
  return i >= 0 && i < j ? [i,j] : null;
}

function renderRows(groups, i, j, kind) {
  const notes = new Set();
  const rows = groups.map(({ c, name, color, records, independent }) => {
    const span = records.slice(i, j + 1);
    const { reason, delta, rate, gaps, unknown } = intervalDelta(span, kind, independent);
    const start = span[0]?.amount, end = span.at(-1)?.amount;
    const [suffix, factor] = kind === 'money' ? unit(c, [start,end], 'rev')
      : kind === 'share' ? unit(c, [], 'dps_adj') : [kind, 1];
    const precision = kind === 'share' ? 3 : kind === '주' ? 0 : 2;
    const amount = v => valid(v) ? digits(v / factor, precision) + suffix : '—';
    const signed = (v, body) => (v>0 ? '+' : '') + body;
    if (unknown) notes.add('연결·별도 기준 미확인');
    if (gaps) notes.add('중간에 빈 기간이 있어 두 시점만 비교');
    const points = kind === '%';
    if (!reason && !points && rate === null) notes.add('증감률은 시작값이 양수일 때만 표시');
    const change = reason || (points ? signed(delta, digits(delta, 2) + '%p')
      : valid(rate) ? signed(rate, digits(rate) + '%') : signed(delta, amount(delta)));
    const sub = valid(rate) ? '<small>' + esc(signed(delta,amount(delta))) + '</small>' : '';
    const tone = delta > 0 ? 'up' : delta < 0 ? 'down' : '';
    return '<div class="spanRow"><b>' + dot(color) + esc(name) + '</b>' +
      '<span>' + esc(amount(start)) + '</span><span>' + esc(amount(end)) + '</span>' +
      '<strong class="' + tone + '">' + esc(change) + sub + '</strong></div>';
  }).join('');
  return rows + (notes.size ? '<small class="spanNote">' + esc([...notes].join(' · ')) + '</small>' : '');
}

// These dates stay pinned while the user inspects another point or expands the chart.
export function mountInterval(anchor, config, groups, times, kind, name, token, commit, repaint) {
  if (times.length < 2) return;
  const section = document.createElement('section');
  section.className = 'spanBox';
  section.setAttribute('aria-label', name + ' 구간 비교');
  const labels = times.map(t => '<option value="' + esc(t) + '">' + esc(pt(t)) + '</option>').join('');
  section.innerHTML = '<button type="button" class="spanToggle" aria-controls="spanBody" aria-expanded="false">' +
    '<b>두 시점 비교</b><span>기간 선택</span></button>' +
    '<div id="spanBody" hidden><div class="spanFields">' +
    '<label>시작<select class="spanFrom" aria-label="비교 시작 시점">' + labels + '</select></label>' +
    '<label>종료<select class="spanTo" aria-label="비교 종료 시점">' + labels + '</select></label></div>' +
    '<div class="spanLabels"><span></span><span></span><span></span><span>증감</span></div>' +
    '<div class="spanRows" aria-live="polite" aria-atomic="true"></div></div>';
  anchor.after(section);
  const [button,body] = section.children;
  const title = button.firstElementChild;
  const [from,to] = section.querySelectorAll('select');
  const headings = section.querySelector('.spanLabels').children;
  headings[0].textContent = name;
  const initial = bounds(times, token);
  let [i,j] = initial || [0,times.length-1];
  function paint(open, save) {
    button.setAttribute('aria-expanded', String(open));
    title.textContent = open ? name + ' · 두 시점 비교' : '두 시점 비교';
    button.lastElementChild.textContent = open ? '접기' : '기간 선택';
    body.hidden = !open;
    config.interval = open ? [i,j] : null;
    if (open) {
      from.selectedIndex = i;
      to.selectedIndex = j;
      for (let n=0;n<times.length;n++) {
        from.options[n].disabled = n >= j;
        to.options[n].disabled = n <= i;
      }
      headings[1].textContent = pt(times[i]);
      headings[2].textContent = pt(times[j]);
      section.querySelector('.spanRows').innerHTML = renderRows(groups,i,j,kind);
    }
    if (save) commit(open ? times[i] + '_' + times[j] : '');
    repaint();
  }
  button.onclick = () => paint(body.hidden,true);
  section.onchange = () => {
    const next = bounds(times,from.value + '_' + to.value);
    if (next) [i,j] = next;
    paint(true,true);
  };
  if (initial) paint(true,false);
}
