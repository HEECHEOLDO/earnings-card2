import { fileIndex } from './dataset.js';
// Browser-only reads from the user's existing public data. An invalid or unavailable day is skipped.
const root = 'https://raw.githubusercontent.com/HEECHEOLDO/earnings-card2/';
const cache = new Map();
export async function read(rev, path, expected) {
  const key = rev + path + (expected || '');
  const cached = cache.get(key);
  if (cached && Date.now() - cached.at < 600000) return cached.value;
  const res = await fetch(root + rev + '/' + path, {
    credentials: 'omit',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) throw Error('source');
  const bytes = await res.arrayBuffer();
  if (expected) {
    const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), (n) =>
      n.toString(16).padStart(2, '0'),
    ).join('');
    if (digest !== expected) throw Error('revision');
  }
  const value = JSON.parse(new TextDecoder().decode(bytes));
  cache.set(key, { at: Date.now(), value });
  if (cache.size > 32) cache.delete(cache.keys().next().value);
  return value;
}
export function matchDay(d, closes, c, date, annual) {
  const x = d.items?.[c.code],
    p = closes.c?.[c.code];
  if (
    !x ||
    !annual ||
    d.day !== date ||
    d.currency !== 'KRW' ||
    d.schema !== 1 ||
    d.official !== true ||
    d.adjusted !== false ||
    d.target !== Object.keys(d.items).length ||
    !d.source?.includes('한국거래소') ||
    d.columns?.join(',') !== 'open,high,low,volume,turnover,listed,cap,market,isin'
  )
    return null;
  const [open, high, low, vol, , shares, cap, market, isin] = x;
  if (
    !['KOSPI', 'KOSDAQ'].includes(market) ||
    !/^KR[0-9A-Z]{10}$/.test(isin) ||
    ![open, high, low, p, vol, shares, cap].every((n) => Number.isSafeInteger(n) && n > 0) ||
    p * shares !== cap ||
    low > Math.min(open, p) ||
    high < Math.max(open, p)
  )
    return null;
  return {
    t: date,
    label: date,
    close: p,
    isin,
    year: annual.t,
    per: annual.ni > 0 ? cap / 1e8 / annual.ni : null,
    pbr: annual.equity > 0 ? cap / 1e8 / annual.equity : null,
  };
}
export async function prices(c) {
  if (c.market !== 'KR' || c.fy !== 12 || c.native) return [];
  const index = await read('main', 'data/metadata/manifest.json');
  const rev = index.base_commit;
  const ds = index.datasets.find((d) => d.name === 'ohlcv');
  if (!/^[a-f0-9]{40}$/.test(rev) || ds?.error === true || ds?.success === false || ds?.schema_version !== 1)
    return [];
  const files = await fileIndex(index, 'ohlcv', read);
  const days = Object.keys(files)
    .filter((f) => /^data\/ohlcv\/20\d\d\/20\d\d-\d\d-\d\d\.json$/.test(f))
    .sort()
    .slice(-6);
  const latest = days.at(-1)?.slice(-15, -5);
  const fiscal = c.a.findLast(
    (r) =>
      !r.partial &&
      String(+r.t + 1) === latest?.slice(0, 4) &&
      (+latest.slice(5, 7) > 3 || r.receipt?.slice(0, 8) < latest.replaceAll('-', '')),
  );
  if (!fiscal) return [];
  const results = await Promise.allSettled(
    days.map(async (f) => {
      const date = f.slice(-15, -5);
      if (date.slice(0, 4) !== latest.slice(0, 4) || !/^([a-f0-9]{64})$/.test(files[f])) return null;
      const d = await read(rev, f, files[f]);
      if (
        d.close_path !== 'data/krx/' + date.replaceAll('-', '') + '.json' ||
        !/^([a-f0-9]{64})$/.test(d.close_sha256)
      )
        return null;
      const closes = await read(rev, d.close_path, d.close_sha256);
      return matchDay(d, closes, c, date, fiscal);
    }),
  );
  const points = results.map((v) => v.value).filter(Boolean);
  return points.filter((r) => r.isin === points.at(-1).isin);
}
