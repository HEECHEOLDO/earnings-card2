#!/usr/bin/env node
// 로컬 자료만 사용. OUT=저장폴더 EXPORT=1 이면 실제 MP4/GIF까지 저장한다.
'use strict';
const { chromium } = require('playwright');
const { ROOT, T } = require('./site_check');
const fs = require('fs'), path = require('path'), assert = require('assert/strict');
const out = process.env.OUT;
if (out) fs.mkdirSync(out, { recursive:true });
const cases = process.argv.slice(2);
if (!cases.length) cases.push('guru','index','us','unlisted','flow','price','moves','buy','returns','rank','mcap','vs','screen','holders','infographic','infographic?k=finance&o=001','infographic?k=calendar','infographic?k=divking','price:five');
const ratios = (process.env.RATIOS || '45,11,75,169').split(',');
const origin = 'https://site.local/';
async function test(browser, title) {
  const [id,query] = title.split('?'), [tab,mode] = id.split(':');
  const page = await browser.newPage({ viewport:{width:390,height:844}, reducedMotion:'reduce', hasTouch:true,
    ...(process.env.MOBILE ? {isMobile:true, userAgent:'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/132.0 Mobile Safari/537.36'} : {}) });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(14000);
  await page.route('**/*', r => {
    const url = r.request().url();
    if (!url.startsWith(origin)) return r.abort();
    const f = path.resolve(ROOT, '.' + decodeURIComponent(new URL(url).pathname));
    if (f.startsWith(ROOT + path.sep) && fs.existsSync(f) && fs.statSync(f).isFile())
      return r.fulfill({body:fs.readFileSync(f),contentType:T[path.extname(f)] || 'application/octet-stream'});
    return r.fulfill({status:404,body:''});
  });
  const modal = page.locator('#motion-player');
  const q = s => modal.locator(s);
  try {
    await page.goto(origin + tab + '.html' + (query ? '?' + query : ''), {timeout:45000});
    await page.evaluate(() => document.fonts.ready);
    if (tab === 'returns') {
      await page.waitForFunction(() => /[0-9]종목/.test(document.querySelector('#src-note').textContent));
      await page.fill('#f-symbol','005930'); await page.click('#btn-fetch'); await page.waitForSelector('#preview-list tr');
    }
    if (mode === 'five') { await page.click('#five-indices'); await page.waitForSelector('#chart-choice:not([hidden])'); }
    await page.waitForTimeout(1150);
    await page.waitForFunction(() => window.cardMotionSource && !document.getElementById('motion-open').disabled && window.cardMotionSource());
    for (const key of ratios) {
      const width = {45:390,11:320,75:768,169:1200}[key];
      await page.setViewportSize({width,height:844});
      await page.evaluate(k => CardRatio.choose(k), key);
      const options = mode === 'five' ? ['line','bar'] : tab === 'guru' ? ['sweep','leaders'] : [''];
      for (const opt of options) {
        if (mode === 'five') await page.click('[data-chart="'+opt+'"]');
        await page.click('#motion-open');
        await modal.waitFor();
        await page.waitForFunction(() => !document.querySelector('#motion-player [data-play]').disabled || !document.querySelector('.mv-msg').textContent.includes('준비하고'));
        assert.equal(await q('.mv-msg').innerText(), '');
        if (opt === 'leaders') await q('[data-effect]').selectOption(opt);
        const name = title.replace(/[^a-zA-Z0-9]/g,'-') + '-' + key + opt;
        const frames = await modal.evaluate((m,k) => {
          const c=m.querySelector('canvas'),g=c.getContext('2d'),s=m.querySelector('input');
          const sizes=CardRatio.sizes[k];
          if(c.width!==sizes[0] || c.height!==sizes[1] || m.scrollWidth>m.clientWidth+1) throw Error('비율 또는 너비 오류');
          const stamp = v => {
            s.value=v; s.dispatchEvent(new Event('input'));
            const d=g.getImageData(0,0,c.width,c.height).data;
            let hash=0, min=255, max=0;
            for(let i=0;i<d.length;i+=4*151) {
              min=Math.min(min,d[i]); max=Math.max(max,d[i]); hash=(Math.imul(hash,31)+d[i])|0;
            }
            if(max-min<35)throw Error('빈 화면 '+v);
            return hash;
          };
          return [0,310,680,800,1000].map(stamp);
        },key);
        assert.notEqual(frames[0],frames[1],name+' 움직임 누락');
        assert.notEqual(frames[1],frames[2],name+' 진행 누락');
        assert.equal(frames[3],frames[4],name+' 끝 정지');
        if (out) {
          await q('input').evaluate(s=>{s.value=380;s.dispatchEvent(new Event('input'));});
          await modal.screenshot({path:path.join(out,name+'.png')});
        }
        await q('[data-time]').selectOption('30');
        await q('[data-end]').click();
        assert.equal(await q('input').inputValue(),'1000');
        await q('[data-time]').selectOption('3');
        await q('[data-play]').click(); await page.waitForTimeout(180); await q('[data-play]').click();
        const p=+(await q('input').inputValue()); assert(p>0 && p<1000,'재생 오류 '+p);
        if (process.env.EXPORT && out) {
          for(const ext of ['mp4','gif']) {
            await q('[data-format]').selectOption(ext);
            const down=page.waitForEvent('download',{timeout:90000});
            await q('[data-save]').click();
            const file=await down;
            assert(file.suggestedFilename().endsWith('.'+ext));
            await file.saveAs(path.join(out,name+'.'+ext));
          }
        }
        await q('[data-close]').click(); await modal.waitFor({state:'hidden'});
        assert.deepEqual(errors,[]);
        console.log('OK',name);
      }
    }
  } catch(e) {
    console.error('FAIL',title,e.message.slice(0,270),errors.slice(0,2),await q('.mv-msg').textContent({timeout:300}).catch(()=>'-'));
    process.exitCode=1;
  } finally { await page.close(); }
}
(async()=>{
  const b=await chromium.launch();
  try { for(const title of cases) await test(b,title); } finally { await b.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
