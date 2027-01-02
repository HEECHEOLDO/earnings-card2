import fs from 'node:fs';
import assert from 'node:assert/strict';
import path from 'node:path';
import crypto from 'node:crypto';
const [bundle, repo] = process.argv.slice(2);
const {
  default: worker,
  refresh,
  mergeReport,
  funding,
} = await import(path.resolve(bundle, 'dist/server/index.js'));
class Storage {
  map = new Map();
  async get(k) {
    const d = this.map.get(k);
    return d && { etag: d.etag, json: async () => JSON.parse(d.v) };
  }
  async put(k, v, opts = {}) {
    const item = this.map.get(k),
      h = opts.onlyIf || {};
    if ((h.etagMatches && item?.etag !== h.etagMatches) || (h.etagDoesNotMatch === '*' && item)) return null;
    const etag = crypto.randomUUID();
    this.map.set(k, { etag, v });
    return { etag };
  }
}
const bucket = new Storage();
const read = (f) => JSON.parse(fs.readFileSync(f));
const local = (f) => read(path.join(repo, f));
const url = 'https://finance.test';
const req = (file, options = {}, env = {}) =>
  worker.fetch(new Request(url + file, options), env, { waitUntil() {} });
const index = await (await req('/db/index.json')).json();
assert.ok(index.hosted);
assert.match(index.version, /^[a-f0-9]{40}$/);
const stateKey = 'facts/v8/base/' + index.version + '/state';
// A catalog cached by a prior deployment may contain keys absent in this bundle.
{
  const saved = new Storage();
  const previous = { ...index, version:'f'.repeat(40), items:index.items.slice(1) };
  const stale = JSON.stringify({index: previous, retry: Date.now() + 600000});
  await saved.put('facts/v8/state', stale);
  await saved.put('facts/v8/base/' + previous.version + '/state', stale);
  await saved.put(stateKey.replace(/state$/, 'lease'), JSON.stringify({until: Date.now()+600000}));
  const response = await (await req('/db/index.json', {}, {BUCKET:saved})).json();
  assert.deepEqual(response,index);
  assert.deepEqual((await (await saved.get('facts/v8/state')).json()).index,previous);
  assert.equal(await saved.get(stateKey), undefined);
  console.log('직전 배포 색인 분리 및 복구용 상태 보존 통과');
}
for(const kind of ['industry','early']) {
  const reply=await req('/db/'+kind+'.json');
  assert.equal(reply.status,200);
  assert.match(reply.headers.get('content-type'),/application\/json/);
  const json=await reply.json();
  if(kind==='industry')assert.ok(Object.keys(json.codes).length);
  if(kind==='early' && json['US-AAPL'])assert.equal(json['US-AAPL'][0],'0000320193');
}
// 기존 배포에서 보존한 동기화 상태에는 새 검색어가 없다.
{
  const saved = new Storage();
  const old = structuredClone(index);
  const education = old.items.filter((r) => r.keywords);
  assert.ok(education.some((r) => r.id === 'UL-00875875'));
  for (const r of education) delete r.keywords;
  old.items.reverse();
  old.items[0].k = '0'.repeat(24);
  const state = { index: old, retry: Date.now() + 600000 };
  await saved.put(stateKey, JSON.stringify(state));
  const response = await (await req('/db/index.json', {}, { BUCKET: saved })).json();
  const expected = new Map(index.items.map((r) => [r.id, r.keywords]));
  assert.equal(response.items.filter((r) => r.keywords).length, education.length);
  for (const r of response.items) {
    assert.equal(r.keywords, expected.get(r.id));
    delete r.keywords;
  }
  assert.deepEqual(response, old);
  assert.deepEqual((await (await saved.get(stateKey)).json()).index, old);
  console.log('저장된 색인에 검색어 보완, 기존 파일 키·정렬·저장 상태 보존 통과');
}
const getCompany = (id) => index.items.find((x) => x.id === id);
assert.deepEqual(await (await req('/db/market.json')).json(),local('data/returns_idx.json'));
const bank=getCompany('US-JPM');
const bankFile=local('data/us/JPM.json');
const bankReport=await (await req('/db/co/'+bank.k+'.json')).json();
assert.equal(bankReport.op_kind,'pretax');
assert.equal(mergeReport(bankReport,bankFile,bank.id,bank.fy).op_kind,'pretax');
assert.throws(()=>mergeReport(bankReport,{...bankFile,op_kind:undefined},bank.id,bank.fy),/op_kind/);
const sam = getCompany('KR-005930');
const payload = await (await req('/db/co/' + sam.k + '.json')).json();
const orig = local('data/005930.json');
assert.deepEqual(mergeReport(payload, orig, sam.id, 12).a, payload.a);
assert.throws(() => mergeReport(payload, { ...orig, annual: [] }, sam.id, 12));
assert.throws(() => mergeReport(payload, { ...orig, code: '' }, sam.id, 12));
assert.throws(() =>
  mergeReport(payload, { ...orig, quarterly: [...orig.quarterly, ...orig.quarterly] }, sam.id, 12),
);
assert.deepEqual(
  (await (await req('/db/rank/' + index.rank + '.json')).json()).length,
  read('web/db/rank/' + index.rank + '.json').length,
);
let hash = {},
  all = 0,
  cf = 0,
  skipped = {};
for (const name of ['earnings_kr', 'earnings_us', 'unlisted', 'fundamentals']) {
  const files = local('data/metadata/files/' + name + '.json');
  Object.assign(hash, files);
  if (name === 'fundamentals') {
    for (const key of Object.keys(files)) {
      const [, y, s] = key.match(/(\d{4})\/(\d\d)\.json/);
      const map = funding(local(key), y, s);
      for (const [id, group] of map) {
        const c = getCompany(id);
        if (!c || c.corp !== group.corp) continue;
        const doc = read('web/db/co/' + c.k + '.json');
        for (const r of Object.values(group.details))
          assert.deepEqual(
            r,
            doc.reports.find((o) => o.t === r.t),
          );
        for (const r of Object.values(group.rows)) {
          const baseline = doc.cf.find((o) => o.t === r.t);
          assert.deepEqual(r, baseline);
          cf++;
        }
      }
    }
  }
}
for (const c of index.items) {
  const key = 'data/' + { KR: '', US: 'us/', UL: 'unlisted/' }[c.id.slice(0, 2)] + c.id.slice(3) + '.json';
  const doc = read('web/db/co/' + c.k + '.json');
  try {
    const now = mergeReport(doc, local(key), c.id, c.fy);
    assert.deepEqual(now.a, doc.a);
    assert.deepEqual(now.q, doc.q);
    all++;
  } catch (e) {
    if (e.code === 'ERR_ASSERTION') throw e;
    skipped[e.message] = (skipped[e.message] || 0) + 1;
  }
}
console.log('전체 동기화 재현', all, skipped, '현금흐름 검산', cf);
const key = 'data/005930.json';
const before = { ...payload, q: payload.q.slice(0, -1) };
assert.deepEqual(
  mergeReport(before, { ...orig, quarterly: orig.quarterly.slice(1) }, sam.id, 12).q,
  payload.q,
);
assert.throws(() =>
  mergeReport(before, { ...orig, quarterly: orig.quarterly.filter((r, i) => i !== 3) }, sam.id, 12),
);
assert.throws(() => mergeReport(before, { ...orig, quarterly: orig.quarterly.slice(-1) }, sam.id, 12));
const metadata = local('data/metadata/manifest.json');
const mock = async (rev, p, digest) => {
  assert.equal(rev, p.startsWith('data/metadata/') ? 'main' : metadata.base_commit, p);
  const d = local(p);
  if (digest)
    assert.equal(
      crypto
        .createHash('sha256')
        .update(fs.readFileSync(path.join(repo, p)))
        .digest('hex'),
      digest,
    );
  return d;
};
for (const drift of ['missing', 'same-size']) {
  const isolated = new Storage();
  await assert.rejects(
    refresh(isolated, index, hash, async (rev, p) => {
      const values = local(p);
      if (p.endsWith('/unlisted.json')) {
        const names = Object.keys(values);
        if (drift === 'missing') delete values[names.at(-1)];
        else values[names[0]] = values[names[1]];
      }
      return values;
    }),
    drift === 'missing' ? /files/ : /index version/,
  );
  assert.equal(await isolated.get(stateKey), undefined);
}
console.log('색인 개수 누락 및 건수가 같은 다른 버전 차단 통과');
const previous = { ...hash, [key]: '' };
await refresh(bucket, index, previous, mock);
const state = await (await bucket.get(stateKey)).json();
assert.equal(state.index.sync.remaining, 0);
assert.equal(state.hashes[key], hash[key]);
const k = state.index.items.find((i) => i.id === sam.id).k;
const live = await (await req('/db/co/' + k + '.json', {}, { BUCKET: bucket })).json();
assert.deepEqual(live, payload);
const bad = new Storage();
await refresh(bad, index, previous, async (rev, p) => (p === key ? { ...orig, annual: [] } : local(p)));
const blocked = (await (await bad.get(stateKey)).json()).index;
assert.equal(blocked.sync.held, 1);
assert.equal(blocked.items.find((i) => i.id === sam.id).k, sam.k);
// Replay real new companies without network requests. No synthetic finance facts.
const group = index.items
  .filter(
    (c) => c.id.startsWith('UL-') && local('data/unlisted/' + c.id.slice(3) + '.json').source === 'audit',
  )
  .slice(-10);
assert.equal(group.length, 10);
const removed = new Set(group.map((c) => c.id));
const smaller = { ...index, items: index.items.filter((c) => !removed.has(c.id)) };
const extra = new Storage();
let directoryReads = 0;
const watch = async (rev, p, digest) => {
  if (p === 'data/unlisted/index.json') directoryReads++;
  return mock(rev, p, digest);
};
await refresh(extra, smaller, hash, watch);
const readState = async (store) => (await store.get(stateKey)).json();
const run1 = await readState(extra);
assert.equal(run1.index.sync.remaining, 2);
assert.equal(run1.index.items.length, index.items.length - 2);
assert.equal(directoryReads, 1);
await extra.put(stateKey, JSON.stringify({ ...run1, retry: 0 }));
await refresh(extra, smaller, hash, watch);
const run2 = await readState(extra);
assert.equal(run2.index.sync.remaining, 0);
assert.equal(run2.index.items.length, index.items.length);
assert.equal(new Set(run2.index.items.map((c) => c.id)).size, index.items.length);
for (const c of group) {
  const added = run2.index.items.find((it) => it.id === c.id);
  const restored = await (await extra.get('facts/v8/co/' + added.k)).json();
  assert.deepEqual(restored.a, JSON.parse(JSON.stringify(read('web/db/co/' + c.k + '.json').a)));
}
const denied = new Storage();
const first = group[0].id;
await refresh(
  denied,
  { ...index, items: index.items.filter((c) => c.id !== first) },
  hash,
  async (rev, p, digest) => {
    const contents = await mock(rev, p, digest);
    if (p === 'data/unlisted/index.json') contents.companies.find((c) => c.code === first.slice(3)).name = '';
    return contents;
  },
);
const rejected = await readState(denied);
assert.equal(rejected.index.sync.held, 1);
assert.equal(rejected.index.sync.remaining, 1);
assert.ok(!rejected.index.items.some((it) => it.id === first));
console.log('신규 비상장 10곳 두 묶음 복구, 중복·불일치 차단 통과');
if (process.argv[4]) {
  const ids = new Set(read(process.argv[4]).items.map((c) => c.id));
  const keep = index.items.filter((c) => ids.has(c.id));
  assert.equal(keep.length, ids.size);
  const newOnly = index.items.filter((c) => !ids.has(c.id));
  assert.ok(newOnly.length && newOnly.every((c) => c.id.startsWith('UL-')));
  const storage = new Storage();
  const base = { ...index, items: keep };
  for (let n = 0; n < Math.ceil(newOnly.length / 8); n++) {
    await refresh(storage, base, hash, mock);
    const st = await readState(storage);
    assert.equal(st.index.sync.held, 0);
    assert.equal(st.index.sync.remaining, Math.max(0, newOnly.length - (n + 1) * 8));
    await storage.put(stateKey, JSON.stringify({ ...st, retry: 0 }));
  }
  const final = (await readState(storage)).index;
  assert.equal(final.items.length, index.items.length);
  assert.equal(new Set(final.items.map((c) => c.id)).size, index.items.length);
  for (const c of newOnly) {
    const item = final.items.find((f) => f.id === c.id);
    assert.equal(item.n, c.n);
    const actual = await (await storage.get('facts/v8/co/' + item.k)).json();
    // R2 and the public endpoint both serialize through JSON, which maps -0 to 0.
    assert.deepEqual(actual.a, JSON.parse(JSON.stringify(read('web/db/co/' + c.k + '.json').a)));
  }
  console.log('전체 신규 기업 연간 원문 재현 통과', newOnly.length);
}
const rankUrl = '/db/rank/' + index.rank + '.json';
const full = await (await req(rankUrl)).json();
assert.equal((await req(rankUrl + '?market=other')).status, 400);
for (const market of ['KR', 'US', 'UL']) {
  const subset = await (await req(rankUrl + '?market=' + market)).json();
  assert.deepEqual(
    subset,
    full.filter((row) => row[0].startsWith(market + '-')),
  );
  console.log('시장별 랭킹', market, subset.length, JSON.stringify(subset).length);
}
const freshRank = await (
  await req('/db/rank/' + state.index.rank + '.json?market=KR', {}, { BUCKET: bucket })
).json();
assert.deepEqual(
  freshRank.filter((r) => r[0] === sam.id),
  full.filter((r) => r[0] === sam.id),
);
const acct = async (uid, body, origin = url) =>
  req(
    '/account',
    {
      method: body ? 'PUT' : 'GET',
      headers: {
        ...(uid ? { 'oai-authenticated-user-id': uid } : {}),
        'content-type': 'application/json',
        origin,
      },
      body: body ? JSON.stringify(body) : undefined,
    },
    { BUCKET: bucket },
  );
assert.equal((await (await acct('')).json()).signed, false);
assert.equal((await acct('a', { stars: [sam.id] }, 'https://other.test')).status, 403);
const saved = await (await acct('a', { stars: [sam.id] })).json();
assert.ok(saved.etag);
assert.equal((await acct('a', { stars: [] })).status, 409);
assert.deepEqual((await (await acct('b')).json()).stars, []);
assert.deepEqual((await (await acct('a')).json()).stars, [sam.id]);
assert.equal((await acct('a', { stars: [], etag: saved.etag })).status, 200);
assert.deepEqual((await (await acct('a')).json()).stars, []);
console.log('기본 응답·증분 갱신·오류 보류·관심 목록 분리·충돌·삭제 통과');
