// Run with jsdom 26 available to Node. Verifies visible and announced route loading.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const { JSDOM } = createRequire(import.meta.url)('jsdom');

const dom = new JSDOM(fs.readFileSync('web/index.html', 'utf8'), {
  url: 'https://finance.test/#company/KR-005930',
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
globalThis.fetch = async (url) => {
  if (url === './account') return Response.json({ signed: false });
  const name = String(url).split('?')[0];
  if (name === './db/co/'+samsung.k+'.json') {
    pending.resolve();
    await release.promise;
  }
  if (name.startsWith('./db/') && !name.includes('..')) return new Response(fs.readFileSync('web/' + name));
  throw Error('unexpected request ' + url);
};

const app = import('../web/app.js');
await pending.promise;
const main = document.querySelector('main');
assert.equal(main.getAttribute('aria-busy'), 'true');
assert.equal(main.querySelector('[data-loading]')?.getAttribute('role'), 'status');
assert.match(main.textContent, /자료를 불러오는 중/);
release.resolve();
await app;
assert.equal(main.hasAttribute('aria-busy'), false);
assert.equal(main.querySelector('[data-loading]'), null);
assert.match(main.textContent, /삼성전자|매출/);
console.log('로딩 상태 안내 통과');
dom.window.close();
