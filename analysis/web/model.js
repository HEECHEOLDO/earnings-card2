export const fields = {
  rev: '매출액',
  op: '영업이익',
  ni: '순이익',
  margin: '영업이익률',
  assets: '자산',
  liab: '부채',
  equity: '자본',
  cfo: '영업활동',
  cfi: '투자활동',
  cff: '재무활동',
  debtRatio: '부채비율',
  growth: '변화율',
  dps_adj: '주당배당금',
};
// Only the annual windows awaiting a source-unit review. Never infer a
// currency from an issuer prefix, a jump in revenue or a guessed FX rate.
// Remove a window after checking the filing and the corrected source rows.
const unitReviews = new Map([
  ['KR-900070', ['2016', '2023']],
  ['KR-950190', ['2020', '2021']],
]);
export function annualUnitPending(id, t) {
  const span = unitReviews.get(id);
  return !!span && /^\d{4}$/.test(t) && t >= span[0] && t <= span[1];
}
export function unitReviewNote(id) {
  const span = unitReviews.get(id);
  return span ? span.join('~') + '년 연간 실적은 금액 단위를 확인 중이라 제외했어요.' : '';
}
// op keeps the original amount. Its meaning is fixed per issuer in both the index and report.
export const pretax = c => c?.op_kind === 'pretax';
export function label(c, key) {
  if (pretax(c) && key === 'op') return '세전이익';
  if (pretax(c) && key === 'margin') return '세전이익률';
  return fields[key];
}
export const comparableProfit = companies => companies.every(c => pretax(c) === pretax(companies[0]));
export const compatibleKey = (companies, key) =>
  !['op','margin'].includes(key) || comparableProfit(companies);
export const metrics = ['rev', 'op', 'ni', 'margin'];
export const valid = Number.isFinite;
export function consecutive(a, b) {
  if (!a || !b) return false;
  const ord = (t) => (t.includes('Q') ? +t.slice(0, 4) * 4 + Number(t.at(-1)) : +t);
  return ord(b) === ord(a) + 1;
}
export const clean = (x) =>
  String(x ?? '')
    .replace(/[Ａ-Ｚａ-ｚ０-９]/g, s => s.normalize('NFKC'))
    .toLowerCase()
    .normalize('NFC')
    .replace(/[^a-z0-9가-힣ㄱ-ㅎ]/g, '');
const phonetic = (s) =>
  s
    .replace(/^에스케이/, 'sk')
    .replace(/^엘지/, 'lg')
    .replace(/^에이치디/, 'hd')
    .replace(/^케이티/, 'kt')
    .replace(/^씨제이/, 'cj')
    .replace(/^지에스/, 'gs')
    .replace(/^케이비/, 'kb')
    .replace(/^포스코/, 'posco')
    .replace(/에스디아이$/, 'sdi')
    .replace(/디엑스$/, 'dx');
const initials = (s) =>
  s.replace(
    /[가-힣]/g,
    (x) => 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'[Math.floor((x.charCodeAt(0) - 44032) / 588)],
  );
// Two-set keyboard fallback only for complete Korean names accidentally typed in English.
const keyboardName = key => key.replace(/[가-힣]/g, chr => {
  const code = chr.charCodeAt(0) - 44032;
  return 'rRseEfaqQtTdwWczxvg'[Math.floor(code / 588)] +
    ['k','o','i','O','j','p','u','P','h','hk','ho','hl','y','n','nj','np','nl','b','m','ml','l'][Math.floor(code / 28) % 21] +
    ['','r','R','rt','s','sw','sg','e','f','fr','fa','fq','ft','fx','fv','fg','a','q','qt','t','T','d','w','c','z','x','v','g'][code % 28];
}).toLowerCase();
export function prepare(c) {
  c.code = c.id.slice(3);
  c.market = c.id.slice(0, 2);
  c.key = clean(c.n);
  c.ticker = clean(c.code);
  c.nameInitials = initials(c.key);
  c.typed = /[가-힣]/.test(c.key) ? keyboardName(c.key) : '';
  const segments = [c.n, c.code, c.l, c.b, c.sector, c.keywords].filter(Boolean).map(clean);
  c.text = segments.join(' ');
  c.initials = initials(c.text);
  c.pronounced = segments.map(phonetic).join(' ');
  return c;
}
const alias = new Map(
  Object.entries({
    삼전: '005930',
    현대차: '005380',
    기아차: '000270',
    삼바: '207940',
    마소: 'msft',
    엘엔솔: '373220',
    엔솔: '373220',
    카뱅: '323410',
    한화에어로: '012450',
    skt: '017670',
    애플컴퓨터: 'aapl',
    하닉: '000660',
    sk하닉: '000660',
    구글: 'googl',
    스벅: '스타벅스',
    맥날: '맥도날드',
    엔비: 'nvda',
    페북: 'meta',
    네이버: 'naver',
    엘지전자: '066570',
  }),
);
// A qualified ticker is never broadened to a similarly named brand in another market.
function tickerSearch(rows, text) {
  const symbol = text.trim().toUpperCase();
  const qualified = /^(KRX|KR|UL|US|NASDAQ|NYSE)\s*:\s*([A-Z0-9.\-]+)$/.exec(symbol)
    || /^(KR|UL|US)-([A-Z0-9.\-]+)$/.exec(symbol);
  if (qualified) {
    const [, prefix, code] = qualified;
    const market = { KRX:'KR', NASDAQ:'US', NYSE:'US' }[prefix] || prefix;
    const ticker = clean(code);
    return rows.filter(c => c.market === market && c.ticker === ticker);
  }
  const korea = /^(?:A([0-9][A-Z0-9]{5})|([0-9][A-Z0-9]{5})\.(KS|KQ))$/.exec(symbol);
  if (korea) {
    const market = { KS:'코스피', KQ:'코스닥' }[korea[3]];
    return rows.filter(c => c.market==='KR' && c.code===(korea[1] || korea[2]) && (!market || c.m===market));
  }
  return null;
}
const nickInitials = new Map([...alias].filter(([a])=>a.length>=3 && /[가-힣]/.test(a))
  .map(([a,q])=>[initials(a),q]));
export function find(rows, text) {
  const input = String(text ?? '').trim();
  const tickers = tickerSearch(rows,input);
  if (tickers) return tickers;
  const raw = clean(input);
  if (!raw) return input ? [] : rows;
  const q = alias.get(raw) || phonetic(raw);
  const shortcut = /^\d{3,5}$/.test(raw) ? raw.padStart(6, '0') : '';
  const terms = input.split(/[\s()（）\[\]]+/).map(clean).filter(Boolean);
  const tokens = terms.length>1 ? terms.map(t=>[t,alias.get(t)||phonetic(t)]) : [];
  const consonants = raw.length>1 && /[ㄱ-ㅎ]/.test(raw);
  const nick = consonants && nickInitials.get(raw);
  const mixed = consonants && /[가-힣]/.test(raw);
  const keyboard = /^[a-z]{4,}$/.test(raw);
  const score = c => {
    if (c.ticker===raw || c.key===raw) return 0;
    if (c.ticker===q || c.key===q || (shortcut && c.market==='KR' && c.code===shortcut)) return 1;
    if (consonants) {
      if (c.nameInitials===raw || c.ticker===nick || c.key===nick) return 2;
      if (mixed && c.key.length>=raw.length) {
        let i=0;
        while (i<raw.length && (c.key[i]===raw[i] || c.nameInitials[i]===raw[i])) i++;
        if (i===raw.length) return c.key.length===i ? 2 : 3;
      }
      if (c.nameInitials.startsWith(raw)) return 3;
    }
    if (c.key.startsWith(raw) || c.key.startsWith(q)) return 3;
    if (c.text.includes(raw) || c.text.includes(q) || c.pronounced.includes(q)) return 4;
    if (tokens.length && tokens.every(([t,n]) => c.text.includes(t) || c.pronounced.includes(n))) return 5;
    if (consonants && c.initials.includes(raw)) return 6;
    if (keyboard && c.typed===raw) return 7;
    return -1;
  };
  const buckets = Array.from({length:8},()=>[]);
  for (const c of rows) {
    const rank = score(c);
    if (rank>=0) buckets[rank].push(c);
  }
  return buckets.flat();
}
export function value(r, k) {
  if (!r) return null;
  if (k === 'debtRatio') return valid(r.liab) && r.equity > 0 ? (100 * r.liab) / r.equity : null;
  if (k === 'margin') return valid(r.op) && r.rev > 0 ? (100 * r.op) / r.rev : null;
  return valid(r[k]) ? r[k] : null;
}
export const num = (x, d = 1) =>
  valid(x) ? (x === 0 ? 0 : x).toLocaleString('ko-KR', { maximumFractionDigits: d }) : '—';
export function unit(c, vals, k) {
  if (['margin', 'growth', 'debtRatio'].includes(k)) return ['%', 1];
  const us = c.market === 'US';
  if (k === 'shares') return ['주', 1];
  if (k === 'dps_adj') return [us ? '달러' : '원', 1];
  const m = Math.max(0, ...vals.filter(valid).map(Math.abs));
  return us ? (m >= 1e4 ? ['억 달러', 100] : ['백만 달러', 1]) : m >= 1e5 ? ['조 원', 1e4] : ['억 원', 1];
}
export function digits(x, d = 1) {
  if (!valid(x)) return '—';
  if (x && Math.abs(x) < 0.5 * 10 ** -d) return (x > 0 ? '<' : '−<') + num(10 ** -d, d);
  return num(x, d);
}
export function money(c, x, k) {
  if (!valid(x)) return '—';
  const [u, f] = unit(c, [x], k);
  return digits(x / f, k === 'dps_adj' ? 3 : 1) + u;
}
export function previous(list, r) {
  return list.find((z) => z.t === String(+r.t.slice(0, 4) - 1) + r.t.slice(4));
}
export function basisChanged(a, b) {
  return !!(a && b && a !== b);
}
export function rankGrowth(current, prior, margin) {
  if (!prior || !valid(current.x) || !valid(prior.x) || basisChanged(current.basis, prior.basis)) return null;
  if (margin) return current.x - prior.x;
  return prior.x > 0 ? (current.x / prior.x - 1) * 100 : null;
}
export function change(list, r, k) {
  const prior = previous(list, r),
    a = value(r, k),
    b = value(prior, k);
  if (!valid(a) || !valid(b) || r.partial || prior.partial || basisChanged(prior.basis, r.basis))
    return ['비교 불가', ''];
  const sign = a > b ? 'up' : a < b ? 'down' : '';
  if (k !== 'margin' && b <= 0)
    return [
      b === 0
        ? '기준값 0'
        : a > 0
          ? '흑자 전환'
          : a === 0
            ? '손익분기'
            : a > b
              ? '적자 축소'
              : a < b
                ? '적자 확대'
                : '변동 없음',
      b === 0 ? '' : sign,
    ];
  if (k !== 'margin' && a < 0) return ['적자 전환', sign];
  const delta = k === 'margin' ? a - b : (100 * (a - b)) / b;
  return [
    (delta > 0 ? '+' : delta < 0 ? '−' : '') + digits(Math.abs(delta)) + (k === 'margin' ? '%p' : '%'),
    sign,
  ];
}
export function shareParts(parts, rev) {
  if (!(rev > 0) || !parts?.length || !parts.every(([, v]) => v > 0)) return [];
  if (Math.abs(parts.reduce((s, p) => s + p[1], 0) - rev) > Math.max(rev * 0.0001, 0.00001)) return [];
  return parts.map(([label, x]) => ({ label, x, p: (x / rev) * 100 }));
}
export function scale(values) {
  const max = Math.max(0, ...values.filter(valid)),
    min = Math.min(0, ...values.filter(valid));
  const raw = (max - min || 1) / 5,
    ten = 10 ** Math.floor(Math.log10(raw));
  const step = ten * [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((n) => n * ten >= raw);
  const top = Math.ceil(max / step) || 0,
    bottom = Math.floor(min / step);
  const ticks = [];
  for (let i = top || (!min ? 1 : 0); i >= bottom; i--) ticks.push(i * step);
  return ticks;
}
