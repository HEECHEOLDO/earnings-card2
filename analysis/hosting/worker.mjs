import { fileIndex } from '../web/dataset.js';
// Standalone Sites Worker. Only public financial facts and local UI files are embedded.
const reply = (x, status = 200) =>
  Response.json(x, { status, headers: { 'cache-control': 'private, no-store' } });
const hash = async (bytes) =>
  Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), (x) =>
    x.toString(16).padStart(2, '0'),
  ).join('');
const decode64 = (data) =>
  Uint8Array.fromBase64 ? Uint8Array.fromBase64(data) : Uint8Array.from(atob(data), (x) => x.charCodeAt(0));
const utf8 = (s) => new TextEncoder().encode(s);
const origin = 'https://raw.githubusercontent.com/HEECHEOLDO/earnings-card2/';
const raw = async (revision, file, digest) => {
  const response = await fetch(origin + revision + '/' + file, {
    redirect: 'error',
    signal: AbortSignal.timeout(9000),
  });
  if (!response.ok) throw Error('source');
  const buf = await response.arrayBuffer();
  if (buf.byteLength > 4000000 || (digest && (await hash(buf)) !== digest)) throw Error('digest');
  return JSON.parse(new TextDecoder().decode(buf));
};
const get = async (bucket, key) => (await bucket.get(key))?.json();
const num = Number.isFinite;
const balance = ['assets', 'liab', 'equity'];
const filterRows = (rows, quarter) => {
  const result = [];
  for (const r of rows) {
    const t = quarter ? r.y + 'Q' + r.q : String(r.p);
    if (
      !(quarter ? /^20\d\dQ[1-4]$/ : /^20\d\d$/).test(t) ||
      t <= (result.at(-1)?.t || '') ||
      Number(t.slice(0, 4)) > new Date().getUTCFullYear() + 1
    )
      throw Error('period');
    const d = { t };
    for (const k of ['rev', 'op', 'ni', ...balance, 'dps_adj']) if (num(r[k])) d[k] = r[k];
    for (const k of ['payout', 'yield']) if (num(r[k]) && r[k] >= 0) d[k] = r[k];
    if (
      balance.every((k) => num(d[k])) &&
      Math.abs(d.assets - d.liab - d.equity) > Math.max(0.3, Math.abs(d.assets) * 0.001)
    )
      for (const k of balance) delete d[k];
    if (['CFS', 'OFS'].includes(r.fs)) d.basis = r.fs === 'CFS' ? '연결' : '별도';
    else if (typeof r._cfs === 'boolean') d.basis = r._cfs ? '연결' : '별도';
    if (r.transition || r.period_start) d.partial = true;
    if (r.restated) d.restated = true;
    if (/^\d{14}$/.test(r.receipt || r.ytd?.src)) d.receipt = String(r.receipt || r.ytd.src);
    result.push(d);
  }
  return result;
};
// A reviewed blank removes an incorrectly classified metric. A missing key, malformed
// amount, changed issuer or missing period must still fail the normal completeness check.
function reviewedOpBlank(prev, d, id, kind, row, rules) {
  if (!id.startsWith('US-') || !num(row.rev) || row.partial ||
      !Array.isArray(prev.cik) || prev.cik.length !== 1 || !/^\d{10}$/.test(prev.cik[0]) ||
      !Array.isArray(d.cik) || d.cik.length !== 1 || d.cik[0] !== prev.cik[0]) return false;
  const annual = kind === 'a';
  const note = rules?.[d.code]?.[annual ? row.t : 'quarterly'];
  if (typeof note?.why !== 'string' || !note.why.trim() ||
      note.op !== (annual ? null : 'blank')) return false;
  const source = annual ? d.annual.find(r => String(r.p) === row.t)
    : d.quarterly.find(r => r.y + 'Q' + r.q === row.t);
  return source?.op === null;
}
export function mergeReport(prev, d, id, fy, rules) {
  if (
    d.code !== id.slice(3) ||
    (id.startsWith('US-') && (d.currency !== 'USD' || d.unit !== '백만달러')) ||
    (fy && fy !== (d.fye || d.fy_end)) ||
    !/^20\d\d-\d\d-\d\d$/.test(d.updated) ||
    d.updated < prev.updated ||
    (d.report_currency || '') !== (prev.native || '')
  )
    throw Error('identity');
  // An issuer-wide classification cannot be copied across a change of basis.
  // Keep the last verified snapshot until a full rebuild checks every period.
  if (id.startsWith('US-') && ((d.op_kind != null && d.op_kind !== 'pretax') ||
      (prev.op_kind ?? null) !== (d.op_kind ?? null))) throw Error('op_kind');
  const now = {
    ...prev,
    updated: d.updated,
    a: filterRows(d.annual, false),
    q: filterRows(d.quarterly, true),
  };
  for (const r of now.a) {
    const rec = d.reports?.[r.t];
    if (/^\d{14}$/.test(rec)) r.receipt = String(rec);
  }
  for (const kind of ['a', 'q']) {
    const next = now[kind];
    const old = prev[kind];
    // A fixed-length finance feed rolls forward. Keep the verified prefix only on a contiguous advance.
    const indexOf = (t) => (kind === 'q' ? Number(t.slice(0, 4)) * 4 + Number(t.at(-1)) : Number(t));
    if (old.length && next.length && next[0].t > old[0].t) {
      const prefix = old.filter((r) => r.t < next[0].t);
      const added = next.filter((r) => r.t > old.at(-1).t);
      if (
        !old.some((r) => r.t === next[0].t) ||
        added.length === 0 ||
        added.some((r, i) => indexOf(r.t) !== indexOf(old.at(-1).t) + i + 1 || !num(r.rev))
      )
        throw Error('missing');
      next.unshift(...prefix);
    }
    if (
      prev[kind].some(
        (r) =>
          !next.some(
            (s) => r.t === s.t && ['rev', 'op', 'ni', ...balance].every(k =>
              !num(r[k]) || num(s[k]) || (k === 'op' && reviewedOpBlank(prev, d, id, kind, s, rules)),
            ),
          ),
      )
    )
      throw Error('missing');
    if (
      next.length &&
      !['rev', 'op', 'ni'].some((k) => num(next.at(-1)[k])) &&
      next.at(-1).t !== prev[kind].at(-1)?.t
    )
      throw Error('empty');
  }
  if (
    now.flow &&
    ![...now.a, ...now.q].some(
      (r) => Math.abs(r.rev - now.flow.rev) <= Math.max(0.11, now.flow.rev * 0.00001),
    )
  )
    delete now.flow;
  return now;
}
const kinds = { KR: ['earnings_kr', ''], UL: ['unlisted', 'unlisted/'], US: ['earnings_us', 'us/'] };
const period = { 11011: 'Y', 11013: '1', 11012: '2', 11014: '3' };
export function funding(raw, year, suffix) {
  if (raw.schema !== 1 || raw.source !== '금융감독원 OpenDART') throw Error('schema');
  const out = new Map();
  for (const [key, versions] of Object.entries(raw.versions)) {
    const d = versions.sort((a, b) => b.observed.localeCompare(a.observed))[0].data;
    if (!d.code || d.currency !== 'KRW' || !['CFS', 'OFS'].includes(d.fs)) continue;
    if (
      !/^\d{8}$/.test(d.corp) ||
      d.corp.slice(-2) !== suffix ||
      d.year !== year ||
      !/^\d{14}$/.test(d.receipt) ||
      key !== [d.corp, d.receipt, d.report, d.fs].join(':') ||
      !Object.hasOwn(period, d.report)
    )
      throw Error('fundamental');
    const id = 'KR-' + d.code,
      term = period[d.report],
      t = year + term;
    const v = d.values[term === 'Y' ? 'annual' : 'ytd'];

    const row = {
      t,
      receipt: d.receipt,
      basis: d.fs === 'CFS' ? '연결' : '별도',
    };
    if (/^\d{4}-\d\d-\d\d$/.test(d.period_end)) row.end = d.period_end;
    if (!out.has(id)) out.set(id, { corp: d.corp, rows: {}, details: {} });
    if (out.get(id).corp !== d.corp) throw Error('corporation');
    const detail = { ...row };
    for (const name of ['instant', 'annual', 'quarter', 'ytd']) {
      const fields = Object.entries(d.values[name] || {}).filter(
        ([k, x]) => publicKeys.includes(k) && num(x) && Math.abs(x) <= Number.MAX_SAFE_INTEGER,
      );
      if (fields.length) detail[name] = Object.fromEntries(fields);
    }
    const previous = out.get(id).details[t];
    if (!previous || (row.basis === previous.basis ? row.receipt > previous.receipt : row.basis === '연결'))
      out.get(id).details[t] = detail;
    if (!v || !['cfo', 'cfi', 'cff'].every((k) => num(v[k]))) continue;
    for (const k of ['cfo', 'cfi', 'cff']) row[k] = v[k] / 1e8;
    const group = out.get(id),
      old = group.rows[t];
    if (group.corp !== d.corp) throw Error('corporation');
    if (!old || (row.basis === old.basis ? row.receipt > old.receipt : row.basis === '연결'))
      group.rows[t] = row;
  }
  return out;
}
// Start from the new, checked catalog. Keep the old generation intact for rollback.
const snapshot = 'facts/v8/';
// Reports and ranks are content-addressed. The sync cursor and lock depend on
// the embedded dataset, whose company keys can change at every full rebuild.
const syncRoot = index => snapshot + 'base/' + index.version + '/';
async function unlistedDirectory(manifest, read) {
  const path = 'data/unlisted/index.json';
  const entry = manifest.datasets.find((d) => d.path === path);
  if (
    entry?.schema_version !== 1 ||
    entry.success === false ||
    entry.error === true ||
    !/^[a-f0-9]{64}$/.test(entry.sha256)
  )
    throw Error('directory version');
  const d = await read(manifest.base_commit, path, entry.sha256);
  if (!Array.isArray(d.companies) || d.companies.length !== d.count || d.count < 1)
    throw Error('directory count');
  const byCode = new Map();
  for (const row of d.companies) {
    if (typeof row.code !== 'string' || !/^\d{8}$/.test(row.code) || byCode.has(row.code))
      throw Error('directory code');
    byCode.set(row.code, row);
  }
  return byCode;
}
function newUnlisted(row, d, code) {
  if (
    !row ||
    d.code !== code ||
    typeof code !== 'string' ||
    row.market !== '비상장' ||
    d.market !== row.market ||
    !['audit', undefined].includes(d.source) ||
    typeof row.name !== 'string' ||
    !row.name.trim() ||
    row.name !== d.name ||
    !Number.isInteger(d.fy_end) ||
    d.fy_end < 1 ||
    d.fy_end > 12 ||
    row.updated !== d.updated ||
    d.report_currency ||
    (d.currency && d.currency !== 'KRW') ||
    (d.unit && d.unit !== '억원') ||
    !Array.isArray(d.annual) ||
    !Array.isArray(d.quarterly) ||
    [d.basis, d.legal_name, row.brand, row.sector, d.sector].some((v) => v != null && typeof v !== 'string')
  )
    throw Error('new unlisted');
  const id = 'UL-' + code;
  const body = mergeReport({ a: [], q: [], updated: '', basis: d.basis || '', cik: null }, d, id, d.fy_end);
  if (![...body.a, ...body.q].some((r) => !r.partial && [r.rev, r.op, r.ni].some(num)))
    throw Error('no performance');
  const company = {
    id,
    n: row.name,
    l: d.legal_name && d.legal_name !== code ? d.legal_name : row.name,
    m: row.market,
    b: row.brand || '',
    sector: row.sector || d.sector || '',
    fy: d.fy_end,
    img: '',
  };
  return { company, body };
}

const baseReport = async (key) => (await unpack('set' + locations[key]))[key];
const report = async (bucket, key) =>
  Object.hasOwn(locations, key) ? baseReport(key) : get(bucket, snapshot + 'co/' + key);
const write = async (bucket, group, obj) => {
  const str = JSON.stringify(obj),
    k = (await hash(utf8(str))).slice(0, 24);
  await bucket.put(snapshot + group + '/' + k, str);
  return k;
};
// Consume only changed files in bounded batches. A failed batch never replaces the visible index.
export async function refresh(bucket, index, base, read = raw) {
  const root = syncRoot(index);
  const s = await bucket.get(root + 'state');
  const old = s ? await s.json() : { hashes: base, at: '', retry: 0 };
  if (old.retry > Date.now()) return;
  if (old.index) index = old.index;
  const lease = await bucket.get(root + 'lease');
  if (lease && (await lease.json()).until > Date.now()) return;
  const lock = await bucket.put(root + 'lease', JSON.stringify({ until: Date.now() + 120000 }), {
    onlyIf: lease ? { etagMatches: lease.etag } : { etagDoesNotMatch: '*' },
  });
  if (!lock) return;
  const manifest = await read('main', 'data/metadata/manifest.json');
  const rev = manifest.base_commit,
    at = manifest.checked_at_kst;
  if (
    !/^[a-f0-9]{40}$/.test(rev) ||
    !/^20\d\d-\d\d-\d\d \d\d:\d\d$/.test(at) ||
    at < old.at ||
    at.slice(0, 10) < index.asof
  )
    throw Error('manifest');
  const entries = new Map(index.items.map((r) => [r.id, r]));
  const modified = new Map();
  const pending = { ...old.hashes };
  const refs = new Map();
  for (const c of index.items) {
    const [m, code] = [c.id.slice(0, 2), c.id.slice(3)];
    refs.set('data/' + kinds[m][1] + code + '.json', c);
  }
  const changes = [];
  for (const n of ['earnings_kr', 'earnings_us', 'unlisted', 'fundamentals']) {
    const list = await fileIndex(manifest, n, read);
    for (const [path, digest] of Object.entries(list)) {
      const shard = path.match(/^data\/fundamentals\/(20\d\d)\/(\d\d)\.json$/);
      const newCode =
        n === 'unlisted' && !refs.has(path) && path.match(/^data\/unlisted\/(\d{8})\.json$/)?.[1];
      if (!newCode && ((!refs.has(path) && !shard) || pending[path] === digest)) continue;
      changes.push({ path, digest, shard, newCode });
    }
  }
  // Pin review instructions to the same revision as the actual statements. Only the
  // hashed statement supplies numbers. The review file never supplies a replacement value.
  let rules;
  if (changes.some(c => c.path.startsWith('data/us/'))) {
    try { rules = await read(rev, 'config/reviewed_us.json'); }
    catch { /* Ordinary reports still sync. Unexplained gaps remain held. */ }
  }
  const reviewed = new Set(Object.keys(rules || {}).filter(k => /^[A-Z0-9.-]+$/.test(k))
    .map(k => 'data/us/' + k + '.json'));
  const priority = path => (old.held?.includes(path) ? 2 : 0) + (reviewed.has(path) ? 0 : 1);
  changes.sort((a, b) => priority(a.path) - priority(b.path));
  let directory;
  const newCompanies = [];
  let budget = 10;
  const changeset = async (c) => modified.get(c.id) || (await report(bucket, c.k));
  let held = 0;
  const deferred = [];
  for (const { path, digest, shard, newCode } of changes.slice(0, 8)) {
    if (budget <= 0) break;
    try {
      const d = await read(rev, path, digest);
      if (newCode) {
        directory ??= unlistedDirectory(manifest, read);
        const { company, body } = newUnlisted((await directory).get(newCode), d, newCode);
        newCompanies.push(company);
        modified.set(company.id, body);
        budget--;
      } else if (shard) {
        const batch = funding(d, shard[1], shard[2]);
        // Limit subrequests, and resume a large shard after the last processed company.
        let partial = false;
        for (const [id, g] of batch) {
          const c = entries.get(id);
          if (!c || g.corp !== c.corp) continue;
          const marker = path + '#' + id;
          if (pending[marker] === digest) continue;
          if (budget <= 0) {
            partial = true;
            break;
          }
          const prior = await changeset(c);
          const cf = new Map((prior.cf || []).map((r) => [r.t, r]));
          for (const r of Object.values(g.rows)) {
            const before = cf.get(r.t);
            if (!before || (before.basis === r.basis ? before.receipt <= r.receipt : r.basis === '연결'))
              cf.set(r.t, r);
          }
          const rows = [...cf.values()].sort((a, b) => a.t.localeCompare(b.t));
          const details = new Map((prior.reports || []).map((r) => [r.t, r]));
          for (const [t, r] of Object.entries(g.details)) {
            const before = details.get(t);
            if (before && (before.basis === r.basis ? before.receipt > r.receipt : before.basis === '연결'))
              continue;
            if (
              before &&
              ['annual', 'quarter', 'instant', 'ytd'].some((name) =>
                Object.keys(before[name] || {}).some((key) => !num(r[name]?.[key])),
              )
            )
              throw Error('incomplete report');
            details.set(t, r);
          }
          const reports = [...details.values()].sort((a, b) => a.t.localeCompare(b.t));
          if (
            JSON.stringify(prior.cf || []) !== JSON.stringify(rows) ||
            JSON.stringify(prior.reports || []) !== JSON.stringify(reports)
          )
            modified.set(id, { ...prior, cf: rows, reports });
          pending[marker] = digest;
          budget--;
        }
        if (partial) break;
        for (const id of batch.keys()) delete pending[path + '#' + id];
      } else {
        const c = refs.get(path);
        modified.set(c.id, mergeReport(await changeset(c), d, c.id, c.fy, rules));
        budget--;
      }
      pending[path] = digest;
    } catch {
      held++;
      deferred.push(path);
    }
  }
  const next = structuredClone(index);
  next.items.push(...newCompanies);
  if (modified.size) {
    const rankings =
      index.rank === defaultRank ? await unpack('rank') : await get(bucket, snapshot + 'rank/' + index.rank);
    const retained = rankings.filter((r) => !modified.has(r[0]));
    for (const c of next.items)
      if (modified.has(c.id)) {
        const d = modified.get(c.id);
        c.k = await write(bucket, 'co', d);
        if (c.fy === 12)
          for (const r of [...d.a, ...d.q]) {
            const end =
              r.t.slice(0, 4) +
              (r.t.includes('Q') ? ['', '-03-31', '-06-30', '-09-30', '-12-31'][+r.t.at(-1)] : '-12-31');
            if (!r.partial && r.rev > 0 && end <= d.updated)
              retained.push([c.id, r.t, r.rev, r.op ?? null, r.ni ?? null, r.basis ?? null]);
          }
      }
    next.rank = await write(bucket, 'rank', retained);
  }
  const remaining = changes.filter((c) =>
    c.newCode ? !modified.has('UL-' + c.newCode) : pending[c.path] !== c.digest,
  ).length;
  next.sync = { at, remaining, held };
  if (!remaining) next.asof = at.slice(0, 10);
  const value = JSON.stringify({
    hashes: pending,
    held: deferred,
    index: next,
    at,
    retry: Date.now() + (remaining > held ? 60000 : 3600000),
  });
  const result = await bucket.put(root + 'state', value, {
    onlyIf: s ? { etagMatches: s.etag } : { etagDoesNotMatch: '*' },
  });
  // After a successful save, the persisted retry timestamp protects the next batch.
  // Release only our own lease, without clearing a newer concurrent worker's lock.
  if (result)
    await bucket.put(root + 'lease', JSON.stringify({ until: 0 }), {
      onlyIf: { etagMatches: lock.etag },
    });
  return result;
}
const privateResponse = (text, status = 200) =>
  new Response(text, { status, headers: { 'cache-control': 'private,no-store' } });
export async function profile(req, bucket) {
  const uid = req.headers.get('oai-authenticated-user-id');
  if (!uid || !bucket) return reply({ signed: false, available: !!bucket });
  const key = 'profiles/v1/' + (await hash(utf8(uid)));
  if (req.method === 'GET') {
    const data = await bucket.get(key);
    return reply({ signed: true, stars: data ? await data.json() : [], etag: data?.etag || '' });
  }
  if (
    req.method !== 'PUT' ||
    req.headers.get('origin') !== new URL(req.url).origin ||
    req.headers.get('content-type') !== 'application/json' ||
    Number(req.headers.get('content-length') || 0) > 16000
  )
    return privateResponse('', 403);
  const text = await req.text();
  if (text.length > 16000) return privateResponse('', 413);
  const x = JSON.parse(text);
  if (
    !Array.isArray(x.stars) ||
    x.stars.length > 300 ||
    x.stars.some((s) => typeof s !== 'string' || !/^(KR|UL|US)-[A-Za-z0-9._-]{1,24}$/.test(s))
  )
    return privateResponse('', 400);
  const saved = await bucket.put(key, JSON.stringify([...new Set(x.stars)]), {
    onlyIf: x.etag ? { etagMatches: x.etag } : { etagDoesNotMatch: '*' },
  });
  return saved ? reply({ etag: saved.etag }) : privateResponse('', 409);
}
export default {
  async fetch(req, env, ctx) {
    try {
      const path = new URL(req.url).pathname;
      if (path === '/account') return await profile(req, env.BUCKET);
      if (req.method !== 'GET' && req.method !== 'HEAD') return privateResponse('', 405);
      if (Object.hasOwn(binary, path)) {
        const [data, type] = binary[path];
        return new Response(decode64(data), {
          headers: { 'Content-Type': type, 'cache-control': 'public, max-age=86400' },
        });
      }
      if (Object.hasOwn(ui, path)) {
        const [body, type] = ui[path];
        return new Response(body, {
          headers: {
            'content-type': type + '; charset=utf-8',
            'X-Content-Type-Options': 'nosniff',
            'Referrer-Policy': 'no-referrer',
            'cache-control': 'no-cache',
          },
        });
      }
      const b = env.BUCKET;
      if (path === '/db/index.json') {
        const base = await unpack('index');
        let current;
        try {
          current = b && (await get(b, syncRoot(base) + 'state'));
        } catch {}
        const index = current?.index || base;
        if (b && (!current || current.retry <= Date.now()))
          ctx.waitUntil(
            refresh(b, index, await unpack('hashes')).catch(() => console.warn('공시 동기화 보류')),
          );
        // 동기화된 실적·경로·순서는 보존하고 검색어만 배포본에서 법인별로 반영한다.
        if (current?.index) {
          const terms = new Map(base.items.filter((c) => c.keywords).map((c) => [c.id, c.keywords]));
          const items = index.items.map((r) =>
            terms.has(r.id) || r.keywords ? { ...r, keywords: terms.get(r.id) } : r,
          );
          return reply({ ...index, items });
        }
        return reply(index);
      }
      const m = path.match(/^\/db\/(co|rank)\/([a-f0-9]{24})\.json$/);
      if (m) {
        const [, type, key] = m;
        const d =
          type === 'rank'
            ? key === defaultRank
              ? await unpack('rank')
              : await get(b, snapshot + 'rank/' + key)
            : await report(b, key);
        if (d && type === 'rank') {
          const market = new URL(req.url).searchParams.get('market');
          if (market !== null) {
            if (!Object.hasOwn(kinds, market)) return privateResponse('Unknown market', 400);
            return reply(d.filter((row) => row[0].startsWith(market + '-')));
          }
        }
        if (d) return reply(d);
      }
      return privateResponse('Not found', 404);
    } catch {
      return privateResponse('Unavailable', 503);
    }
  },
};
