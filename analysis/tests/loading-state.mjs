// Run with jsdom 26 available to Node. Verifies visible and announced route loading.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const { JSDOM } = createRequire(import.meta.url)('jsdom');

const dom = new JSDOM(fs.readFileSync('web/index.html', 'utf8'), {
  url: 'https://finance.test/#rank?year=2024&range=3',
});
const w = dom.window;
for (const key of ['window', 'document', 'history', 'location', 'sessionStorage', 'localStorage'])
  globalThis[key] = w[key];
w.scrollTo = () => {};
w.HTMLElement.prototype.scrollIntoView = () => {};
w.HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
w.HTMLDialogElement.prototype.close = function () {
  if (this.open) {
    this.open = false;
    this.dispatchEvent(new w.Event('close'));
  }
};
globalThis.CSS = { escape: (s) => s };
globalThis.ResizeObserver = class {
  observe() {}
  disconnect() {}
};
const samsung = JSON.parse(fs.readFileSync('web/db/index.json')).items.find(c=>c.id==='KR-005930');
const pending = Promise.withResolvers(), release = Promise.withResolvers();
let attempts = 0;
let simulateOutage = true;
globalThis.fetch = async (url) => {
  if (url === './account') return Response.json({ signed: false });
  const name = String(url).split('?')[0];
  if (name === './db/co/'+samsung.k+'.json') {
    attempts++;
    if (simulateOutage) return new Response('', { status: 503 });
    pending.resolve();
    await release.promise;
  }
  if (name.startsWith('./db/') && !name.includes('..')) return new Response(fs.readFileSync('web/' + name));
  throw Error('unexpected request ' + url);
};

const main = document.querySelector('main');
localStorage.setItem('dongul.stars', JSON.stringify(['KR-000660']));
await import('../web/app.js');
const pause = () => new Promise(resolve => setTimeout(resolve, 20));
const waitFor = async predicate => {
  for (let i = 0; i < 150; i++) {
    await pause();
    if (predicate()) return;
  }
  assert.fail(location.hash + ' ' + main.textContent.slice(0, 72));
};
// The default issuer's file is unavailable. Neither directory needs that file.
assert.ok(main.querySelector('.rankVal'));
assert.equal(attempts, 0);
location.hash = 'saved?range=5';
await waitFor(() => main.textContent.includes('SK하이닉스'));
assert.equal(attempts, 0);
simulateOutage = false;
location.hash = 'company/KR-005930';
await pending.promise;
assert.equal(attempts, 1);
assert.equal(main.getAttribute('aria-busy'), 'true');
assert.equal(main.querySelector('[data-loading]')?.getAttribute('role'), 'status');
assert.match(main.textContent, /자료를 불러오는 중/);
release.resolve();
await waitFor(() => !main.hasAttribute('aria-busy'));
assert.equal(main.hasAttribute('aria-busy'), false);
assert.equal(main.querySelector('[data-loading]'), null);
assert.match(main.textContent, /삼성전자|매출/);
console.log('랭킹·관심 목록의 상세 요청 격리 및 로딩 상태 안내 통과');
dom.window.close();
