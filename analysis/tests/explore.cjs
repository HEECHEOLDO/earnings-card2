const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.BROWSER || (require('fs').existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined) });
  try {
    const base = process.env.BASE_URL || 'http://127.0.0.1:4317/';
    for (const width of [390, 320, 768, 1440]) {
      const p = await b.newPage({
        viewport: { width, height: 930 },
        isMobile: width < 720,
        hasTouch: width < 720,
        locale: 'ko-KR',
      });
      p.setDefaultTimeout(12500);
      const errors = [];
      p.on('pageerror', (e) => errors.push(String(e)));
      async function check(name) {
        await p.waitForTimeout(150);
        const output = await p.evaluate(async () => {
          await document.fonts.ready;
          const all = [...document.querySelectorAll('.tile, .focusMetric, .tabs, .metricGrid, .metricNav')];
          return {
            overflow:
              document.documentElement.scrollWidth > innerWidth ||
              all.some((n) => n.scrollWidth > n.clientWidth + 1),
            font: document.fonts.check('700 16px DongulSans', '영업이익 123'),
            logo: document.querySelector('.brand img').naturalWidth > 0,
          };
        });
        if (width === 390 || width === 1440) await p.screenshot({ path: 'reports/' + name + width + '.png' });
        assert.deepEqual(
          output,
          { overflow: false, font: true, logo: true },
          name + ' ' + width + ' ' + JSON.stringify(output),
        );
      }
      await p.goto(base + '#company/KR-005930?view=explore');
      await p.locator('#measure').waitFor();
      await check('explore');
      await p.locator('#measure').fill('없는항목확인');
      await p.locator('#noneFound').waitFor();
      await p.locator('#measure').fill('재고자산');
      assert.equal(await p.locator('.tile:visible').count(), 1);
      await p.locator('.tile:visible').click();
      await p.waitForURL(/indicator=inventory-instant/);
      assert.match(await p.locator('#metricPanel h2').innerText(), /재고자산/);
      await check('inventory');
      await p.reload();
      await p.locator('#metricPanel h2').filter({ hasText: '재고자산' }).waitFor();
      await p.locator('[data-sel=section]').selectOption({ label: '차입금' });
      assert.equal(await p.locator('.metricSection:visible').count(), 1);
      await p.goto(base + '#company/KR-024890?view=explore&indicator=inventory-instant');
      await p.locator('#metricPanel details').waitFor();
      await p.locator('#metricPanel summary').click();
      await check('history');
      assert.deepEqual(errors, []);
      console.log(width, '지표 모음·검색·분류·단일 공시·시계열·딥링크 통과');
      await p.close();
    }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
