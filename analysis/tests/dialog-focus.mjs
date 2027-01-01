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
  constructor(cb) { this.cb = cb; }
  observe(node) {
    if (!node.classList.contains('plot')) return;
    Object.defineProperty(node, 'clientWidth', { value: 246, configurable: true });
    Object.defineProperty(node, 'clientHeight', { value: 220, configurable: true });
    this.cb([{ target: node }]);
  }
  disconnect() {}
};
globalThis.fetch = async (url) => {
  if (url === './account') return Response.json({ signed: false });
  const name = String(url).split('?')[0];
  if (name.startsWith('./db/') && !name.includes('..')) return new Response(fs.readFileSync('web/' + name));
  throw Error('unexpected request ' + url);
};

await import('../web/app.js');
await new Promise((resolve) => setTimeout(resolve, 50));
const search = document.querySelector('#search');
search.focus();
search.click();
assert.ok(document.querySelector('#query'));
document.querySelector('[data-do="close"]').click();
await new Promise((resolve) => setTimeout(resolve, 0));
assert.equal(document.activeElement, search);
console.log('dialog 초점 복귀 통과');
dom.window.close();
