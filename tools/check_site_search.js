// 실제 로컬 HTML과 색인을 이용해 통합 검색, 한글 조합, 모아보기, 즐겨찾기를 검사한다.
const assert = require('node:assert/strict');
const fs = require('node:fs'),
  path = require('node:path');
const { chromium } = require('playwright');
const { ROOT, T } = require('./site_check.js');
const tabs = require('../config/tabs.json');
async function check(browser) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ko-KR' });
  await context.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== 'http://site.local') return route.abort();
    const file = path.resolve(ROOT, '.' + decodeURIComponent(url.pathname));
    return file.startsWith(ROOT + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()
      ? route.fulfill({ path: file, contentType: T[path.extname(file)] })
      : route.fulfill({ status: 404, body: '' });
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  for (const { id } of [...tabs.tabs, ...tabs.utility.filter((t) => t.nav)]) {
    await page.goto('http://site.local/' + id + '.html', { waitUntil: 'domcontentloaded' });
    await page.click('#dg-find');
    await page.fill('#dg-query', 'ㅅㅅㅈㅈ');
    await page.waitForSelector('#dg-hits a[href="./index.html?code=005930"]');
    assert(
      await page.evaluate(
        () => document.querySelector('#dg-finder').scrollWidth <= document.querySelector('#dg-finder').clientWidth + 1,
      ),
      id,
    );
    await page.fill('#dg-query', '요아정');
    await page.waitForSelector('#dg-hits a[href*="unlisted.html?code=01917211"]');
    await page.waitForSelector('#dg-hits a[href*="finance&o=184"]');
    await page.dispatchEvent('#dg-query', 'keydown', { isComposing: true, key: 'Enter' });
    await page.waitForSelector('#dg-finder[open]');
    await page.keyboard.press('Escape');
    await page.waitForSelector('#dg-finder', { state: 'hidden' });
    if (['index', 'price', 'moves', 'holders', 'returns', 'buy'].includes(id)) {
      const input = id === 'returns' ? '#f-symbol' : '#q';
      const out = id === 'buy' ? '#sg' : '#suggest';
      await page.waitForFunction(() => window.DGSearch.query('삼전')('삼성전자'));
      await page.waitForLoadState('load');
      await page.waitForTimeout(900);
      await page.fill(input, 'ㅅㅅㅈㅈ');
      await page.waitForFunction((s) => document.querySelector(s)?.textContent.includes('삼성전자'), out, {
        timeout: 12000,
      });
    }
    console.log(id, '통과');
  }
  await page.goto('http://site.local/infographic.html?k=finance&o=028');
  await page.click('#ig-toggle');
  await page.selectOption('#ig-mode', 'new');
  await page.waitForFunction(() => document.querySelectorAll('#ig-grid canvas').length === 6);
  assert.match(await page.innerText('#ig-count'), /216/);
  await page.fill('#ig-filter', '요아정');
  await page.locator('#ig-grid button').first().click();
  await page.waitForFunction(() => location.search.includes('o=184') && !document.querySelector('#c-dl').disabled);
  await page.click('#lib-star');
  await page.reload();
  await page.click('#ig-toggle');
  await page.selectOption('#ig-mode', 'stars');
  assert.match(await page.innerText('#ig-grid'), /요아정/);
  await page.selectOption('#ig-mode', 'recent');
  assert.match(await page.innerText('#ig-grid'), /알파벳/);
  await page.click('#ig-random');
  await page.waitForFunction(() => location.search.includes('o=028'));
  await page.keyboard.press('Control+k');
  await page.fill('#dg-query', 'AAPL');
  await page.waitForSelector('#dg-hits a[href="./us.html?code=AAPL"]');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForURL('**/us.html?code=AAPL');
  assert.deepEqual(errors, []);
  console.log('즐겨찾기·최근 사용·추천·키보드 이동 통과');
}
(async () => {
  const b = await chromium.launch();
  try {
    await check(b);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
