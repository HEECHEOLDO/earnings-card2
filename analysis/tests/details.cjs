const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { items } = require('../web/db/index.json');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.BROWSER || (require('fs').existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined) });
  try {
    for (const width of [390, 320, 768, 1440]) {
      const p = await b.newPage({ viewport: { width, height: 900 }, isMobile: width < 700, locale: 'ko-KR' });
      const errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      p.setDefaultTimeout(12000);
      for (const [code, title] of [
        ['329180', '수주잔고'],
        ['009540', '수주잔고'],
        ['010140', '수주잔고'],
        ['272550', '내수와 수출'],
        ['079550', '지역별 매출'],
      ]) {
        const id = 'KR-' + code;
        await p.goto(
          (process.env.BASE_URL || 'http://127.0.0.1:4317/') +
            '#company/' +
            id +
            '?view=board&focus=business',
        );
        await p
          .locator('h1')
          .filter({ hasText: items.find((it) => it.id === id).n })
          .waitFor();
        const area = p.locator('[data-section="business"]');
        await area.getByText(title, { exact: true }).first().waitFor();
        await p.waitForFunction(
          () =>
            window.scrollY > 0 &&
            document.querySelector('[data-section="business"]').getBoundingClientRect().top <
              innerHeight - 120,
        );
        await p.waitForTimeout(180);
        const overflow = await area.evaluate((e) =>
          [document.documentElement, e, ...e.querySelectorAll('article,.boardGrid')]
            .filter((n) => n.scrollWidth > n.clientWidth + 1)
            .map((n) => n.tagName),
        );
        assert.deepEqual(overflow, [], code);
        assert.ok(
          await area.evaluate((e) =>
            [...e.querySelectorAll('.amountRow')].every(
              (row) =>
                row.clientWidth >= row.parentElement.clientWidth * 0.8 &&
                row.scrollWidth <= row.clientWidth + 1,
            ),
          ),
        );
        assert.ok(
          await area.evaluate((e) =>
            [...e.querySelectorAll('.amountRow span')]
              .filter((n) => n.textContent.length < 6)
              .every((n) => n.getBoundingClientRect().height < 32),
          ),
        );
        if (width === 390) await p.screenshot({ path: 'reports/detail' + code + '.png' });
      }
      assert.deepEqual(errors, []);
      await p.close();
      console.log(width, '수주 3사·내수·지역별 차트 직접 이동 및 너비 검사 통과');
    }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
