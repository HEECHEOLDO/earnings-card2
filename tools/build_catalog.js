#!/usr/bin/env node
// 카드 목록(AI 에이전트용) 만들기 — catalog.txt · catalog.json · catalog/*.txt
//   node tools/build_catalog.js
// 탭마다 실제로 페이지를 열어(Playwright, 저장소 파일을 바로 보여 줌) 고를 수 있는 것(선택 칸·단추·카드 목록)을 읽고,
// 회사 목록은 data/*/index.json 에서 읽는다. 매일 자동으로 다시 만들어 사이트에 올린다 (catalog.yml).
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const {site: SITE, tabs: TABS} = require('../config/tabs.json');
const T = { '.html': 'text/html', '.js': 'application/javascript', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.css': 'text/css', '.txt': 'text/plain', '.woff2': 'font/woff2' };
const J = f => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')); } catch (e) { return null; } };

const RULES = [
  '요청과 가장 가까운 카드 하나를 고른 뒤 해당 주소만 연다. 회사 목록은 필요한 것만 읽는다.',
  '종목코드와 시장, 기간, 통화, 비율을 확인한다. 주소로 지정할 수 없는 값은 해당 화면에서 고른다.',
  '목록 갱신 시각은 자료 기준일과 다르다. 누락·불일치가 있으면 예시나 다른 회사로 대체하지 않고 원자료와 별도 출처를 대조한다.',
  '검증할 수 없으면 저장을 중단하고 이유를 알린다. 저장 후 파일을 열어 수치와 잘림을 확인하고 파일, 기준일, 사용한 주소를 전달한다.'
];

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1300, height: 1700 } });
  await ctx.route('http://site.local/**', r => { const u = new URL(r.request().url()); const f = path.join(ROOT, decodeURIComponent(u.pathname));
    if (fs.existsSync(f) && fs.statSync(f).isFile()) r.fulfill({ body: fs.readFileSync(f), contentType: T[path.extname(f)] || 'application/octet-stream' }); else r.fulfill({ status: 404, body: '' }); });
  await ctx.route(/^https?:\/\/(?!site\.local)/, r => r.abort());
  const out = { site: SITE, updated: new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 16).replace('T', ' ') + ' KST', tabs: [] };
  const lists = {};

  for (const {id, name, catalog} of TABS) {
    const {what: desc, example, source, check, parameters, formats, kind} = catalog;
    const p = await ctx.newPage();
    const response = await p.goto('http://site.local/' + id + '.html', { timeout: 60000 });
    if (!response.ok()) throw Error(id + ' 화면 응답 ' + response.status());
    await p.waitForTimeout(+process.env.WAIT || 6000);
    const ui = await p.evaluate(() => {
      const vis = e => e && e.offsetParent !== null;
      const skip = /^(card-ratio|ov-bg-q|rv-|mv-)/;     // 비율·배경 품질·영상 설정은 빼고 카드 내용을 고르는 칸만
      const sels = [...document.querySelectorAll('select')].filter(s => !skip.test(s.id) && s.options.length > 1 && ![...s.options].some(o => /^isnet/.test(o.value)))
        .map(s => { const lab = (s.closest('label, .row, .field, .ctl') || {}).innerText || ''; return { id: s.id, label: (s.getAttribute('aria-label') || lab.split('\n')[0] || s.id).trim().slice(0, 30), opts: [...s.options].map(o => [o.value, o.text.trim()]) }; });
      const presets = [...document.querySelectorAll('button.preset, .chips button, .seg button, [role=tab]')].filter(vis).map(e => e.innerText.trim().replace(/\s+/g, ' ')).filter(s => s && s.length < 40);
      return { sels, presets: [...new Set(presets)] };
    });
    const LAB = { 'range-from': '시작 연도', 'range-to': '끝 연도', 'range-n': '기간', mk: '시장', n: '순위 개수', hi: '강조할 회사', yr: '연도', 'c-n': '개수', sort: '정렬', 'f-fund': '포트폴리오', 'f-label': '라벨', 'f-market': '시장', 'c-metric': '보여줄 숫자', 'c-sort': '순서', 'c-pview': '카드 형태', 'c-tmetric': '추이 지표', 'c-tunit': '단위', 'c-basis': '실적 기준', 'c-order': '카드 순서', 'c-layout': '카드 모양', grp: '묶음' };
    if (kind === 'infographic') ui.sels = [];                       // 인포그래픽은 카드마다 선택지가 달라 아래 카드 목록에
    ui.presets = ui.presets.filter(x => !/^(불러오기|＋ 비교|전체 삭제|×|◐|새로고침)$/.test(x));
    ui.sels.forEach(s => { s.label = LAB[s.id] || s.label || s.id; });
    if (kind === 'guru') for (const s of ui.sels) {
      if (s.id === 'f-fund') s.opts = s.opts.filter(o => o[0]);
    }
    const tab = { id, source, check, parameters, formats, name, url: SITE + id + '.html', what: desc, example: SITE + example, choices: ui.sels.map(s => ({ id: s.id, label: s.label, values: s.opts.length > 40 ? undefined : s.opts.map(o => o[0]), options: s.opts.length > 40 ? s.opts.length + '개 (목록 파일 참고)' : s.opts.map(o => o[1]) })), presets: ui.presets.slice(0, 120) };
    if (kind === 'infographic' || kind === 'flow') {
      const ids = await p.evaluate(() => (window.__ig && window.__ig.ids) ? window.__ig.ids() : []);
      const shown = await p.evaluate(() => [...document.querySelectorAll('[data-k]')].filter(e => e.style.display !== 'none').map(e => e.dataset.k));
      if (kind === 'infographic') {
        const terms = await p.evaluate(() => Object.fromEntries((window.FinanceCards?.list || []).map(r=>[r.code, [r.terms,...r.keys].join(' ')])));
        tab.cards = ids.filter(c => !c[5] && c[0] !== 'sankey' && c[0] !== 'owners' && shown.includes(c[0])).map(c => {
          const o = c[1], labs = c[3], co = o && o.length > 60 && o.some(v => /^(kr|us):/.test(v));
          return { id: c[0], name: c[2], group: c[4] || '기타', url: SITE + 'infographic.html?k=' + c[0],
            options: !o ? null : co ? (o.some(v => v.startsWith('us:')) ? '국내 o=kr:종목코드 또는 미국 o=us:티커. 회사별 자료 유무 확인' : '국내 o=kr:종목코드. 현금 자료가 있는 비금융사만 지원') : o.map((v, i) => ({ o: v, name: labs[i] || v, terms:c[0]==='finance'?terms[v]:undefined, url: SITE + 'infographic.html?k=' + c[0] + '&o=' + encodeURIComponent(v) })) };
        });
      } else {
        const sk = ids.find(c => c[0] === 'sankey');
        if (sk && sk[1]) lists.flow = sk[1].map((v, i) => [v, sk[3][i] || v, SITE + 'flow.html?k=sankey&o=' + encodeURIComponent(v)]);
        tab.count = lists.flow ? lists.flow.length : 0;
        tab.list = 'catalog/flow.txt';
      }
    }
    if (kind === 'guru') {
      const s = ui.sels.find(x => x.id === 'f-fund');
      if (s) { lists.guru = s.opts.filter(o => o[0]).map(o => [o[0], o[1], SITE + 'guru.html?f=' + encodeURIComponent(o[0])]); tab.count = lists.guru.length; tab.list = 'catalog/guru.txt'; }
    }
    out.tabs.push(tab);
    await p.close();
    console.log('읽음', id, (tab.cards || []).length || tab.count || '');
  }
  await b.close();

  const kr = J('data/index.json'), us = J('data/us/index.json'), ul = J('data/unlisted/index.json');
  let usKo = {}; try { const w = {}; new Function('window', fs.readFileSync(path.join(ROOT, 'us_ko.js'), 'utf8'))(w); usKo = w.US_KO || {}; } catch (e) { /* 없으면 영어 이름 */ }
  if (kr) lists.kr = kr.companies.map(c => [c.code, c.name, c.market, SITE + 'index.html?code=' + c.code]);
  if (us) lists.us = us.companies.map(c => [c.code, usKo[c.code] || c.legal_name || c.name, c.legal_name || '', SITE + 'us.html?code=' + c.code]);
  if (ul) lists.unlisted = ul.companies.map(c => [c.code, c.name, c.brand || c.sector || '', SITE + 'unlisted.html?code=' + c.code]);
  for (const t of out.tabs) if (t.id === 'index') { t.count = (lists.kr || []).length; t.list = 'catalog/kr.txt'; } else if (t.id === 'us') { t.count = (lists.us || []).length; t.list = 'catalog/us.txt'; } else if (t.id === 'unlisted') { t.count = (lists.unlisted || []).length; t.list = 'catalog/unlisted.txt'; }

  // 검증: 탭이 다 읽혔고 회사 목록·인포그래픽 카드가 비지 않았는지 — 아니면 파일을 건드리지 않는다
  const ig = out.tabs.find(t => t.id === 'infographic');
  const bad = [];
  if (out.tabs.length !== TABS.length || !lists.guru?.length || !lists.unlisted?.length) bad.push('목록 누락');
  if (!ig?.cards?.some(c => c.id === 'cashco' && typeof c.options === 'string' && !c.options.includes('us:'))) bad.push('회사 곳간 대상');
  if (out.tabs.some(t => !t.source || !t.check)) bad.push('출처·검증 안내 누락');
  if (!ig || !ig.cards || ig.cards.length < 100) bad.push('인포그래픽 카드 ' + (ig && ig.cards ? ig.cards.length : 0));
  if (!lists.kr || lists.kr.length < 1000) bad.push('국내 회사 목록');
  if (!lists.us || lists.us.length < 300) bad.push('미국 회사 목록');
  if (!lists.flow || lists.flow.length < 500) bad.push('돈의 흐름 목록');
  if (bad.length) { console.error('검증 실패 — 저장 안 함:', bad.join(', ')); process.exit(1); }

  // ---------- 글로 쓰기 (AI 에이전트가 바로 읽는 형태) ----------
  const L = [];
  L.push('# 돈굴돈굴 카드 목록 — AI 에이전트용 안내', '');
  L.push('갱신: ' + out.updated + ' (매일 자동 갱신 · 새 회사·새 카드가 생기면 여기도 바뀜)');
  L.push('사이트: ' + SITE);
  L.push('기계용 전체 자료: ' + SITE + 'catalog.json', '');
  L.push('## 쓰는 법');
  out.rules = RULES;
  out.ratios = ['4:5', '1:1', '7:5', '16:9'];
  RULES.forEach((rule, i) => L.push((i + 1) + '. ' + rule));
  L.push('이미지 비율 — ' + out.ratios.join(' / ') + ' (기본 4:5). 파일 형식은 탭과 브라우저의 지원 여부를 확인한다.', '');
  L.push('## 탭 목록 (' + out.tabs.length + '개)');
  out.tabs.forEach((t, i) => {
    L.push('', '### ' + (i + 1) + '. ' + t.name + ' — ' + t.url);
    L.push('만드는 카드: ' + t.what);
    L.push('바로 열기 예: ' + t.example);
    if (t.parameters) L.push('주소 매개변수 — ' + t.parameters);
    L.push('출처 — ' + t.source, '확인 — ' + t.check, '저장 — ' + t.formats.join(' / '));
    if (t.count) L.push('고를 수 있는 대상: ' + t.count.toLocaleString() + '개 → 전체 목록: ' + SITE + t.list);
    t.choices.forEach(c => L.push('선택 — ' + c.label + ': ' + (Array.isArray(c.options) ? c.options.join(' / ') : c.options)));
    if (t.presets.length && !t.cards) L.push('단추: ' + t.presets.join(' / '));
    if (t.cards) L.push('카드 ' + t.cards.length + '장 → 아래 "인포그래픽 카드 전체"');
  });
  L.push('', '## 인포그래픽 카드 전체 (' + ig.cards.length + '장, 묶음별)');
  const groups = [...new Set(ig.cards.map(c => c.group))];
  groups.forEach(g => {
    L.push('', '### [' + g + ']');
    ig.cards.filter(c => c.group === g).forEach(c => {
      L.push('- ' + c.name + ' — ' + c.url);
      if (typeof c.options === 'string') L.push('    선택지: ' + c.options);
      else if (c.options) c.options.forEach(o => L.push('    · ' + o.name + ' — ' + o.url));
    });
  });
  L.push('', '## 목록 파일');
  L.push('- 국내 상장사 (종목코드 · 이름 · 시장 · 실적 카드 주소): ' + SITE + 'catalog/kr.txt');
  L.push('- 미국 상장사 (티커 · 이름 · 영문 이름 · 실적 카드 주소): ' + SITE + 'catalog/us.txt');
  L.push('- 비상장 회사 (DART 코드 · 이름 · 대표 브랜드 · 실적 카드 주소): ' + SITE + 'catalog/unlisted.txt');
  L.push('- 돈의 흐름 회사 (선택값 · 이름 · 카드 주소): ' + SITE + 'catalog/flow.txt');
  L.push('- 포트폴리오 (선택값 · 이름 · 카드 주소): ' + SITE + 'catalog/guru.txt');

  if (process.argv.includes('--check')) {
    const old = J('catalog.json');
    const current = { ...out, lists: Object.fromEntries(Object.entries(lists).map(([k, v]) => [k, v.length])) };
    // undefined인 선택 필드는 실제 파일을 만들 때 생략된다. 저장될 JSON끼리 비교한다.
    const equal = require('node:util').isDeepStrictEqual;
    const actual = JSON.parse(JSON.stringify(current));
    const same = old && equal({...old, updated: out.updated}, actual);
    if (!same) {
      for (const tab of actual.tabs) {
        const prior = old?.tabs?.find(t => t.id === tab.id);
        if (!equal(tab, prior)) {
          const fields = Object.keys({...prior, ...tab}).filter(k => !equal(prior?.[k], tab[k]));
          console.warn('차이', tab.id, fields.join(', '));
        }
      }
    }
    console.log('저장 없이 검사', out.tabs.length, '탭', ig.cards.length, '장', same ? '기존 JSON과 일치' : '기존 JSON과 차이 있음');
    if (!same) process.exitCode = 1;
    return;
  }
  fs.mkdirSync(path.join(ROOT, 'catalog'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'catalog.txt'), L.join('\n') + '\n');
  fs.writeFileSync(path.join(ROOT, 'catalog.json'), JSON.stringify({ ...out, lists: Object.fromEntries(Object.entries(lists).map(([k, v]) => [k, v.length])) }));
  const head = { kr: '종목코드\t이름\t시장\t실적 카드 주소', us: '티커\t이름\t영문 이름\t실적 카드 주소', unlisted: 'DART코드\t이름\t대표 브랜드·분야\t실적 카드 주소', flow: '선택값(o)\t이름\t돈의 흐름 카드 주소', guru: '선택값(f)\t이름\t포트폴리오 카드 주소' };
  for (const [k, v] of Object.entries(lists)) fs.writeFileSync(path.join(ROOT, 'catalog', k + '.txt'), '# ' + head[k] + ' · 갱신 ' + out.updated + ' · ' + v.length + '개\n' + v.map(r => r.join('\t')).join('\n') + '\n');
  console.log('카드 목록 저장 — 탭 %d · 인포그래픽 %d장 · 국내 %d · 미국 %d · 비상장 %d · 흐름 %d · 포트폴리오 %d', out.tabs.length, ig.cards.length, lists.kr.length, lists.us.length, (lists.unlisted || []).length, lists.flow.length, (lists.guru || []).length);
})().catch(e => { console.error('목록 생성 실패', e); process.exit(1); });
