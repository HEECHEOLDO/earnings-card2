const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('path');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.BROWSER || (require('fs').existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined) });
  const base = process.env.BASE_URL || 'http://127.0.0.1:4317/';
  try {
    for (const width of [390, 320, 768, 1440]) {
      const p = await b.newPage({
        viewport: { width, height: 1010 },
        isMobile: width < 720,
        hasTouch: width < 720,
        locale: 'ko-KR',
      });
      p.setDefaultTimeout(12000);
      let errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      if (!process.env.LIVE)
        await p.route('https://raw.githubusercontent.com/**', (r) => {
          const u = new URL(r.request().url());
          const source = u.pathname.split('/').slice(4).join('/');
          if (!/^data\/(metadata|ohlcv|krx)\/[0-9a-zA-Z_.\/-]+\.json$/.test(source) || source.includes('..'))
            return r.abort();
          return r.fulfill({
            path: path.resolve(process.argv[2], source),
            headers: { 'access-control-allow-origin': '*' },
          });
        });
      const action = (k) =>
        p
          .locator('[data-do="' + k + '"]')
          .first()
          .click();
      async function check(label) {
        await p.locator('.dual svg').first().waitFor();
        await p.waitForTimeout(250);
        const found = await p.evaluate(async () => {
          await document.fonts.ready;
          const nodes = [
            ...document.querySelectorAll('.dual,.boardCard,.tabs,.boardGrid,.boardIntro,.boardStats'),
          ];
          const bad = nodes.filter((e) => e.scrollWidth > e.clientWidth + 1);
          const overlap = [];
          for (const chart of document.querySelectorAll('.dual svg')) {
            const rect = chart.getBoundingClientRect();
            const ts = [...chart.querySelectorAll('text')];
            for (const [i, t] of ts.entries()) {
              const r = t.getBoundingClientRect();
              if (r.right > rect.right + 2 || r.left < rect.left - 2) overlap.push('clip ' + t.textContent);
              for (let j = 0; j < i; j++) {
                const a = ts[j].getBoundingClientRect();
                if (
                  Math.min(a.right, r.right) - Math.max(a.left, r.left) > 1 &&
                  Math.min(a.bottom, r.bottom) - Math.max(a.top, r.top) > 1
                )
                  overlap.push(ts[j].textContent + '+' + t.textContent);
              }
            }
          }
          return [
            document.documentElement.scrollWidth - innerWidth,
            bad.map((e) => e.className),
            overlap,
            [...document.querySelectorAll('.dual')].some(
              (d) => d.innerHTML.includes('NaN') || !d.querySelector('svg'),
            ),
          ];
        });
        if (width === 390 || width === 1440 || JSON.stringify(found) !== '[0,[],[],false]')
          await p.screenshot({ path: 'reports/' + label + width + '.png' });
        assert.deepEqual(found, [0, [], [], false], label + width + JSON.stringify(found));
      }
      await p.goto(base + '#company/KR-005930?view=board');
      await check('board');
      assert.equal(await p.locator('svg .quartiles').count(), 2);
      await p.locator('.bandKey').first().scrollIntoViewIfNeeded();
      await p
        .locator('.boardCard')
        .filter({ has: p.locator('.bandKey') })
        .first()
        .screenshot({ path: 'reports/multiple' + width + '.png' });
      await p.locator('.dual').first().press('Home');
      await p.locator('article details summary').first().click();
      await check('boardTable');
      await action('board:q');
      await check('boardQ');
      await action('board:rolling');
      await check('boardT');
      await action('marketChart');
      await p.locator('#priceLab .dual svg').first().waitFor({ timeout: 35000 });
      await p.locator('#priceLab').scrollIntoViewIfNeeded();
      await check('boardPrice');
      await p.goto(base + '#company/US-AAPL?view=board');
      await p.locator('h1').filter({ hasText: '애플' }).waitFor();
      await check('boardUS');
      await p.goto(base + '#company/UL-01450239?view=board');
      await p.locator('h1').filter({ hasText: '메가커피' }).waitFor();
      await check('boardUL');
      assert.deepEqual(errors, []);
      await p.close();
      console.log(width, '종합 차트·누적·표·종가 검증 통과');
      if (process.env.LIVE) break;
    }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
