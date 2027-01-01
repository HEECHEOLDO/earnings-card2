// 실제 Chromium으로 주요 화면을 그려 가로 넘침·글자 겹침·화면 밖 글자·빈 화면·스크립트 오류를 찾는다.
// node tests/layout.cjs [데이터 저장소 경로]  (기본 주소 http://127.0.0.1:4317/, SHOT=폴더 로 화면 저장)
// 닫힌 details·dialog, clip-path로 숨긴 글, 고정·sticky 요소(하단 탭 등)는 제외하고 스크롤 상자는 그 상자 영역으로 자른다.
const { chromium } = require('playwright');
const fs = require('fs');
const base = process.env.BASE_URL || 'http://127.0.0.1:4317/';
const out = process.env.SHOT || '';
const routes = (process.env.ROUTES || [
  'company/KR-005930',
  'company/KR-005930?view=income',
  'company/KR-005930?view=cash',
  'company/KR-005930?view=balance',
  'company/KR-005930?view=explore',
  'company/KR-005930?view=history',
  'company/KR-005930?board=q',
  'company/US-JPM',
  'company/US-SHC?board=q',
  'company/KR-119500',
  'compare/KR-005930/KR-000660',
  'rank',
  'rank?market=US',
  'rank?market=UL',
  'saved',
].join(' ')).split(' ');
const widths = (process.env.WIDTHS || '320 390 768 1440').split(' ').map(Number);

const probe = () => {
  const vis = (el) => {
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return false;
      if (e.tagName === 'DIALOG' && !e.open) return false;
      if (e.tagName === 'DETAILS' && !e.open && !el.closest('summary')) return false;
      if (e.hidden) return false;
      if (cs.clipPath && cs.clipPath !== 'none') return false;
      if (cs.position === 'fixed' || cs.position === 'sticky') return false;
    }
    return true;
  };
  // 가장 가까운 잘라내는 조상의 영역 (스크롤 상자 안 글자는 그 상자로 자름)
  const clipOf = (el) => {
    let r = { left: 0, top: -1e9, right: innerWidth, bottom: 1e9 };
    for (let e = el.parentElement; e && e !== document.body; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (/(auto|scroll|hidden|clip)/.test(cs.overflowX + cs.overflowY)) {
        const b = e.getBoundingClientRect();
        r = { left: Math.max(r.left, b.left), top: Math.max(r.top, b.top), right: Math.min(r.right, b.right), bottom: Math.min(r.bottom, b.bottom) };
      }
    }
    return r;
  };
  const items = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = walker.nextNode())) {
    if (!n.textContent.trim()) continue;
    const el = n.parentElement;
    if (!el || ['SCRIPT', 'STYLE', 'TITLE', 'OPTION'].includes(el.tagName)) continue;
    if (el.closest('.sr-only,.visually-hidden,[aria-hidden="true"] title')) continue;
    if (!vis(el)) continue;
    const range = document.createRange();
    range.selectNodeContents(n);
    const c = clipOf(el);
    for (const r of range.getClientRects()) {
      if (r.width < 1 || r.height < 1) continue;
      const x = { left: Math.max(r.left, c.left), top: Math.max(r.top, c.top), right: Math.min(r.right, c.right), bottom: Math.min(r.bottom, c.bottom) };
      if (x.right - x.left < 1 || x.bottom - x.top < 1) continue; // 잘려서 안 보임
      items.push({ el, t: n.textContent.trim().slice(0, 24), r: x, raw: r, clipped: r.right > c.right + 1 && c.right < innerWidth - 1 });
    }
  }
  const overlaps = [];
  for (let i = 0; i < items.length; i++)
    for (let j = i + 1; j < items.length; j++) {
      const a = items[i], b = items[j];
      if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) continue;
      const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
      const h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      if (w > 2 && h > 2) {
        // 같은 글을 그림자로 겹쳐 그린 경우 제외
        if (a.t === b.t && Math.abs(a.r.left - b.r.left) < 2 && Math.abs(a.r.top - b.r.top) < 2) continue;
        overlaps.push(`${a.t} ⟂ ${b.t} (${Math.round(w)}×${Math.round(h)} @${Math.round(a.r.left)},${Math.round(a.r.top + scrollY)})`);
      }
    }
  const outside = items.filter((x) => x.raw.right > innerWidth + 1 && x.r.right >= innerWidth - 1 && !x.clipped).map((x) => x.t);
  const blank = !document.querySelector('main')?.innerText.trim();
  return {
    scroll: document.documentElement.scrollWidth - innerWidth,
    texts: items.length,
    overlaps: overlaps.slice(0, 12),
    overlapCount: overlaps.length,
    outside: [...new Set(outside)].slice(0, 8),
    blank,
    height: document.documentElement.scrollHeight,
  };
};

(async () => {
  const b = await chromium.launch({ executablePath: process.env.BROWSER || (fs.existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined) });
  let bad = 0;
  for (const width of widths) {
    const ctx = await b.newContext({ viewport: { width, height: width < 720 ? 844 : 900 }, isMobile: width < 720, hasTouch: width < 720, locale: 'ko-KR' });
    const p = await ctx.newPage();
    const errors = [];
    const repo = process.argv[2];
    if (repo) await p.route('https://raw.githubusercontent.com/**', (r) => {
      const source = new URL(r.request().url()).pathname.split('/').slice(4).join('/');
      if (!/^data\/(metadata|ohlcv|krx)\/[0-9a-zA-Z_.\/-]+\.json$/.test(source) || source.includes('..')) return r.abort();
      if (!fs.existsSync(repo + '/' + source)) return r.fulfill({ status: 404, body: '' });
      return r.fulfill({ path: repo + '/' + source, headers: { 'access-control-allow-origin': '*' } });
    });
    p.on('pageerror', (e) => errors.push(e.message));
    for (const route of routes) {
      errors.length = 0;
      await p.goto(base + '#' + route);
      await p.waitForSelector('main svg, main table, main .blank, main .rankList, main .list', { timeout: 15000 }).catch(() => {});
      await p.waitForTimeout(900);
      const r = await p.evaluate(probe);
      const flag = r.scroll > 0 || r.overlapCount || r.outside.length || r.blank || errors.length;
      if (flag) bad++;
      console.log(`${flag ? '✗' : '✓'} ${width} ${route} 글자 ${r.texts} 넘침 ${r.scroll} 겹침 ${r.overlapCount} 밖 ${r.outside.length}${r.blank ? ' 빈화면' : ''}${errors.length ? ' 오류 ' + errors[0].slice(0, 80) : ''}`);
      for (const o of r.overlaps) console.log('    겹침 ' + o);
      if (r.outside.length) console.log('    밖 ' + r.outside.join(' | '));
      if (out) {
        fs.mkdirSync(out, { recursive: true });
        await p.screenshot({ path: `${out}/${width}_${route.replace(/[^a-zA-Z0-9]+/g, '_')}.png`, fullPage: true, clip: { x: 0, y: 0, width, height: Math.min(r.height, 2600) } });
      }
    }
    await ctx.close();
  }
  await b.close();
  console.log('문제 화면', bad);
  if (bad) process.exitCode = 1;
})();
