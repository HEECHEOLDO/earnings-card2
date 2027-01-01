// Run with jsdom 26 available to Node. Verifies held refresh items are disclosed in sources.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const { JSDOM } = createRequire(import.meta.url)('jsdom');
const dom = new JSDOM(fs.readFileSync('web/index.html', 'utf8'), {
  url: 'https://finance.test/#company/KR-005930',
});
const w = dom.window;
for (const key of ['window', 'document', 'history', 'location', 'sessionStorage', 'localStorage']) globalThis[key] = w[key];
w.scrollTo = () => {};
w.HTMLElement.prototype.scrollIntoView = () => {};
w.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
w.HTMLDialogElement.prototype.close = function () {
  if (this.open) { this.open = false; this.dispatchEvent(new w.Event('close')); }
};
globalThis.CSS = { escape: (s) => s };
globalThis.ResizeObserver = class { observe() {} disconnect() {} };
globalThis.fetch = async (url) => {
  if (url === './account') return Response.json({ signed: false });
  const name = String(url).split('?')[0];
  if (name === './db/index.json') {
    const index = JSON.parse(fs.readFileSync('web/db/index.json'));
    index.hosted = true;
    index.sync = { at: '2026-12-31 17:00', remaining: 1410, held: 8 };
    return Response.json(index);
  }
  if (name.startsWith('./db/') && !name.includes('..')) return new Response(fs.readFileSync('web/' + name));
  throw Error('unexpected request ' + url);
};
await import('../web/app.js');
document.querySelector('[data-do="sources"]')?.click();
assert.match(document.querySelector('dialog').textContent, /대기 1410건 · 보류 8건/);
console.log('동기화 보류 상태 안내 통과');
dom.window.close();
