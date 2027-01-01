import { read } from './official.js';
import { esc } from './charts.js';

// Separate from company profitability. Only use published calendar-year price returns.
function verified(r, year, updated) {
  if (r.checks === undefined) return true; // Legacy format has only index-level sources.
  const group = r.checks?.[year];
  if (!Array.isArray(group)) return false;
  if (group.length === 1 && group[0] === '최근 종가 2곳') {
    return String(year) === updated.slice(0,4) && /^20\d\d-\d\d-\d\d$/.test(r.asof) &&
      r.asof.startsWith(year+'-') && r.asof <= updated;
  }
  return new Set(group.filter(n=>r.sources.includes(n))).size >= 2;
}
export function indexYears(book) {
  const rows = Object.values(book.items || {});
  if (!/^20\d\d-\d\d-\d\d$/.test(book.updated) || !rows.length || rows.length !== book.count) throw Error('index');
  const years = new Set();
  for (const r of rows) {
    if (r.kind !== 'index' || !r.name || !Array.isArray(r.sources) ||
        new Set(r.sources.filter(s => typeof s === 'string' && s.trim())).size < 2) throw Error('sources');
    for (const [year, value] of Object.entries(r.years)) {
      const before = r.ends[year - 1], end = r.ends[year];
      if (!/^(19|20)\d\d$/.test(year) || +year > +book.updated.slice(0,4) ||
          !verified(r,year-1,book.updated) || !verified(r,year,book.updated) ||
          ![end,before,value].every(Number.isFinite) || before <= 0 || end <= 0 ||
          Math.abs((end / before - 1) * 100 - value) > 0.00501) throw Error('return');
      years.add(year);
    }
  }
  if (!years.size) throw Error('years');
  return [...years].sort().reverse();
}

async function latest() {
  const manifest = await read('main','data/metadata/manifest.json');
  const info = manifest.datasets.find(d => d.path === 'data/returns_idx.json');
  if (info?.schema_version !== 1 || info.error || info.success === false ||
      !/^[a-f0-9]{64}$/.test(info.sha256) || !/^[a-f0-9]{40}$/.test(manifest.base_commit))
    throw Error('manifest');
  const book = await read(manifest.base_commit, info.path, info.sha256);
  indexYears(book);
  return book;
}

export function marketRows(book, year) {
  const rows = Object.values(book.items).filter(r => Number.isFinite(r.years[year]))
    .sort((a,b) => b.years[year] - a.years[year]);
  const span = Math.max(1, ...rows.map(r => Math.abs(r.years[year])));
  return rows.map(r => {
    const n = r.years[year];
    return '<li><span>'+esc(r.name)+'</span><span class="marketAxis" aria-hidden="true"><i class="'+
      (n < 0 ? 'neg' : 'pos')+'" style="width:'+Math.abs(n)*50/span+'%"></i></span><b>'+
      (n > 0 ? '+' : '')+n.toFixed(2)+'%</b></li>';
  }).join('');
}

export function mountMarket(box, selected = '', onYear = () => {}) {
  if (!box) return;
  box.ontoggle = async () => {
    if (!box.isConnected) return;
    if (!box.open) {
      onYear('');
      return;
    }
    const body = box.querySelector('div');
    const existing = body.querySelector('select');
    if (existing) {
      onYear(existing.value || selected);
      return;
    }
    if (box.dataset.loading) return;
    box.dataset.loading = '1';
    body.textContent = '지수 수익률 확인 중…';
    try {
      let book, cached = false;
      try { book = await latest(); }
      catch {
        cached = true;
        const r = await fetch('./db/market.json');
        if (!r.ok) throw Error('unavailable');
        book = await r.json();
      }
      const years = indexYears(book);
      if (!box.isConnected) return;
      const missing = selected && !years.includes(selected);
      body.innerHTML = '<label>비교 연도 <select aria-label="지수 수익률 연도">'+
        (missing ? '<option disabled value="">'+esc(selected)+'년 자료 없음</option>' : '')+
        years.map(y=>'<option value="'+y+'">'+y+'년'+(y===book.updated.slice(0,4)?' 연초 이후':'')+'</option>').join('')+'</select></label>'+
        '<ol aria-live="polite"></ol><p class="notice">전년 말 대비 종가 · 배당 제외 · 자료가 있는 지수만 표시 · '+
        (cached ? '배포 당시 자료 ' : '자료 갱신 ')+esc(book.updated)+'</p>';
      const picker = body.querySelector('select');
      picker.value = missing ? '' : selected || years[0];
      picker.onchange = () => {
        if (!box.isConnected) return;
        body.querySelector('ol').innerHTML = picker.value ? marketRows(book, picker.value) : '';
        if (box.open) onYear(picker.value || selected);
      };
      picker.onchange();
    } catch {
      delete box.dataset.loading;
      body.textContent = '자료를 확인하지 못했습니다. 닫았다가 다시 열어 주세요.';
    }
  };
  if (selected) box.open = true;
}
