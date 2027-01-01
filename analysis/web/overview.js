import { metrics, label, money, valid, value, change, clean, basisChanged } from './model.js';
import { esc, pt, spark } from './charts.js';

// A single reporting period governs all four figures. Never fill a missing figure from a different year.
export function highlights(c, mode, records, selected, plots) {
  const periods = records.slice(-12).filter(r => metrics.some(k => valid(value(r,k))));
  if (!periods.length) return { html: '', picker: '', stamp: '' };
  const row = periods.find(r => r.t === selected) || periods.at(-1);
  const window = records.slice(0, records.indexOf(row) + 1).slice(-10);
  const options = periods.slice().reverse().map(r =>
    '<option value="' + r.t + '"' + (r === row ? ' selected' : '') + '>' + pt(r.t) + '</option>').join('');
  const picker = '<select data-sel="boardAt" aria-label="실적 기준 시점"' +
    (periods.length === 1 ? ' disabled' : '') + '>' + options + '</select>';
  const context = [
    mode === 'rolling' ? '최근 4분기 합계' : '',
    row.basis, row.partial ? '기간 확인 필요' : '',
    mode === 'a' ? '전년 대비' : mode === 'q' ? '전년 동기 대비' : '전년 동기 4분기 합계 대비',
  ].filter(Boolean);
  const cells = metrics.map((key, i) => {
    const v = value(row, key);
    const [delta, cls] = change(records, row, key);
    const id = plots.findIndex(b => b.section.startsWith('실적') &&
      b.items.some(s => s.key === (key === 'margin' ? 'om' : key)) &&
      b.data.some(r => r.t === row.t));
    const interactive = valid(v) && id >= 0;
    const tag = interactive ? 'button' : 'div';
    const action = interactive ? ' type="button" data-focus-plot="' + id +
      '" aria-haspopup="dialog" title="' + label(c, key) + ' 확대"' : '';
    return '<' + tag + ' class="headline"' + action + '><span>' + label(c, key) + '</span>' +
      '<strong>' + (valid(v) ? esc(money(c,v,key)) : '—') + '</strong>' +
      '<span class="move ' + cls + '">' + (valid(v) ? esc(delta) : '자료 없음') + '</span>' +
      (interactive ? spark(window,key,i) + '<span class="sr"> 차트 확대</span>' : '') +
      '</' + tag + '>';
  });
  const warning = records.at(-1).t !== periods.at(-1).t ?
    '<p class="notice">' + pt(records.at(-1).t) + ' 손익 수치 미확인</p>' : '';
  const html = '<div class="headlines" data-stamp="' + row.t + '">' + cells.join('') + '</div>' + warning;
  return {html, picker, stamp:row.t, context:esc(context.join(' · '))};
}

const aliases = [
  ['매출에서순이익까지','돈의흐름 매출원가 비용 판매관리비 판관비 워터폴'], ['roe','자기자본이익률'], ['roa','총자산이익률'], ['per','주가수익비율'],
  ['pbr','주가순자산비율'], ['잉여현금흐름','fcf'], ['수정주당배당금','dps'],
  ['영업현금','영업활동현금흐름 cfo'], ['유형자산취득','설비투자 capex'],
  ['배당','dividend'], ['매출액','매출 revenue'], ['영업이익률','영업마진'],
  ['시가총액','시총'], ['정규장종가','주가'], ['순이익','순익'],
];
export function indexCharts(root) {
  for (const panel of root.querySelectorAll('.boardGroup .panel')) {
    const names = [...panel.querySelectorAll('h2,h3,.lineLegend span,.amountRow span,.parts span')];
    const primary = clean(names.map(n => n.textContent).join(' '));
    const extra = aliases.filter(([key]) => primary.includes(key)).map(([, words])=>words);
    panel.dataset.terms = primary + ' ' + extra.map(clean).join(' ');
  }
}
export function filterCharts() {
  const input = document.querySelector('#findChart');
  if (!input) return;
  const terms = input.value.trim().split(/\s+/).map(clean).filter(Boolean);
  let total = 0;
  for (const group of document.querySelectorAll('main .boardGroup')) {
    let count = 0;
    const cards = group.querySelectorAll('.panel');
    for (const panel of cards) {
      const match = terms.every(term => panel.dataset.terms?.includes(term));
      panel.hidden = !match;
      if (match) count++;
    }
    const price = group.id === 'priceLab' && !cards.length &&
      terms.every(t => ['주가','종가','per','pbr','주가수익비율','주가순자산비율'].some(s=>s.includes(t)));
    group.hidden = !!terms.length && !count && !price;
    total += count;
  }
  const pending = document.querySelector('#priceLab:not([hidden]) button:not([hidden])');
  const result = document.querySelector('#chartMatches');
  result.hidden = !terms.length;
  result.querySelector('span').textContent = total ? '일치하는 차트 ' + total + '개' :
    pending ? '주가 항목에서 정규장 자료를 불러올 수 있어요.' : '종합에서 일치하는 차트가 없어요.';
  result.querySelector('[data-do="findMetric"]').hidden = !!total || !!pending;
  document.querySelector('.boardJump').hidden = !!terms.length;
}

export const criteria = {
  sales: '매출 증가', profit: '영업 흑자', turn: '영업 흑자 전환',
  margin: '영업이익률 상승', net: '순이익 흑자',
};
export function matchesCriteria(keys, row, prior) {
  const comparable = prior && !row.partial && !prior.partial && !basisChanged(row.basis, prior.basis);
  return keys.every(key => {
    if (key === 'profit') return valid(row.op) && row.op > 0;
    if (key === 'net') return valid(row.ni) && row.ni > 0;
    if (!comparable) return false;
    if (key === 'sales') return valid(prior.rev) && prior.rev > 0 && valid(row.rev) && row.rev > prior.rev;
    if (key === 'turn') return valid(prior.op) && prior.op < 0 && valid(row.op) && row.op > 0;
    const before = value(prior, 'margin'), now = value(row, 'margin');
    return key === 'margin' && valid(before) && valid(now) && now > before;
  });
}
export function screenControls(keys, freq) {
  const chips = Object.entries(criteria).map(([key, label]) =>
    '<button data-do="test:' + key + '" aria-pressed="' + keys.includes(key) + '">' + label + '</button>');
  return '<div class="screenChips" role="group" aria-label="재무 조건">' + chips.join('') +
    (keys.length ? '<button class="clearScreen" data-do="clearTests">조건 초기화</button>' : '') +
    '</div>' + (keys.length ? '<div class="screenCaption">선택 조건 모두 충족 · ' +
      (freq === 'q' ? '전년 동기' : '전년') + ' 대비 · 순위는 전체 기준</div>' : '');
}
