const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.BROWSER || (require('fs').existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined) });
  try {
    for (const width of [390, 320, 768, 1440]) {
      const p = await b.newPage({
        viewport: { width, height: 930 },
        isMobile: width < 720,
        hasTouch: width < 720,
        locale: 'ko-KR',
      });
      const errors = [];
      p.on('pageerror', (e) => errors.push(String(e)));
      p.setDefaultTimeout(9000);
      const action = (name) =>
        p
          .locator('[data-do="' + name + '"]')
          .first()
          .click();
      async function shot(label) {
        await p.waitForTimeout(150);
        const out = await p.evaluate(() => ({
          width: innerWidth,
          all: document.documentElement.scrollWidth,
          leaks: [...document.querySelectorAll('main button,main .amountRow,main .pairTools')]
            .filter((el) => el.scrollWidth > el.clientWidth + 2)
            .map((el) => el.textContent),
        }));
        assert.equal(out.width, out.all);
        assert.deepEqual(out.leaks, []);
        if (width === 390 || width === 1440)
          await p.screenshot({ path: 'reports/' + label + width + '.png' });
      }
      const go = async (path) => {
        await p.goto((process.env.BASE_URL || 'http://127.0.0.1:4317/') + path);
      };
      await go('#company/KR-005930?view=cash');
      await p.waitForSelector('.snapshots');
      await shot('cf');
      assert.match(await p.innerText('main'), /3분기 누적/);
      assert.equal(await p.locator('.amountRow').count(), 3);
      await action('view:balance');
      await action('ratio:on');
      await p.waitForSelector('.plot svg');
      await shot('bs');
      await p.selectOption('[data-sel=at]', '2023');
      await p.reload();
      await p.waitForSelector('.snapshots');
      assert.equal(await p.inputValue('[data-sel=at]'), '2023');
      await action('glossary');
      assert.match(await p.innerText('#modal'), /부채비율/);
      await action('close');
      await go('#company/KR-024890?view=cash');
      await p.waitForSelector('main [data-do="star:KR-024890"]');
      await p.selectOption('[data-sel=at]', '2025Y');
      await p.waitForSelector('.plot svg');
      await shot('cfseries');
      assert.doesNotMatch(await p.innerText('table'), /누적/);
      await go('#compare/KR-005930/KR-000660');
      await p.waitForSelector('.pairTools');
      await action('freq:q');
      await p.selectOption('[data-sel=range]', '4');
      await action('growth:on');
      await p.waitForSelector('.plot svg');
      await shot('relative');
      await p.reload();
      await p.waitForSelector('.pair');
      assert.equal(await p.locator('tbody tr').count(), 4);
      assert.equal(await p.locator('tbody tr:last-child td').first().innerText(), '0%');
      await action('freq:a');
      await p.selectOption('[data-sel=field]', 'debtRatio');
      await p.waitForSelector('.plot svg');
      await go('#company/US-AAPL?view=cash');
      await p.waitForSelector('.details.blank');
      await shot('missing');
      await go('#company/KR-100790?view=income&freq=q');
      await p.waitForSelector('.notice:has-text("손익 수치 미확인")');
      await action('lookup');
      await p.fill('#query', '카페');
      await p.waitForSelector('.choice');
      await action('close');
      assert.deepEqual(errors, []);
      console.log(width, '통과');
      await p.close();
    }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
