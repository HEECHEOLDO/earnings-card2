const assert = require('node:assert/strict');
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  try {
    const p = await browser.newPage({ locale: 'ko-KR' });
    p.on('pageerror', (e) => console.log(e.message));
    p.on('console', (msg) => {
      if (msg.type() === 'error') console.error(msg.text().slice(0, 150));
    });
    const host = process.env.BASE_URL || 'http://127.0.0.1:4317/';
    await p.goto(host + '#company/KR-005930');
    await p.waitForSelector('main .dual svg');
    assert.equal(await p.getAttribute('html','data-theme'), 'dark');
    assert.equal(await p.getAttribute('[data-do="view:board"]','aria-pressed'), 'true');
    await p.locator('.boardCard .chartExpand').first().click();
    await p.click('#chartView [data-scale="3"]');
    for (const [width,height] of [[320,568],[390,844],[768,1024],[820,1180],[1024,768],[1180,820],[1440,900],[1920,1080]]) {
      await p.setViewportSize({width,height});
      await p.waitForFunction(() => {
        const viewport = document.querySelector('.zoomScroll');
        const svg = viewport.querySelector('svg');
        return svg && Math.abs(+svg.getAttribute('width') - 3 * viewport.clientWidth) <= 2;
      });
      const result = await p.evaluate(() => {
        const dialog = document.querySelector('#chartView');
        return [document.documentElement.scrollWidth <= innerWidth,
          dialog.scrollWidth <= dialog.clientWidth+1,
          !!dialog.querySelector('.fixedScale text')];
      });
      assert.deepEqual(result,[true,true,true],String(width));
    }
    await p.keyboard.press('Escape');
    await p.waitForSelector('#chartView:not([open])', {state:'attached'});
    await p.click('[data-do="view:income"]');
    await p.waitForSelector('.plot svg', { timeout: 7000 });
    for (const [width, height] of [
      [1440, 1050],
      [390, 844],
      [768, 1024],
      [320, 800],
    ]) {
      await p.setViewportSize({ width, height });
      await p.waitForTimeout(190);
      console.log(
        width,
        await p.evaluate(() => [
          document.documentElement.scrollWidth,
          document.querySelector('.plot').clientHeight,
        ]),
      );
      await p.screenshot({ path: 'reports/screen' + width + '.png', fullPage: true });
    }
  } finally {
    await browser.close();
  }
})();
