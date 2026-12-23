#!/usr/bin/env node
// 사이트 점검 (2026-11) — 탭마다 카드를 실제로 그려서 확인한다. 브라우저 서버 없이 Playwright 가로채기로 저장소 파일을 바로 보여 준다.
//   node tools/site_check.js                 전체 탭
//   node tools/site_check.js flow buy        고른 탭만 ( 'flow?code=005930' 처럼 주소 뒤도 된다 )
//   SHOT=dir node tools/site_check.js        카드 그림도 저장
// 확인하는 것
//   1) 자바스크립트 오류 · 못 받은 파일(404)
//   2) 카드가 비었는지 (그림 칸이 거의 한 색)
//   3) 카드 글자끼리 겹침 (fillText 자리를 모아 네모끼리 겹치는지)
//   4) 한국어 카드에 영어 낱말이 섞였는지 (회사·제품 이름일 수 있어 '주의'로만)
//   5) 카드에 적힌 가장 늦은 날짜 (yyyy.mm.dd / mm/dd) — 오래됐으면 '주의'
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const T = { '.html': 'text/html', '.js': 'application/javascript', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.css': 'text/css', '.woff2': 'font/woff2', '.txt': 'text/plain' };
const registry = require('../config/tabs.json');
const ALL = [...registry.tabs, ...registry.utility.filter(t => t.card)].map(t => t.id);
const SHOT = process.env.SHOT;
// 알고 있는 빈 파일 — 받기 전이라 없는 게 정상 (사이트는 없으면 그 카드를 숨긴다)
//   경제 지표: data/econ/index.json 에 ok:false 로 적힌 것 (키·활용신청 없음 등 — 이유가 index 에 있다)
let ECON_OFF = new Set();
try { const it = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/econ/index.json'), 'utf8')).items || {}; ECON_OFF = new Set(Object.keys(it).filter(k => it[k] && it[k].ok === false)); } catch (e) { /* 없으면 넘긴다 */ }
const KNOWN_404 = { test: f => { const m = f.match(/^data\/econ\/(\w+)\.json$/); return !!(m && (ECON_OFF.has(m[1]) || m[1] === 'kr_base' || m[1] === 'kr_cpi_e')); } };
const ENG_OK = /^(AI|IT|PER|PBR|ROE|EPS|ETF|KOSPI|KOSDAQ|S&P|NASDAQ|USD|KRW|YoY|QoQ|vs|LG|SK|KT|GS|CJ|LS|HD|KB|NH|DB|HL|OCI|HMM|POSCO|NAVER|BNK|DGB|JB|F&F|DL|SPC|BGF|KCC|SBS|MBC|KBS|TV|PC|IP|B2B|B2C|R&D|ESG|M|B|K|Q[1-4]|[1-4]Q|H[12])$/;

function init() {   // 페이지 스크립트보다 먼저: fillText 자리 모으기
  const L = (window.__texts = []);
  const SG = (window.__segs = []);   // 굵은 선(그래프 선) 조각 — 글자를 가로지르는지 본다
  const FB = (window.__fills = []);  // 칠한 상자 — 글자 뒤에 바탕을 깔았는지 (선 위에 바탕+글자면 겹침 아님)
  window.__seq = 0;
  {
    const P0 = CanvasRenderingContext2D.prototype, cur = new WeakMap();
    const dev = (g, x, y) => { const t = g.getTransform(); return [t.a * x + t.c * y + t.e, t.b * x + t.d * y + t.f]; };
    const bp = P0.beginPath, mt = P0.moveTo, lt = P0.lineTo, st = P0.stroke, qc = P0.quadraticCurveTo, bc = P0.bezierCurveTo;
    P0.beginPath = function () { cur.set(this, { segs: [], last: null, pts: [] }); return bp.apply(this, arguments); };
    const at = P0.arcTo, fl = P0.fill, fr = P0.fillRect, cl = P0.clip, sv = P0.save, rs = P0.restore;
    const clipS = new WeakMap();   // 잘라 그리기(clip) 상자 — 빗금처럼 막대 안으로 잘린 선은 그 상자 안에서만 본다
    P0.save = function () { const st = clipS.get(this) || []; st.push(this.__clip || null); clipS.set(this, st); return sv.apply(this, arguments); };
    P0.restore = function () { const st = clipS.get(this) || []; this.__clip = st.length ? st.pop() : null; return rs.apply(this, arguments); };
    P0.clip = function () { try { const c = cur.get(this); if (c) { const P = c.pts.concat(c.segs.flatMap(q => [[q[0], q[1]], [q[2], q[3]]])); if (P.length) { const xs = P.map(p => p[0]), ys = P.map(p => p[1]); this.__clip = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; } } } catch (e) { /* 넘긴다 */ } return cl.apply(this, arguments); };
    const rc = P0.rect;
    P0.rect = function (x, y, w, h) { const c = cur.get(this); if (c) { const a = dev(this, x, y), b = dev(this, x + w, y + h); c.pts.push(a, b); } return rc.apply(this, arguments); };
    P0.arcTo = function (a, b, c2, d) { const c = cur.get(this); if (c) { c.pts.push(dev(this, a, b), dev(this, c2, d)); } return at.apply(this, arguments); };
    P0.fill = function () {
      try { const c = cur.get(this); if (c) { const P = c.pts.concat(c.segs.flatMap(q => [[q[0], q[1]], [q[2], q[3]]])); if (c.last) P.push(c.last); if (P.length) { const xs = P.map(p => p[0]), ys = P.map(p => p[1]); FB.push({ c: this.canvas, b: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], q: ++window.__seq }); } } } catch (e) { /* 넘긴다 */ }
      return fl.apply(this, arguments);
    };
    P0.fillRect = function (x, y, w, h) {
      try { const a = dev(this, x, y), b = dev(this, x + w, y + h); FB.push({ c: this.canvas, b: [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])], q: ++window.__seq }); } catch (e) { /* 넘긴다 */ }
      return fr.apply(this, arguments);
    };
    P0.moveTo = function (x, y) { const c = cur.get(this); if (c) { c.last = dev(this, x, y); c.pts.push(c.last); } return mt.apply(this, arguments); };
    const to = function (g, x, y) { const c = cur.get(g); if (!c) return; const p = dev(g, x, y); if (c.last) c.segs.push([c.last[0], c.last[1], p[0], p[1]]); c.last = p; };
    P0.lineTo = function (x, y) { to(this, x, y); return lt.apply(this, arguments); };
    P0.quadraticCurveTo = function (a, b, x, y) { to(this, x, y); return qc.apply(this, arguments); };
    P0.bezierCurveTo = function (a, b, c2, d, x, y) { to(this, x, y); return bc.apply(this, arguments); };
    P0.stroke = function () {
      try {
        const c = cur.get(this), t = this.getTransform(), lw = this.lineWidth * Math.hypot(t.a, t.b);
        // 고해상도 저장에서 두께 1.5인 격자선을 굵은 데이터 선으로 오인하지 않도록 원래 좌표 단위로 선별한다.
        if (c && c.segs.length && this.lineWidth >= 3 && !(this.getLineDash() || []).length && this.globalAlpha > 0.3)
          { const q = ++window.__seq, clip = this.__clip || null; for (const s of c.segs) SG.push({ c: this.canvas, s, lw, q, clip }); }
      } catch (e) { /* 넘긴다 */ }
      return st.apply(this, arguments);
    };
  }
  // card-ratio.js는 레이아웃을 계산할 때 글자 크기를 보정한다. 실제 그리기 직전에는 이미 보정된 폰트다.
  const P = CanvasRenderingContext2D.prototype, f0 = P.fillText, measure = P.measureText;
  for (const k of ['clearRect', 'fillRect']) {   // 캔버스 전체를 지우면(다시 그리기) 그 캔버스 글 목록도 비운다
    const o = P[k];
    P[k] = function (x, y, w, h) {
      try { const t = this.getTransform(); if (x <= 1 && y <= 1 && w * t.a >= this.canvas.width * 0.95 && h * t.d >= this.canvas.height * 0.95) { const c = this.canvas; for (let i = L.length - 1; i >= 0; i--) if (L[i].c === c) L.splice(i, 1); const S = window.__segs || []; for (let i = S.length - 1; i >= 0; i--) if (S[i].c === c) S.splice(i, 1); } } catch (e) { /* 넘긴다 */ }
      return o.apply(this, arguments);
    };
  }
  P.fillText = function (s, x, y, mw) {
    try {
      const t = this.getTransform(), m = measure.call(this, String(s));
      let w = m.width; if (mw && w > mw) w = mw;
      const a = this.textAlign, b = this.textBaseline;
      const asc = m.actualBoundingBoxAscent || 0, dsc = m.actualBoundingBoxDescent || 0;
      let x0 = a === 'center' ? x - w / 2 : (a === 'right' || a === 'end') ? x - w : x;
      const sx = Math.hypot(t.a, t.b), sy = Math.hypot(t.c, t.d), rot = Math.abs(t.b) > 1e-6 || Math.abs(t.c) > 1e-6;
      L.push({ q: ++window.__seq, c: this.canvas, s: String(s), x: t.e + x0 * sx, y: t.f + (y - asc) * sy, w: w * sx, h: (asc + dsc) * sy, rot, al: this.globalAlpha });
    } catch (e) { /* 측정 실패는 넘긴다 */ }
    return f0.apply(this, arguments);
  };
}

function analyze() {   // 페이지 안에서: 보이는 카드마다 비었는지·글자 겹침·선 겹침·영어·날짜

    const out = [];
    const cards = [...document.querySelectorAll('canvas')].filter(c => c.width >= 300 && c.height >= 300 && c.offsetParent);
    // 비율 변경 시 화면의 원래 캔버스가 숨겨진다. 실제로 보이는 저장용 PNG와 그 크기로 글자를 그린 캔버스를 검사한다.
    const preview = document.querySelector('img[alt="저장될 카드 미리보기"]');
    if (!cards.length && preview?.offsetParent && preview.complete && preview.naturalWidth > 0) {
      const trace = (window.__texts || []).findLast(t => t.c.width === preview.naturalWidth && t.c.height === preview.naturalHeight);
      if (trace) cards.push(trace.c);
    }
    for (const c of cards) {
      let blank = null;
      try {   // 비었는지: 64칸 표본에서 서로 다른 색 수
        const g = c.getContext('2d'), seen = new Set();
        for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const d = g.getImageData((i + .5) * c.width / 8 | 0, (j + .5) * c.height / 8 | 0, 1, 1).data; seen.add(d.join(',')); }
        blank = seen.size <= 2;
        // 단색 바탕의 선 차트나 표는 8×8 표본이 모두 빈 여백에 떨어질 수 있다.
        // 의심될 때만 제목·바닥글을 제외한 본문을 다시 읽고 실제 대비가 있는 여러 줄을 찾는다.
        if (blank) {
          let hits = 0;
          for (let i = 0; i < 48 && hits < 3; i++) {
            const y = Math.floor(c.height * (0.26 + (i + 0.5) * 0.55 / 48));
            const row = g.getImageData(0, y, c.width, 1).data;
            let pixels = 0;
            for (let j = 4; j < row.length; j += 4) {
              const contrast = Math.max(...[0, 1, 2, 3].map(k => Math.abs(row[j+k] - row[k])));
              if (contrast >= 48 && ++pixels >= 4) { hits++; break; }
            }
          }
          blank = hits < 3;
        }
      } catch (e) { /* 다른 출처 그림 */ }
      const T = (window.__texts || []).filter(t => t.c === c && t.s.trim() && t.al > 0.05 && !t.rot);
      // 같은 자리에 두 번 그린 글(그림자·테두리)은 하나로
      const key = new Map(); for (const t of T) key.set([t.s, Math.round(t.x), Math.round(t.y)].join('|'), t);
      const U = [...key.values()].slice(-600);
      const ov = [];
      for (let i = 0; i < U.length; i++) for (let j = i + 1; j < U.length; j++) {
        const a = U[i], b = U[j];
        const ix = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), iy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
        if (ix > 4 && iy > 4 && ix * iy > 0.08 * Math.min(a.w * a.h, b.w * b.h)) ov.push(a.s.slice(0, 20) + ' ⟷ ' + b.s.slice(0, 20));   // 조금만 걸쳐도 잡는다
      }
      // 제목과 가로 영역을 공유할 때만 침범으로 본다. 오른쪽 기간·수익률은 같은 높이에 놓일 수 있다.
      const titles = U.filter(t => t.h >= 50 && t.y < c.height * 0.2 && t.x < c.width * 0.4);
      for (const t of U) {
        if (t.h < 30 && t.y + t.h > c.height * 0.08 &&
            titles.some(a => t.x < a.x + a.w && t.x + t.w > a.x && t.y < a.y + a.h + 2 && t.y + t.h > a.y - 2)) {
          ov.push('제목 ⟷ ' + t.s.slice(0, 20));
        }
      }
      // 그래프 선이 글자를 가로지르는지 (선 굵기 절반만큼 넓혀서)
      const segHit = (s, b, m) => {
        const L2 = b.x - m, R2 = b.x + b.w + m, T2 = b.y - m, B2 = b.y + b.h + m, [x1, y1, x2, y2] = s;
        if (Math.max(x1, x2) < L2 || Math.min(x1, x2) > R2 || Math.max(y1, y2) < T2 || Math.min(y1, y2) > B2) return false;
        let a0 = 0, a1 = 1; const dx = x2 - x1, dy = y2 - y1, P = [-dx, dx, -dy, dy], Q = [x1 - L2, R2 - x1, y1 - T2, B2 - y1];
        for (let k = 0; k < 4; k++) { if (P[k] === 0) { if (Q[k] < 0) return false; continue; } const tt = Q[k] / P[k]; if (P[k] < 0) { if (tt > a1) return false; if (tt > a0) a0 = tt; } else { if (tt < a0) return false; if (tt < a1) a1 = tt; } }
        return true;
      };
      const SG = (window.__segs || []).filter(q => q.c === c);
      for (const t of U) {
        if (t.w < 6 || t.h < 6) continue;
        const b = { x: t.x + 1, y: t.y + 1, w: t.w - 2, h: t.h - 2 };
        const FBc = (window.__fills || []).filter(f => f.c === c);
        const covered = (q) => FBc.some(f => f.q > q.q && f.q < t.q && f.b[0] <= b.x + 1 && f.b[1] <= b.y + 1 && f.b[2] >= b.x + b.w - 1 && f.b[3] >= b.y + b.h - 1 && (f.b[2] - f.b[0]) * (f.b[3] - f.b[1]) < b.w * b.h * 12);   // 선 다음·글자 전에 글자 크기쯤의 바탕
        const inClip = (q) => !q.clip || segHit(q.s, { x: Math.max(b.x, q.clip[0]), y: Math.max(b.y, q.clip[1]), w: Math.min(b.x + b.w, q.clip[2]) - Math.max(b.x, q.clip[0]), h: Math.min(b.y + b.h, q.clip[3]) - Math.max(b.y, q.clip[1]) }, q.lw / 2) && b.x < q.clip[2] && b.x + b.w > q.clip[0] && b.y < q.clip[3] && b.y + b.h > q.clip[1];
        const hit = SG.find(q => segHit(q.s, b, q.lw / 2) && !covered(q) && inClip(q));
        if (hit) ov.push('선 ⟷ ' + t.s.slice(0, 20));
      }
      const words = U.map(t => t.s).join(' ');
      const eng = [...new Set((words.match(/[A-Za-z][A-Za-z&.'-]{3,}/g) || []))];
      // 순위 숫자를 앞의 연월에 붙이지 않는다. '2026년'과 '7월 28일'처럼 단위가 있는 분리 표기는 허용한다.
      const labels = U.map(t => t.s).join('\n');
      const ds = [];
      for (const m of labels.matchAll(/(?<!\d)(?:20|['’])(\d{2})(?:[./-] *|년\s*| +)(\d{1,2})(?:[./-] *|월\s*| +)(\d{1,2})(?!\d)/g)) {
        const y = 2000 + Number(m[1]), month = Number(m[2]), day = Number(m[3]);
        const date = new Date(Date.UTC(y, month - 1, day));
        if (date.getUTCMonth() === month - 1 && date.getUTCDate() === day) ds.push(date.toISOString().slice(0, 10).replace(/-/g, ''));
      }
      for (const t of U) {   // 이상한 값 글자: '-0억'·'0억'·NaN·undefined (안랩 '영업비용 -0억', 2026-12)
        const z = t.s.replace(/\s+/g, '');
        if (/^[-−+]?0(\.0+)?(억|조|만|원|%|억원|조원|만원)?$/.test(z) && /^[-−+]/.test(z) || /NaN|undefined|Infinity|null/.test(z)) ov.push('값 이상: ' + t.s.slice(0, 20));
      }
      out.push({ id: c.id || (c.isConnected ? '(이름 없음)' : 'PNG'), w: c.width, h: c.height, blank, n: U.length, ov: [...new Set(ov)].slice(0, 8), eng: eng.slice(0, 12), last: ds.sort().pop() || null });
    }
    (window.__texts || []).length = 0; (window.__segs || []).length = 0; (window.__fills || []).length = 0;   // 같은 배열을 비운다 (갈아 끼우면 가로채기가 옛 배열에 쓴다)
    return out;
}

async function check(page, tab) {
  const errs = [], miss = [], ext = [];
  page.removeAllListeners('pageerror'); page.removeAllListeners('response');
  page.on('pageerror', e => errs.push(String(e.message || e).slice(0, 140)));
  page.removeAllListeners('requestfailed');
  page.on('requestfailed', q => { if (!q.url().startsWith('http://site.local')) ext.push(new URL(q.url()).host); });
  page.on('response', r => { if (r.status() === 404 && r.url().startsWith('http://site.local')) miss.push(r.url().replace('http://site.local/', '')); });
  const url = 'http://site.local/' + (tab.includes('.') || tab.includes('?') ? tab.replace(/^([^?]+)(\?|$)/, (m, a, q) => (a.endsWith('.html') ? a : a + '.html') + q) : tab + '.html');
  await page.goto(url, { waitUntil: 'load', timeout: 60000 });
  await page.waitForTimeout(+process.env.WAIT || 6000);
  // 수익률은 처음에 빈 편집기다. 저장 비율 검사 전에 실제 종목을 불러온다.
  if (process.env.RATIO && /^returns(?:\.html)?$/.test(tab)) {
    await page.waitForFunction(() => /[0-9]종목/.test(document.querySelector('#src-note').textContent));
    await page.fill('#f-symbol', '005930');
    // 종목 선택 전 안내 문구와 실제 결과가 겹친 것으로 집계되지 않게 한다.
    await page.evaluate(() => { window.__texts.length = window.__segs.length = window.__fills.length = 0; });
    await page.click('#btn-fetch');
    await page.waitForSelector('#preview-list tr');
  }
  if (process.env.RATIO && process.env.RATIO !== '45') {
    await page.waitForFunction(() => {
      const image = document.querySelector('img[alt="저장될 카드 미리보기"]');
      return image && image.offsetParent && image.complete && image.naturalWidth;
    }, null, { timeout: 15000 });
  }
  const r = await page.evaluate(analyze);
  if (process.env.RATIO) {
    const ratio = {45: 4 / 5, 11: 1, 75: 7 / 5, 169: 16 / 9}[process.env.RATIO];
    if (!ratio || r.some(c => Math.abs(c.w - c.h * ratio) > 1)) errs.push('저장 비율 불일치');
  }
  if (SHOT) {
    fs.mkdirSync(SHOT, { recursive: true });
    const el = await page.$('img[alt="저장될 카드 미리보기"]:visible, canvas#card:visible, canvas#card-canvas:visible, canvas#cv:visible');
    if (el) await el.screenshot({ path: path.join(SHOT, tab.replace(/[^\w.-]+/g, '_') + '.png') }).catch(() => {});
  }
  return { tab, errs, miss: [...new Set(miss)].filter(f => !KNOWN_404.test(f.split('?')[0])), ext: [...new Set(ext)], cards: r };
}

module.exports = { init, analyze, ROOT, T };
if (require.main === module) (async () => {
  const tabs = process.argv.slice(2).length ? process.argv.slice(2) : ALL;
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1200, height: 1500 } });
  if (process.env.RATIO) await ctx.addInitScript('try{localStorage.setItem("cardRatio",' + JSON.stringify(process.env.RATIO) + ')}catch(e){}');   // RATIO=11·75·169 — 카드 비율별 점검
  await ctx.addInitScript(init);
  // 샌드박스에서 Chart.js 를 못 받으면 빈 껍데기로 대신한다 (카드 캔버스는 사이트가 직접 그려서 점검에 지장 없다)
  if (process.env.STUB_CHART !== '0') await ctx.route('https://cdnjs.cloudflare.com/ajax/libs/Chart.js/**', r => r.fulfill({ contentType: 'application/javascript', body: 'window.Chart=function(){return{destroy:function(){},update:function(){},data:{datasets:[]},options:{}}};window.Chart.register=function(){};window.Chart.defaults={font:{},plugins:{legend:{},tooltip:{}},scale:{grid:{},ticks:{}}};' }));
  await ctx.route('http://site.local/**', r => {
    const u = new URL(r.request().url()); const f = path.join(ROOT, decodeURIComponent(u.pathname));
    if (f.startsWith(ROOT) && fs.existsSync(f) && fs.statSync(f).isFile()) r.fulfill({ body: fs.readFileSync(f), contentType: T[path.extname(f)] || 'application/octet-stream' });
    else r.fulfill({ status: 404, body: '' });
  });
  const page = await ctx.newPage();
  let bad = 0, warn = 0, skipped = 0;
  const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10).replace(/-/g, '');
  for (const tab of tabs) {
    let res;
    try { res = await check(page, tab); } catch (e) { console.log('✗', tab, '열기 실패', String(e.message).slice(0, 100)); bad++; continue; }
    const lines = [];
    if (res.ext.length && res.errs.some(e => /is not defined/.test(e))) {   // 바깥 라이브러리(차트 등)를 못 받은 환경 — 사이트 문제가 아니다
      skipped++; console.log('… ' + tab + '  바깥 라이브러리를 못 받아 확인 못 함 (' + res.ext.join(', ') + ')'); continue;
    }
    if (res.errs.length) { lines.push('  ✗ 스크립트 오류: ' + res.errs.slice(0, 3).join(' / ')); bad++; }
    if (res.miss.length) { lines.push('  ✗ 못 받은 파일: ' + res.miss.slice(0, 5).join(', ')); bad++; }
    if (!res.cards.length) { lines.push('  ✗ 보이는 카드 그림 없음'); bad++; }
    for (const c of res.cards) {
      if (c.blank) { lines.push(`  ✗ ${c.id} 비어 있음`); bad++; }
      if (c.ov.length) { lines.push(`  ✗ ${c.id} 글자 겹침 ${c.ov.length}곳: ` + c.ov.join(' | ')); bad++; }
      const eng = c.eng.filter(w => !ENG_OK.test(w));
      if (eng.length) { lines.push(`  △ ${c.id} 영어 낱말: ` + eng.join(', ')); warn++; }
      if (c.last) {
        const age = (Date.parse(today.replace(/(\d{4})(\d\d)(\d\d)/, '$1-$2-$3')) - Date.parse(c.last.replace(/(\d{4})(\d\d)(\d\d)/, '$1-$2-$3'))) / 864e5;
        if (age > 5 && age < 400) { lines.push(`  △ ${c.id} 가장 늦은 날짜 ${c.last} (${Math.round(age)}일 전)`); warn++; }
      }
    }
    console.log((lines.some(l => l.includes('✗')) ? '✗ ' : lines.length ? '△ ' : '✓ ') + tab + '  (카드 ' + res.cards.map(c => `${c.id} ${c.w}×${c.h} 글 ${c.n}`).join(', ') + ')');
    lines.forEach(l => console.log(l));
  }
  console.log(`\n== 끝: 탭 ${tabs.length} · 문제 ${bad} · 주의 ${warn} · 확인 못함 ${skipped}`);
  await b.close();
  process.exit(bad || skipped ? 1 : 0);
})();
