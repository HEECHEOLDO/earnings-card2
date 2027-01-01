const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path'),
  fs = require('node:fs');
const base = process.env.BASE_URL || 'http://127.0.0.1:4317/';
(async () => {
  const b = await chromium.launch({ executablePath: process.env.BROWSER || (require('fs').existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined) });
  try {
    for (const w of [390, 320, 768, 1440]) {
      const p = await b.newPage({
        viewport: { width: w, height: 950 },
        isMobile: w < 700,
        hasTouch: w < 700,
        locale: 'ko-KR',
      });
      p.setDefaultTimeout(14000);
      const errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      if (!process.env.LIVE)
        await p.route('https://raw.githubusercontent.com/**', async (r) => {
          const f = new URL(r.request().url()).pathname.split('/').slice(4).join('/');
          if (!/^data\/[\w./-]+\.json$/.test(f) || f.includes('..')) return r.abort();
          const target = path.resolve(
            f.startsWith('data/metadata/history/') ? '../dg-history-qa/mock' : '../dg-logo-release',
            f,
          );
          if (!fs.existsSync(target)) return r.abort();
          return r.fulfill({ path: target, headers: { 'access-control-allow-origin': '*' } });
        });
      const act = (k) =>
        p
          .locator('[data-do="' + k + '"]')
          .first()
          .click();
      const shot = async (name) => {
        await p.waitForTimeout(250);
        await p.evaluate(() => document.fonts.ready);
        await p.screenshot({ path: 'reports/v5' + name + w + '.png' });
        const issue = await p.evaluate(() => {
          const sel =
            '.tabs,.rankInputs,.rankings .listing,.rankVal,.rankChoices,.histTools,.boardCard,.dual,.boardStats';
          const outside = [document.documentElement, ...document.querySelectorAll(sel)]
            .filter((n) => n.scrollWidth > n.clientWidth + 2)
            .map((n) => n.className || 'root');
          const overlap = [];
          for (const chart of document.querySelectorAll('.dual svg')) {
            const rect = chart.getBoundingClientRect();
            const ts = [...chart.querySelectorAll('text')];
            for (const [i, t] of ts.entries()) {
              const r = t.getBoundingClientRect();
              if (r.x < rect.x - 1 || r.right > rect.right + 1) overlap.push(t.textContent);
              for (const u of ts.slice(0, i)) {
                const s = u.getBoundingClientRect();
                if (
                  Math.min(r.right, s.right) > Math.max(r.left, s.left) + 1 &&
                  Math.min(r.bottom, s.bottom) > Math.max(r.top, s.top) + 1
                )
                  overlap.push(t.textContent + '/' + u.textContent);
              }
            }
          }
          return [outside, overlap, document.body.innerText.match(/NaN|undefined|Infinity/)];
        });
        assert.deepEqual(issue, [[], [], null], name + w + JSON.stringify(issue));
      };
      await p.goto(base + '#company/KR-005930?view=history&measure=cap');
      await p.locator('.timeline svg').first().waitFor();
      await p.waitForTimeout(650);
      await shot('history');
      assert.match(await p.locator('.histCaption').first().innerText(), /1995/);
      await act('histFreq:q');
      await act('histGraph:line');
      await shot('quarter');
      const output = p.locator('.timeStep output').first();
      const end = await output.innerText();
      await p.getByRole('button', { name: '이전 기간' }).first().click();
      assert.notEqual(await output.innerText(), end);
      await p.getByRole('button', { name: '다음 기간' }).first().click();
      assert.equal(await output.innerText(), end);
      await act('histYears:5');
      await p.selectOption('select[data-sel=measure]', 'op');
      await shot('short');
      await p.goto(base + '#company/KR-329180?view=history&hf=q&measure=cfo');
      await p.locator('h1').filter({ hasText: 'HD현대중공업' }).waitFor();
      await p.waitForTimeout(600);
      await shot('cash');
      await p.goto(base + '#company/US-AAPL?view=history&hf=q&measure=product_AAPL-IPHONE');
      await p.locator('h1').filter({ hasText: '애플' }).waitFor();
      await p.waitForTimeout(600);
      await shot('apple');
      assert.match(await p.locator('.timeline h3').first().innerText(), /아이폰/);
      await p.goto(base + '#rank?freq=q&year=2026Q3');
      await p.locator('.rankVal').first().waitFor();
      await shot('rank');
      await p.fill('#rankFind', '삼전');
      await shot('search');
      assert.ok((await p.locator('.listing').first().textContent()).includes('삼성전자'));
      await p.selectOption('[data-sel="year"]', '2026Q2');
      await p.selectOption('[data-sel="field"]', 'op');
      await p.locator('#rankRows a.choice').first().click();
      await p.locator('.timeline svg').first().waitFor();
      assert.equal(await p.locator('.timeline h3').first().innerText(), '영업이익');
      assert.equal(await p.locator('.timeStep output').first().innerText(), '2026년 2분기');
      await p.goBack();
      await p.locator('#rankFind').waitFor();
      assert.equal(await p.inputValue('#rankFind'), '삼전');
      assert.equal(await p.inputValue('[data-sel="field"]'), 'op');
      assert.equal(await p.inputValue('[data-sel="year"]'), '2026Q2');
      await act('sort:low');
      await act('favorites');
      await act('clearRank');
      await act('freq:a');
      await act('market:US');
      await act('sort:yoy');
      await shot('us');
      await p.goto(base + 'guide.html');
      await shot('guide');
      await p.getByRole('link', { name: /아이폰 매출 보기/ }).click();
      await p.locator('.timeline h3').first().waitFor();
      assert.match(await p.locator('.timeline h3').first().innerText(), /아이폰/);
      assert.deepEqual(errors, []);
      await p.close();
      console.log(w, 'OK');
      if (process.env.LIVE) break;
    }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
