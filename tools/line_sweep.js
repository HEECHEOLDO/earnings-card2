#!/usr/bin/env node
// 넓게 훑기 — 한 페이지 안에서 종목·카드·선택지를 바꿔 가며 그려 보고 글자 겹침(글끼리 · 그래프 선과 글)을 찾는다.
//   node tools/line_sweep.js price [종목 수=300] [기간=1y,3y,10y]
//   node tools/line_sweep.js infographic [회사별 카드 표본 수=40]
//   node tools/line_sweep.js flow [표본 수=0(전부)]          돈의 흐름 카드
//   node tools/line_sweep.js guru [표본 수=0(전부)] [donut,bar]  포트폴리오
// 결과: 문제 있는 것만 한 줄씩 (주소 · 내용). 끝에 개수.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const { init, analyze, ROOT, T } = require('./site_check.js');

const [, , what = 'price', a1, a2] = process.argv;

function sample(arr, n, seed) {
  if (!n || arr.length <= n) return arr.slice();
  let s = seed || 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const c = arr.slice(); for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; }
  return c.slice(0, n);
}

async function settle(page) {   // 그림이 다 그려질 때까지 (글 수가 두 번 연속 같을 때)
  let prev = -1, same = 0;
  for (let t = 0; t < 40; t++) {
    await page.waitForTimeout(150);
    const n = await page.evaluate(() => (window.__texts || []).length);
    if (n > 0 && n === prev) { if (++same >= 2) return; } else same = 0;
    prev = n;
  }
}

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1200, height: 1500 } });
  if (process.env.RATIO) await ctx.addInitScript('try{localStorage.setItem("cardRatio",' + JSON.stringify(process.env.RATIO) + ')}catch(e){}');   // RATIO=11·75·169 — 카드 비율별 점검
  await ctx.addInitScript(init);
  await ctx.route('http://site.local/**', r => {
    const u = new URL(r.request().url()); const f = path.join(ROOT, decodeURIComponent(u.pathname));
    if (f.startsWith(ROOT) && fs.existsSync(f) && fs.statSync(f).isFile()) r.fulfill({ body: fs.readFileSync(f), contentType: T[path.extname(f)] || 'application/octet-stream' });
    else r.fulfill({ status: 404, body: '' });
  });
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', e => errs.push(String(e.message || e).slice(0, 120)));
  let bad = 0, n = 0;
  const report = (id, res) => {
    n++;
    page.evaluate(() => { const m = window.__valMiss || []; window.__valMiss = []; return m; }).then(m => { if (m.length) { bad++; console.log('✗ ' + id + '  빠진 막대 값: ' + m.join(', ')); } }).catch(() => {});
    for (const c of res) if (c.ov.length || c.blank) { bad++; console.log('✗ ' + id + '  ' + (c.blank ? '비어 있음 ' : '') + c.ov.join(' | ')); }
  };

  if (/^(index|us|unlisted)$/.test(what)) {      // 실적·미국·비상장 — 주소(?code=)로 회사를 바꿔 가며
    if (process.env.STUB_CHART !== '0') await ctx.route('https://cdnjs.cloudflare.com/ajax/libs/Chart.js/**', r => r.fulfill({ contentType: 'application/javascript', body: 'window.Chart=function(){return{destroy:function(){},update:function(){},data:{datasets:[]},options:{}}};window.Chart.register=function(){};window.Chart.defaults={font:{},plugins:{legend:{},tooltip:{}},scale:{grid:{},ticks:{}}};' }));
    const idx = JSON.parse(fs.readFileSync(path.join(ROOT, what === 'index' ? 'data/index.json' : 'data/' + what + '/index.json'), 'utf8'));
    let codes = (idx.companies || []).filter(c => what !== 'index' || (/코스피|코스닥/.test(c.market || '') && !/스팩(?:제?\d+호)?$|기업인수목적/.test(c.name || ''))).map(c => c.code);
    codes = sample(codes, +a1 || 150, 3);
    if (process.env.SKIP) codes = codes.slice(+process.env.SKIP, process.env.TAKE ? +process.env.SKIP + +process.env.TAKE : undefined);      // 중간에 끊긴 전수 점검을 이어서 (TAKE 곳씩)
    for (const c of codes) {
      await page.goto('http://site.local/' + what + '.html?code=' + c, { waitUntil: 'load' }).catch(() => {});
      await page.waitForTimeout(2500);
      await settle(page);
      report(what + '?code=' + c, await page.evaluate(analyze).catch(() => []));
      if (process.env.PER) {        // 기간별로도 — 연간·분기 × 시작 구간 몇 가지 (구간 수가 바뀌면 값 글자 자리도 바뀐다)
        if (process.env.LINEOFF) await page.evaluate(() => { const c = document.getElementById('chk-line'); if (c && c.checked) { c.checked = false; c.dispatchEvent(new Event('change')); } });
        for (const per of (process.env.PERS || 'annual,quarterly').split(',')) {
          const ok = await page.evaluate(per => { const b = document.querySelector('button[data-period=' + per + ']'); if (!b) return false; b.click(); return true; }, per);
          if (!ok) continue;
          await page.waitForTimeout(700);
          const nopt = await page.evaluate(() => { const s = document.getElementById('range-from'); return s ? s.options.length : 0; });
          const picks = process.env.ONE ? [] : [...new Set([0, nopt - 10, nopt - 7, nopt - 6, nopt - 3].filter(i => i >= 0 && i < nopt))];   // ONE=1: 기간마다 기본 구간 한 장만
          if (process.env.ONE) { await settle(page); report(what + '?code=' + c + '&p=' + per, await page.evaluate(analyze).catch(() => [])); }
          for (const i of picks) {
            await page.evaluate(() => { (window.__texts || []).length = 0; (window.__segs || []).length = 0; (window.__fills || []).length = 0; });
            await page.evaluate(i => { const s = document.getElementById('range-from'); if (!s) return; s.selectedIndex = i; s.dispatchEvent(new Event('change')); }, i);
            await settle(page);
            report(what + '?code=' + c + '&p=' + per + '&from=' + i, await page.evaluate(analyze).catch(() => []));
          }
        }
      }
      if (n % 50 === 0) console.log('… ' + n + '장');
    }
  } else if (what === 'guru') {                   // 포트폴리오 — 모든 투자자·기업·정치인을 도넛·막대로
    await page.goto('http://site.local/guru.html', { waitUntil: 'load' }); await page.waitForTimeout(4000);
    const keys = await page.$$eval('#f-fund option', os => os.map(o => o.value).filter(v => v && v !== 'custom'));
    for (const top of (process.env.TOPS || '').split(',')) {      // 표시 종목 수 (TOPS=5,8,10) — 비우면 기본값
     if (top) await page.evaluate(t => { const r = document.getElementById('f-top'); r.value = t; r.dispatchEvent(new Event('input')); r.dispatchEvent(new Event('change')); }, top);
     for (const ct of (a2 || 'donut,bar').split(',')) {
      for (const k of sample(keys, +a1 || 0, 9)) {
        await page.evaluate(() => { (window.__texts || []).length = 0; (window.__segs || []).length = 0; (window.__fills || []).length = 0; window.__donutDbg = null; });
        await page.evaluate(([k, ct]) => { const s = document.getElementById('f-fund'); s.value = k; s.dispatchEvent(new Event('change'));
          const b = document.querySelector('button[data-ct=' + ct + ']'); if (b) b.click(); }, [k, ct]);
        await settle(page);
        const miss = await page.evaluate(() => (window.__donutDbg && window.__donutDbg.miss) || []);
        if (ct === 'donut' && miss.length) { bad++; console.log('✗ guru?f=' + k + (top ? '&top=' + top : '') + '  빠진 이름표: ' + miss.join(', ')); }
        report('guru?f=' + k + '&ct=' + ct + (top ? '&top=' + top : ''), await page.evaluate(analyze));
        if (n % 100 === 0) console.log('… ' + n + '장');
      }
     }
    }
  } else if (what === 'price') {
    await page.goto('http://site.local/price.html', { waitUntil: 'load' }); await page.waitForTimeout(5000);
    const codes = await page.evaluate(() => window.__pc.list().map(x => x.code));
    const pick = sample(codes, +a1 || 300, 11);
    for (const sp of (a2 || '1y,3y,10y').split(',')) {
      await page.evaluate(s => { const x = document.querySelector('#spans .preset[data-s="' + s + '"]'); if (x) x.click(); }, sp);
      await page.waitForTimeout(800);
      for (const c of pick) {
        await page.evaluate(() => { (window.__texts || []).length = 0; (window.__segs || []).length = 0; (window.__fills || []).length = 0; });
        const ok = await page.evaluate(c => window.__pc.go(c), c);
        if (!ok) continue;
        await settle(page);
        report('price?code=' + c + '&span=' + sp, await page.evaluate(analyze));
        if (n % 50 === 0) console.log('… ' + n + '장');
      }
    }
  } else {
    await page.goto('http://site.local/' + what + '.html', { waitUntil: 'load' }); await page.waitForTimeout(6000);
    const ids = await page.evaluate(() => window.__ig.ids());
    for (const [k, opts] of ids) {
      if (what === 'infographic' && k === 'sankey') continue;
      if (process.env.ONLYK && !process.env.ONLYK.split(',').includes(k)) continue;   // 고른 카드만
      if (what === 'flow' && k !== 'sankey') continue;
      let list = opts ? (opts.length > 60 ? sample(opts, +a1 || 40, 5) : opts) : [null];
      if (process.env.OPTS && what === 'flow') list = fs.readFileSync(process.env.OPTS, 'utf8').split(/\s+/).filter(Boolean);   // 고른 회사만 (예: 적자 카드)
      for (const o of list) {
        await page.evaluate(() => { (window.__texts || []).length = 0; (window.__segs || []).length = 0; (window.__fills || []).length = 0; });
        await page.evaluate(([k, o, cum]) => { if (cum) window.__flowCum = true; window.__ig.go(k, o); }, [k, o, !!process.env.CUM]);
        await settle(page);
        const lift = await page.evaluate(() => { const l = window.__flowLift || []; window.__flowLift = []; return l; });
        if (lift.length) console.log('△ ' + what + '?k=' + k + '&o=' + o + '  막대에서 멀리 올라간 이름표: ' + [...new Set(lift)].join(', '));
        if (process.env.RATIO && process.env.RATIO !== '45') {   // 비율별 점검: 저장 단추가 그리는 큰 캔버스를 화면에 붙여서 그것을 본다 (미리보기는 늘 4:5)
          await page.evaluate(() => {
            (window.__texts || []).length = 0; (window.__segs || []).length = 0; (window.__fills || []).length = 0;
            document.querySelectorAll('canvas.__ratio').forEach(x => x.remove());
            const ce = document.createElement.bind(document);
            document.createElement = function (t) { const e = ce(t); if (String(t).toLowerCase() === 'canvas') { e.className = '__ratio'; e.style.cssText = 'position:absolute;left:0;top:0;width:200px'; document.body.appendChild(e); } return e; };
            const AC = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () {};   // 실제로 받지는 않는다
            try { document.getElementById('c-dl').click(); } finally { document.createElement = ce; setTimeout(() => { HTMLAnchorElement.prototype.click = AC; }, 3000); }
          });
          await page.waitForTimeout(700);
          await page.evaluate(() => { const L = [...document.querySelectorAll('canvas.__ratio')]; L.slice(0, -1).forEach(x => x.remove()); });   // 다시 그린 경우 마지막 것만 본다
        }
        report(what + '?k=' + k + (o != null ? '&o=' + encodeURIComponent(o) : '') + (process.env.RATIO ? ' [' + process.env.RATIO + ']' : ''), await page.evaluate(analyze));
      }
    }
  }
  if (errs.length) console.log('스크립트 오류: ' + [...new Set(errs)].slice(0, 5).join(' / '));
  console.log(`== ${what}: ${n}장 · 문제 ${bad}`);
  await b.close();
})();
