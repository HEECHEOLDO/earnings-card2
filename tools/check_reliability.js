// 실제 저장소 파일로 실행. 장애 응답은 브라우저 안에서만 재현한다.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { ROOT, T, init, analyze } = require('./site_check');
const read = file => JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'));

async function run(browser) {
  const context = await browser.newContext();
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.host === 'cdnjs.cloudflare.com' && url.pathname.includes('/Chart.js/')) {
      return route.fulfill({ contentType: 'application/javascript',
        body: 'window.Chart=function(){return {destroy(){},update(){}}};Chart.defaults={font:{},plugins:{legend:{},tooltip:{}},scale:{grid:{},ticks:{}}};' });
    }
    if (url.origin !== 'http://site.local') return route.abort();
    const file = path.join(ROOT, decodeURIComponent(url.pathname));
    return file.startsWith(ROOT + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()
      ? route.fulfill({path:file, contentType:T[path.extname(file)]})
      : route.fulfill({status:404, body:''});
  });
  const tests = [];
  function test(url, check, fault) { tests.push({url, check, fault}); }
  function fail(route) { return route.fulfill({status:503, body:''}); }
  async function blocked(page) {
    await page.locator('#meta button').waitFor();
    assert(await page.locator('#btn-png').isDisabled());
    assert(await page.locator('#btn-csv').isDisabled());
    assert.equal(await page.locator('#tbl').textContent(), '');
    assert(!await page.locator('#card-canvas').isVisible());
  }
  for (const [tab, prefix, code] of [['index','','000660'],['us','us/','AAPL'],['unlisted','unlisted/','00100090']]) {
    // 비율 변경으로 미리보기 PNG를 만드는 동안에도 CSV를 가로채면 안 된다.
    test(tab+'.html', async page => {
      await page.waitForSelector('#btn-png:enabled');
      await page.waitForSelector('#tbl tbody tr');
      await page.waitForSelector('#card-ratio');
      const [file] = await Promise.all([page.waitForEvent('download'), page.evaluate(() => {
        const ratio = document.querySelector('#card-ratio');
        ratio.value = '11';
        ratio.dispatchEvent(new Event('change'));
        document.querySelector('#btn-csv').click();
      })]);
      assert.match(file.suggestedFilename(), /\.csv$/i);
      assert.match(fs.readFileSync(await file.path(), 'utf8'), /매출/);
      await file.delete();
      await page.waitForFunction(() => {
        const img = document.querySelector('img[alt="저장될 카드 미리보기"]');
        return img && img.complete && img.naturalWidth > 0 && img.naturalWidth === img.naturalHeight;
      });
    });
    test(tab+'.html?code='+code, async page => {
      await blocked(page);
      await page.unroute('**/data/'+prefix+code+'.json');
      await page.locator('#meta button').click();
      await page.locator('#btn-png:enabled').waitFor();
      if (tab === 'unlisted') assert.match(await page.locator('#card-caption').innerText(), /LG트윈스/);
      else assert((await page.locator('#meta').textContent()).includes(code));
    }, '**/data/'+prefix+code+'.json');
    test(tab+'.html', blocked, '**/data/'+prefix+'index.json');
  }
  test('index.html?code=UNKNOWN', blocked);
  test('index.html?code=005930', blocked, '**/data/005930.json');
  test('index.html?code=000660',blocked, page=>page.route('**/data/000660.json',r=>r.fulfill({json:read('data/005930.json')})));
  test('index.html?code=060310', async page => {
    await page.locator('#btn-png:enabled').waitFor();
    assert.match(await page.locator('#metrics').innerText(), /평균 배당성향\s*-/);
    await page.locator('[data-period="quarterly"]').click();
    const q = read('data/060310.json').quarterly;
    const last = q.at(-1);
    const prior = q.find(r=>r.y === last.y-1 && r.q === last.q);
    const expected = ((last.rev/prior.rev-1)*100).toFixed(1)+'%';
    assert((await page.locator('#metrics').innerText()).includes(expected));
  });
  test('index.html?code=060310', async page => {
    await page.locator('#btn-png:enabled').waitFor();
    await page.locator('[data-period="quarterly"]').click();
    assert.match(await page.locator('#metrics').innerText(), /매출 YoY\s*-/);
  },page => page.route('**/data/060310.json',route=>{
    const d=read('data/060310.json');
    d.quarterly=d.quarterly.slice(-1);
    return route.fulfill({json:d});
  }));
  test('index.html?code=095570', async page => {
    await page.locator('#btn-png:enabled').waitFor();
    const values = read('data/095570.json').annual.filter(d=>d.rev!=null && d.op!=null).map(d=>d.payout).filter(Number.isFinite);
    const expected = (values.reduce((sum,v)=>sum+v,0)/values.length).toFixed(1)+'%';
    assert((await page.locator('#metrics').innerText()).includes(expected));
    await page.locator('[data-period="dividend"]').click();
    assert(!/NaN|Infinity/.test(await page.locator('#metrics').innerText()));
  });
  test('us.html?code=AAPL', async page => {
    await page.locator('#btn-png:enabled').waitFor();
    assert(await page.locator('[data-cur="KRW"]').isDisabled());
    assert.match(await page.locator('#fx-note').innerText(), /달러로만/);
  }, '**/data/fx.json');
  test('vs.html?story=swap',async page=>{
    await page.waitForFunction(()=>!!document.querySelector('#c-dl').renderPreview);
    assert.match(await page.inputValue('#c-title'), /엔터/);
    await page.selectOption('#card-ratio','11');
    await page.waitForFunction(()=>[...document.images].some(im=>im.alt==='저장될 카드 미리보기' && im.naturalWidth===1080 && im.naturalHeight===1080));
    await page.click('[data-story="shnow"]');
    await page.waitForFunction(()=>!!document.querySelector('#c-dl').renderPreview && document.querySelector('#c-title').value.includes('삼성전자'));
    await page.selectOption('#c-basis','ttm');
    assert.equal(await page.evaluate(()=>!!document.querySelector('#c-dl').renderPreview), false);
  });
  test('vs.html?story=growth',async page=>{
    await page.waitForFunction(()=>document.querySelector('#c-hint').textContent.includes('자료가 부족'));
    assert(await page.locator('#c-dl').isDisabled());
    await page.click('[data-story="swing"]');
    await page.waitForFunction(()=>!!document.querySelector('#c-dl').renderPreview);
    assert(await page.locator('#c-dl').isEnabled());
  }, '**/data/unlisted/00227643.json');
  test('vs.html',async page=>{
    await page.waitForFunction(()=>window.VS_SELECT);
    await page.evaluate(()=>window.VS_SELECT('pair','nflx-yt'));
    await page.locator('#c-dl:disabled').waitFor();
    assert.match(await page.locator('#c-hint').innerText(), /환율/);
  }, '**/data/fx.json');
  for(const url of ['infographic.html?k=compare','infographic.html?k=rivals','flow.html?k=sankey&o=us:AAPL']) {
    test(url,async page=>{
      await page.locator('#c-dl:disabled').waitFor();
      await page.waitForFunction(()=>document.getElementById('c-hint').textContent.includes('환율'));
    },'**/data/fx.json');
  }
  test('mcap.html',async page=>{
    await page.waitForFunction(()=>document.getElementById('src-pill').textContent.includes('못했습니다'));
    assert.equal(await page.locator('#data').inputValue(),'');
    assert(await page.locator('#dl').isDisabled());
  },'**/data/mcap.json');
  for (const tab of ['screen','buy']) {
    test(tab+'.html',async page=>{
      await page.waitForFunction(()=>document.getElementById('card-ratio'));
      for(const width of [320,375,390,430,768,1024]) {
        await page.setViewportSize({width,height:900});
        await page.evaluate(()=>document.fonts.ready);
        const extra=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
        assert.equal(extra,0,width+'px에서 '+extra+'px 넘침');
      }
    });
  }
  test('status.html', async page => {
    await page.waitForFunction(()=>document.querySelector('#sources .row'));
    assert(!/모든 데이터가 정상/.test(await page.locator('#hero-t').innerText()));
  });
  test('catalog.html', async page => {
    const tab = read('catalog.json').tabs.find(t=>t.id==='moves');
    await page.waitForFunction(text=>document.getElementById('txt').textContent.includes(text), tab.what);
    assert(tab.what.includes('거래일'));
  });
  test('about:blank', async page => {   // 목록의 비동기 응답과 분리해 캔버스만 검사한다.
    await page.setContent('<canvas width="500" height="500"></canvas>');
    await page.evaluate(init);
    await page.evaluate(() => {
      const g = document.querySelector('canvas').getContext('2d');
      g.fillRect(0, 0, 500, 500);
      g.fillStyle = '#fff';
      g.fillText('제목만 있는 카드', 25, 50);
    });
    assert.equal((await page.evaluate(analyze))[0].blank, true);
    await page.evaluate(() => {
      const g = document.querySelector('canvas').getContext('2d');
      for (let i = 0; i < 5; i++) g.fillRect(110 + i * 60, 200, 7, 150);
    });
    assert.equal((await page.evaluate(analyze))[0].blank, false);
    async function latest(...labels) {
      await page.evaluate(labels => {
        const ctx = document.querySelector('canvas').getContext('2d');
        labels.forEach((s, i) => ctx.fillText(s, 15, 30 + i * 30));
      }, labels);
      return (await page.evaluate(analyze))[0].last;
    }
    assert.equal(await latest('2026.12', '1'), null);
    assert.equal(await latest('2026.12', '1', "'26년 12월 21일 기준"), '20261221');
    assert.equal(await latest('2026년', '7월 28일', "'25.12.19 ~ ’26.12.21"), '20261221');
    assert.equal(await latest('2026년', '7월 28일'), '20260728');
    assert.equal(await latest('2024-02-29', '2025.02.29'), '20240229');
  });
  test('infographic.html', async page => {
    await page.waitForFunction(() => window.__ig?.ids);
    const {count, pill} = await page.evaluate(() => {
      document.getElementById('igq').focus();
      return {count:document.querySelectorAll('#igsug [role=option]').length, pill:document.getElementById('src-pill').textContent};
    });
    assert(count > 0);
    assert(pill.startsWith('인포그래픽 ' + count + '종'));
  });
  test('infographic.html?k=ipo', async page => {
    await page.waitForFunction(() => window.__ig?.ids);
    const results = await page.evaluate(async () => {
      const {rows} = (await window.testCards.find(c => c.id === 'ipo').build()).o;
      const {pts, h1} = (await window.testCards.find(c => c.id === 'ipoline').build()).o;
      return [h1, ...[rows, pts].map(list => list.filter(r => r.v === 0).map(r => r.lab))];
    });
    assert.deepEqual(results, ['10곳 중 0곳만 공모가 위', ...Array.from({length:2}, () => Array(10).fill('0%'))]);
  }, async page => {
    // 공모가와 현재가가 같은 경우만 담은 브라우저 내부 회귀 시험.
    const items = read('data/market/ipo.json').items.slice(0,10).map(r => ({...r, now:r.prc}));
    await page.route('**/data/market/ipo.json*', r => r.fulfill({json:{items}}));
    await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => {
      window.testCards = window.__ig.cards;
    }));
  });
  test('rank.html', async page => {
    await page.waitForFunction(() => document.querySelector('#src-pill').textContent.includes('데이터 없음'));
    assert(await page.isDisabled('#dl'));
    await page.selectOption('#card-ratio', '11');
    assert(!await page.isVisible('img[alt="저장될 카드 미리보기"]'));
  }, '**/data/rank.json');
  test('rank.html', async page => {
    await page.locator('#dl:enabled').waitFor();
    await page.selectOption('#card-ratio', '11');
    const preview = page.locator('img[alt="저장될 카드 미리보기"]');
    await preview.waitFor();
    assert.deepEqual(await preview.evaluate(el => [el.naturalWidth, el.naturalHeight]), [1080, 1080]);
    await page.click('[data-p="none"]');
    assert(await page.isDisabled('#dl'));
    await preview.waitFor({state:'hidden'});
    await page.click('[data-p="r5"]');
    await preview.waitFor();
    assert(await page.isEnabled('#dl'));
    await page.selectOption('#card-ratio', '45');
  });
  test('rank.html', async page => {
    await page.locator('#mk').selectOption('ul');
    await page.waitForFunction(()=>document.getElementById('rank-note').textContent.includes('사업연도'));
    await page.locator('#mk').selectOption('kospi');
    await page.waitForFunction(()=>document.getElementById('rank-note').textContent.includes('거래일'));
  });
  for (const [tab, code] of [['index', '005930'], ['us', 'AAPL'], ['unlisted', '00100090']]) {
    test(tab + '.html?code=' + code, async page => {
      await page.locator('#btn-png:enabled').waitFor();
      await page.locator('#ov-input').setInputFiles(path.join(ROOT, 'logo/kr/005930.png'));
      await page.waitForFunction(() => document.querySelector('#overlay-edit').style.display === 'flex');
      const key = 'fincard.ov./' + tab + '.html';
      await page.waitForFunction(k => sessionStorage.getItem(k), key);
      await page.evaluate(() => {
        for (const [id, value] of [['ov-size', 300], ['ov-rot', 17], ['ov-opacity', 60]]) {
          const slider = document.getElementById(id);
          slider.value = value;
          slider.dispatchEvent(new Event('input'));
        }
      });
      await page.reload();
      await page.waitForFunction(() => document.querySelector('#overlay-edit').style.display === 'flex');
      for (const [field, value] of [['size','300'],['rot','17'],['opacity','60']]) {
        assert.equal(await page.inputValue('#ov-' + field), value);
      }
      await page.evaluate(() => document.querySelector('#ov-clear').click());
      await page.waitForFunction(k => !sessionStorage.getItem(k), key);
    });
  }
  test('guru.html', async page => {
    const holdings = await page.inputValue('#f-data');
    assert(holdings.trim());
    await page.fill('#f-data', '');
    assert(await page.isDisabled('#btn-png'));
    await page.fill('#f-data', holdings);
    assert(await page.isEnabled('#btn-png'));
  });
  test('buy.html', async page => {
    await page.waitForSelector('#picked .pk-x');
    assert(await page.isEnabled('#btn-png'));
    await page.evaluate(() => {
      const count = document.querySelectorAll('#picked .pk-x').length;
      for (let i = 1; i < count; i++) {
        document.querySelector('#picked .pk-x').click();
      }
    });
    assert(await page.isDisabled('#btn-png'));
  });
  test('returns.html', async page => {
    // 종목보다 비율을 먼저 골라도 빈 자동 미리보기가 첫 실제 저장을 가로채면 안 된다.
    const alerts = [];
    page.on('dialog', async dialog => { alerts.push(dialog.message()); await dialog.dismiss(); });
    await page.selectOption('#card-ratio', '11');
    assert(await page.isDisabled('#btn-png'));
    await page.fill('#f-symbol', '005930');
    await page.click('#btn-fetch');
    await page.waitForSelector('#preview-list tr');
    const preview = 'img[alt="저장될 카드 미리보기"]';
    await page.waitForFunction(sel => {
      const im = document.querySelector(sel);
      return im && im.complete && im.naturalWidth > 0 && im.naturalWidth === im.naturalHeight;
    }, preview);
    assert.deepEqual(alerts, []);
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#btn-png')]);
    assert.equal(await download.failure(), null);
    assert.match(download.suggestedFilename(), /_3240x3240\.png$/);
    await download.delete();
    await page.evaluate(() => {
      const input = document.getElementById('f-data');
      input.value = '';
      input.dispatchEvent(new Event('input'));
    });
    assert(await page.isDisabled('#btn-png'));
    await page.waitForFunction(sel => !document.querySelector(sel).hasAttribute('src'), preview);
  });
  for (const tab of ['price','moves']) {
    test(tab+'.html?code=005930', async page => {
      const go = code => page.evaluate(k => window.__pc.go(k), code);
      const settled = () => page.waitForFunction(() => window.__pc?.state.item && !window.__pc.state.loading);
      await settled();
      let release;
      const hold = new Promise(resolve => { release = resolve; });
      const apple = '**/data/chart/us/AAPL.json';
      await page.route(apple, async route => { await hold; await route.fallback(); });
      const received = page.waitForResponse(apple);
      await Promise.all([page.waitForRequest(apple), go('AAPL')]);
      try {
        assert(await page.isDisabled('#c-dl'));
        await go('MSFT');
        await settled();
      } finally { release(); }
      await (await received).finished();
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const result = await page.evaluate(() => {
        const s = window.__pc.state;
        return [s.item.code, s.data.d.at(-1)];
      });
      assert.deepEqual(result, ['MSFT', read('data/chart/us/MSFT.json').d.at(-1)]);
      if (tab === 'moves') {
        await page.evaluate(() => {
          const data = window.__pc.state.data;
          data.d = [[20261218, 100], [20261221, 90]];
          data.r = {end: 20261218, '3y': {up: [], dn: [[20261217,-5]]}};
        });
        await page.click('#spans [data-s="3y"]');
        assert.match(await page.innerText('#c-hint'), /2026\.12\.18/);
        assert(await page.isEnabled('#c-dl'));
        await page.evaluate(() => { window.__pc.state.data.r.end = 20261222; });
        await page.click('#spans [data-s="3y"]');
        assert(await page.isDisabled('#c-dl'));
        await page.click('#spans [data-s="1y"]');
      }
      await page.route('**/data/chart/us/COST.json', fail);
      await go('COST');
      await settled();
      if (tab === 'moves') {
        assert(await page.isDisabled('#c-dl'));
        assert(!await page.evaluate(() => window.__pc.state.data));
      } else {
        assert(await page.evaluate(() => window.__pc.state.data?.coarse));
      }
    });
  }
  test('infographic.html?k=divaris&o=bars', async page => {
    await page.setViewportSize({ width:390, height:844 });
    await page.waitForSelector('#c-dl:enabled');
    // 미리보기는 저장용 이미지 생성 장애나 비율 연속 변경에도 원본을 잃지 않는다.
    await page.evaluate(() => {
      HTMLCanvasElement.prototype.toBlob = () => { throw Error('저장용 PNG 호출'); };
      localStorage.removeItem('cardRatio');
      for (const key of ['45','11','169','75','11']) CardRatio.choose(key);
    });
    await page.waitForFunction(() => {
      const img = document.querySelector('img[alt="저장될 카드 미리보기"]');
      return img?.offsetWidth && img.naturalWidth === 1080 && img.naturalHeight === 1080;
    });
    await page.evaluate(() => {
      document.querySelector('#c-dl').renderPreview = () => { throw Error('미리보기 실패'); };
      CardRatio.choose('75');
    });
    assert(await page.isVisible('#card'));
    await page.selectOption('#card-ratio','45');
    assert(await page.isVisible('#card'));
  });
  let failed=0;
  for(const {url, check, fault} of tests){
    const page=await context.newPage();
    page.setDefaultTimeout(15000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    try {
      if(typeof fault==='string') await page.route(fault,fail);
      else if(fault) await fault(page);
      if (url !== 'about:blank') await page.goto('http://site.local/'+url);
      await check(page);
      assert.deepEqual(errors,[]);
      console.log('통과',url,fault||'');
    } catch(e) {
      failed++;
      console.error('실패',url,e.message,errors);
    } finally { await page.close(); }
  }
  console.log('전체',tests.length,'실패',failed);
  if(failed) process.exitCode=1;
}
(async () => {
  const executablePath = process.env.DG_TEST_BROWSER || undefined;
  const browser = await chromium.launch({ executablePath });
  try { await run(browser); } finally { await browser.close(); }
})();
