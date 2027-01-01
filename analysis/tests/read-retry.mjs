// Run with jsdom 26 available to Node (test-only). Verifies one transient network failure recovers.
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
let indexFailure = true;
globalThis.fetch = async (url) => {
  if (url === './account') return Response.json({ signed: false });
  const name = String(url).split('?')[0];
  if (name === './db/index.json' && indexFailure) {
    indexFailure = false;
    throw Error('일시적 연결 끊김');
  }
  if (name.startsWith('./db/') && !name.includes('..')) return new Response(fs.readFileSync('web/' + name));
  throw Error('unexpected request ' + url);
};

await import('../web/app.js');
await new Promise((resolve) => setTimeout(resolve, 650));
assert.equal(indexFailure, false);
assert.match(document.querySelector('main').textContent, /삼성전자|매출/);
console.log('읽기 재시도 통과');
dom.window.close();
