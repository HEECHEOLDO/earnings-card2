const { chromium } = require('playwright'),
  assert = require('node:assert/strict'),
  fs = require('fs');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.BROWSER || (require('fs').existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined) });
  try {
    const base = process.env.BASE_URL || 'http://127.0.0.1:4317/';
    const errors = [];
    for (const width of [390, 1440, 320, 768]) {
      const p = await b.newPage({
        viewport: { width, height: width === 1440 ? 960 : 844 },
        locale: 'ko-KR',
        isMobile: width < 700,
        hasTouch: width < 700,
      });
      p.setDefaultTimeout(13000);
      p.on('pageerror', (e) => errors.push(String(e)));
      p.on('console', (msg) => {
        if (msg.type() === 'error') console.log(msg.text().slice(0, 480));
      });
      p.on('response', (r) => {
        if (r.status() >= 400) errors.push([r.status(), r.url()]);
      });
      const click = (s) => p.locator(s).first().click();
      const doIt = (a) => click('[data-do="' + a + '"]');
      const shot = async (id) => {
        await p.waitForTimeout(120);
        const v = await p.evaluate(() => [innerWidth, document.documentElement.scrollWidth]);
        assert.equal(v[0], v[1], id + ' ' + v);
        if (width === 390 || width === 1440) await p.screenshot({ path: 'reports/' + id + width + '.png' });
      };
      const graph = async () => {
        await p.waitForSelector('.plot svg');
        await p.waitForTimeout(120);
      };
      const openIncome = async () => {
        await p.waitForSelector('[data-do="view:board"][aria-pressed="true"]');
        await doIt('view:income');
        await graph();
      };
      const search = async (q, id) => {
        await click('#search');
        await p.fill('#query', q);
        await p.waitForSelector('[data-do="choose:' + id + ':"]');
        await doIt('choose:' + id + ':');
        await p.waitForFunction(
          (code) =>
            document.querySelector('.identity [data-do="lookup"]') &&
            document.querySelector('main [data-do="star:' + code + '"]') &&
            !document.querySelector('dialog[open]'),
          id,
        );
        await openIncome();
      };
      await p.goto(base);
      await openIncome();
      await shot('home');
      await doIt('freq:q');
      await doIt('graph:line');
      await graph();
      await p.selectOption('[data-sel=range]', '4');
      await doIt('metric:margin');
      await graph();
      await shot('quarter');
      await doIt('share');
      const link = await p.inputValue('.copylink');
      await doIt('close');
      await p.reload();
      await graph();
      assert.equal(p.url(), link);
      assert.equal(await p.locator('.plot polyline').count(), 1);
      await doIt('sources');
      await doIt('close');
      await click('#search');
      await p.fill('#query', 'ㅅㅅㅈㅈ');
      await p.waitForSelector('[data-do="choose:KR-005930:"]');
      await p.fill('#query', '메가커피');
      await shot('lookup');
      await p.keyboard.press('Enter');
      await p.waitForSelector('[data-do="star:UL-01450239"]');
      await openIncome();
      await doIt('star:UL-01450239');
      await doIt('vs');
      await p.waitForSelector('.pair');
      await graph();
      await shot('compare');
      await doIt('swap:1');
      await p.fill('#query', '유니클로');
      await doIt('choose:UL-00553399:1');
      await p.waitForSelector('.notice:has-text("결산월")');
      await shot('mixed');
      await doIt('swap:1');
      await p.fill('#query', 'AAPL');
      await doIt('choose:US-AAPL:1');
      await p.waitForSelector('.notice:has-text("달러")');
      await doIt('metric:margin');
      await graph();
      await click('nav a[href="#rank"]');
      await p.waitForSelector('.listing');
      await doIt('market:UL');
      await p.selectOption('[data-sel=field]', 'op');
      await doIt('more');
      await shot('rank');
      await click('nav a[href="#saved"]');
      await p.waitForSelector('.directory .choice');
      await p.reload();
      await p.waitForSelector('.directory .choice');
      await shot('saved');
      await search('요아정', 'UL-01917211');
      assert.equal(await p.locator('[data-do="freq:q"]').count(), 0);
      await shot('yo');
      await search('AAPL', 'US-AAPL');
      await click('#theme');
      await shot('apple');
      await search('스타벅스', 'UL-00359386');
      await shot('coffee');
      await search('삼전', 'KR-005930');
      if (width === 390 || width === 1440) {
        const dl = p.waitForEvent('download');
        await doIt('picture');
        const file = await dl;
        await file.saveAs('reports/export' + width + '.png');
        const buf = fs.readFileSync('reports/export' + width + '.png');
        assert.deepEqual([buf.readUInt32BE(16), buf.readUInt32BE(20)], [1080, 1350]);
      }
      console.log(width, '통과');
      await p.close();
    }
    assert.deepEqual(errors, []);
    console.log('브라우저 예외 및 요청 실패 없음');
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
