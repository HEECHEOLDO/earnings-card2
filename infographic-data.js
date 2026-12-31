/* 인포그래픽 탭 — 자료 모으기 · 보로노이 계산 · 화면 (infographic.html)
   그리기는 infographic-draw.js (window.__vc). 모든 숫자는 열 때마다 최신 자료에서 다시 계산한다:
   data/mcap.json(국내 시총·업종·올해 수익률) · data/mcap_us.json(미국) · data/rank.json(연말 순위) · data/fx.json(환율) */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  function J(u) { return fetch(u, { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); }
  var IMG = {};
  function img(src) {
    if (IMG[src]) return IMG[src];
    IMG[src] = new Promise(function (res) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = function () { delete IMG[src]; res(null); }; i.src = src; });
    return IMG[src];
  }
  function jo(v) { v = v / 1e4; return v >= 10 ? Math.round(v).toLocaleString() + '조' : v.toFixed(1) + '조'; }   // 억원 → 조
  function usd(c) { var t = c / 1e4; return t >= 1 ? '$' + t.toFixed(1) + 'T' : '$' + Math.round(c / 10) + 'B'; }      // 억달러
  function md(d) { var p = (d || '').split('-'); return p.length === 3 ? (+p[1]) + '월 ' + (+p[2]) + '일' : ''; }

  /* ---------------------------------------------------------------- 가중 보로노이 (power diagram) */
  function clip(poly, a, b, c) {
    var out = [], n = poly.length;
    for (var i = 0; i < n; i++) {
      var p = poly[i], q = poly[(i + 1) % n], fp = a * p[0] + b * p[1] - c, fq = a * q[0] + b * q[1] - c;
      if (fp <= 0) out.push(p);
      if ((fp < 0 && fq > 0) || (fq < 0 && fp > 0)) { var t = fp / (fp - fq); out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]); }
    }
    return out;
  }
  function area(p) { var s = 0; for (var i = 0; i < p.length; i++) { var a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s) / 2; }
  function cent(p) {
    var a = 0, x = 0, y = 0;
    for (var i = 0; i < p.length; i++) { var q = p[i], r = p[(i + 1) % p.length], f = q[0] * r[1] - r[0] * q[1]; a += f; x += (q[0] + r[0]) * f; y += (q[1] + r[1]) * f; }
    if (Math.abs(a) < 1e-9) return p[0];
    return [x / (3 * a), y / (3 * a)];
  }
  function inside(p, x, y) {
    var c = false;
    for (var i = 0, n = p.length; i < n; i++) { var a = p[i], b = p[(i + 1) % n]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1] + 1e-12) + a[0]) c = !c; }
    return c;
  }
  function cells(bound, P, W) {
    return P.map(function (pi, i) {
      var poly = bound.slice();
      for (var j = 0; j < P.length && poly.length; j++) {
        if (i === j) continue;
        var pj = P[j];
        poly = clip(poly, 2 * (pj[0] - pi[0]), 2 * (pj[1] - pi[1]), pj[0] * pj[0] + pj[1] * pj[1] - pi[0] * pi[0] - pi[1] * pi[1] - W[j] + W[i]);
      }
      return poly;
    });
  }
  function rnd(seed) { var s = seed * 9973 + 1; return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
  function vtm(bound, values, iters, seed) {
    var n = values.length, tot = values.reduce(function (s, v) { return s + v; }, 0), A = area(bound);
    var tg = values.map(function (v) { return v / tot * A; });
    if (n === 1) return { cells: [bound], err: 0 };
    var xs = bound.map(function (p) { return p[0]; }), ys = bound.map(function (p) { return p[1]; });
    var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys), R = rnd(seed), P = [];
    while (P.length < n) { var x = x0 + (x1 - x0) * R(), y = y0 + (y1 - y0) * R(); if (inside(bound, x, y)) P.push([x, y]); }
    var W = P.map(function () { return 0; }), C;
    for (var it = 0; it < iters; it++) {
      C = cells(bound, P, W);
      var ar = C.map(function (c) { return c.length >= 3 ? area(c) : 0; });
      P = C.map(function (c, k) { return c.length >= 3 ? cent(c) : P[k]; });
      for (var k = 0; k < n; k++) { var r = Math.sqrt(Math.max(W[k], 0) + 1e-6) * Math.sqrt(tg[k] / Math.max(ar[k], 1e-6)); W[k] = r * r; }
      for (k = 0; k < n; k++) {
        var dm = 1e18;
        for (var j = 0; j < n; j++) if (j !== k) { var dx = P[k][0] - P[j][0], dy = P[k][1] - P[j][1]; dm = Math.min(dm, dx * dx + dy * dy); }
        W[k] = Math.min(W[k], dm * 0.95);
      }
      var mn = Math.min.apply(null, W); W = W.map(function (w) { return w - mn; });
    }
    C = cells(bound, P, W);
    var err = 0; C.forEach(function (c, k) { err = Math.max(err, Math.abs(area(c) - tg[k]) / tg[k]); });
    return { cells: C, err: err };
  }
  function best(bound, values, iters, tries) {
    var b = null;
    for (var s = 0; s < tries; s++) { var r = vtm(bound, values, iters, s); if (!b || r.err < b.err) b = r; }
    return b.cells;
  }
  function circle(cx, cy, r, n) { var o = []; for (var k = 0; k < n; k++) { var a = 2 * Math.PI * k / n - Math.PI / 2; o.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } return o; }

  /* ---------------------------------------------------------------- 자료 → 카드 */
  var SECTOR_US = { 'Technology': '기술', 'Consumer Discretionary': '소비재(경기)', 'Finance': '금융', 'Health Care': '헬스케어', 'Telecommunications': '통신',
    'Consumer Staples': '필수소비재', 'Energy': '에너지', 'Industrials': '산업재', 'Utilities': '유틸리티', 'Real Estate': '부동산', 'Basic Materials': '소재', 'Miscellaneous': '기타' };
  var SC_US = { '기술': '#2B6CD9', '소비재(경기)': '#E0A43A', '헬스케어': '#3FAE8C', '금융': '#8C6BD8', '산업재': '#D9677B', '에너지': '#7A5B3A', '기타': '#7A8794',
    '필수소비재': '#5BB0C9', '통신': '#C0392B', '유틸리티': '#9DBA3A', '부동산': '#B07AA1', '소재': '#A0785A' };
  var PAL = ['#D6362C', '#5B8DEF', '#E0A43A', '#8C6BD8', '#3FAE8C', '#D9677B', '#7A5B3A', '#5BB0C9', '#9DBA3A', '#B07AA1'];
  var HI = ['#1428A0', '#E3262B', '#A50034', '#03C75A', '#E8B200', '#F47725', '#5B8DEF', '#8C6BD8'];
  // 1995년 코스피 TOP 10 의 지금 (합병·분할·이름 바뀜 — 순위 자료로는 이어지지 않아 손으로 적은 것)
  var FATE95 = { '015760': ['015760', '한국전력'], '005930': ['005930', '삼성전자'], '005490': ['005490', 'POSCO홀딩스'], '017670': ['017670', 'SK텔레콤'],
    '000200': [null, '대우그룹 해체로 쪼개짐'], '002610': ['066570', 'LG전자'], '015940': [null, 'LG유플러스에 합병'], '000720': ['000720', '현대건설'],
    '015580': ['055550', '신한지주'], '000010': [null, '신한은행에 합병'] };


  var MKT = [['all', '전체'], ['kospi', '코스피'], ['kosdaq', '코스닥']], MKN = { all: '코스피·코스닥', kospi: '코스피', kosdaq: '코스닥' };
  function josa(w, a, b) { var c = (w || '').charCodeAt(w.length - 1); if (c >= 0xAC00 && c <= 0xD7A3) return (c - 0xAC00) % 28 ? a : b; return /[013678LMNR]$/i.test(w) ? a : b; }
  function logos(groups) { return Promise.all(groups.map(function (g) { return Promise.all(g.kids.map(function (k) { return k.code ? img('./logo/' + (k.us ? 'us/' : 'kr/') + k.code + '.png').then(function (i) { k.logo = i; }) : null; })); })); }
  function logo(r, us) { return img('./logo/' + (us ? 'us/' : 'kr/') + r.code + '.png').then(function (i) { r.logo = i; return r; }); }

  /* 카드 제목 — 결과를 먼저 말하지 않고 궁금하게 만드는 질문·주제형. 숫자는 그림 안에서 보여 준다.
     opt = 고른 선택지 값, r = 그린 결과(이름을 꺼낼 때만 씀) */
  function MK(opt) { return opt === 'kospi' ? '코스피' : opt === 'kosdaq' ? '코스닥' : ''; }
  function first(r) { return String(r.o.h1 || '').split(',')[0]; }
  var FLOW_KO = [[/Home Appliance/i, '가전'], [/Media Entertainment/i, 'TV·미디어'], [/Vehicle (component )?Solution/i, '전장'], [/Eco Solution/i, '냉난방 공조'],
    [/Business Solution/i, 'B2B 솔루션'], [/Payment Network/i, '결제 네트워크'], [/Value-Added/i, '부가 서비스'], [/Concentrate/i, '원액 판매'], [/Finished product/i, '완제품 판매'], [/엘지이노텍|LG이노텍|LG Innotek/i, 'LG이노텍'], [/^기타부문$/, '기타'],
    [/Amortization.*intangible/i, '무형자산 상각'], [/Restructuring|Impairment/i, '구조조정·손상'], [/Special Charges?/i, '특별 비용'], [/Loss Contingency|Litigation/i, '소송 충당금'],
    [/Depreciation|Amortization/i, '감가상각비'], [/Information Technology|Communications/i, 'IT·통신비'], [/Network and processing/i, '네트워크 비용'],
    [/Professional fees/i, '전문가 수수료'], [/Personnel|Compensation|Employee|Labor/i, '인건비'], [/Marketing|Advertising/i, '마케팅비'],
    [/General and administrative/i, '일반관리비'], [/Selling,? general/i, '판매·관리비'], [/Research and development/i, '연구개발비'],
    [/in-process|IPR&D/i, '인수 연구개발비'], [/Acquisition|Merger/i, '인수 관련 비용'], [/Occupancy|Rent/i, '임차료'], [/Fulfillment/i, '물류·배송비']];
  // 미국 공시 영문 영업비용 항목 → 짧은 한글 (위에서부터 처음 맞는 것)
  var EN_KO = [
    [/^special charges?$/i, '특별 비용'], [/business exit/i, '사업 철수 비용'], [/acquisition and divestiture/i, '인수·매각 비용'], [/^processing expenses$/i, '처리 비용'], [/^cost of revenue/i, '매출원가'],
    [/^goodwill/i, '영업권 손상'], [/program.*amortization/i, '콘텐츠 상각비'],
    [/amortization.*intangible|intangible.*amortization|amortization of (acquisition|acquired|purchased)/i, '무형자산 상각'],
    [/restructur|realignment|separation and other/i, '구조조정 비용'], [/impair/i, '자산 손상'],
    [/business combination|acquisition[- ]related|acquisition and integration|integration|transaction expense|in-process research|asset acquired in transaction/i, '인수·통합 비용'],
    [/litigation|legal settlement|antitrust|loss contingency/i, '소송·합의 비용'], [/cost of goods and service/i, '제품·서비스 원가'],
    [/depreciation|depletion|amortization|accretion/i, '감가상각비'], [/real estate acquisition and development/i, '부동산 개발비'],
    [/research.*develop|technology and development/i, '연구개발비'], [/transmission/i, '송전망 이용료'],
    [/fuel|purchased power|electric|gas and petroleum purchased|purchased commodit|purchased oil|natural gas/i, '연료·전력 구입비'],
    [/utilities operating expense,? (maintenance|operations)|operations and support|maintenance and operations|repairs and maintenance|maintenance and repair/i, '운영·유지보수비'],
    [/property and other taxes|taxes other than income|taxes, (miscellaneous|other)|real estate tax|production tax|premium tax|tax and license|gaming revenue|utilities operating expense, taxes/i, '세금과 공과'],
    [/policyholder benefits|claims incurred|catastroph|insurance expense|reinsurance/i, '보험금 지급'],
    [/provision for (loan|transaction)|credit losses|loan losses|transaction losses/i, '대손 비용'],
    [/landing fee|rentals and landing/i, '공항 이용·임차료'], [/information technology|technology|data processing|communications/i, 'IT·통신비'], [/occupancy|rent|lease/i, '임차료'],
    [/transportation|freight|gathering|cargo|distribution|commissions/i, '운송·물류비'],
    [/share-based|stock-based/i, '주식보상비용'], [/professional|contracted services|advisory|purchased services/i, '용역·자문비'],
    [/marketing|advertising/i, '마케팅비'], [/labor|payroll|patient care|personnel|salaries|onboard/i, '인건비'],
    [/coffeehouse|restaurant/i, '매장 운영비'], [/food/i, '식재료비'], [/exploration/i, '탐사비'], [/refinery/i, '정제비'], [/programming/i, '콘텐츠 제작비'],
    [/direct material|materials/i, '재료비'], [/production/i, '생산비'],
    [/customer (support|service)|client servicing/i, '고객 지원비'], [/licens|royalt/i, '로열티·라이선스'],
    [/interest/i, '이자 비용'], [/wildfire/i, '산불 관련 비용'], [/environmental/i, '환경 복구 비용'], [/pre-opening|start-up/i, '개업 준비 비용'],
    [/general and administrative|administrative|corporate expense|home and regional office|property management/i, '일반관리비'],
    [/selling/i, '판매·관리비'], [/other|significant costs|segment|operating costs|costs and expenses|reimbursed|energy efficiency|transactions, net/i, '기타 영업비용']
  ];
  function enKo(n) { if (!/[A-Za-z]{3}/.test(n) || /[가-힣]/.test(n)) return n; for (var i = 0; i < EN_KO.length; i++) if (EN_KO[i][0].test(n)) return EN_KO[i][1]; return SEG_MAP[n] || n; }   // 규칙에 없으면 _seg_ko.json 표에서
  // 미국 매출 구분(부문·지역) — 나라·지역·흔한 말만 한글로, 고유한 사업 이름은 그대로 (Segment·Member 꼬리는 뗀다)
  var SEG_KO = [
    [/^government( operating)?$/i, '정부 고객'],
    [/^(product and service|service|hotel|product), other$|^other( revenues?| products?( and services)?| services?| americas)?$|^all other segments?$/i, '기타'],
    [/^china$/i, '중국'], [/^china \(including hong kong\)$/i, '중국·홍콩'], [/^united kingdom$/i, '영국'], [/^korea, republic of$/i, '한국'], [/^taiwan$/i, '대만'], [/^germany$/i, '독일'], [/^mexico$/i, '멕시코'], [/^japan$/i, '일본'],
    [/^canada$/i, '캐나다'], [/^france$/i, '프랑스'], [/^india$/i, '인도'], [/^singapore$/i, '싱가포르'], [/^ireland$/i, '아일랜드'], [/^netherlands$/i, '네덜란드'], [/^switzerland$/i, '스위스'],
    [/^united states|^u\.?\s?s\.?$/i, '미국'], [/^north america$/i, '북미'], [/^latin america$/i, '중남미'], [/^(emea|europe, middle east and africa)$/i, '유럽·중동·아프리카'], [/^europe$/i, '유럽'],
    [/^asia( pacific)?$/i, '아시아'], [/^americas$/i, '미주'], [/^international$/i, '해외'],
    [/^food and beverage$/i, '식음료'], [/^cargo and freight$/i, '화물'], [/^passenger$/i, '여객'], [/^consumer$/i, '소비자'], [/^commercial$/i, '기업 고객'], [/^electric(ity)?(, us regulated)?$/i, '전력'],
    [/^natural gas$/i, '천연가스'], [/^subscription( and circulation)?$/i, '구독'], [/^casino$/i, '카지노'], [/^industrial$/i, '산업용'], [/^chemicals$/i, '화학'], [/^packaging$/i, '포장재'], [/^paper$/i, '종이'],
    [/^occupancy$/i, '객실'], [/^professional services$/i, '전문 서비스'], [/^financial services?$/i, '금융'], [/^consumables$/i, '소모품'], [/^seasonal$/i, '계절 상품'], [/^intermodal$/i, '복합 운송'],
    [/^revenue from contract with customer, measurement, recurring$/i, '반복 매출'], [/^revenue from contract with customer, measurement, nonrecurring$/i, '일회성 매출'], [/^technology service$/i, '기술 서비스'],
    [/^automotive( segment)?$/i, '자동차'], [/^energy generation( and storage)?$/i, '에너지 발전·저장'], [/^services and other$/i, '서비스·기타'],
    [/^international operated markets?$/i, '해외 직영 시장'], [/^u\.s\. market$/i, '미국'], [/^merchandise sales$/i, '상품 판매'], [/^advertising revenue$/i, '광고'], [/^credit card profit sharing$/i, '신용카드 제휴 수익'], [/^onboard and other$/i, '선내 소비·기타'], [/^fuel surcharge$/i, '유류 할증료'], [/^service excluding fuel surcharge$/i, '운송 서비스'], [/^trinidad$/i, '트리니다드'], [/^ltl ?service revenue$/i, '소량 화물 운송'], [/^other service revenue$/i, '기타'],
    [/^beverage$/i, '음료'], [/^food$/i, '식품'], [/^licensed coffeehouses$/i, '라이선스 매장'], [/^property revenue$/i, '임대 수익'], [/^services revenue$/i, '서비스']
  ];
  function segKo(n) {
    if (!/[A-Za-z]{3}/.test(n) || /[가-힣]/.test(n)) return n;
    n = String(n).replace(/\s+(Reportable\s+)?(Segment|Member)s?$/i, '').trim();
    for (var i = 0; i < SEG_KO.length; i++) if (SEG_KO[i][0].test(n)) return SEG_KO[i][1];
    return SEG_MAP[n] || n;
  }
  var SEG_MAP = {};
  // 국내 원문에서 읽은 이름 다듬기 — '급여, 판관비' → '급여', '제품매출액' → '제품매출', '재화의판매로인한수익' → '재화 판매'
  function krTidy(n) {
    return String(n).replace(/,\s*판관비$/, '').replace(/^재화의\s*판매로\s*인한\s*수익$/, '재화 판매').replace(/^용역의\s*제공으로\s*인한\s*수익$/, '용역 제공')
      .replace(/^기타판매비와관리비$/, '기타 판관비').replace(/(매출|수익)액$/, '$1').replace(/^(대손상각비)\(.*\)$/, '$1');
  }
  function flowKo(n) { return flowShort(flowKo0(n)); }
  function flowShort(n, long) {                       // 긴 이름은 카드 밖으로 나가지 않게 줄인다 (괄호 설명·', 판관비' 꼬리 떼고, '및'·쉼표 앞까지, 그래도 길면 앞 두 단어)
    n = String(n).replace(/,\s*판관비$/, '').replace(/^판매비와\s*관리비.*$/, '판매·관리비').replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
    var n0 = n;
    if (n.length > 11) n = n.split(/\s+및\s+|,\s*|·/)[0].trim();
    if (n.length > 11) { var w = n.split(' '); n = w.length > 1 ? w.slice(0, 2).join(' ') : n; }
    if (long) {
      var parts = n0.split(/\s*,\s*|\s+및\s+|·/).filter(Boolean);
      if (parts.length > 2 && n0.length > 16) n = parts[0].replace(/등$/, '') + ' 등';   // '디스펜서,다이본더,…그부품' → '디스펜서 등' (프로텍)
      else n = n0.length <= 26 ? n0 : n;
      return n.length > 26 ? n.slice(0, 25) + '…' : n;
    }   // 매출 구분 이름은 그림에서 두 줄로 나눠 쓴다 (샘씨엔에스 'NAND프로브카드용세라믹STF')
    if (n.length > 13 && /[가-힣]/.test(n)) n = n.slice(0, 12);
    return n;
  }
  function flowKo0(n) { n = String(n).replace(/,\s*보고부문$|\s*사업부문$|\s*보고부문$|(?<=..)부문$/, '').trim().replace(/^모듈 및 부품제조.*/, '모듈·부품').replace(/^A\/S.*부품.*/, 'A/S 부품'); if (/[가-힣]/.test(n) && !/㈜|종속기업/.test(n)) return n; for (var i = 0; i < FLOW_KO.length; i++) if (FLOW_KO[i][0].test(n)) return FLOW_KO[i][1]; return n.replace(/㈜와 그 종속기업|㈜|\s*\(.*\)$/g, ''); }
  function eunNeun(w) {                         // 받침 있으면 '은', 없으면 '는' (영문·숫자는 읽는 소리로)
    var t = String(w).replace(/[\s)\]'"’.]+$/, ''), c = t.slice(-1), k = c.charCodeAt(0);
    if (k >= 0xAC00 && k <= 0xD7A3) return w + ((k - 0xAC00) % 28 ? '은' : '는');
    if (/[013678]/.test(c)) return w + '은';
    if (/[0-9]/.test(c)) return w + '는';
    var wd = (t.match(/[A-Za-z&]+$/) || [''])[0];
    if (/^[A-Z&]{1,4}$/.test(wd)) return w + (/[LMNR]/.test(c) ? '은' : '는');      // HMM, KT&G 처럼 글자로 읽는 이름
    if (/(er|or|ar|re|e)$/i.test(wd)) return w + '는';                             // NAVER(네이버), Apple
    if (/(ng|[lmnkp]|[^e]c)$/i.test(wd)) return w + '은';                            // ELECTRIC(일렉트릭), Amazon
    return w + '는';
  }
  var EMOJI = {legends: '📈', chicken: '🍗', hybelabels: '🎤', labelrace: '📈', coffee: '☕', pizza: '🍕', media: '📰', games: '🎮', cheapcoffee: '🥤', divking: '👑', divaris: '🎩', vcwall: '🚀', scai: '🤖', scsearch: '🔎', scplatform: '📱', scvendor: '📲', scmobileos: '🤖', scbrowser: '🌐', scsocial: '💬', appusers: '📱', apptime: '⏱️', apppercap: '🙋', cloud3: '☁️', scsearch3: '🔎', scai3: '🤖', scyoy: '🔀', abroad: '🌏', heatq: '🌡️', ipoline: '🎟️', cashmap: '💰', treemap: '🗺️', ranked: '🚀', bump: '🏆', dumbbell: '↕️', voronoi: '🇺🇸', radial: '🎯', thennow: '⏳', compare: '⚖️', surprise: '📊', margin: '💰', world: '🌍', quilt: '🧩', growth: '🌱', holders: '👥', waffle: '🧇', usmap: '🗽', usranked: '🚀', rivals: '🥊', breadth: '📈', contrib: '🏗️', profitshare: '🍰', calendar: '📅', monthly: '🗓️', drawdown: '📉', scatter: '🔍', dividend: '💵', slope: '🔀', profit: '🏦', tiers: '🐘', sectors: '🏭', fx: '💵', concentration: '🎯', range52: '📏', revgrowth: '📈', roe: '⚙️', gurucommon: '🧠', rotation: '🔄', unlisted: '🔒', streak: '🔥', exportboard: '🚢', exportitem: '📦', kconsumer: '🛍️', rates: '🏛️', goldkrw: '🥇', commod: '🛢️', travel: '✈️', inflation: '🛒', usdash: '🇺🇸', krdash: '🇰🇷', race1y: '🏁', limits: '🚨', advdec: '⚖️', hilo: '🏔️', crash: '⚡', vix: '😱', curve: '↩️', king: '👑', investor: '👥', buyback: '🔁', insider: '🕴️', ipo: '🎟️', season: '📊', indgrowth: '🏭', marginchg: '📈', kqrel: '⚖️', fedpath: '🏦', qtrend: '🧾', qtop: '📋', closing: '🔔', intra: '📉', holdloss: '⏳', dca: '💸', pxearn: '🧭', per100: '🪙', debt: '🏦', divhist: '💵', missed: '🎯', totret: '🎁', corr: '🔗', movers: '🌏', idxyear: '📈', owners: '🍩', cashtop: '💰', salary: '💼', ulop: '🔒', club: '🏛️', turn: '🔄', netcash: '🏧', cashco: '🏦'};   // 제목 첫 줄 앞 이모지 (돈의 흐름은 로고가 있어 빼고)
  // 카드별 세부 설정 (인포그래픽 탭 '세부 설정') — 항목 수 · 순서. 기본값은 예전 그대로
  var CFG = {};
  function K(id, k, def) { var v = CFG[id] && CFG[id][k]; return v == null ? def : v; }
  var SPEC = {
    treemap: [['n', '업종 수', 6, 30, 24]], ranked: [['n', '종목 수', 5, 20, 15], ['ord', '순서']], dumbbell: [['n', '종목 수', 10, 20, 15]],
    radial: [['n', '종목 수', 8, 20, 20]], thennow: [['n', '순위 수', 5, 10, 10]], margin: [['n', '종목 수', 5, 20, 15]],
    usmap: [['n', '종목 수', 20, 100, 60]], usranked: [['n', '종목 수', 5, 20, 15], ['ord', '순서']], dividend: [['n', '종목 수', 5, 20, 15]],
    slope: [['n', '순위 수', 8, 20, 15]], profit: [['n', '종목 수', 5, 20, 15]], cashmap: [['n', '기업 수', 30, 500, 150]], vcwall: [['n', '회사 수', 12, 300, 40]], range52: [['n', '종목 수', 10, 20, 15]],
    revgrowth: [['n', '종목 수', 5, 20, 15]], roe: [['n', '종목 수', 5, 20, 15]], gurucommon: [['n', '종목 수', 5, 20, 15]],
    waffle: [['n', '종목 수', 3, 9, 9]], voronoi: [['n', '종목 수', 20, 80, 50]], buyback: [['n', '회사 수', 5, 15, 10]], ipo: [['n', '종목 수', 5, 20, 15]], insider: [['n', '사람 수', 5, 15, 10]], indgrowth: [['n', '업종 수', 6, 15, 12]], marginchg: [['n', '회사 수', 5, 15, 10]]
  };
  var TITLE = {    // 모든 제목은 두 줄: 첫 줄 = 무엇(크게), 둘째 줄 = 궁금한 점 — ' / ' 로 나눈다
    treemap: function (o) { return (MK(o) || '한국 증시') + ' 시가총액 지도 / 어느 업종이 가장 클까'; },
    ranked: function (o) { return (MK(o) || '코스피·코스닥') + ' / 올해 가장 많이 ' + (K('ranked', 'ord', 'up') === 'down' ? '내린' : '오른') + ' 종목은?'; },
    bump: function () { return '코스피 시총 TOP 10 / 10년 동안 순위가 어떻게 바뀌었나'; },
    dumbbell: function () { return '시가총액 TOP ' + K('dumbbell', 'n', 15) + ' / 연초보다 몸값이 얼마나 변했나'; },
    voronoi: function () { return '미국 시가총액 TOP ' + K('voronoi', 'n', 50) + ' / 어느 업종이 가장 클까'; },
    radial: function () { return '시가총액 TOP ' + K('radial', 'n', 20) + ' / 올해 주가 몇 % 올랐나'; },
    thennow: function () { return '1995년 코스피 TOP ' + K('thennow', 'n', 10) + ' / 지금은 어디에?'; },
    compare: function (o, r) { var u = (r.o.items || []).filter(function (x) { return x.c === '#40444C' || x.c === '#4A5A78'; })[0]; return (u ? u.n : '미국 1등') + ' vs 한국 증시 전체 / 누가 더 클까'; },
    sankey: function (o, r) { return eunNeun(first(r)) + ' / 어떻게 돈을 벌까?'; },
    surprise: function () { return '이번 분기 실적 / 영업이익이 늘어난 곳, 줄어든 곳'; },
    margin: function (o) { return (MK(o) || '국내 상장사') + ' / 100원 팔면 얼마 남나'; },
    world: function () { return '올해 세계 증시 / 한국은 몇 등일까'; },
    quilt: function () { return '자산별 수익률 / 해마다 1등은 무엇이었을까'; },
    growth: function () { return '10년 전 100만 원 / 지금 얼마가 됐을까'; },
    holders: function () { return '시총 TOP 20 / 회사의 주인은 누구일까'; },
    waffle: function (o, r) { return first(r) + ' / 가장 많이 산 종목은?'; },
    usmap: function () { return '미국 시가총액 TOP ' + K('usmap', 'n', 60) + ' / 올해 주가 몇 % 올랐나'; },
    usranked: function () { return '미국 증시 / 올해 가장 많이 ' + (K('usranked', 'ord', 'up') === 'down' ? '내린' : '오른') + ' 종목은?'; },
    rivals: function () { return '한국 vs 미국 같은 업종 대표 / 시가총액 몇 배 차이?'; },
    breadth: function (o) { return '지수는 올랐는데 / 내 종목은?'; },
    contrib: function () { return '올해 늘어난 시가총액 / 어느 종목 덕분이었나'; },
    profitshare: function () { return '몸값보다 많이 버는 업종 / 덜 버는 업종'; },
    calendar: function (o) { return (IDXN[o] || '') + ' 1년 / 오른 날과 내린 날'; },
    monthly: function (o, r) { var n = ((r && r.o.years) || []).length; return eunNeun(IDXN[o] || '') + ' 몇 월에 사야 할까 / ' + (n ? n + '년 달력' : '월별 수익률'); },
    drawdown: function () { return '코스피·코스닥 고점 대비 / 지금 몇 % 떨어져 있나'; },
    scatter: function () { return '이익과 주가 / 이익이 늘면 주가도 오를까?'; },
    dividend: function (o) { return (MK(o) ? MK(o) + ' ' : '') + '1,000만 원 넣으면 / 배당이 얼마 나올까'; },
    slope: function () { return '코스피 시가총액 순위 / 작년 말과 지금 비교'; },
    profit: function (o, r) { var rows = (r && r.o.rows) || [], t = rows.reduce(function (a, x) { return a + x.v; }, 0), sh = rows.length > 2 && t > 0 ? Math.round((rows[0].v + rows[1].v) / t * 100) : 0;
      return sh >= 30 ? '가장 많이 번 ' + rows.length + '곳 / 1·2등이 이익의 ' + sh + '%' : '돈 잘 버는 회사 / 한국에서 가장 많이 버는 곳은?'; },
    tiers: function (o) { return (MK(o) ? MK(o) + ' ' : '') + '대형주 vs 중소형주 / 올해 어디가 더 올랐나'; },
    sectors: function (o) { return (o === 'us' ? '미국' : '국내') + ' 업종별 올해 수익률 / 가장 많이 오른 업종은?'; },
    fx: function (o) { return '원·달러 환율 / 최근 ' + o + '년 추이'; },
    concentration: function () { return '한국 증시의 절반 / 몇 종목이 차지할까'; },
    range52: function (o) { return (o === 'us' ? '미국 ' : '') + '시가총액 TOP ' + K('range52', 'n', 15) + ' / 1년 중 최고가와 최저가 사이 어디쯤'; },
    revgrowth: function () { return '10년 만에 매출 몇 배 / 가장 빨리 큰 회사'; },
    roe: function () { return '자기 돈으로 가장 잘 버는 회사 / ROE TOP ' + K('roe', 'n', 15); },
    gurucommon: function () { return '투자 대가들 / 함께 담은 종목은?'; },
    rotation: function () { return '달마다 가장 많이 오른 업종 / 매달 바뀌었을까'; },
    unlisted: function (o) { var n = { '프로스포츠': '프로야구·축구 구단', '해외 IT·전자': '해외 IT 한국법인' }[o] || o; return n + ' 매출 / 영업이익 낸 곳은 어디?'; },
    streak: function () { return '매출이 한 해도 안 줄었다 / 몇 년 연속일까'; },
    exportboard: function () { return '수출 품목 성적표 / 요즘 잘 팔리는 건?'; },
    exportitem: function (o) { var t = TRADE.filter(function (x) { return x[0] === o; })[0]; return (t ? t[1] : '') + ' 수출 / 요즘 얼마나 팔릴까'; },
    kconsumer: function () { return 'K-소비재 수출 / 10년 동안 얼마나 컸나'; },
    rates: function () { return '한국 vs 미국 기준금리 / 금리 차이는 얼마?'; },
    goldkrw: function () { return '금 한 돈 / 지금은 얼마일까?'; },
    commod: function () { return '원자재·코인 올해 수익률 / 가장 많이 오른 것은?'; },
    travel: function () { return '환율로 본 해외여행 / 어디가 싸졌을까'; },
    inflation: function (o, r) { return ((r.o.series || []).length > 1 ? '한국 vs 미국' : (r.o.series || [{ n: '' }])[0].n) + ' 물가 상승률 / 1년 전보다 얼마나 올랐나'; },
    usdash: function () { return '미국 경제 주요 지표 / 금리·물가·일자리 한눈에'; },
    krdash: function () { return '한국 경제 / 지금 어떤가'; },
    race1y: function () { return '코인 vs 금 vs 주식 / 1년 전에 투자했다면?'; },
    limits: function () { return '상한가·하한가 / 달마다 몇 번 나왔나'; },
    advdec: function () { return '오른 종목 vs 내린 종목 / 지수만 보면 모른다'; },
    hilo: function () { return '신고가·신저가 / 몇 종목이 새 기록을 썼나'; },
    crash: function (o, r) { var ps = (r && r.o.pts) || [], dn = ps.reduce(function (a, x) { return Math.min(a, x.v); }, 0);
      return dn < -3 ? IDXN[o] + ', 하루에 ' + Math.abs(dn).toFixed(1) + '% 빠진 날 / 10년 중 가장 크게 움직인 날' : IDXN[o] + ' 하루 등락 / 가장 크게 오르고 내린 날'; },
    vix: function () { return '미국 증시 공포지수(VIX) / 지금 불안한 편일까'; },
    curve: function () { return '미국 10년 vs 2년 금리 / 거꾸로 뒤집히면 불황 신호?'; },
    king: function () { return '코스피 시총 1위 / 30년 동안 몇 번 바뀌었나'; },
    season: function () { return '실적 시즌 성적표 / 상장사는 얼마나 벌었나'; },
    indgrowth: function () { return '업종별 이익 증가율 / 어디가 더 벌었나'; },
    marginchg: function () { return '영업이익률이 가장 좋아진 회사 / 1년 전과 비교'; },
    kqrel: function () { return '코스닥 vs 코스피 / 어디가 더 많이 올랐나'; },
    fedpath: function () { return '미국 기준금리 vs 2년 국채 금리 / 시장은 인하를 예상할까'; },
    investor: function (o) { return (o === 'KOSDAQ' ? '코스닥' : '코스피') + ' 개인·외국인·기관 / 누가 사고 누가 팔았나'; },
    buyback: function () { return '자사주 사겠다고 / 가장 크게 발표한 회사'; },
    insider: function () { return '미국 CEO·임원 주식 매수 / 자기 회사 주식을 산 곳'; },
    ipo: function () { return '공모주 성적표 / 공모가보다 올랐을까'; },
    qtop: function (o, r) { return (o === 'us' ? '미국' : MK(o) || '코스피') + ' 시총 TOP 10 / ' + r.o.qq + '분기 장사는 어땠나'; },
    closing: function (o, r) { return r.o.day + ' ' + (o === 'KOSDAQ' ? '코스닥' : '코스피') + ' / 오늘 얼마나 움직였나'; },
    intra: function (o, r) { return IDXN[o || 'KOSPI'] + ', 해마다 크게 빠졌다 / 그래도 ' + r.o.n + '해 중 ' + r.o.up + '해는 올랐다'; },
    holdloss: function (o, r) { var ps = (r && r.o.pts) || [], a = ps[0], b = ps[ps.length - 1];
      return a && b && b.x > a.x ? IDXN[o || 'KOSPI'] + ' ' + a.x + '년 들고 있으면 / ' + a.v.toFixed(0) + '%는 손해, ' + b.x + '년 버티면?' : IDXN[o || 'KOSPI'] + ' 오래 들고 있으면 / 손해 볼 확률은 얼마나 줄까'; },
    dca: function (o) { return '매달 10만 원 vs 한 번에 / ' + IDXN[o || 'KOSPI'] + ' 10년 뒤 얼마가 됐나'; },
    pxearn: function (o, r) { return first(r) + ' 주가는 / 이익을 따라갔을까'; },
    per100: function (o) { return (o === 'us' ? '미국' : MK(o) || '코스피') + ' 100원 팔아서 / 손에 쥐는 돈'; },
    debt: function (o) { return (o === 'us' ? '미국' : MK(o) || '코스피') + ' 회사 재산 100 중 / 빚은 얼마일까'; },
    divhist: function (o, r) { return first(r) + ' 배당 / 10년 동안 어떻게 바뀌었나'; },
    missed: function (o) { return IDXN[o || 'KOSPI'] + ' 가장 좋은 주 몇 번만 놓쳐도 / 10년 수익이 이만큼 준다'; },
    totret: function (o, r) { return first(r).split(',')[0] + ' 배당까지 받으면 / 10년 성적은'; },
    corr: function () { return '자산끼리 같이 움직일까 / 주식·금·코인·환율 비교'; },
    movers: function (o) { return (o === 'krtop' ? '코스피 시총 상위 10' : o === 'ussemi' ? '미국 반도체주' : '세계 증시') + ' / 오늘 어디가 오르고 내렸나'; },
    idxyear: function (o, r) { return first(r).replace(/ 올해 최고.*/, '') + ' 올해 / 최고점과 최저점은 언제였나'; },
    owners: function (o, r) { return first(r) + ' / 누가 주인인가'; },
    salary: function (o, r) {   // 1억 넘게 받은 회사가 있으면 그 이야기 · 증권사가 절반 넘으면 그것도
      var p = ((r && r.o.per) || '').replace(/\(.*\)/, '').replace(/^'\d+년 /, '').trim(), rows = (r && r.o.rows) || [], mk = o === 'kospi' ? '코스피 ' : o === 'kosdaq' ? '코스닥 ' : '';
      var n1 = rows.filter(function (x) { return x.v >= 10000; }).length, ns = rows.filter(function (x) { return /증권/.test(x.n); }).length;
      if (!n1) return mk + '직원 1인 평균 급여 / ' + (p ? p + ' ' : '') + '어디가 가장 많이 줬나';
      return mk + (p ? p + '에만 ' : '') + '1억 넘게 준 회사 ' + n1 + '곳 / ' + (ns * 2 > rows.length ? 'TOP ' + rows.length + ' 중 ' + ns + '곳이 증권사' : '어디일까'); },
    ulop: function (o) { return o === 'loss' ? '상장 안 한 회사 중 / 가장 크게 잃은 곳' : o === 'grow' ? '상장 안 한 회사 중 / 1년 만에 매출 몇 배' : '상장 안 했는데 / 이만큼 번다'; },
    club: function (o) { return o === 'op' ? '영업이익 1조 넘게 번 회사 / 몇 곳이나 될까' : '매출 1조 넘는 상장사 / 몇 곳이나 될까'; },
    turn: function (o) { return o === 'dn' ? '1년 전엔 벌었다 / 지금은 적자인 회사' : '1년 전엔 적자였다 / 지금은 돈 버는 회사'; },
    cashtop: function (o) { return (o === 'kospi' ? '코스피 ' : o === 'kosdaq' ? '코스닥 ' : '') + '현금 가장 많이 쌓아 둔 회사 / TOP 10'; },
    netcash: function (o) { return '빚 다 갚고도 남는 현금 / 시가총액의 몇 %일까'; },
    cashco: function (o, r) { return first(r) + ' 곳간 / 현금과 빚은 얼마나'; },
    abroad: function (o) { return (MK(o) ? MK(o) + ' ' : '') + '매출 대부분을 / 해외에서 버는 회사'; },
    heatq: function (o) { return (MK(o) || '코스피') + ' TOP 15 영업이익 / 1년 전보다 늘었나 줄었나'; },
    ipoline: function () { return '최근 1년 새로 상장한 종목 / 공모가보다 올랐나'; },
    cashmap: function () { return '현금도 많고 / 장사도 잘하는 기업'; },
    divking: function (o, r) { return '미국 배당왕 ' + ((r && r.o.cnt) || '') + '곳'; },
    divaris: function (o, r) { return '미국 배당귀족 ' + ((r && r.o.cnt) || '') + '곳'; },
    vcwall: function (o, r) { return ((r && r.o.vc) || 'VC') + '가 / 초기 투자한 회사들'; },
    scai: function (o) { return 'AI 챗봇 점유율 / ' + ({ ww: '세계', KR: '한국', US: '미국' }[o] || '세계') + '에서 가장 많이 쓰는 챗봇'; },
    scsearch: function (o) { o = o || 'KR'; return ({ ww: '세계', KR: '한국', US: '미국' }[o]) + ' 검색 점유율 / ' + (o === 'KR' ? '구글 vs 네이버' : '구글은 얼마나 쓸까'); },
    scplatform: function (o) { return '인터넷 접속 모바일 vs PC / ' + ({ ww: '세계', KR: '한국', US: '미국' }[o] || '세계') + ', 언제 모바일이 앞섰나'; },
    scvendor: function () { return '삼성 vs 애플 / 휴대폰 점유율, 나라마다 다르다'; },
    scmobileos: function () { return '안드로이드 vs iOS / 나라마다 다르다'; },
    scbrowser: function () { return '인터넷 브라우저 점유율 / 한국·미국·세계 비교'; },
    scsocial: function (o) { return ({ ww: '세계', KR: '한국', US: '미국' }[o || 'KR']) + ' SNS 유입 점유율 / 어느 SNS에서 가장 많이 들어왔나'; },
    appusers: function (o, r) { return ((r && r.o.wname) || '앱') + ' 사용자 순위 / 많이 쓰는 앱은?'; },
    apptime: function (o, r) { return ((r && r.o.wname) || '앱') + ' 사용시간 / 오래 쓰는 앱은?'; },
    apppercap: function (o, r) { return '1인당 사용시간 / ' + ((r && r.o.wname) || '앱') + ', 한 달에 몇 시간?'; },
    cloud3: function () { return '클라우드 3사 매출 / 1년 전과 지금'; },
    scsearch3: function () { return '검색 점유율 / 한국·미국·세계 비교'; },
    scai3: function () { return 'AI 챗봇 점유율 / 한국·미국·세계 비교'; },
    scyoy: function (o) { return ({ ai: 'AI 챗봇', search: '한국 검색', browser: '한국 브라우저', social: '한국 SNS 유입' }[o || 'ai']) + ' 점유율 / 1년 전과 지금 비교'; }
  };
  var D = {}, ONLY = window.__IG_ONLY || '';
  function loadAll() {
    return Promise.all([J('./data/mcap.json'), J('./data/mcap_us.json'), J('./data/rank.json'), J('./data/fx.json')]).then(function (r) {
      D.kr = r[0]; D.us = r[1]; D.rank = r[2]; D.fx = r[3] && Number.isFinite(r[3].usdkrw) && r[3].usdkrw > 0 ? r[3].usdkrw : null; D.fxDay = (r[3] && r[3].asof) || '';
      D.st = (D.kr && D.kr.stocks) || {};
      D.inds = ((D.kr && D.kr.groups && D.kr.groups.industry) || []).slice().sort(function (a, b) { return b.sum - a.sum; });
      D.total = D.inds.reduce(function (s, g) { return s + g.sum; }, 0);
      D.sec = {}; D.inds.forEach(function (g) { g.codes.forEach(function (c) { if (!D.sec[c]) D.sec[c] = (g.short || g.name).trim(); }); });
      D.asof = (D.kr && D.kr.asof) || '';
      return ONLY ? Promise.all([J('./data/flow/index.json'), J('./data/unlisted/index.json').catch(function () { return null; }), J('./data/flow/_seg_ko.json?v=1209s').catch(function () { return null; })]).then(function (r2) {
        D.flow = (r2[0] && r2[0].items) || {};
        Object.keys(D.flow).forEach(function (c) { var it = D.flow[c]; if (it && it.m === 'UL' && window.ulTitle) { var t = window.ulTitle(c, it.n); if (t !== it.n) { D.ulLegal = D.ulLegal || {}; D.ulLegal[c] = it.n; it.n = t; } } });   // 비상장: 브랜드가 익숙한 곳은 브랜드 이름으로 (ul-title.js)
        SEG_MAP = r2[2] || {};                                           // 영어 매출 구분 이름 → 한글 (사업 설명은 우리말로, 상표·제품 이름은 그대로)
        D.ulBrand = {}; ((r2[1] && r2[1].companies) || []).forEach(function (c) { var b = [c.brand, (D.ulLegal || {})[c.code]].filter(Boolean).join(', '); if (b) D.ulBrand[c.code] = b; });   // 법인명으로도 찾게   // 비상장: 익숙한 서비스·브랜드 이름으로도 찾기 (비상장 실적 탭과 같은 목록)
      }) : null;
    });
  }

  var MEMO = {};
  async function earningsQuote() {
    return window.FinanceCards.quote(await JJ('./data/fx_kr.json'));
  }
  function JJ(u) {
    if (!MEMO[u]) {
      var pending = J(u).then(function (data) {
        if (data == null && MEMO[u] === pending) delete MEMO[u];
        return data;
      });
      MEMO[u] = pending;
    }
    return MEMO[u];
  }
  var _qidx = null, _qv = null;
  function QIDX() {     // 실적 탭에 분기 자료가 있는 회사 — {kr: {코드:1}, us: {티커:1}}
    return _qidx || (_qidx = Promise.all([JJ('./data/index.json'), JJ('./data/us/index.json')]).then(function (r) {
      var o = { kr: {}, us: {} }; ((r[0] || {}).companies || []).forEach(function (x) { o.kr[x.code] = 1; }); ((r[1] || {}).companies || []).forEach(function (x) { o.us[x.code] = 1; }); _qv = o; return o;
    }));
  }
  function coOpts(usOk) {      // 회사 고르기 — 실적 탭 자료가 있는 회사 (시총 순, 국내 40 · 미국 20 먼저)
    if (!_qv) QIDX();                     // 목록을 받아 두면 다음부터는 자료 있는 회사만 보인다
    var st = D.st, us = D.us.stocks, okK = function (c) { return !_qv || _qv.kr[c]; }, okU = function (k) { return !_qv || _qv.us[k]; };
    var kr = Object.keys(st).filter(function (c) { return st[c].c && okK(c); }).sort(function (a, b) { return st[b].c - st[a].c; }).map(function (c) { return ['kr:' + c, st[c].n]; });
    if (!usOk) return kr;
    var u = Object.keys(us).filter(function (k) { return us[k].c && okU(k); }).sort(function (a, b) { return us[b].c - us[a].c; }).map(function (k) { return ['us:' + k, ko(k, us[k].n), '', us[k].n]; });
    return kr.slice(0, 40).concat(u.slice(0, 20), kr.slice(40), u.slice(20));
  }
  function coKey(key) { key = key || 'kr:005930'; var us = key.slice(0, 3) === 'us:', code = key.slice(3); return { us: us, code: code, nm: us ? ko(code, enShort((D.us.stocks[code] || {}).n || code)) : (D.st[code] || {}).n || code }; }
  function coFin(k) { return JJ(k.us ? './data/us/' + k.code + '.json' : './data/' + k.code + '.json').catch(function () { return null; }).then(function (d) { if (!d) throw new Error('이 회사는 실적 자료가 없어요 (금융사 등)'); return d; }); }
  function coPx(k) {           // 주간 종가 약 10년 + 최근 일별 종가 마지막 하나 (액면분할 반영)
    return JJ('./data/chart/' + (k.us ? 'us' : 'kr') + '/' + k.code + '.json').then(function (j) {
      if (!j || !j.w || j.w.length < 60) throw new Error('주가 기록이 짧아요');
      var w = j.w.slice(), dl = (j.d || [])[j.d.length - 1]; if (dl && dl[0] > w[w.length - 1][0]) w.push(dl); return w;
    });
  }
  function idxW(code) { return JJ('./data/chart/idx/' + code + '.json').then(function (j) { var w = (j.w || []).slice(), dl = (j.d || [])[(j.d || []).length - 1]; if (dl && dl[0] > w[w.length - 1][0]) w.push(dl); return w; }); }
  function yEnd(w) { var o = {}; w.forEach(function (p) { o[Math.floor(p[0] / 1e4)] = p; }); return o; }    // 해마다 마지막 주
  var IDX4 = [['KOSPI', '코스피'], ['KOSDAQ', '코스닥'], ['SPX', 'S&P 500'], ['NDX', '나스닥 100']];
  function fmtD(k) { var s = String(k); return "'" + s.slice(2, 4) + '.' + (+s.slice(4, 6)) + '/' + (+s.slice(6)); }
  function QLAB(rows) {        // 현금 카드 왼쪽 아래 — "'26년 3분기 기준" (가장 많은 회사의 보고서 분기)
    var c = {}; rows.forEach(function (r) { if (r.p) c[r.p] = (c[r.p] || 0) + 1; });
    var p = Object.keys(c).sort(function (a, b) { return c[b] - c[a] || (b > a ? 1 : -1); })[0] || '';
    var m = /^(\d{4})\.(\d)Q$/.exec(p); return m ? "'" + m[1].slice(2) + '년 ' + (m[2] === '4' ? '4분기(연말)' : m[2] + '분기') + ' 기준' : '';
  }
  var _scr = null;
  function SCREEN() {
    return _scr || (_scr = JJ('./data/screen.json').then(function (s) {
      var F = s.fields, o = {}; s.rows.forEach(function (r) { var x = {}; F.forEach(function (f, i) { x[f] = r[i]; }); o[x.code] = x; }); return o;
    }));
  }
  // 미국 시총 상위 100 의 올해 수익률 — 종목별 일별 종가(data/chart/us)에서 작년 마지막 종가 대비로 계산
  var _usy = null;
  function USY() {
    return _usy || (_usy = (function () {
      var st = D.us.stocks, y0 = +D.asof.slice(0, 4) * 10000;
      var top = Object.keys(st).filter(function (k) { return st[k].c; }).sort(function (a, b) { return st[b].c - st[a].c; }).slice(0, 100);
      return Promise.all(top.map(function (t) { return J('./data/chart/us/' + t + '.json'); })).then(function (js) {
        return top.map(function (t, i) {
          var d = (js[i] && js[i].d) || [], b = d.filter(function (p) { return p[0] < y0; }).slice(-1)[0], e = d[d.length - 1];
          return { t: t, n: ko(t, st[t].n), c: st[t].c, sec: SECTOR_US[st[t].s] || st[t].s || '기타', y: b && e ? (e[1] / b[1] - 1) * 100 : null };
        });
      });
    })());
  }
  // 바닥 글: 최신 분기면 '26년 2분기, 1년치(연간 보고서)면 '26년
  // 매출 구분을 이번 분기 숫자가 아니라 누적·연간 비중으로 나눈 카드는 바닥 글에 밝힌다 (예: '매출 구분은 1~9월 비중')
  function segNote(f) {
    var n = f && f.seg_note; if (!n || !(f.segs || []).length) return '';
    n = String(n).replace('매출 종류는', '매출 구분은').replace(' 누적', '').replace(/연간\((\d{2})(\d{2})-\d{2}-\d{2}\)/, "'$2년 연간");
    return ' · ' + n;
  }
  function flowPeriod(f) {
    if (f.start && f.end) {
      var a = new Date(f.start), b = new Date(f.end), days = (b - a) / 864e5, y = String(b.getFullYear()).slice(2);
      if (days > 300) {                                                 // 1년치: 1~12월이면 '25년, 회계연도가 다르면 실제 달 ('25.10~'26.9월)
        var s1 = a.getMonth() + (a.getDate() > 20 ? 1 : 0), y1 = a.getFullYear() + (s1 > 11 ? 1 : 0); s1 = s1 % 12;
        var e1 = b.getMonth() - (b.getDate() < 10 ? 1 : 0), y2 = b.getFullYear() - (e1 < 0 ? 1 : 0); e1 = (e1 + 12) % 12;
        return s1 === 0 && e1 === 11 && y1 === y2 ? "'" + String(y2).slice(2) + '년' : "'" + String(y1).slice(2) + '.' + (s1 + 1) + "~'" + String(y2).slice(2) + '.' + (e1 + 1) + '월';
      }
      // 달력 분기(1~3월·4~6월…)와 딱 맞을 때만 'N분기'. 회계연도가 다른 회사(엔비디아 5~7월 등)는 실제 달로 적는다 — 'N분기'로 쓰면 아직 안 나온 분기로 오해한다
      var sm = a.getMonth() + (a.getDate() > 20 ? 1 : 0), sy = a.getFullYear() + (sm > 11 ? 1 : 0); sm = sm % 12;
      var em = b.getMonth() - (b.getDate() < 10 ? 1 : 0), ey = b.getFullYear() - (em < 0 ? 1 : 0); em = (em + 12) % 12;
      if (sm % 3 === 0 && em === sm + 2 && sy === ey) return "'" + String(ey).slice(2) + '년 ' + (sm / 3 + 1) + '분기';
      if (sm % 3 === 0 && em % 3 === 2 && em > sm && sy === ey) return "'" + String(ey).slice(2) + '년 ' + (sm / 3 + 1) + '~' + (em + 1) / 3 + '분기';   // 누적 (1~9월 → 1~3분기)
      return sy === ey ? "'" + String(ey).slice(2) + '년 ' + (sm + 1) + '~' + (em + 1) + '월' : "'" + String(sy).slice(2) + '.' + (sm + 1) + "~'" + String(ey).slice(2) + '.' + (em + 1) + '월';
    }
    return f.q ? "'" + String(f.y).slice(2) + '년 ' + f.q + '분기' : "'" + String(f.y).slice(2) + '년';
  }
  // 해외: 회계연도가 달력과 다른 회사는 그 회사가 부르는 분기를 괄호로 (엔비디아 '26년 8~10월 → 회계연도 '27년 3분기)
  function fiscalNote(f, ud) {
    var rows = ud && ud.quarterly;
    if (!f.end || !f.start || !rows || !rows.length || (new Date(f.end) - new Date(f.start)) / 864e5 > 120) return '';
    var m = rows.filter(function (x) { return x.rev && Math.abs(x.rev - f.rev) <= Math.abs(f.rev) * 0.003; }).pop(), y, q;
    if (m) { y = m.y; q = m.q; }
    else if (f.pr) { var l = rows[rows.length - 1]; y = l.y + (l.q === 4 ? 1 : 0); q = l.q % 4 + 1; }   // 10-Q 전 실적 발표 — 실적 탭 마지막 분기의 다음
    else return '';
    var b = new Date(f.end), em = b.getMonth() - (b.getDate() < 10 ? 1 : 0), ey = b.getFullYear() - (em < 0 ? 1 : 0); em = (em + 12) % 12;
    if (y === ey && q === Math.floor(em / 3) + 1) return '';                // 달력 분기와 같으면 적지 않는다
    return " (회계연도 '" + String(y).slice(2) + '년 ' + q + '분기)';
  }
  function SANKEY_OPTS() {
    if (ONLY && D.flow) {
      var cap = function (k) { var x = D.flow[k]; return x.m === 'KR' ? ((D.st[k] || {}).c || 0) : x.m === 'US' ? ((D.us.stocks[k] || {}).c || 0) * D.fx / 1e4 : 0; };
      var pre = { KR: 'kr:', US: 'us:', UL: 'ul:' };
      return Object.keys(D.flow).sort(function (a, b) { return cap(b) - cap(a) || String(D.flow[a].n).localeCompare(String(D.flow[b].n), 'ko'); }).map(function (k) { var x = D.flow[k]; return [(pre[x.m] || 'kr:') + k, x.m === 'US' ? ko(k, x.n) : x.n, x.m === 'UL' ? (D.ulBrand || {})[k] || '' : '', x.m === 'US' ? x.n : '']; });   // [키, 보이는 이름, 서비스·브랜드(비상장), 영어 이름(해외: 찾기용)]
    }
    var st = D.st, kr = Object.keys(st).filter(function (c) { return c.slice(-1) === '0' && st[c].c; }).sort(function (a, b) { return st[b].c - st[a].c; }).slice(0, 15)
      .map(function (c) { return ['kr:' + c, st[c].n]; });
    var us = D.us.stocks, u = Object.keys(us).filter(function (k) { return us[k].c; }).sort(function (a, b) { return us[b].c - us[a].c; }).slice(0, 12)
      .map(function (k) { return ['us:' + k, ko(k, us[k].n)]; });
    return kr.concat(u);
  }

  // 회사 묶음의 최근 연도 영업이익률 막대 — L: [[코드, 이름, 상장사면 1, 로고 없으면 0]] (비상장은 data/unlisted)
  function MARGINS(L, h1, note) {
    return Promise.all(L.map(function (x) { return JJ(x[2] ? './data/' + x[0] + '.json' : './data/unlisted/' + x[0] + '.json').catch(function () { return null; }); })).then(function (js) {
      var yr = 0, old = [], rows = js.map(function (d, i) {
        var a = d && d.annual && d.annual.filter(function (r) { return r.rev > 0 && r.op != null; }).slice(-1)[0]; if (!a) return null;
        yr = Math.max(yr, a.p); var m = a.op / a.rev * 100;
        return { code: L[i][0], kr: L[i][2], nologo: L[i][3] === 0, n: L[i][1], p: a.p, v: m, lab: (m < 0 ? '−' : '') + Math.abs(m).toFixed(1) + '%', c: m >= 0 ? '#E0A43A' : '#D9677B' };
      }).filter(Boolean);
      rows.forEach(function (r) { if (r.p < yr) old.push(r.n + " '" + String(r.p).slice(2)); });
      rows.sort(function (a, b) { return b.v - a.v; });
      return Promise.all(rows.map(function (r) { return r.nologo ? r : img(r.kr ? './logo/kr/' + r.code + '.png' : './logo/unlisted/' + r.code + '.png').then(function (i) { r.logo = i; return r; }); })).then(function () {   // 로고 파일이 없는 곳(4번째 0)은 받지 않는다
        return { fn: 'bars', o: { h1: h1, rows: rows }, src: "'" + String(yr).slice(2) + '년 영업이익률 · 감사·사업보고서 (DART)' + (note ? ' · ' + note : '') + (old.length ? ' · ' + old.join(', ') + '년' : '') };
      });
    });
  }
  function eok(v) { return v >= 1e4 ? (v / 1e4).toFixed(1) + '조' : Math.round(v).toLocaleString() + '억'; }
  function pricedOffers(j) {
    return (j.items || []).filter(function (r) { return r.adjusted > 0 && r.now > 0 && r.list; });
  }
  function offerInfo(j, rows) {
    return 'KRX KIND · 수정공모가와 종가를 비교한 ' + rows.length + '곳 · 비교 기준이 없는 ' + (j.items.length - rows.length) + '곳 제외';
  }
  function ipoPct(v) { var n = Math.round(v); return (n > 0 ? '+' : '') + n + '%'; }
  function pct1(v) { return (v > 0 ? '+' : '') + v.toFixed(v !== 0 && Math.abs(v) < 0.05 ? 2 : 1) + '%'; }   // 0.05% 안쪽은 '+0.0%' 대신 두 자리
  var IDXOPT = [['KOSPI', '코스피'], ['KOSDAQ', '코스닥'], ['SPX', 'S&P 500'], ['NDX', '나스닥 100'], ['SOX', '필라델피아 반도체'], ['N225', '닛케이 225']];
  var IDXN = { IXIC: '나스닥' }; IDXOPT.forEach(function (x) { IDXN[x[0]] = x[1]; });   // 나스닥 종합(IXIC)은 하루 등락 카드에만
  // 지수: 주별(약 10년) + 일별(최근 1년)을 합친 종가
  function IDXS(code) {
    return JJ('./data/chart/idx/' + code + '.json').then(function (j) {
      var m = {}; (j.w || []).forEach(function (p) { m[p[0]] = p[1]; }); (j.d || []).forEach(function (p) { m[p[0]] = p[1]; });
      return Object.keys(m).map(Number).sort(function (a, b) { return a - b; }).map(function (k) { return [k, m[k]]; });
    });
  }
  function IDXY(code) {
    var y0 = +D.asof.slice(0, 4) * 10000;
    return IDXS(code).then(function (p) { var b = p.filter(function (x) { return x[0] < y0; }).slice(-1)[0], e = p[p.length - 1]; return b ? (e[1] / b[1] - 1) * 100 : 0; });
  }

  /* ---- 경제 지표 (data/econ) ---- */
  var ECON_IDS = ['krdash', 'usdash', 'exportboard', 'exportitem', 'kconsumer', 'rates', 'fedpath', 'inflation', 'goldkrw', 'commod', 'race1y', 'travel'];
  var TRADE = [['t_semi', '반도체'], ['t_car', '승용차'], ['t_parts', '자동차 부품'], ['t_batt', '2차전지'], ['t_ship', '선박'], ['t_cosm', '화장품'], ['t_ramen', '라면'], ['t_laver', '조미김 등'],
    ['t_gim', '마른김'], ['t_soju', '소주 등 증류주'], ['t_pharm', '의약품'], ['t_bio', '바이오 의약품'], ['t_phone', '스마트폰'], ['t_oil', '석유제품'], ['t_steel', '철강판'], ['t_display', '디스플레이'],
    ['t_comp', '컴퓨터'], ['t_tire', '타이어'], ['t_food_snack', '과자·빵'], ['t_beauty_dev', '미용기기 등']];
  function ECO(id) {
    return JJ('./data/econ/index.json').then(function (index) {
      // 수집기가 미제공으로 표시한 자료는 빈 값으로 처리한다. 목록 장애 때는 원래 경로로 재시도한다.
      if (index && index.items && (!index.items[id] || index.items[id].ok === false)) return null;
      return JJ('./data/econ/' + id + '.json');
    });
  }
  function sum(a, k) { return a.reduce(function (t, x) { return t + (x[k] || 0); }, 0); }
  function usdE(v) { var e = v / 1e8; return e >= 100 ? Math.round(e).toLocaleString() + '억 달러' : e >= 1 ? e.toFixed(1) + '억 달러' : Math.round(v / 1e4).toLocaleString() + '만 달러'; }
  function manwon(v) { return v >= 1e8 ? (v / 1e8).toFixed(2) + '억 원' : Math.round(v / 1e4).toLocaleString() + '만 원'; }
  function ym(k) { k = +k; if (k > 1e7) k = Math.floor(k / 100); return "'" + String(Math.floor(k / 100)).slice(2) + '년 ' + (k % 100) + '월'; }
  function d8(k) { var s = String(k); return s.slice(0, 4) + '-' + s.slice(4, 6) + '-' + s.slice(6, 8); }
  function ymd(years) { var t = new Date(D.asof); t.setFullYear(t.getFullYear() + years); return +(t.getFullYear() + ('0' + (t.getMonth() + 1)).slice(-2) + ('0' + t.getDate()).slice(-2)); }
  function dnum(k) { k = +k; if (k < 1e7) k = k * 100 + 1; var s = String(k); return new Date(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)).getTime(); }
  // 여러 시리즈를 같은 가로축(0~1)으로 — cut(YYYYMMDD) 이후만

  /* StatCounter 자료 — data/statcounter/{지표}_{지역}.json · 카드 아래에 출처를 꼭 적는다 (CC BY-SA 3.0) */
  /* 와이즈앱·리테일 월간 앱 동향 — data/wiseapp/latest.json · 로고 logo/app/{slug}.png (apps.json) */
  function WA(key) {
    return Promise.all([JJ('./data/wiseapp/latest.json'), JJ('./data/wiseapp/apps.json')]).then(function (r) {
      var it = r[0] && r[0].items && r[0].items[key || r[0].latest]; if (!it || !it.users) throw new Error('앱 자료 준비 중');   // latest: 가장 최근 달 주제 (엔터·패션·SNS … 와이즈앱 주제가 달마다 바뀐다)
      var apps = (r[1] && r[1].apps) || {}, names = {}; (it.users || []).concat(it.time || []).forEach(function (x) { names[x.n] = 1; });
      var logo = {};
      return Promise.all(Object.keys(names).map(function (n) { return apps[n] && !apps[n].none ? img('./logo/app/' + apps[n].slug + '.png').then(function (i) { logo[n] = i; }, function () {}) : null; })).then(function () {
        var m = it.month; return { it: it, logo: logo, src: "'" + m.slice(2, 4) + '년 ' + (+m.slice(5, 7)) + '월 · 와이즈앱' };
      });
    });
  }
  /* 브랜드 로고 (apps.json 의 영문·한글 이름 → logo/app/{slug}.png) — 없으면 빈 자리 없이 그냥 이름만 */
  var BLP = null;
  function BL(names) {
    BLP = BLP || JJ('./data/wiseapp/apps.json');
    return BLP.then(function (a) {
      var apps = (a && a.apps) || {}, out = {};
      return Promise.all(names.map(function (n) { var x = apps[n]; return x && !x.none ? img('./logo/app/' + x.slug + '.png').then(function (i) { if (i) out[n] = i; }, function () {}) : null; })).then(function () { return out; });
    }, function () { return {}; });
  }
  function SC(st, rg) { return JJ('./data/statcounter/' + st + '_' + rg + '.json').then(function (d) { if (!d || !d.months) throw new Error('점유율 자료 준비 중'); return d; }); }
  function SCL(d, n) { var v = d.series[n]; return v && v[v.length - 1] != null ? v[v.length - 1] : 0; }
  function SCTOP(d) { var b = null; Object.keys(d.series).forEach(function (n) { if (n === 'Other' || n === 'Unknown') return; var v = SCL(d, n); if (!b || v > b[1]) b = [n, v]; }); return b || ['', 0]; }
  function SCSRC(d) { var m = d.months[d.months.length - 1]; return "'" + m.slice(2, 4) + '년 ' + (+m.slice(5, 7)) + '월 · StatCounter'; }
  function SCS(d, keys, C, from) {
    var S = keys.filter(function (n) { return d.series[n]; }).map(function (n) {
      return { n: n, c: C[n], d: d.months.map(function (m, i) { return [+m.replace('-', ''), d.series[n][i]]; }).filter(function (x) { return x[1] != null && (!from || x[0] >= +from.replace('-', '')); }) };
    });
    S.cut = +((from || d.months[0]).replace('-', '') + '01');   // YYYYMMDD
    return S;
  }
  function TL(S, cut) {
    var a = dnum(cut), b = 0;
    S.forEach(function (s) { s.d = s.d.filter(function (x) { return dnum(x[0]) >= a; }); if (s.d.length) b = Math.max(b, dnum(s.d[s.d.length - 1][0])); });
    var P = S.filter(function (s) { return s.d.length > 1; }).map(function (s) {
      var step = Math.max(1, Math.floor(s.d.length / 600));
      return { n: s.n, c: s.c, w: s.w, pts: s.d.filter(function (x, i) { return i % step === 0 || i === s.d.length - 1; }).map(function (x) { var k = String(x[0]); return [(dnum(x[0]) - a) / (b - a), x[1], "'" + k.slice(2, 4) + '.' + (+k.slice(4, 6))]; }) };
    });
    var ya = new Date(a).getFullYear(), yb = new Date(b).getFullYear(), every = yb - ya > 8 ? 2 : 1, ticks = [];
    if (yb - ya >= 2) { for (var y = ya + 1; y <= yb; y++) if ((y - ya) % every === 0) { var t = (new Date(y, 0, 1).getTime() - a) / (b - a); if (t > 0.03 && t < 0.97) ticks.push([t, "'" + String(y).slice(2)]); } }
    else {   // 2년 안쪽 — 달 눈금. 예전엔 13달까지만 그려서 20달짜리(AI 챗봇)는 뒤쪽 눈금이 비었다
      var da = new Date(a), nm = (new Date(b).getFullYear() - da.getFullYear()) * 12 + new Date(b).getMonth() - da.getMonth() + 1, stp = nm > 14 ? 3 : 2;
      for (var m = 1; m <= nm; m++) { var dd = new Date(da.getFullYear(), da.getMonth() + m, 1), t2 = (dd.getTime() - a) / (b - a); if (t2 > 0.03 && t2 < 0.97 && m % stp === 0) ticks.push([t2, nm > 14 && dd.getMonth() === 0 ? "'" + String(dd.getFullYear()).slice(2) + '년 1월' : (dd.getMonth() + 1) + '월']); }
    }
    P.ticks = ticks; var e = new Date(b); P.end = e.getFullYear() + '-' + ('0' + (e.getMonth() + 1)).slice(-2) + '-' + ('0' + e.getDate()).slice(-2);
    return P;
  }
  // 대시보드: K:[[id, 이름, 종류]] 종류 %·원·$·pt·대 = 값 그대로, yoy = 지수의 1년 변화율(월), yoym = ECOS 월(YYYYMM), exp = 수출 월액
  function dash(K, col) {
    var seen = {};
    return Promise.all(K.map(function (k) { return ECO(k[0]); })).then(function (js) {
      var last = 0, items = [];
      js.forEach(function (j, i) {
        var k = K[i]; if (!j || seen[k[1]]) return;
        var d = j.d, pts, big, chg, up = null;
        if (k[2] === 'yoy' || k[2] === 'yoym') {
          var m = {}; d.forEach(function (x) { m[k[2] === 'yoym' ? x[0] : Math.floor(x[0] / 100)] = x[1]; });
          var ks = Object.keys(m).map(Number).sort(), yv = ks.map(function (q) { return m[q - 100] ? (m[q] / m[q - 100] - 1) * 100 : null; }).filter(function (v) { return v != null; }).slice(-60);
          if (!yv.length) return; pts = yv; big = yv[yv.length - 1].toFixed(1) + '%'; var p12 = yv[yv.length - 13]; chg = p12 != null ? '1년 전 ' + p12.toFixed(1) + '%' : '';
        } else if (k[2] === 'exp') {
          pts = d.slice(-36).map(function (x) { return x[1]; }); var e = d[d.length - 1], p = d.filter(function (x) { return x[0] === e[0] - 100; })[0];
          big = usdE(e[1]); chg = p ? '1년 전보다 ' + pct1((e[1] / p[1] - 1) * 100) : ''; up = p ? e[1] >= p[1] : null;
        } else {
          var cut = ymd(-5), dd = d.filter(function (x) { return (x[0] < 1e7 ? x[0] * 100 + 1 : x[0]) >= cut; }); if (dd.length < 2) return;
          var stp = Math.max(1, Math.floor(dd.length / 200)); pts = dd.filter(function (x, q) { return q % stp === 0 || q === dd.length - 1; }).map(function (x) { return x[1]; });
          var v = dd[dd.length - 1][1], a1 = ymd(-1), o1 = dd.filter(function (x) { return (x[0] < 1e7 ? x[0] * 100 + 1 : x[0]) <= a1; }).slice(-1)[0];
          big = k[2] === '%' ? v.toFixed(2) + '%' : k[2] === '원' ? Math.round(v).toLocaleString() + '원' : k[2] === '$' ? '$' + v.toFixed(2) : k[2] === '대' ? v.toFixed(1) + '백만 대' : v.toFixed(1);
          if (o1) { var df = v - o1[1]; chg = '1년 전 ' + (k[2] === '%' ? o1[1].toFixed(2) + '%' : k[2] === '원' ? Math.round(o1[1]).toLocaleString() + '원' : k[2] === '$' ? '$' + o1[1].toFixed(2) : o1[1].toFixed(1)); up = df >= 0; }
        }
        var lk = d[d.length - 1][0]; lk = lk < 1e7 ? lk * 100 + 1 : lk; if (lk > last) last = lk;
        seen[k[1]] = 1;
        items.push({ n: k[1], sub: j.freq === 'M' ? '월별 · ' + ym(d[d.length - 1][0]) : j.freq === 'W' ? '주별' : '일별', big: big, chg: chg, up: up, pts: pts, c: col });
      });
      if (items.length < 4) throw new Error('지표 자료 준비 중');
      return { fn: 'multiples', o: { h1: '', items: items.slice(0, 8) }, asof: d8(last), tail: '기준 · 최근 5년 흐름 (월별 지표는 발표 시점에 따라 1~2달 늦음)' };
    });
  }
  // 한글 이름이 없는 미국 회사 — 법인 꼬리(Inc.·Corporation·plc …)와 괄호를 떼고, 그래도 길면 앞 두 단어
  function enShort(n) {
    n = String(n || '').replace(/\s*\(.*?\)\s*/g, ' ').replace(/[,.]?\s+(Inc|Incorporated|Corp|Corporation|Company|Co|plc|PLC|Ltd|Limited|N\.V|S\.A|SE|AG|Holdings?|Group|Trust|& Co)\.?$/i, '').trim();
    n = n.replace(/[,.]?\s+(Inc|Corp|Corporation|Company|Holdings?|plc)\.?$/i, '').trim();
    var w = n.split(/\s+/), gen = /^(International|Technologies|Laboratories|Industries|Worldwide|Enterprises|Investment|Realty|Properties|Communications|Pharmaceuticals|Therapeutics|Brands|Systems|Solutions|Services)$/i;
    while (w.length > 2 && w.join(' ').length > 18 && gen.test(w[w.length - 1])) w.pop();
    n = w.join(' ');
    if (n.length > 18) n = n.split(/\s+/).slice(0, 2).join(' ');
    return n;
  }
  // 배당왕·배당귀족 — 연속 배당 인상 연수 (collect_divstreak.py: 야후 배당 기록, 연간 배당 기준 · '+' 는 기록 첫해부터 이어져 실제로는 더 길 수 있음)
  function divCard(lo, hi, form) {
    return Promise.all([JJ('./data/us_divstreak.json'), JJ('./data/us/index.json')]).then(function (a) {
      var j = a[0], ix = a[1]; if (!j || !j.items) throw new Error('배당 기록을 모으는 중이에요');
      var nm = {}; ((ix && ix.companies) || []).forEach(function (c) { nm[c.code] = enShort(c.legal_name || c.name); });
      // 명단·연수는 공개 배당 목록(dividendvision 등)이 먼저 — 야후 배당 기록은 1980년대부터인 회사가 많아 50년 넘는 회사가 잘린다
      var ref = lo >= 50 ? j.kings : j.aris, all = {};
      if (ref && Object.keys(ref).length) Object.keys(ref).forEach(function (t) { var v = ref[t]; all[t] = { t: t, n: v.n, cap: v.capped }; if (!nm[t]) nm[t] = enShort(v.nm); });
      else Object.keys(j.items).forEach(function (t) { var v = j.items[t]; all[t] = { t: t, n: v.n, cap: v.capped }; });
      var rows = Object.keys(all).map(function (t) { return all[t]; })
        .filter(function (r) { return r.n >= lo && r.n <= hi; }).sort(function (x, y) { return y.n - x.n || (x.t < y.t ? -1 : 1); });
      if (!rows.length) throw new Error('해당하는 회사가 없어요');
      var items = rows.map(function (r) {   // 전부 보여 준다
         return { n: divName(r.t, ko(r.t, nm[r.t] || r.t)), alt: r.t, sub: r.n + '년' + (r.cap ? '+' : ''), logoSrc: './logo/us/' + r.t + '.png', c: '#2E9E6B' }; });
      return Promise.all(items.map(function (it) { return img(it.logoSrc).then(function (i) { it.logo = i; }).catch(function () {}); })).then(function () {
        var src = "'" + j.asof.slice(2, 4) + '.' + (+j.asof.slice(5, 7)) + '.' + (+j.asof.slice(8)) + ' 기준';
        if (form === 'bars') {   // 연수 막대 — 같은 연수 회사는 한 줄에 묶는다 (막대 안에 로고) · 오래 올린 연수부터
          var G = [], by = {};
          rows.forEach(function (r, i) { if (!by[r.n]) { by[r.n] = { lab: r.n + '년', v: r.n, items: [] }; G.push(by[r.n]); } by[r.n].items.push({ n: items[i].n, full: DIV_SHORT[r.t] || ko(r.t, nm[r.t] || r.t), logo: items[i].logo }); });
          var NG = Math.min(G.length, K(lo >= 50 ? 'divking' : 'divaris', 'n', 18));
          return { fn: 'yrbars', o: { dividend: true, cnt: rows.length, rows: G.slice(0, NG), c: '#2E9E6B' }, src: src + (NG < G.length ? ' · 오래 올린 ' + NG + '개 연수' : '') };
        }
        if (form === 'decade') {  // 언제부터 올렸나 — 연속 인상이 시작된 연대별로 로고를 쌓는다
          var Y = +j.asof.slice(0, 4) - 1, g = {};
          rows.forEach(function (r, i) { var d = Math.floor((Y - r.n + 1) / 10) * 10; (g[d] = g[d] || []).push(items[i]); });
          return { fn: 'logostack', o: { dividend: true, cnt: rows.length, c: '#2E9E6B', cols: Object.keys(g).sort().map(function (d) { return { n: d + '년대', sub: '부터', items: g[d] }; }) }, src: src };
        }
        return { fn: 'logowall', o: { left: true, dividend: true, cnt: rows.length, more: rows.length - items.length, cols: Math.max(5, Math.ceil(Math.sqrt(items.length * 1.25))), groups: [{ n: '', items: items }],   // 배당귀족과 같은 격자 (회사가 많으면 칸을 늘린다)
            legend: rows.some(function (r) { return r.cap; }) ? "'+' = 확인된 기록 동안 줄곧 올림 (실제로는 더 길 수 있음)" : '' },
          src: "'" + j.asof.slice(2, 4) + '.' + (+j.asof.slice(5, 7)) + '.' + (+j.asof.slice(8)) + ' 기준' };
      });
    });
  }
  // 배당 카드 이름: 긴 이름은 한국에서 흔히 부르는 짧은 이름으로, 그래도 길면 티커로 (칸이 좁아 글자가 작아지지 않게)
  var DIV_SHORT = { GPC: '제뉴인파츠', CINF: '신시내티', KMB: '킴벌리', SWK: '스탠리', ATO: '애트모스', TROW: '티로우', ERIE: '이리', ROP: '로퍼', ES: '에버소스', BEN: '프랭클린', ESS: '에식스', CBSH: '커머스뱅크', SHW: '셔윈', MSEX: '미들섹스', NFG: '내셔널퓨얼' };
  function divName(t, n) { n = DIV_SHORT[t] || n; var w = 0; for (var i = 0; i < n.length; i++) w += /[\u3131-\uD7A3]/.test(n[i]) ? 1 : 0.6; return w > 5.2 ? t : n; }   // 한글 1칸, 영문·숫자 0.6칸
  var DIVF = [['grid', '로고 모음'], ['bars', '연수 막대'], ['decade', '시작한 연대']];
  function ko(code, n) { return (window.US_KO && window.US_KO[code]) || n; }

  var CARDS = [
    { id: 'treemap', name: '한국 증시 지도', icon: '▦', opts: MKT, build: function (mk) {
      var st = D.st, N = K('treemap', 'n', 24), ok = function (c) { return st[c] && st[c].c && (mk === 'all' || st[c].m === mk); };
      var all = D.inds.map(function (g) {
        var cs = g.codes.filter(ok).sort(function (a, b) { return st[b].c - st[a].c; });
        return { g: g, cs: cs, sum: cs.reduce(function (t, c) { return t + st[c].c; }, 0) };
      }).filter(function (x) { return x.sum > 0; }).sort(function (a, b) { return b.sum - a.sum; });
      var total = all.reduce(function (t, x) { return t + x.sum; }, 0);
      var groups = all.slice(0, N).map(function (x) {
        var cs = x.cs, k = 0, acc = 0; while (k < cs.length && (k < 4 || (acc < x.sum * 0.7 && k < (x.sum > total * 0.1 ? 14 : 8)))) { acc += st[cs[k]].c; k++; } var kids = cs.slice(0, k).map(function (c) { return { code: c, n: st[c].n, v: st[c].c, y: st[c].y == null ? 0 : st[c].y, nodata: st[c].y == null }; });
        var rest = cs.slice(k).reduce(function (t, c) { return t + st[c].c; }, 0);
        if (rest > 0) kids.push({ n: '그 외 ' + (cs.length - k) + '곳', v: rest, y: 0, other: true });
        return { n: (x.g.short || x.g.name).trim(), v: x.sum, capTxt: jo(x.sum), kids: kids };
      });
      var top = groups[0], share = Math.round(top.v / total * 100);
      return logos(groups).then(function () {
        return { fn: 'treemap', o: { kicker: '한국 증시 지도', h1: MKN[mk] + ', ' + top.n + josa(top.n, '이', '가') + (share >= 45 ? ' 절반' : ' ' + share + '%'), groups: groups } };
      });
    } },
    { id: 'ranked', name: '올해 많이 오른 종목', icon: '☰', opts: MKT, build: function (mk) {
      var dn = K('ranked', 'ord', 'up') === 'down';
      var st = D.st, rows = Object.keys(st).filter(function (c) { return st[c].c >= 10000 && st[c].y != null && (mk === 'all' || st[c].m === mk); })
        .sort(function (a, b) { return dn ? st[a].y - st[b].y : st[b].y - st[a].y; }).slice(0, K('ranked', 'n', 15));
      var secs = [], col = {};
      rows = rows.map(function (c) { var s = D.sec[c] || '기타'; if (!(s in col)) { col[s] = PAL[secs.length % PAL.length]; secs.push(s); } return { code: c, n: st[c].n, v: st[c].y, sector: s, capTxt: jo(st[c].c), c: col[s] }; });
      return Promise.all(rows.map(function (r) { return img('./logo/kr/' + r.code + '.png').then(function (i) { r.logo = i; }); })).then(function () {
        return { fn: 'ranked', o: { kicker: 'RANKED · ' + MKN[mk], h1: '올해 가장 많이 ' + (dn ? '내린' : '오른') + ' 종목', rows: rows, legend: secs.map(function (s) { return [s, col[s]]; }) } };
      });
    } },
    { id: 'bump', name: '10년 순위 변천', icon: '〰', build: function () {
      var cols = D.rank.cols, y1 = +(Object.keys(cols).filter(function (k) { return k !== 'now'; }).sort().pop()), keys = [];
      for (var y = y1 - 9; y <= y1; y++) keys.push(String(y));
      // '지금' 칸: 시가총액 탭 자료(보통주만)가 더 새것이면 그걸로
      var nowList = (D.kr.kospi || []).filter(function (x) { return x.code.slice(-1) === '0'; }).map(function (x) { return [x.code, x.name, x.cap]; });
      var get = function (k) { return k === 'now' ? nowList : cols[k].kospi; };
      keys.push('now');
      var ser = {};
      keys.forEach(function (k, i) { get(k).slice(0, 10).forEach(function (r, j) { (ser[r[0]] = ser[r[0]] || { code: r[0], n: r[1], ranks: keys.map(function () { return null; }) }).ranks[i] = j + 1; }); });
      var nowTop = get('now').slice(0, 10).map(function (r) { return r[0]; });
      var S = Object.keys(ser).map(function (c) { return ser[c]; }).filter(function (s) { return s.ranks.filter(Boolean).length >= 2 || nowTop.indexOf(s.code) >= 0; });
      // 강조: 지금 TOP 6 (선이 너무 많으면 읽히지 않는다)
      var hi = S.filter(function (s) { return s.ranks[keys.length - 1] && s.ranks[keys.length - 1] <= 6; })
        .sort(function (a, b) { return a.ranks[keys.length - 1] - b.ranks[keys.length - 1]; });
      hi.forEach(function (s, i) { s.hi = true; s.c = HI[i]; });
      S.forEach(function (s) { s.n = s.n.replace(/^POSCO$/, 'POSCO홀딩스'); });
      // 주석: 지금 처음 TOP 10 에 든 회사
      var notes = [], last = keys.length - 1;
      S.forEach(function (s) { if (s.ranks[last] && s.ranks.slice(0, last).every(function (r) { return !r; })) s.isNew = true; });   // 처음 TOP 10 — 그래프 위 글씨 대신 오른쪽 이름 옆에 'NEW' 표시 (선과 겹치지 않게)
      return Promise.all(S.map(function (s) { return img('./logo/kr/' + s.code + '.png').then(function (i) { s.logo = i; }); })).then(function () {
        return { fn: 'bump', o: { kicker: '10년의 순위 싸움', h1: '코스피 TOP 10, 이렇게 바뀌었다', h2: '해마다 마지막 거래일 시가총액 순위',
          cols: keys.map(function (k) { return { label: k === 'now' ? '지금' : "'" + k.slice(2) }; }), series: S, notes: [],
          src: "한국거래소 연말 시가총액 · 마지막 칸은 " + md(D.asof) + ' 종가' } };
      });
    } },
    { id: 'dumbbell', name: '연초 대비 지금', icon: '⇢', build: function () {
      var st = D.st, rows = Object.keys(st).filter(function (c) { return st[c].c && st[c].y != null; }).sort(function (a, b) { return st[b].c - st[a].c; }).slice(0, K('dumbbell', 'n', 15))
        .map(function (c) { return { code: c, n: st[c].n, v1: st[c].c / 1e4, v0: st[c].c / 1e4 / (1 + st[c].y / 100), y: st[c].y }; });
      var mx = Math.max.apply(null, rows.map(function (r) { return Math.max(r.v0, r.v1); })) * 1.08;
      return Promise.all(rows.map(function (r) { return img('./logo/kr/' + r.code + '.png').then(function (i) { r.logo = i; }); })).then(function () {
        return { fn: 'dumbbell', o: { kicker: '올해의 성적표', h1: '시총 TOP ' + rows.length + ', 연초 대비 지금', h2: '점 두 개 사이가 올해 늘거나 줄어든 시가총액', rows: rows, max: mx,
          src: md(D.asof) + ' 종가 · 연초 값은 올해 수익률로 역산' } };
      });
    } },
    { id: 'voronoi', name: '미국 증시 지도', icon: '⬡', build: function () {
      var st = D.us.stocks, top = Object.keys(st).filter(function (k) { return st[k].c; }).sort(function (a, b) { return st[b].c - st[a].c; }).slice(0, K('voronoi', 'n', 50));
      var g = {}, order = [];
      top.forEach(function (k) { var s = SECTOR_US[st[k].s] || st[k].s || '기타'; if (!g[s]) { g[s] = []; order.push(s); } g[s].push({ code: k, n: st[k].n, ko: ko(k, st[k].n), v: st[k].c, cap: usd(st[k].c) }); });
      var groups = order.map(function (s) { return { g: s, v: g[s].reduce(function (t, x) { return t + x.v; }, 0), kids: g[s] }; });
      var tot = groups.reduce(function (s, x) { return s + x.v; }, 0);
      var bound = circle(540, 700, 352, 96), G = best(bound, groups.map(function (x) { return x.v; }), 300, 3);
      groups.forEach(function (x, i) {
        x.poly = G[i];
        if (x.poly.length < 3) { x.kids = []; return; }
        var K = x.kids.length > 1 ? best(x.poly, x.kids.map(function (k) { return k.v; }), 220, 2) : [x.poly];
        x.kids.forEach(function (k, j) { k.poly = K[j]; });
      });
      var tech = groups.filter(function (x) { return x.g === '기술'; })[0], ts = tech ? Math.round(tech.v / tot * 100) : 0;
      return Promise.all([].concat.apply([], groups.map(function (x) { return x.kids.map(function (k) { return img('./logo/us/' + k.code + '.png').then(function (i) { k.logo = i; }); }); }))).then(function () {
        return { fn: 'voronoi', o: { kicker: '미국 증시 지도', h1: '미국 시총 TOP ' + top.length + ', ' + (ts >= 50 ? '절반 넘게 기술주' : '기술주가 ' + ts + '%'), h2: '조각 넓이 = 시가총액 · 색 = 업종',
          cells: groups, colors: SC_US, legend: groups.map(function (x) { return [x.g, '$' + (x.v / 1e4).toFixed(1) + 'T']; }),
          src: '나스닥 종목 검색표 업종 · ' + md(D.us.asof) + ' 종가' } };
      });
    } },
    { id: 'radial', name: '한 바퀴 수익률', icon: '✺', build: function () {
      var st = D.st, rows = Object.keys(st).filter(function (c) { return st[c].c && st[c].y != null; }).sort(function (a, b) { return st[b].c - st[a].c; }).slice(0, K('radial', 'n', 20))
        .map(function (c) { return { code: c, n: st[c].n, v: st[c].y, c: '#D6362C' }; });
      var up = rows.filter(function (r) { return r.v > 0; }).length;
      return Promise.all(rows.map(function (r) { return logo(r); })).then(function () { return { fn: 'radial', o: { kicker: '한 바퀴로 보는 올해', h1: '시총 TOP ' + rows.length + ', 올해 수익률', h2: '막대 길이 = 연초 대비 수익률 (파랑은 마이너스)', rows: rows, max: 120,
        centerTop: 'TOP ' + rows.length + ' 중', centerBig: up + '곳 상승', src: md(D.asof) + ' 종가 (올해 수익률이 없는 금융주 등은 빠짐)' } }; });
    } },
    { id: 'thennow', name: '30년 전과 지금', icon: '⇄', build: function () {
      var cols = D.rank.cols, first = Object.keys(cols).sort()[0];
      var nowList = (D.kr.kospi || []).filter(function (x) { return x.code.slice(-1) === '0'; });
      var nowRank = {}; nowList.forEach(function (x, i) { nowRank[x.code] = i + 1; });
      var TN = K('thennow', 'n', 10), right = nowList.slice(0, TN).map(function (x) { return { key: x.code, code: x.code, n: x.name, cap: jo(x.cap) }; });
      var left = cols[first].kospi.slice(0, TN).map(function (r) {
        var f = FATE95[r[0]], succ = f ? f[0] : r[0], nm = f ? f[1] : r[1], rk = succ && nowRank[succ];
        return { key: succ || r[0], n: r[1], cap: jo(r[2]), fate: succ ? (nm + ' · ' + (rk ? '지금 ' + rk + '위' : '지금 시총 순위 밖')) : nm };
      });
      var kept = left.filter(function (l) { return right.some(function (r) { return r.key === l.key; }); });
      return Promise.all(right.map(function (r) { return img('./logo/kr/' + r.code + '.png').then(function (i) { r.logo = i; }); })).then(function () {
        return { fn: 'thenNow', o: { kicker: (+D.asof.slice(0, 4) - +first) + '년 전과 지금', h1: first + '년 코스피 TOP ' + TN + ', 지금은?',
          h2: kept.length === 1 ? (+D.asof.slice(0, 4) - +first) + '년을 버틴 건 ' + kept[0].n + ' 하나' : '지금도 TOP ' + TN + ' 인 곳은 ' + kept.length + '곳',
          left: left, right: right, leftLabel: first + '년', rightLabel: D.asof.slice(0, 4) + '년', note: '',
          src: '한국거래소 연말 시가총액 · ' + D.asof.slice(0, 4) + '년은 ' + md(D.asof) + ' 종가' } };
      });
    } },
    { id: 'compare', name: '크기 비교', icon: '◯', build: function () {
      if (!D.fx) return Promise.reject(new Error('환율 자료를 확인할 수 없습니다.'));
      var us = D.us.stocks, topUS = Object.keys(us).filter(function (k) { return us[k].c; }).sort(function (a, b) { return us[b].c - us[a].c; })[0];
      var big = us[topUS].c * 1e8 * D.fx / 1e12, kr = D.total / 1e4, sam = D.st['005930'].c / 1e4, hy = D.st['000660'].c / 1e4;
      var nm = ko(topUS, us[topUS].n), n = Object.keys(D.st).length, r1000 = Math.floor(n / 100) * 100;
      var J2 = function (v) { return Math.round(v).toLocaleString() + '조'; };
      return Promise.all([img('./logo/us/' + topUS + '.png'), img('./logo/kr/005930.png'), img('./logo/kr/000660.png')]).then(function (L) {
        var items = [{ n: nm, cap: J2(big), v: big, c: '#4A5A78', logo: L[0] }, { n: '한국 증시 전체', cap: J2(kr), v: kr, c: '#C0392B', times: nm + '의 ' + Math.round(kr / big * 100) + '%' },
          { n: '삼성전자', cap: J2(sam), v: sam, c: '#1428A0', logo: L[1], times: nm + '의 ' + Math.round(sam / big * 100) + '%' }, { n: 'SK하이닉스', cap: J2(hy), v: hy, c: '#E3262B', logo: L[2], times: nm + '의 ' + Math.round(hy / big * 100) + '%' }];
        if (kr > big) items = [items[1], items[0], items[2], items[3]];
        return { fn: 'compare', o: { kicker: '크기 비교', h1: kr < big ? nm + ' 하나가 한국 증시 전체보다 크다' : '한국 증시 전체가 ' + nm + '보다 크다',
          h2: '원 넓이 = 시가총액 · 환율 ' + Math.round(D.fx).toLocaleString() + '원', items: items,
          note: kr < big ? '코스피·코스닥 ' + r1000.toLocaleString() + '여 종목을 다 합쳐도 ' + nm + '의 ' + Math.round(kr / big * 100) + '%' : '',
          src: md(D.asof) + ' 종가 · 원화 환산' } };
      });
    } },
    /* ---------------- 2차: 실적 · 지수 · 수익률 · 주주 · 포트폴리오 · 미국 · 맞수 ---------------- */
    { id: 'sankey', name: '돈의 흐름', icon: '⤳', opts: function () { return SANKEY_OPTS(); }, build: function (key) {
      var us = key.slice(0, 3) === 'us:', ul = key.slice(0, 3) === 'ul:', code = key.slice(3);
      var won = function (v) { var a = Math.abs(v); return (v < 0 ? '-' : '') + (a >= 1e4 ? (a / 1e4).toFixed(a >= 1e6 - 500 ? 0 : 1) + '조' : a < 9.95 && a >= 0.05 ? a.toFixed(1).replace(/\.0$/, '') + '억' : Math.round(a).toLocaleString() + '억'); };   // 10억 아래는 소수 한 자리 (0.5억을 1억으로 올리지 않게)   // 1~99.9조는 소수 한 자리, 100조부터는 정수
      if (us && !D.fx) return Promise.reject(new Error('환율 자료를 확인할 수 없습니다.'));
      var money = us ? function (v) { return won(v * D.fx / 100); } : won;      // 해외: 백만달러 × 오늘 환율 → 억원
      // 세부 손익(data/flow)이 있으면 매출원가·판관비·연구개발비·법인세까지 나눈 그림으로
      return JJ('./data/flow/' + code + '.json').then(function (f) {
        if (D.flow && !D.flow[code]) throw new Error('값 검증 중인 회사예요 — 두 출처 숫자가 맞으면 자동으로 올라와요');   // 검증 통과(목록에 있는) 카드만 그린다
        var cumNote = '';
        // 12개월 연간 공시는 이미 한 해 전체다. 누적 선택 때도 연간 기준을 유지한다.
        var annualUL = ul && f && f.start && f.end && (Date.parse(f.end) - Date.parse(f.start)) / 86400000 > 300;
        if (window.__flowCum && f && !annualUL) {               // '누적' 보기 — 같은 보고서의 누적 칸(1~9월 등). 누적 자료가 없는 카드는 분기 그대로 그리고 그렇다고 적는다
          if (f.cum && f.cum.rev && f.cum_ok && f.cum_ok === f.src) {   // 주요계정 API로 다시 맞춰 본 누적만 (flow_cum.py --verify)
            f = Object.assign({}, f, f.cum, { segs: f.cum_segs || f.cum.segs || [], items: [], items_from: null, seg_note: null, rnd: null, sm: null, ga: null });
            ['cogs', 'gross', 'sga', 'tax', 'pretax'].forEach(function (k) { if (f.cum[k] == null) f[k] = null; });   // 누적에 없는 칸은 분기 숫자가 섞이지 않게 비운다
            cumNote = ' 누적';
          } else cumNote = ' (누적 자료 없음 · 분기)';
        }
        // 순이익이 DART 재무제표 API 값과 다르면(매출·영업이익은 같은데) API 쪽 — 원문에서 다른 줄(계속영업 등)을 잡은 경우 (태림포장 '26.3Q)
        var XC = f && !cumNote && !f.ccy_note && f.xcheck, xt = f ? Math.max(0.6, Math.abs(f.rev || 0) * 0.005) : 0;
        if (XC && XC.ni != null && f.ni != null && Math.abs(XC.rev - f.rev) <= xt && Math.abs(XC.op - f.op) <= xt && Math.abs(XC.ni - f.ni) > xt) f = Object.assign({}, f, { ni: XC.ni });
        // 이 기간의 실제 숫자가 아닌 것(다른 기간 비중으로 나눈 매출 구분·영업비용 세부)은 그리지 않는다 — 실제 공시 숫자만
        if (f && f.seg_note) f.segs = [];
        if (f && f.items_from && f.items_from !== '본문') {   // '본문' = 이번 보고서 원문 표 (실제 값)
          var fyr = String(f.end || '').slice(0, 4), annual = f.start && f.end && (new Date(f.end) - new Date(f.start)) / 864e5 > 300;
          if (!(annual && String(f.items_from) === fyr)) f.items = [];        // 연간 카드에 그해 연간 표면 실제 값이라 둔다
        }
        if (f && f.rev > 0 && f.cogs != null && Math.abs(f.rev - f.cogs - f.op) <= f.rev * 0.01 && (f.sga == null || Math.abs(f.rev - f.cogs - f.sga - f.op) > f.rev * 0.01))   // '영업비용' 한 줄로 공시(아크릴·한패스·안랩·LS증권·케이사인): 원가가 아니라 비용 전체 → 매출 → 영업비용 + 영업이익(손실)로 — '영업비용 -0억'이 나오던 것 (2026-12). 판관비 값이 있어도 원가와 겹치면(케이사인 99.2·99.2) 버린다
          f = Object.assign({}, f, { cogs: null, gross: null, sga: f.sga == null ? null : null, items: f.sga == null ? f.items : [], rnd: null, sm: null, ga: null });
        else if (f && f.rev > 0 && f.cogs > f.rev && f.op < 0)   // 매출원가가 매출보다 큰 회사(매출총손실 — 플러그파워·WCP 등): 원가·판관비를 합친 '영업비용' 한 덩어리 → 매출 → 영업비용 + 영업손실 (옛 그림으로 빠지지 않게)
          f = Object.assign({}, f, { cogs: null, gross: null, sga: null, items: [], rnd: null, sm: null, ga: null });
        if (f && f.rev > 0 && f.op < f.rev && f.ni != null && (f.rev - (f.cogs || 0) >= 0 || (f.gross != null && f.sga != null && Math.abs(f.gross - f.sga - f.op) <= f.rev * 0.01))) {        // 영업손실이어도 그린다(손실 모양)
          var nm2 = us ? ko(code, enShort((D.us.stocks[code] || {}).n || code)) : ul && window.ulTitle ? window.ulTitle(code, f.name) : f.name;
          return Promise.all([ul ? img('./logo/unlisted/' + code + '.png').then(function (i) { return { logo: i }; }) : logo({ code: code }, us),
                              us ? JJ('./data/us/' + code + '.json').catch(function () { return null; }) : null]).then(function (rr) {
            var r = rr[0], fq = us ? fiscalNote(f, rr[1]) : '';
            // 매출총이익과 (매출 - 매출원가)가 다르면 맞는 쪽을 고른다 — 매출총이익 - 판관비 = 영업이익이면 매출총이익, 아니면 매출 - 매출원가 (보험사 등 다른 뜻의 GrossProfit)
            var g1 = f.gross, g2 = f.rev - (f.cogs || 0), gross = g1 != null ? g1 : g2;
            if (g1 != null && f.cogs != null && Math.abs(g1 - g2) > f.rev * 0.01) gross = (f.sga != null && Math.abs(g1 - f.sga - f.op) <= f.rev * 0.01) ? g1 : g2;
            if (gross - f.op < -Math.max(0.6, f.rev * 0.005)) { gross = f.rev; f = Object.assign({}, f, { items: [], sga: null, rnd: null, sm: null, ga: null }); }   // 영업이익이 매출총이익보다 크면(기타 영업수익) 원가를 나누지 않고 매출 → 영업비용(매출−영업이익) + 영업이익으로 — 값은 그대로 맞게
            var opex = gross - f.op, items = (f.items || []).filter(function (x) { return !/총계$|합계$/.test(Array.isArray(x) ? x[0] : x.n); }).map(function (x) { return Array.isArray(x) ? { n: flowKo(enKo(krTidy(x[0]))), v: x[1] } : x; });
            if (!items.length) {                      // 영업비용 세부가 따로 없으면 손익계산서 항목으로
              if (f.rnd) items.push({ n: '연구개발비', v: f.rnd });
              if (f.sga) items.push({ n: f.rnd ? '판매·관리비' : '판관비', v: f.sga });
              else { if (f.sm) items.push({ n: '마케팅비', v: f.sm }); if (f.ga) items.push({ n: '일반관리비', v: f.ga }); }
            }
            var used = items.reduce(function (t, x) { return t + x.v; }, 0);
            if (items.length && opex - used > Math.max(opex * 0.001, annualUL ? 0.100001 : 0)) items.push({ n: '기타 영업비용', v: opex - used });   // 세부 합이 모자라면 나머지는 기타로 (숫자 합이 영업비용과 맞게)
            var mg = {}, etc = 0, hasEtc = {};                // 같은 이름은 합치고, '기타 …'는 하나로
            items.forEach(function (x) { if (/^기타/.test(x.n)) { etc += x.v; hasEtc[x.n] = 1; } else mg[x.n] = (mg[x.n] || 0) + x.v; });
            items = Object.keys(mg).map(function (k) { return { n: k, v: mg[k] }; }).sort(function (a, b) { return b.v - a.v; });
            if (items.length > 4) { etc += items.slice(4).reduce(function (t, x) { return t + x.v; }, 0); items = items.slice(0, 4); hasEtc['기타 영업비용'] = 1; }
            if (etc > 0) items.push({ n: Object.keys(hasEtc).length === 1 ? Object.keys(hasEtc)[0] : '기타 영업비용', v: etc });
            used = items.reduce(function (t, x) { return t + x.v; }, 0);
            if (items.some(function (x) { return x.v < 0; })) items = [];   // 세부에 음수(환입 등)가 끼면 막대로 못 그린다 — 세부 없이 영업비용 한 줄로 (값은 그대로 맞게)
            if (opex <= 0 || used > opex * 1.005) items = [];   // 세부 합이 영업비용보다 크면(다른 기준) 숫자를 억지로 줄이지 않고 세부를 뺀다 — 값이 틀리면 안 된다
            var sg = (f.segs || []).map(function (x) { return Array.isArray(x) ? { n: flowShort(flowKo0(segKo(krTidy(x[0]))), true), v: x[1] } : x; }), sgT = sg.reduce(function (t, x) { return t + x.v; }, 0), small = 0;
            if (sgT > f.rev * 1.15 || sgT < f.rev * 0.85) { sg = []; sgT = 0; }   // 매출 구분 합이 총매출과 15% 넘게 다르면(다른 기준) 나누지 않는다 — 값이 틀리면 안 된다
            var sg0 = sg.slice();
            sg = sg.filter(function (x) { if (x.v < sgT * 0.04 || /^기타/.test(x.n)) { small += x.v; return false; } return true; }).slice(0, 6);   // 작은 건 '기타'로
            if (sg.length < 2 && sg0.length >= 2 && sg0.length <= 6) sg = sg0.filter(function (x) { return !/^기타/.test(x.n); }).sort(function (a, b) { return b.v - a.v; });   // 하나만 남으면(메타: 앱 99%·리얼리티 랩스 1%) 작아도 그대로 보여준다
            // 막대 높이 = 금액 그대로: 부문 합이 총매출보다 크면(내부 거래 포함) 줄여 그리지 않고 나누지 않는다, 모자라면 나머지를 '기타'로 채운다
            var sgS = sg.reduce(function (t, x) { return t + x.v; }, 0);
            var sgElim = false;
            if (sgS > f.rev * 1.25) sg = [];                                   // 25% 넘게 크면 기준이 다른 숫자 — 나누지 않는다
            else if (annualUL && sg.length && Math.abs(sgT - f.rev) <= 0.100001) {
              // 억원 한 자리 반올림 차이를 실제 기타매출에 더하지 않는다.
              var omitted = sg0.filter(function (x) { return sg.indexOf(x) < 0; })
                .reduce(function (t, x) { return t + x.v; }, 0);
              if (omitted > 0) sg.push({ n: '기타', v: omitted });
            }
            else if (sgS > f.rev * 1.002) sgElim = true;                       // 부문끼리 사고판 내부 거래 — 넘치는 만큼 '내부거래 제거'로 보여 준다
            else if (sg.length && f.rev - sgS > f.rev * 0.0005) sg.push({ n: '기타', v: f.rev - sgS });
            return { fn: 'sankey3', o: { h1: nm2, segs: sg, segElim: sgElim, rev: f.rev, cogs: f.rev - gross, op: f.op, items: items, ni: f.ni, tax: f.tax, money: function (v) { return v != null && v !== 0 && Math.abs(v) < 0.05 && !us ? '0.1억 미만' : v === 0 || (v != null && Math.abs(v) < 0.05) ? (us ? money(v) : '0.1억 미만') : money(v); }, logo: r.logo, fxNote: us ? '환율 ' + Math.round(D.fx).toLocaleString() + '원' + (D.fxDay ? " ('" + D.fxDay.slice(2, 4) + '. ' + +D.fxDay.slice(5, 7) + '/' + +D.fxDay.slice(8, 10) + ' 기준)' : ' 기준') : '' },
              src: flowPeriod(f) + cumNote + ' 기준' + fq + segNote(f) };
          });
        }
        return null;
      }).then(function (got) { return got || JJ(us ? './data/us/' + code + '.json' : './data/' + code + '.json').then(function (d) {
        if (!d || !d.quarterly || !d.quarterly.length) throw new Error('실적 자료 없음');
        var q = d.quarterly.filter(function (x) { return x.rev > 0 && x.op != null && x.ni != null; }).slice(-1)[0];
        if (!q) throw new Error('실적 자료 없음');
        var nm = us ? ko(code, (D.us.stocks[code] || {}).n || code) : d.name;
        var fy = us && d.fye && d.fye !== 12;
        var period = (fy ? '회계 ' : '') + "'" + String(q.y).slice(2) + '년 ' + q.q + '분기';
        var o = { kicker: '돈의 흐름 · ' + period, h1: q.op > 0 ? nm + ', 100원 팔아 ' + Math.round(q.op / q.rev * 100) + '원 남겼다' : nm + ', 이번 분기는 영업손실',
          rev: q.rev, op: q.op, ni: q.ni, money: money, pct: function (v) { return Math.round(v / q.rev * 100) + '%'; }, period: period };
        return logo({ code: code }, us).then(function (r) { o.logo = r.logo; return { fn: 'sankey', o: o, src: period + ' 실적 기준' }; });
      }); });
    } },
    { id: 'surprise', name: '실적 지도', icon: '▤', build: function () {
      return SCREEN().then(function (S) {
        var st = D.st, per = {}, N = 20;
        var groups = D.inds.slice(0, N).map(function (g) {
          var cs = g.codes.filter(function (c) { return st[c] && st[c].c; }).sort(function (a, b) { return st[b].c - st[a].c; });
          var k = g.sum > D.total * 0.1 ? 6 : 4, kids = cs.slice(0, k).map(function (c) {
            var r = S[c], it = { code: c, n: st[c].n, v: st[c].c };
            if (!r || (r.qOpYoy == null && !r.qTurn)) { it.nodata = true; it.y = 0; return it; }
            per[r.qPeriod] = (per[r.qPeriod] || 0) + 1;
            if (r.qTurn === 1) { it.y = 300; it.lab = '흑자전환'; } else if (r.qTurn === -1) { it.y = -300; it.lab = '적자전환'; }
            else { it.y = r.qOpYoy; it.lab = (r.qOpYoy >= 0 ? '+' : '') + (Math.abs(r.qOpYoy) > 999 ? (r.qOpYoy > 0 ? '999%↑' : '999%↓') : Math.round(r.qOpYoy) + '%'); }
            return it;
          });
          var rest = cs.slice(k).reduce(function (t, c) { return t + st[c].c; }, 0);
          if (rest > 0) kids.push({ n: '그 외', v: rest, y: 0, other: true });
          return { n: (g.short || g.name).trim(), v: g.sum, capTxt: jo(g.sum), kids: kids };
        });
        var all = [].concat.apply([], groups.map(function (g) { return g.kids.filter(function (k) { return !k.other && !k.nodata; }); }));
        var up = all.filter(function (k) { return k.y > 0; }).length, pk = Object.keys(per).sort(function (a, b) { return per[b] - per[a]; })[0] || '';
        return logos(groups).then(function () {
          return { fn: 'treemap', o: { kicker: '최근 분기 실적 지도', h1: '대형주 ' + all.length + '곳 중 ' + up + '곳, 이익 늘었다', groups: groups, k: 1.6,
            legendTitle: '영업이익 1년 전 대비', stops: [-100, -50, 0, 50, 100, 200] }, src: "'" + pk.slice(2, 4) + '년 ' + pk.slice(4) + '분기 실적 기준 (일부 최근 발표분 포함)' };
        });
      });
    } },
    { id: 'margin', name: '영업이익률 TOP', icon: '%', opts: MKT, build: function (mk) {
      return SCREEN().then(function (S) {
        var st = D.st, secs = [], col = {};
        var rows = Object.keys(S).filter(function (c) { var r = S[c]; return st[c] && st[c].c >= 10000 && (mk === 'all' || st[c].m === mk) && r.qRev >= 1000 && r.qMargin != null && r.qMargin <= 90; })
          .sort(function (a, b) { return S[b].qMargin - S[a].qMargin; }).slice(0, K('margin', 'n', 15)).map(function (c) {
            var r = S[c], s = D.sec[c] || '기타'; if (!(s in col)) { col[s] = PAL[secs.length % PAL.length]; secs.push(s); }
            return { code: c, n: st[c].n, v: r.qMargin, lab: Math.round(r.qMargin) + '원', sub: s + ' · 분기 매출 ' + jo(r.qRev), c: col[s] };
          });
        return Promise.all(rows.map(function (r) { return logo(r); })).then(function () {
          var pk = String(S[rows[0].code].qPeriod || '');
          return { fn: 'bars', o: { kicker: '영업이익률 TOP ' + rows.length + ' · ' + MKN[mk], h1: '100원 팔아 가장 많이 남긴 회사', rows: rows, legend: secs.slice(0, 6).map(function (s) { return [s, col[s]]; }) },
            src: "'" + pk.slice(2, 4) + '년 ' + pk.slice(4) + '분기 실적 기준 · 시총 1조·분기 매출 1,000억 이상' };
        });
      });
    } },
    { id: 'world', name: '세계 증시 성적표', icon: '◍', build: function () {
      var IX = [['KOSPI', '코스피', 'KR'], ['KOSDAQ', '코스닥', 'KR'], ['SPX', 'S&P 500', 'US'], ['IXIC', '나스닥 종합', 'US'], ['NDX', '나스닥 100', 'US'], ['DJI', '다우존스', 'US'],
        ['SOX', '필라델피아 반도체', 'US'], ['RUT', '러셀 2000', 'US'], ['N225', '닛케이 225', 'JP'], ['HSI', '항셍', 'HK'], ['SSEC', '상하이 종합', 'CN'], ['KOSPI200', '코스피 200', 'KR']];
      var y0 = +D.asof.slice(0, 4) * 10000;
      return Promise.all(IX.map(function (x) { return JJ('./data/chart/idx/' + x[0] + '.json'); })).then(function (js) {
        var last = '';
        var rows = IX.map(function (x, i) {
          var d = (js[i] && js[i].d) || [], b = d.filter(function (p) { return p[0] < y0; }).slice(-1)[0], e = d[d.length - 1];
          if (!b || !e) return null; if (String(e[0]) > last) last = String(e[0]);
          var v = (e[1] / b[1] - 1) * 100;
          return { code: 'idx:' + x[0], n: x[1], v: v, lab: (v >= 0 ? '+' : '') + v.toFixed(1) + '%', sub: e[1].toLocaleString(undefined, { maximumFractionDigits: 1 }) + 'pt', cc: x[2] };
        }).filter(Boolean).sort(function (a, b) { return b.v - a.v; });
        return Promise.all(rows.map(function (r) { return img('./logo/idx/' + r.cc + '.png').then(function (i) { r.logo = i; }); })).then(function () {
          var kr = rows.map(function (r, i) { return [r, i + 1]; }).filter(function (x) { return x[0].code === 'idx:KOSPI'; })[0];
          return { fn: 'bars', o: { kicker: '세계 증시 성적표', h1: '올해 세계 증시 1등은 ' + rows[0].n, rows: rows, keepAll: true,
            hero: kr ? [kr[1] + '등', '코스피 ' + kr[0].lab + ' · ' + rows.length + '곳 중', '1등 ' + rows[0].n + ' ' + rows[0].lab, kr[0].v >= 0 ? '#D6362C' : '#2B6CD9'] : null }, asof: last.slice(0, 4) + '-' + last.slice(4, 6) + '-' + last.slice(6) };
        });
      });
    } },
    { id: 'quilt', name: '자산별 수익률 퀼트', icon: '▩', build: function () {
      return JJ('./data/returns.json').then(function (R) {
        var it = R.items, cy = +D.asof.slice(0, 4), yrs = [];
        for (var y = cy - 10; y <= cy; y++) yrs.push(String(y));
        var A = [['SPY', 'S&P 500', '#2B6CD9', '#fff', 'S&P'], ['QQQ', '나스닥 100', '#8C6BD8', '#fff', '나스닥'], ['069500', '코스피 200', '#D6362C', '#fff', '코스피'], ['SOXX', '미국 반도체', '#E0A43A', '#111214', '반도체'],
          ['IWM', '미국 소형주', '#5BB0C9', '#111214', '소형주'], ['VEA', '선진국', '#3FAE8C', '#fff', '선진국'], ['GLD', '금', '#F2C94C', '#111214', '금'], ['TLT', '미국 장기채', '#7A8794', '#fff', '장기채'], ['VNQ', '리츠', '#D9677B', '#fff', '리츠']];
        var assets = A.filter(function (a) { return it[a[0]]; }).map(function (a) { return { n: a[1], s: a[4], c: a[2], ink: a[3], years: yrs.map(function (y) { var v = it[a[0]].years[y]; return v == null ? null : v; }) }; });
        var lead = {}; yrs.forEach(function (y, i) { var b = assets.slice().sort(function (p, q) { return (q.years[i] == null ? -1e9 : q.years[i]) - (p.years[i] == null ? -1e9 : p.years[i]); })[0]; lead[b.n] = 1; });
        var asof = (it.SPY && it.SPY.asof) || D.asof;
        return { fn: 'quilt', o: { kicker: '자산별 연간 수익률', h1: yrs.length + '년 동안 1등은 ' + Object.keys(lead).length + '번 주인이 바뀌었다',
          cols: yrs.map(function (y, i) { return i === yrs.length - 1 ? "'" + y.slice(2) + '(올해)' : "'" + y.slice(2); }), assets: assets }, asof: asof };
      });
    } },
    { id: 'growth', name: '10년 전 100만 원', icon: '↗', build: function () {
      return JJ('./data/returns.json').then(function (R) {
        var it = R.items, cy = +D.asof.slice(0, 4), yrs = [];
        for (var y = cy - 10; y <= cy; y++) yrs.push(String(y));
        var A = [['000660', 'SK하이닉스', '#E3262B', 'kr'], ['005930', '삼성전자', '#1428A0', 'kr'], ['QQQ', '나스닥 100', '#8C6BD8', 'idx/US'], ['SPY', 'S&P 500', '#2B6CD9', 'idx/US'],
          ['GLD', '금', '#E0A43A', 'us'], ['069500', '코스피 200', '#3FAE8C', 'idx/KR']];
        var series = A.filter(function (a) { return it[a[0]] && yrs.every(function (y) { return it[a[0]].years[y] != null; }); }).map(function (a) {
          var v = 1e6, vals = [v]; yrs.forEach(function (y) { v *= 1 + it[a[0]].years[y] / 100; vals.push(v); });
          return { n: a[1], c: a[2], vals: vals, lg: a[3] === 'kr' ? './logo/kr/' + a[0] + '.png' : a[3] === 'us' ? './logo/us/' + a[0] + '.png' : './logo/' + a[3] + '.png' };
        });
        var won = function (v) { return v >= 1e8 ? (v / 1e8).toFixed(v >= 1e9 ? 0 : 1) + '억' : Math.round(v / 1e4).toLocaleString() + '만'; };
        var best = series.slice().sort(function (a, b) { return b.vals[b.vals.length - 1] - a.vals[a.vals.length - 1]; })[0];
        return Promise.all(series.map(function (s) { return img(s.lg).then(function (i) { s.logo = i; }); })).then(function () {
          return { fn: 'growth', o: { kicker: yrs[0] + '년 초에 100만 원을 넣었다면', h1: best.n + '였다면 ' + won(best.vals[best.vals.length - 1]) + ' 원',
            cols: ["'" + yrs[0].slice(2) + '초'].concat(yrs.map(function (y, i) { return i === yrs.length - 1 ? '지금' : "'" + y.slice(2) + '말'; })), series: series, money: won }, asof: (it.SPY && it.SPY.asof) || D.asof, tail: '종가 기준 · 배당 재투자' };
        });
      });
    } },
    { id: 'holders', name: '대주주 지분', icon: '◧', build: function () {
      var st = D.st, codes = Object.keys(st).filter(function (c) { return c.slice(-1) === '0' && st[c].c; }).sort(function (a, b) { return st[b].c - st[a].c; }).slice(0, 30);
      return JJ('./data/holders/index.json').then(function (index) {
        // 원래 시총 순서와 후보 30곳을 유지하고 공시 자료가 없는 종목의 요청만 생략한다.
        return Promise.all(codes.map(function (c) {
          return index && index.items && !index.items[c] ? null : JJ('./data/holders/' + c + '.json');
        }));
      }).then(function (hs) {
        var rows = [], asof = '';
        hs.forEach(function (h, i) {
          if (!h || rows.length >= 20 || !h.issued) return;
          var m = (h.major || []).reduce(function (t, x) { return t + (x.pct || 0); }, 0), f = (h.five || []).reduce(function (t, x) { return t + (x.pct || 0); }, 0), tr = (h.treasury || 0) / h.issued * 100;
          var sum = m + f + tr; if (sum > 100) { var k = 100 / sum; m *= k; f *= k; tr *= k; }
          if (h.asof > asof) asof = h.asof;
          rows.push({ code: codes[i], n: st[codes[i]].n, parts: [m, f, tr, Math.max(0, 100 - m - f - tr)] });
        });
        if (!rows.length) throw new Error('주주 구성 자료가 없어요');
        var avg = rows.reduce(function (t, r) { return t + r.parts[0]; }, 0) / rows.length;
        return Promise.all(rows.map(function (r) { return logo(r); })).then(function () {
          return { fn: 'stack100', o: { kicker: '누가 주인인가', h1: '시총 TOP ' + rows.length + ', 최대주주 지분 평균 ' + Math.round(avg) + '%', rows: rows,
            keys: [['최대주주 측', '#C0392B', '#fff'], ['5% 이상 주주', '#E0A43A', '#111214'], ['자기주식', '#7A8794', '#fff'], ['그 외', 'rgba(140,140,140,0.22)', '#8A8F98']] }, asof: asof, tail: '정기보고서 기준' };
        });
      });
    } },
    { id: 'waffle', name: '투자 대가 포트폴리오', icon: '▥', opts: [['berkshire', '워런 버핏'], ['nps', '국민연금'], ['ark', '캐시 우드'], ['gates', '빌 게이츠'], ['pershing', '빌 애크먼'], ['softbank', '소프트뱅크'], ['norges', '노르웨이 국부펀드'], ['bridgewater', '레이 달리오']], build: function (key) {
      return JJ('./data/13f.json').then(function (F) {
        var f = F && F.funds && F.funds[key]; if (!f) throw new Error('자료 없음');
        var C = ['#C0392B', '#2B6CD9', '#E0A43A', '#3FAE8C', '#8C6BD8', '#D9677B', '#5BB0C9', '#7A5B3A', '#9DBA3A'];
        var items = f.holdings.slice().sort(function (a, b) { return b.weight - a.weight; }).slice(0, K('waffle', 'n', 9)).map(function (h, i) { return { n: h.name, w: h.weight, c: C[i], lg: h.logo }; });
        var top = items.reduce(function (t, x) { return t + x.w; }, 0);
        return Promise.all(items.map(function (x) { return x.lg ? img('./logo/' + (x.lg.indexOf('/') > 0 ? x.lg : 'us/' + x.lg) + '.png').then(function (i) { x.logo = i; }) : null; })).then(function () {
          return { fn: 'waffle', o: { kicker: '투자 대가 포트폴리오 · 미국 주식', h1: f.title + ', ' + items[0].n + josa(items[0].n, '이', '가') + ' ' + Math.round(items[0].w) + '%', items: items,
            note: '상위 ' + items.length + '종목이 ' + Math.round(top) + '% · 전체 ' + f.count.toLocaleString() + '종목' }, asof: f.period, tail: '13F 보고 기준' };
        });
      });
    } },
    { id: 'usmap', name: '미국 수익률 지도', icon: '▧', build: function () {
      return USY().then(function (Y) {
        var g = {}, order = [];
        Y.slice(0, K('usmap', 'n', 60)).forEach(function (x) { var s = x.sec; if (!g[s]) { g[s] = []; order.push(s); } g[s].push({ code: x.t, us: true, n: x.n, v: x.c, y: x.y == null ? 0 : x.y, nodata: x.y == null }); });
        var groups = order.map(function (s) { var v = g[s].reduce(function (t, k) { return t + k.v; }, 0); return { n: s, v: v, capTxt: '$' + (v / 1e4).toFixed(1) + 'T', kids: g[s] }; });
        var up = Y.slice(0, K('usmap', 'n', 60)).filter(function (x) { return x.y > 0; }).length;
        return logos(groups).then(function () {
          return { fn: 'treemap', o: { kicker: '미국 증시 지도 · 올해 수익률', h1: '미국 시총 TOP ' + Math.min(Y.length, K('usmap', 'n', 60)) + ', ' + up + '곳 올랐다', groups: groups }, asof: D.us.asof };
        });
      });
    } },
    { id: 'usranked', name: '미국 많이 오른 종목', icon: '☰', build: function () {
      return USY().then(function (Y) {
        var secs = [], col = {};
        var dn = K('usranked', 'ord', 'up') === 'down';
        var rows = Y.filter(function (x) { return x.y != null; }).sort(function (a, b) { return dn ? a.y - b.y : b.y - a.y; }).slice(0, K('usranked', 'n', 15)).map(function (x) {
          if (!(x.sec in col)) { col[x.sec] = SC_US[x.sec] || PAL[secs.length % PAL.length]; secs.push(x.sec); }
          return { code: x.t, n: x.n, v: x.y, lab: (x.y >= 0 ? '+' : '') + Math.round(x.y) + '%', sub: x.sec + ' · 시총 ' + usd(x.c), c: col[x.sec] };
        });
        return Promise.all(rows.map(function (r) { return logo(r, true); })).then(function () {
          return { fn: 'bars', o: { kicker: 'RANKED · 미국 시총 상위 ' + Y.length, h1: '미국 올해 ' + (dn ? '하락률' : '상승률') + ' TOP ' + rows.length, rows: rows, legend: secs.slice(0, 6).map(function (s) { return [s, col[s]]; }) }, asof: D.us.asof };
        });
      });
    } },
    { id: 'rivals', name: '한미 맞수 비교', icon: '⚖', build: function () {
      if (!D.fx) return Promise.reject(new Error('환율 자료를 확인할 수 없습니다.'));
      var P = [['AI 반도체', 'NVDA', '000660'], ['스마트폰', 'AAPL', '005930'], ['자동차', 'TSLA', '005380'], ['검색·포털', 'GOOGL', '035420'], ['메신저·SNS', 'META', '035720'], ['은행', 'JPM', '105560']];
      var J2 = function (v) { return v >= 100 ? Math.round(v).toLocaleString() + '조' : v.toFixed(1) + '조'; };
      var pairs = P.filter(function (p) { return D.us.stocks[p[1]] && D.st[p[2]]; }).map(function (p) {
        var a = D.us.stocks[p[1]].c * D.fx / 1e4, b = D.st[p[2]].c / 1e4;
        return { cat: p[0], a: { code: p[1], n: ko(p[1], D.us.stocks[p[1]].n), v: a, cap: J2(a), c: '#4A5A78' }, b: { code: p[2], n: D.st[p[2]].n, v: b, cap: J2(b), c: '#C0392B' } };
      });
      var mx = Math.max.apply(null, pairs.map(function (p) { return Math.max(p.a.v / p.b.v, p.b.v / p.a.v); }));
      return Promise.all([].concat.apply([], pairs.map(function (p) { return [logo(p.a, true), logo(p.b)]; }))).then(function () {
        return { fn: 'rivals', o: { kicker: '한미 맞수 비교 · 원 넓이 = 시가총액', h1: '같은 업종, 크기는 최대 ' + Math.round(mx) + '배 차이', pairs: pairs }, tail: '종가 기준 · 환율 ' + Math.round(D.fx).toLocaleString() + '원' };
      });
    } },
    /* ---------------- 3차: 분포 · 기여도 · 이익 비중 · 달력 · 월별 · 하락폭 · 산점도 · 배당 · 순위 변화 · 이익 TOP ---------------- */
    { id: 'breadth', name: '지수 vs 내 종목', icon: '▅', opts: MKT, build: function (mk) {
      var st = D.st, ys = Object.keys(st).filter(function (c) { return st[c].y != null && (mk === 'all' || st[c].m === mk); }).map(function (c) { return st[c].y; }).sort(function (a, b) { return a - b; });
      return IDXY(mk === 'kosdaq' ? 'KOSDAQ' : 'KOSPI').then(function (iy) {
        var bins = [], lo = -80, step = 20;
        for (var b = lo; b < 220; b += step) bins.push({ lo: b, hi: b + step, n: 0, tick: (b > 0 ? '+' : '') + b + '%' });
        bins[bins.length - 1].tickEnd = '+220%↑';
        ys.forEach(function (v) { var i = Math.floor((Math.max(lo, Math.min(219.9, v)) - lo) / step); bins[i].n++; });
        var up = ys.filter(function (v) { return v > 0; }).length, beat = ys.filter(function (v) { return v > iy; }).length, med = ys[Math.floor(ys.length / 2)];
        var nm = mk === 'kosdaq' ? '코스닥' : '코스피';
        return { fn: 'hist', o: { kicker: MKN[mk] + ' ' + ys.length.toLocaleString() + '종목 올해 수익률', h1: nm + ' ' + pct1(iy) + ', 종목 중간값은 ' + pct1(med),
          stats: [[up.toLocaleString() + '곳', '올랐다', '#D6362C'], [(ys.length - up).toLocaleString() + '곳', '내렸다', '#2B6CD9'], [Math.round(beat / ys.length * 100) + '%', nm + ' 지수보다 더 오른 종목']],
          bins: bins, mark: { v: iy, label: nm + ' 지수 ' + pct1(iy) }, axis: '올해 수익률' } };
      });
    } },
    { id: 'contrib', name: '누가 시총을 올렸나', icon: '⊕', build: function () {
      var st = D.st, g = Object.keys(st).filter(function (c) { return st[c].y != null && st[c].c; }).map(function (c) { var c1 = st[c].c, c0 = c1 / (1 + st[c].y / 100); return { code: c, n: st[c].n, d: c1 - c0 }; });
      var tot = g.reduce(function (t, x) { return t + x.d; }, 0); g.sort(function (a, b) { return b.d - a.d; });
      var top = g.slice(0, 12), rest = tot - top.reduce(function (t, x) { return t + x.d; }, 0), two = (top[0].d + top[1].d) / tot * 100;
      var rows = top.map(function (x) { return { code: x.code, n: x.n, v: x.d, lab: (x.d >= 0 ? '+' : '') + jo(x.d), sub: '늘어난 시총의 ' + Math.round(x.d / tot * 100) + '%', c: x.d >= 0 ? '#D6362C' : '#2B6CD9' }; });
      rows.push({ n: '그 외 ' + (g.length - 12).toLocaleString() + '종목', v: rest, lab: (rest >= 0 ? '+' : '') + jo(rest), sub: '늘어난 시총의 ' + Math.round(rest / tot * 100) + '%', c: '#9A9890' });
      return Promise.all(rows.map(function (r) { return r.code ? logo(r) : null; })).then(function () {
        return { fn: 'bars', o: { kicker: '올해 늘어난 시가총액 ' + jo(tot), h1: two > 100 ? top[0].n + '·' + top[1].n + ', 둘이 늘린 게 전체보다 많다' : top[0].n + '·' + top[1].n + ', 둘이 ' + Math.round(two) + '%를 올렸다', rows: rows } };
      });
    } },
    { id: 'profitshare', name: '시총 비중 vs 이익 비중', icon: '⇋', build: function () {
      return SCREEN().then(function (S) {
        var st = D.st, rows = D.inds.slice(0, 14).map(function (g) {
          var op = g.codes.reduce(function (t, c) { return t + (S[c] && S[c].op > 0 ? S[c].op : 0); }, 0);
          return { n: (g.short || g.name).trim(), cap: g.sum, op: op };
        });
        var allOp = Object.keys(S).reduce(function (t, c) { return t + (S[c].op > 0 && st[c] ? S[c].op : 0); }, 0);
        rows.forEach(function (r) { r.a = r.cap / D.total * 100; r.b = r.op / allOp * 100; });
        var t = rows[0];
        if (!window.__igOld) return { fn: 'diag', o: { h1: t.n + ', 시총은 ' + Math.round(t.a) + '% 이익은 ' + Math.round(t.b) + '%', pts: rows, left: '시가총액 비중', right: "영업이익 비중('" + String(+D.asof.slice(0, 4) - 1).slice(2) + '년)', ca: '#4A5A78', cb: '#2E9E6B' }, tail: '종가 · 직전 연도 실적 기준' };
        return { fn: 'butterfly', o: { kicker: '덩치와 실속', h1: t.n + ', 시총은 ' + Math.round(t.a) + '% 이익은 ' + Math.round(t.b) + '%', rows: rows,
          left: '시가총액 비중', right: "영업이익 비중('" + String(+D.asof.slice(0, 4) - 1).slice(2) + '년)', ca: '#4A5A78', cb: '#2E9E6B',
          note: '이익보다 시총 비중이 크면 → 앞으로 더 벌 거라고 보는 업종' }, tail: '종가 · 직전 연도 실적 기준' };
      });
    } },
    { id: 'calendar', name: '1년 등락 달력', icon: '▦', opts: IDXOPT, build: function (code) {
      return JJ('./data/chart/idx/' + code + '.json').then(function (j) {
        var d = j.d, days = [];
        for (var i = 1; i < d.length; i++) days.push([d[i][0], (d[i][1] / d[i - 1][1] - 1) * 100]);
        days = days.slice(-260);
        var up = days.filter(function (x) { return x[1] > 0; }).length, best = days.reduce(function (a, x) { return x[1] > a[1] ? x : a; }), worst = days.reduce(function (a, x) { return x[1] < a[1] ? x : a; });
        var dd = function (x) { var s = String(x[0]); return (+s.slice(4, 6)) + '/' + (+s.slice(6)); };
        var last = String(d[d.length - 1][0]);
        return { fn: 'calendar', o: { kicker: IDXN[code] + ' 하루하루', h1: '1년 중 오른 날 ' + up + '일, 내린 날 ' + (days.length - up) + '일', days: days,
          note: '최고 ' + dd(best) + ' ' + pct1(best[1]) + ' · 최악 ' + dd(worst) + ' ' + pct1(worst[1]) }, asof: last.slice(0, 4) + '-' + last.slice(4, 6) + '-' + last.slice(6) };
      });
    } },
    { id: 'monthly', name: '월별 수익률 표', icon: '▤', opts: IDXOPT, build: function (code) {
      return IDXS(code).then(function (pts) {
        var me = {}; pts.forEach(function (p) { me[String(p[0]).slice(0, 6)] = p; });
        var ks = Object.keys(me).sort(), rows = {}, total = {}, years = [];
        for (var i = 1; i < ks.length; i++) {
          var y = +ks[i].slice(0, 4), m = +ks[i].slice(4) - 1, v = (me[ks[i]][1] / me[ks[i - 1]][1] - 1) * 100;
          if (!rows[y]) { rows[y] = [null, null, null, null, null, null, null, null, null, null, null, null]; years.push(y); }
          rows[y][m] = v;
        }
        years = years.filter(function (y) { return rows[y].filter(function (v) { return v != null; }).length >= 3; }).slice(-10);
        years.forEach(function (y) { var e = ks.filter(function (k) { return +k.slice(0, 4) === y; }).pop(), b = ks.filter(function (k) { return +k.slice(0, 4) === y - 1; }).pop(); total[y] = b ? (me[e][1] / me[b][1] - 1) * 100 : null; });
        var avg = []; for (var m2 = 0; m2 < 12; m2++) { var vs = years.map(function (y) { return rows[y][m2]; }).filter(function (v) { return v != null; }); avg.push(vs.reduce(function (s, v) { return s + v; }, 0) / (vs.length || 1)); }
        var bm = avg.indexOf(Math.max.apply(null, avg)), wm = avg.indexOf(Math.min.apply(null, avg)), last = String(pts[pts.length - 1][0]);
        return { fn: 'heatgrid', o: { sparse: !window.__igOld, kicker: IDXN[code] + ' 월별 수익률', h1: years.length + '년 평균, ' + (bm + 1) + '월이 가장 좋았다', years: years, rows: rows, total: total,
          note: '가장 약했던 달은 ' + (wm + 1) + '월 (평균 ' + pct1(avg[wm]) + ')' }, asof: last.slice(0, 4) + '-' + last.slice(4, 6) + '-' + last.slice(6) };
      });
    } },
    { id: 'drawdown', name: '고점 대비 하락폭', icon: '⌄', build: function () {
      var C = [['KOSPI', '코스피', '#D6362C'], ['SPX', 'S&P 500', '#2B6CD9'], ['KOSDAQ', '코스닥', '#E0A43A']];
      return Promise.all(C.map(function (c) { return IDXS(c[0]); })).then(function (all) {
        var t0 = Math.max.apply(null, all.map(function (p) { return p[0][0]; })), t1 = Math.max.apply(null, all.map(function (p) { return p[p.length - 1][0]; }));
        var num = function (n) { var s = String(n); return new Date(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6)).getTime(); }, a = num(t0), b = num(t1);
        var series = C.map(function (c, k) {
          var mx = 0, pts = [];
          all[k].forEach(function (p) { if (p[1] > mx) mx = p[1]; if (p[0] >= t0) { var s = String(p[0]); pts.push([(num(p[0]) - a) / (b - a), (p[1] / mx - 1) * 100, "'" + s.slice(2, 4) + '.' + (+s.slice(4, 6))]); } });
          return { n: c[1], c: c[2], pts: pts };
        });
        var ticks = []; for (var y = +String(t0).slice(0, 4) + 1; y <= +String(t1).slice(0, 4); y++) { var tt = (new Date(y, 0, 1).getTime() - a) / (b - a); if (tt > 0.02 && tt < 0.98) ticks.push([tt, "'" + String(y).slice(2)]); }
        var k0 = series[0], cur = k0.pts[k0.pts.length - 1][1], worst = k0.pts.reduce(function (m, p) { return p[1] < m ? p[1] : m; }, 0);
        var last = String(t1);
        return { fn: 'underwater', o: { kicker: '고점에서 얼마나 빠졌나', h1: '코스피 ' + Math.round((b - a) / 3.156e10) + '년, 최대 ' + Math.round(worst) + '%까지 빠졌다', series: series, ticks: ticks,
          note: '지금 코스피는 고점 대비 ' + (cur > -0.5 ? '사상 최고 근처' : Math.round(cur) + '%') }, asof: last.slice(0, 4) + '-' + last.slice(4, 6) + '-' + last.slice(6) };
      });
    } },
    { id: 'scatter', name: '이익과 주가', icon: '⁘', build: function () {
      return SCREEN().then(function (S) {
        var st = D.st, pts = Object.keys(st).filter(function (c) { var r = S[c]; return c.slice(-1) === '0' && st[c].y != null && r && r.qOpYoy != null && !r.qTurn; })
          .sort(function (a, b) { return st[b].c - st[a].c; }).slice(0, 40).map(function (c) {
            var x = S[c].qOpYoy, y = st[c].y; return { code: c, n: st[c].n, x: x, y: y, v: st[c].c, c: x >= 0 && y >= 0 ? '#D6362C' : x < 0 && y < 0 ? '#2B6CD9' : '#9A9890' };
          });
        var same = pts.filter(function (p) { return (p.x >= 0) === (p.y >= 0); }).length;
        return Promise.all(pts.map(function (p) { return logo(p); })).then(function () {
          return { fn: 'scatter', o: { kicker: '시총 상위 ' + pts.length + '곳 · 원 크기 = 시총', h1: '이익이 늘면 주가도 올랐을까? ' + same + '곳은 같은 방향', pts: pts,
            xr: [-100, 300], yr: [-60, 250], xt: [-100, -50, 0, 50, 100, 200, 300], yt: [-50, 0, 50, 100, 150, 200, 250], xl: '최근 분기 영업이익 (1년 전 대비)', yl: '올해 주가 수익률',
            q1: '이익↑ 주가↑', q3: '이익↓ 주가↓', labels: 16 }, tail: '종가 · 최근 분기 실적 기준' };
        });
      });
    } },
    { id: 'dividend', name: '배당수익률 TOP', icon: '¤', opts: MKT, build: function (mk) {
      return SCREEN().then(function (S) {
        var st = D.st, rows = Object.keys(S).filter(function (c) { var r = S[c]; return st[c] && st[c].c >= 5000 && (mk === 'all' || st[c].m === mk) && r.yield != null && r.yield < 12 && r.divYears >= 3; })
          .sort(function (a, b) { return S[b].yield - S[a].yield; }).slice(0, K('dividend', 'n', 15)).map(function (c) {
            var r = S[c]; return { code: c, n: st[c].n, v: r.yield, lab: r.yield.toFixed(1) + '%', sub: (D.sec[c] || '') + ' · 배당 ' + r.divYears + '년째' + (r.divGrowYears >= 3 ? ' · ' + r.divGrowYears + '년 연속 증가' : ''), c: r.divGrowYears >= 3 ? '#2E9E6B' : '#7FB89B' };
          });
        return Promise.all(rows.map(function (r) { return logo(r); })).then(function () {
          return { fn: 'bars', o: { kicker: '배당수익률 TOP ' + rows.length + ' · ' + MKN[mk], h1: '1,000만 원 넣으면 1년 배당 ' + Math.round(rows[0].v * 10) + '만 원', rows: rows,
            legend: [['3년 이상 연속 배당 증가', '#2E9E6B'], ['그 외', '#7FB89B']] }, tail: '종가 · 직전 연도 주당 배당금 기준 (시총 5,000억 이상, 3년 이상 배당)' };
        });
      });
    } },
    { id: 'slope', name: '작년 말 vs 지금 순위', icon: '⟋', build: function () {
      var y = String(+D.asof.slice(0, 4) - 1), A = (D.rank.cols[y] || {}).kospi || [], B = (D.kr.kospi || []).filter(function (x) { return x.code.slice(-1) === '0'; }), N = K('slope', 'n', 15);
      var ra = {}, rb = {}, nm = {}; A.forEach(function (r, i) { ra[r[0]] = i + 1; nm[r[0]] = r[1]; }); B.forEach(function (r, i) { rb[r.code] = i + 1; nm[r.code] = r.name; });
      var codes = Object.keys(nm).filter(function (c) { return (ra[c] && ra[c] <= N) || (rb[c] && rb[c] <= N); });
      var rows = codes.map(function (c) { var a = ra[c] || null, b = rb[c] || null, d = a && b ? a - b : null; return { code: c, n: nm[c], a: a, b: b, hi: d != null && Math.abs(d) >= 3, c: d == null ? (b && b <= N ? '#D6362C' : '#9A9890') : d > 0 ? '#D6362C' : d < 0 ? '#2B6CD9' : '#9A9890' }; });
      var moved = rows.filter(function (r) { return r.a !== r.b; }).length;
      return Promise.all(rows.map(function (r) { return logo(r); })).then(function () {
        return { fn: 'slope', o: { kicker: '코스피 시총 순위 TOP ' + N, h1: "'" + y.slice(2) + '년 말과 지금, ' + moved + '곳 순위가 바뀌었다', rows: rows, n: N, la: "'" + y.slice(2) + '년 말', lb: '지금' } };
      });
    } },
    { id: 'profit', name: '돈 잘 버는 회사', icon: '₩', build: function () {
      return SCREEN().then(function (S) {
        var st = D.st, secs = [], col = {}, rows = Object.keys(S).filter(function (c) { return S[c].op != null && st[c]; }).sort(function (a, b) { return S[b].op - S[a].op; }).slice(0, K('profit', 'n', 15)).map(function (c) {
          var r = S[c], s = D.sec[c] || '기타'; if (!(s in col)) { col[s] = PAL[secs.length % PAL.length]; secs.push(s); }
          return { code: c, n: st[c].n, v: r.op, lab: jo(r.op), sub: s + ' · 영업이익률 ' + Math.round(r.margin) + '%', c: col[s] };
        });
        var y = String(+D.asof.slice(0, 4) - 1);
        return Promise.all(rows.map(function (r) { return logo(r); })).then(function () {
          return { fn: !window.__igOld ? 'tiles' : 'bars', o: { kicker: "'" + y.slice(2) + '년 영업이익 TOP ' + rows.length, h1: '한국에서 돈 제일 잘 버는 회사는 ' + rows[0].n, rows: rows, legend: secs.slice(0, 6).map(function (s) { return [s, col[s]]; }) },
            src: "'" + y.slice(2) + '년 연간 실적 기준 (DART)' };
        });
      });
    } },
    { id: 'tiers', name: '대형주 vs 중소형주', icon: '▮', opts: MKT, build: function (mk) {
      var st = D.st, cs = Object.keys(st).filter(function (c) { return st[c].c && st[c].y != null && (mk === 'all' || st[c].m === mk); }).sort(function (a, b) { return st[b].c - st[a].c; });
      var T = [['시총 1~10위', 0, 10], ['11~50위', 10, 50], ['51~100위', 50, 100], ['101~300위', 100, 300], ['301~1000위', 300, 1000], ['1000위 밖', 1000, 1e9]];
      var rows = T.filter(function (t) { return cs.length > t[1]; }).map(function (t) {
        var g = cs.slice(t[1], t[2]), cap = g.reduce(function (s, c) { return s + st[c].c; }, 0), c0 = g.reduce(function (s, c) { return s + st[c].c / (1 + st[c].y / 100); }, 0);
        var ew = g.reduce(function (s, c) { return s + st[c].y; }, 0) / g.length, v = (cap / c0 - 1) * 100;
        return { n: t[0], v: v, lab: pct1(v), sub: g.length.toLocaleString() + '종목 · 평균 ' + pct1(ew) };
      });
      return Promise.resolve({ fn: 'bars', o: { kicker: MKN[mk] + ' 시총 규모별 올해 수익률', h1: '큰 종목일수록 더 올랐다?', rows: rows, top: 320 }, tail: '종가 기준 · 막대는 시총 가중 수익률' }).then(function (r) {
        var a = rows[0].v, z = rows[rows.length - 1].v; r.o.h1 = a > z ? 'TOP 10은 ' + pct1(a) + ', 1000위 밖은 ' + pct1(z) : '작은 종목이 더 올랐다: ' + pct1(z) + ' vs ' + pct1(a); return r;
      });
    } },
    { id: 'sectors', name: '업종 성적표', icon: '≣', opts: [['kr', '한국'], ['us', '미국']], build: function (cc) {
      if (cc === 'us') return USY().then(function (Y) {
        var g = {}; Y.forEach(function (x) { if (x.y == null) return; var k = g[x.sec] = g[x.sec] || { c1: 0, c0: 0, n: 0 }; k.c1 += x.c; k.c0 += x.c / (1 + x.y / 100); k.n++; });
        var rows = Object.keys(g).filter(function (k) { return g[k].n >= 2; }).map(function (k) { var v = (g[k].c1 / g[k].c0 - 1) * 100; return { n: k, v: v, lab: pct1(v), sub: g[k].n + '종목 · 시총 $' + (g[k].c1 / 1e4).toFixed(1) + 'T', c: v >= 0 ? '#D6362C' : '#2B6CD9' }; }).sort(function (a, b) { return b.v - a.v; });
        return { fn: 'bars', o: { kicker: '미국 시총 상위 100 · 업종별 올해 수익률', h1: '미국 올해 1등 업종은 ' + rows[0].n, rows: rows }, asof: D.us.asof, tail: '종가 기준 · 시총 가중' };
      });
      var st = D.st, rows = D.inds.map(function (g) {
        var c1 = 0, c0 = 0, n = 0; g.codes.forEach(function (c) { if (st[c] && st[c].c && st[c].y != null) { c1 += st[c].c; c0 += st[c].c / (1 + st[c].y / 100); n++; } });
        return { n: (g.short || g.name).trim(), cap: g.sum, v: c0 ? (c1 / c0 - 1) * 100 : 0, k: n };
      }).filter(function (r) { return r.k >= 3; }).sort(function (a, b) { return b.cap - a.cap; }).slice(0, 18).sort(function (a, b) { return b.v - a.v; })
        .map(function (r) { return { n: r.n, v: r.v, lab: pct1(r.v), sub: '시총 ' + jo(r.cap), c: r.v >= 0 ? '#D6362C' : '#2B6CD9' }; });
      return Promise.resolve({ fn: 'bars', o: { kicker: '시총 상위 18개 업종 · 올해 수익률', h1: '올해 1등 업종은 ' + rows[0].n + ', 꼴찌는 ' + rows[rows.length - 1].n, rows: rows }, tail: '종가 기준 · 시총 가중' });
    } },
    { id: 'fx', name: '원·달러 환율', icon: '$', opts: [['20', '20년'], ['5', '5년'], ['1', '1년']], build: function (yrs) {
      return Promise.all([JJ('./data/fx_usdkrw.json'), JJ('./data/fx_kr.json').catch(function () { return null; })]).then(function (r2) {
        var F = { rates: {} }; Object.keys(r2[0].rates).forEach(function (k) { F.rates[k] = r2[0].rates[k]; });
        // 최근 두 달은 한국 고시(하나은행 매매기준율 · 오늘 값까지)로 — 유럽중앙은행 값은 한국 시간으로 하루 늦다
        var K2 = r2[1] && r2[1].rates ? Object.keys(r2[1].rates).sort() : [];
        if (K2.length) { Object.keys(F.rates).forEach(function (k) { if (k >= K2[0]) delete F.rates[k]; }); K2.forEach(function (k) { F.rates[k] = r2[1].rates[k]; }); }
        var ks = Object.keys(F.rates).sort(), end = ks[ks.length - 1], y0 = (+end.slice(0, 4) - +yrs) + end.slice(4);
        ks = ks.filter(function (k) { return k >= y0; });
        var stepN = Math.max(1, Math.floor(ks.length / 700)), sel = ks.filter(function (k, i) { return i % stepN === 0 || i === ks.length - 1; });
        var num = function (k) { return new Date(k).getTime(); }, a = num(sel[0]), b = num(end);
        var pts = sel.map(function (k) { return [(num(k) - a) / (b - a), F.rates[k], "'" + k.slice(2, 4) + '.' + (+k.slice(5, 7))]; });
        var imax = 0, imin = 0; pts.forEach(function (p, i) { if (p[1] > pts[imax][1]) imax = i; if (p[1] < pts[imin][1]) imin = i; });
        var ticks = [], yA = +sel[0].slice(0, 4), yB = +end.slice(0, 4), every = +yrs >= 10 ? 4 : 1;
        for (var y = yA + 1; y <= yB; y++) if ((y - yA) % every === 0 || +yrs < 10) { var t = (new Date(y + '-01-01').getTime() - a) / (b - a); if (t > 0.03 && t < 0.97) ticks.push([t, "'" + String(y).slice(2)]); }
        if (+yrs === 1) { ticks = []; for (var m = 1; m <= 12; m++) { var d = new Date(new Date(sel[0]).getFullYear(), new Date(sel[0]).getMonth() + m, 1), t2 = (d.getTime() - a) / (b - a); if (t2 > 0.03 && t2 < 0.97 && m % 2 === 0) ticks.push([t2, (d.getMonth() + 1) + '월']); } }
        var now = F.rates[end], first = pts[0][1];
        return { fn: 'line', o: { kicker: '원·달러 환율 ' + yrs + '년', h1: '지금 1달러 = ' + Math.round(now).toLocaleString() + '원', pts: pts, ticks: ticks, marks: [imax, imin], tags: true, vfmt: function (v) { return Math.round(v).toLocaleString() + '원'; }, fmt: function (v) { return Math.round(v).toLocaleString(); },
          note: yrs + '년 전보다 원화 가치 ' + (now > first ? Math.round((1 - first / now) * 100) + '% 떨어짐' : Math.round((first / now - 1) * 100) + '% 오름') + ' · 최고 ' + Math.round(pts[imax][1]).toLocaleString() + '원' }, asof: end, tail: '기준' };
      });
    } },
    /* ---------------- 4차: 쏠림 · 52주 범위 · 성장 · ROE · 대가 공통 · 업종 로테이션 · 비상장 · 연속 성장 ---------------- */
    { id: 'concentration', name: '시총 쏠림', icon: '◔', build: function () {
      var st = D.st, us = D.us.stocks;
      function parts(caps) {
        caps.sort(function (a, b) { return b - a; }); var t = caps.reduce(function (s, v) { return s + v; }, 0), f = function (a, b) { return caps.slice(a, b).reduce(function (s, v) { return s + v; }, 0) / t * 100; };
        return [f(0, 1), f(1, 5), f(5, 10), f(10, 50), f(50, 1e9)];
      }
      var kc = function (m) { return Object.keys(st).filter(function (c) { return st[c].c && (!m || st[c].m === m); }).map(function (c) { return st[c].c; }); };
      var uc = Object.keys(us).filter(function (k) { return us[k].c; }).map(function (k) { return us[k].c; });
      var rows = [{ n: '코스피·코스닥', parts: parts(kc()) }, { n: '코스피', parts: parts(kc('kospi')) }, { n: '코스닥', parts: parts(kc('kosdaq')) }, { n: '미국 (' + uc.length.toLocaleString() + '종목)', parts: parts(uc) }];
      var top10 = rows[0].parts[0] + rows[0].parts[1] + rows[0].parts[2];
      return Promise.resolve({ fn: 'stack100', o: { kicker: '시가총액 쏠림', h1: '한국 증시, TOP 10이 ' + Math.round(top10) + '%를 차지한다', rows: rows,
        keys: [['1위', '#C0392B', '#fff'], ['2~5위', '#E0A43A', '#111214'], ['6~10위', '#F2C94C', '#111214'], ['11~50위', '#7A8794', '#fff'], ['나머지', '#E3E0D8', '#3A3E46']] } });
    } },
    { id: 'range52', name: '52주 최고·최저 사이', icon: '⊢', opts: [['kr', '한국'], ['us', '미국']], build: function (cc) {
      var us = cc === 'us', st = us ? D.us.stocks : D.st;
      var codes = Object.keys(st).filter(function (c) { return st[c].c && (us || c.slice(-1) === '0'); }).sort(function (a, b) { return st[b].c - st[a].c; }).slice(0, K('range52', 'n', 15));
      return Promise.all(codes.map(function (c) { return JJ('./data/chart/' + (us ? 'us/' : 'kr/') + c + '.json'); })).then(function (js) {
        var last = '';
        var rows = codes.map(function (c, i) {
          var d = (js[i] && js[i].d || []).slice(-250); if (d.length < 50) return null;
          var vs = d.map(function (p) { return p[1]; }), lo = Math.min.apply(null, vs), hi = Math.max.apply(null, vs), now = vs[vs.length - 1];
          if (String(d[d.length - 1][0]) > last) last = String(d[d.length - 1][0]);
          return { code: c, n: us ? ko(c, st[c].n) : st[c].n, lo: lo, hi: hi, now: now, lab: now >= hi * 0.995 ? '신고가' : '고점 ' + Math.round((now / hi - 1) * 100) + '%' };
        }).filter(Boolean);
        var near = rows.filter(function (r) { return r.now >= r.hi * 0.9; }).length;
        return Promise.all(rows.map(function (r) { return logo(r, us); })).then(function () {
          return { fn: 'range', o: { kicker: (us ? '미국' : '한국') + ' 시총 TOP ' + codes.length + ' · 1년 가격 범위', h1: rows.length + '곳 중 ' + near + '곳이 고점 근처(10% 이내)', rows: rows,
            note: '오른쪽 끝일수록 1년 최고가에 가깝다' }, asof: last.slice(0, 4) + '-' + last.slice(4, 6) + '-' + last.slice(6) };
        });
      });
    } },
    { id: 'revgrowth', name: '10년 매출 성장', icon: '⇗', build: function () {
      return SCREEN().then(function (S) {
        var st = D.st, secs = [], col = {};
        var rows = Object.keys(S).filter(function (c) { return st[c] && st[c].c >= 10000 && S[c].revCagr10 != null && S[c].rev >= 1000; }).sort(function (a, b) { return S[b].revCagr10 - S[a].revCagr10; }).slice(0, K('revgrowth', 'n', 15)).map(function (c) {
          var r = S[c], s = D.sec[c] || '기타', x = Math.pow(1 + r.revCagr10 / 100, 10); if (!(s in col)) { col[s] = PAL[secs.length % PAL.length]; secs.push(s); }
          return { code: c, n: st[c].n, v: r.revCagr10, lab: '연 ' + r.revCagr10.toFixed(0) + '%', sub: s + ' · 10년 새 매출 ' + (x >= 10 ? Math.round(x) : x.toFixed(1)) + '배 · 지금 ' + jo(r.rev), c: col[s] };
        });
        return Promise.all(rows.map(function (r) { return logo(r); })).then(function () {
          var t = rows[0], x = Math.pow(1 + t.v / 100, 10);
          return { fn: 'bars', o: { kicker: '10년 매출 성장률 TOP ' + rows.length + ' (연평균)', h1: t.n + ', 10년 새 매출 ' + Math.round(x) + '배', rows: rows, legend: secs.slice(0, 6).map(function (s) { return [s, col[s]]; }) },
            src: '직전 연도까지 10년 연간 실적 기준 (DART) · 시총 1조·매출 1,000억 이상' };
        });
      });
    } },
    { id: 'roe', name: 'ROE TOP', icon: 'R', build: function () {
      return SCREEN().then(function (S) {
        var st = D.st, rows = Object.keys(S).filter(function (c) { var r = S[c]; return st[c] && st[c].c >= 10000 && r.roeAvg != null && r.roeAvg < 80 && r.years >= 5 && r.lossCount === 0; })
          .sort(function (a, b) { return S[b].roeAvg - S[a].roeAvg; }).slice(0, K('roe', 'n', 15)).map(function (c) {
            var r = S[c]; return { code: c, n: st[c].n, v: r.roeAvg, lab: r.roeAvg.toFixed(1) + '%', sub: (D.sec[c] || '') + ' · 최근 ROE ' + (r.roe != null ? r.roe.toFixed(0) + '%' : '-') + ' · 부채비율 ' + (r.debt != null ? Math.round(r.debt) + '%' : '-'), c: '#8C6BD8' };
          });
        return Promise.all(rows.map(function (r) { return logo(r); })).then(function () {
          return { fn: 'bars', o: { kicker: '자기자본이익률(ROE) 평균 TOP ' + rows.length, h1: '내 돈 100원으로 해마다 ' + Math.round(rows[0].v) + '원 버는 회사', rows: rows },
            src: '최근 5년 평균 ROE · 연간 실적 기준 (DART) · 시총 1조 이상, 적자 없던 곳' };
        });
      });
    } },
    { id: 'gurucommon', name: '대가들이 함께 담은 종목', icon: '✦', build: function () {
      return JJ('./data/13f.json').then(function (F) {
        var cnt = {}, period = '';
        Object.keys(F.funds).forEach(function (k) {
          var f = F.funds[k]; if (f.kind !== 'investor' || !f.holdings) return; if (f.period > period) period = f.period;
          var seen = {}; f.holdings.forEach(function (h) { var key = h.logo || h.name; if (seen[key]) return; seen[key] = 1; var x = cnt[key] = cnt[key] || { n: h.name, lg: h.logo, who: [], w: 0 }; x.who.push(f.title); x.w += h.weight; });
        });
        var funds = Object.keys(F.funds).filter(function (k) { return F.funds[k].kind === 'investor'; }).length;
        var rows = Object.keys(cnt).map(function (k) { return cnt[k]; }).sort(function (a, b) { return b.who.length - a.who.length || b.w - a.w; }).slice(0, K('gurucommon', 'n', 15)).map(function (x) {
          return { code: x.lg, n: x.n, v: x.who.length, lab: x.who.length + '명', sub: x.who.slice(0, 3).join(' · ') + (x.who.length > 3 ? ' 외' : ''), c: '#2B6CD9' };
        });
        return Promise.all(rows.map(function (r) { return r.code ? logo(r, true) : null; })).then(function () {
          return { fn: 'bars', o: { kicker: '투자 대가 ' + funds + '명의 13F 포트폴리오', h1: rows[0].n + ', 대가 ' + rows[0].v + '명이 담았다', rows: rows }, asof: period, tail: '13F 보고 기준' };
        });
      });
    } },
    { id: 'rotation', name: '업종 로테이션', icon: '↻', build: function () {
      var st = D.st, G = D.inds.slice(0, 12).map(function (g) { return { n: (g.short || g.name).trim(), cs: g.codes.filter(function (c) { return st[c] && st[c].c; }).sort(function (a, b) { return st[b].c - st[a].c; }).slice(0, 5) }; });
      var all = [].concat.apply([], G.map(function (g) { return g.cs; }));
      return Promise.all(all.map(function (c) { return JJ('./data/chart/kr/' + c + '.json'); })).then(function (js) {
        var me = {}, months = {};
        all.forEach(function (c, i) { var m = {}; ((js[i] && js[i].d) || []).forEach(function (p) { var k = String(p[0]).slice(0, 6); m[k] = p[1]; months[k] = 1; }); me[c] = m; });
        var ks = Object.keys(months).sort().slice(-13), cols = ks.slice(1), rows = {}, total = {}, names = [];
        G.forEach(function (g, gi) {
          var r = cols.map(function (k, j) {
            var w = 0, s = 0; g.cs.forEach(function (c) { var a = me[c][ks[j]], b = me[c][k]; if (a && b) { s += st[c].c * (b / a - 1); w += st[c].c; } });
            return w ? s / w * 100 : null;
          });
          if (r.filter(function (v) { return v != null; }).length < cols.length / 2) return;
          rows[names.length] = r; names.push(g.n); gi = names.length - 1; total[gi] = r.reduce(function (t, v) { return v == null ? t : t * (1 + v / 100); }, 1) * 100 - 100;
        });
        var idx = names.map(function (g, i) { return i; });
        var lm = cols.length - 1, best = idx.slice().sort(function (a, b) { return (rows[b][lm] || -1e9) - (rows[a][lm] || -1e9); })[0];
        return { fn: 'heatgrid', o: { kicker: '시총 상위 ' + names.length + '개 업종 · 달마다 수익률', h1: '이번 달 1등 업종은 ' + names[best], years: idx, rows: rows, total: total, k: 15, lw: 120,
          cols: cols.map(function (k) { return (+k.slice(4)) + '월'; }), totalLabel: '12개월', rowLabel: function (i) { return names[i]; },
          note: '업종별 시총 상위 5종목의 시총 가중 평균' } };
      });
    } },
    { id: 'unlisted', name: '비상장 회사 매출', icon: '◇', opts: [['프로스포츠', '프로 구단'], ['카페·외식', '카페·외식'], ['배달·커머스', '배달·커머스'], ['패션·명품·뷰티', '패션·뷰티'], ['게임', '게임'], ['플랫폼·앱', '플랫폼·앱'], ['해외 IT·전자', '해외 IT 한국법인']], build: function (sec) {
      return JJ('./data/unlisted/index.json').then(function (I) {
        var cs = I.companies.filter(function (c) { return c.sector === sec; });
        return Promise.all(cs.map(function (c) { return JJ('./data/unlisted/' + c.code + '.json'); })).then(function (js) {
          var yr = 0;
          var rows = js.map(function (d, i) {
            if (!d || !d.annual || !d.annual.length) return null; var a = d.annual.filter(function (x) { return x.rev != null; }).slice(-1)[0]; if (!a) return null;
            if (a.p > yr) yr = a.p;
            return { n: cs[i].brand && cs[i].brand.length <= 10 ? cs[i].brand : d.name, v: a.rev, op: a.op, p: a.p, lab: eok(a.rev), sub: d.name + ' · 영업' + (a.op >= 0 ? '이익 ' : '손실 ') + eok(Math.abs(a.op || 0)) + " · '" + String(a.p).slice(2) + '년', c: a.op >= 0 ? '#2E9E6B' : '#D9677B' };
          }).filter(Boolean).sort(function (a, b) { return b.v - a.v; }).slice(0, 15);
          var loss = rows.filter(function (r) { return r.op < 0; }).length;
          var nm = { '프로스포츠': '프로 구단', '해외 IT·전자': '해외 IT 한국법인' }[sec] || sec;
          return { fn: 'bars', o: { kicker: '비상장 · ' + nm + ' 매출', h1: loss ? nm + ' ' + rows.length + '곳 중 ' + loss + '곳은 적자' : nm + ', ' + rows[0].n + ' 매출 1위', rows: rows,
            legend: [['영업이익', '#2E9E6B'], ['영업손실', '#D9677B']] }, src: "'" + String(yr).slice(2) + '년 감사보고서 기준 (DART)' };
        });
      });
    } },
    { id: 'streak', name: '연속 성장 기록', icon: '⋯', build: function () {
      return SCREEN().then(function (S) {
        var st = D.st, rows = Object.keys(S).filter(function (c) { return st[c] && st[c].c >= 5000 && S[c].revStreak >= 5; })
          .sort(function (a, b) { return S[b].revStreak - S[a].revStreak || st[b].c - st[a].c; }).slice(0, 15).map(function (c) {
            var r = S[c]; return { code: c, n: st[c].n, v: r.revStreak, lab: r.revStreak + '년', sub: (D.sec[c] || '') + ' · 흑자 ' + (r.profitStreak || 0) + '년 연속 · 매출 ' + jo(r.rev), c: '#E0A43A' };
          });
        return Promise.all(rows.map(function (r) { return logo(r); })).then(function () {
          return { fn: 'bars', o: { kicker: '매출이 한 번도 안 줄었다', h1: rows[0].n + ', ' + rows[0].v + '년 연속 매출 증가', rows: rows },
            src: '직전 연도까지 연간 실적 기준 (DART) · 시총 5,000억 이상' };
        });
      });
    } },
    /* ---------------- 5차: 경제·생활 (data/econ — 매일 자동 수집) ---------------- */
    { id: 'exportboard', name: '수출 품목 성적표', icon: '⛴', build: function () {
      return Promise.all(TRADE.map(function (t) { return ECO(t[0]); })).then(function (js) {
        var last = 0;
        var rows = js.map(function (j, i) {
          if (!j || j.d.length < 25) return null; var d = j.d, n = d.length, a = sum(d.slice(n - 12), 1), b = sum(d.slice(n - 24, n - 12), 1);
          if (d[n - 1][0] > last) last = d[n - 1][0]; if (!b) return null;
          var v = (a / b - 1) * 100; return { n: TRADE[i][1], v: v, lab: pct1(v), sub: '최근 12개월 ' + usdE(a), c: v >= 0 ? '#D6362C' : '#2B6CD9' };
        }).filter(Boolean).sort(function (a, b) { return b.v - a.v; });
        if (!rows.length) throw new Error('수출 자료 준비 중');
        return { fn: 'bars', o: { h1: '수출, 1년 새 가장 많이 늘어난 건 ' + rows[0].n, rows: rows }, src: ym(last) + '까지 관세청 수출입실적 · 최근 12개월 vs 그 전 12개월' };
      });
    } },
    { id: 'exportitem', name: '품목별 월 수출', icon: '▥', opts: function () { return TRADE.map(function (t) { return [t[0], t[1]]; }); }, build: function (id) {
      return ECO(id).then(function (j) {
        if (!j) throw new Error('수출 자료 준비 중');
        var d = j.d, n = d.length, nm = TRADE.filter(function (t) { return t[0] === id; })[0][1], L2 = d.slice(-24), lastM = d[n - 1], y = Math.floor(lastM[0] / 100), m = lastM[0] % 100;
        var prev = d.filter(function (x) { return x[0] === lastM[0] - 100; })[0], yoy = prev && prev[1] ? (lastM[1] / prev[1] - 1) * 100 : null;
        var ytd = sum(d.filter(function (x) { return Math.floor(x[0] / 100) === y; }), 1), ytd0 = sum(d.filter(function (x) { return Math.floor(x[0] / 100) === y - 1 && x[0] % 100 <= m; }), 1);
        var rec = Math.max.apply(null, d.map(function (x) { return x[1]; })), isRec = lastM[1] >= rec;
        var bars = L2.map(function (x, i) { var yy = Math.floor(x[0] / 100); return { v: x[1] / 1e8, c: yy === y ? '#D6362C' : yy === y - 1 ? '#E8A39D' : '#C9C6BC', tick: (x[0] % 100 === 1 || i === 0) ? "'" + String(yy).slice(2) + '.' + (x[0] % 100) : (x[0] % 100) % 3 === 1 ? (x[0] % 100) + '월' : '', hi: i === L2.length - 1 || x[1] === rec, hiLab: usdE(x[1]) }; });
        return { fn: 'columns', o: { h1: isRec ? nm + ' 수출, ' + m + '월 역대 최대' : nm + ' 수출, ' + m + '월 ' + (yoy != null ? '1년 전보다 ' + pct1(yoy) : usdE(lastM[1])),
          stats: [[usdE(lastM[1]), y + '년 ' + m + '월 수출', '#D6362C'], [yoy != null ? pct1(yoy) : '-', '1년 전 같은 달 대비', yoy >= 0 ? '#D6362C' : '#2B6CD9'], [usdE(ytd), '올해 1~' + m + '월 누적 (' + (ytd0 ? pct1((ytd / ytd0 - 1) * 100) : '-') + ')']],
          bars: bars, fmt: function (v) { return v >= 10 ? Math.round(v) + '억$' : v.toFixed(1) + '억$'; }, legend: [[y + '년', '#D6362C'], [(y - 1) + '년', '#E8A39D']] }, src: ym(lastM[0]) + '까지 관세청 수출입실적 · HS ' + j.hs };
      });
    } },
    { id: 'kconsumer', name: 'K-소비재 수출 10년', icon: '♨', build: function () {
      var K = [['t_cosm', '화장품', '#D9677B'], ['t_ramen', '라면', '#E0A43A'], ['t_laver', '조미김 등', '#2E9E6B'], ['t_soju', '소주 등 증류주', '#5BB0C9'], ['t_food_snack', '과자·빵', '#8C6BD8'], ['t_pharm', '의약품', '#2B6CD9']];
      return Promise.all(K.map(function (k) { return ECO(k[0]); })).then(function (js) {
        var last = 0;
        var items = js.map(function (j, i) {
          if (!j || j.d.length < 24) return null; var d = j.d, pts = [];
          for (var k = 11; k < d.length; k++) pts.push(sum(d.slice(k - 11, k + 1), 1));
          var a = pts[pts.length - 1], b = pts[0]; if (d[d.length - 1][0] > last) last = d[d.length - 1][0];
          var times = a / b;
          return { n: K[i][1], sub: '12개월 누적 수출', big: usdE(a), chg: (times >= 1.95 ? Math.round(times * 10) / 10 + '배' : pct1((times - 1) * 100)) + ' (' + String(Math.floor(d[11][0] / 100)).slice(2) + "년 대비)", up: times >= 1, pts: pts, c: K[i][2], x0: "'" + String(Math.floor(d[11][0] / 100)).slice(2), x1: "'" + String(Math.floor(d[d.length - 1][0] / 100)).slice(2) + '.' + d[d.length - 1][0] % 100 };
        }).filter(Boolean);
        if (!items.length) throw new Error('수출 자료 준비 중');
        var best = items.slice().sort(function (a, b) { return parseFloat(b.chg) - parseFloat(a.chg); })[0];
        return { fn: 'multiples', o: { h1: 'K-소비재 수출, ' + best.n + ' ' + best.chg.split(' ')[0], items: items }, src: ym(last) + '까지 관세청 수출입실적 · 12개월 이동 합계' };
      });
    } },
    { id: 'rates', name: '한미 기준금리', icon: '%', build: function () {
      return Promise.all(['us_rate', 'kr_base'].map(function (id) { return ECO(id).catch(function () { return null; }); })).then(function (js) {
        if (!js[0] || !js[1]) throw new Error('기준금리 자료 준비 중');
        var day = function (d) { return d.map(function (x) { return [x[0] < 1e7 ? x[0] * 100 + 1 : x[0], x[1]]; }); };   // 달(YYYYMM)로 온 자료는 그달 1일로
        var P = TL([{ n: '미국 기준금리', c: '#2B6CD9', d: day(js[0].d) }, { n: '한국 기준금리', c: '#D6362C', d: day(js[1].d) }], ymd(-5));
        var last = function (i) { return P[i].pts[P[i].pts.length - 1][1]; }, us = last(0), kr = last(1);
        return { fn: 'lines', o: { h1: '한미 금리 차 ' + Math.abs(us - kr).toFixed(2) + '%p, ' + (us > kr ? '미국이 더 높다' : us < kr ? '한국이 더 높다' : '같다'), series: P, ticks: P.ticks, fmt: function (v) { return v.toFixed(2).replace(/0$/, '') + '%'; }, zero: 0 },
          asof: P.end, tail: '기준 · 미국은 목표 범위 상단 · 연준·한국은행' };
      });
    } },
    { id: 'goldkrw', name: '금 한 돈 가격', icon: '◆', build: function () {
      return Promise.all([ECO('gold'), ECO('usdkrw')]).then(function (js) {
        if (!js[0] || !js[1]) throw new Error('금 시세 준비 중');
        var fx = {}; js[1].d.forEach(function (x) { fx[x[0]] = x[1]; }); var lastFx = null;
        var rows = js[0].d.map(function (x) { if (fx[x[0]]) lastFx = fx[x[0]]; return lastFx ? [x[0], x[1] / 31.1035 * 3.75 * lastFx] : null; }).filter(Boolean);
        var P = TL([{ n: '금 한 돈', c: '#C9A227', d: rows }], ymd(-5)), pts = P[0].pts, now = pts[pts.length - 1][1];
        var y1 = rows.filter(function (x) { return x[0] <= ymd(-1); }).slice(-1)[0], imax = 0; pts.forEach(function (p, i) { if (p[1] > pts[imax][1]) imax = i; });
        return { fn: 'line', o: { h1: '금 한 돈(3.75g) = ' + manwon(now), pts: pts.map(function (p) { return [p[0], p[1], p[2]]; }), ticks: P.ticks, marks: [imax], c: '#C9A227', fmt: function (v) { return manwon(v); },
          note: y1 ? '1년 전 ' + manwon(y1[1]) + ' → 지금 ' + pct1((now / y1[1] - 1) * 100) : '' }, asof: P.end, tail: '기준 · 국제 금 시세(달러) × 원·달러 환율, 세금·수수료 빼고' };
      });
    } },
    { id: 'commod', name: '원자재·코인 성적표', icon: '⛏', build: function () {
      var C = [['gold', '금'], ['silver', '은'], ['copper', '구리'], ['wti', '국제유가 WTI'], ['brent', '브렌트유'], ['natgas', '천연가스'], ['btc', '비트코인'], ['eth', '이더리움'], ['dxy', '달러지수']];
      return Promise.all(C.map(function (c) { return ECO(c[0]); })).then(function (js) {
        var y0 = +D.asof.slice(0, 4) * 10000, last = 0;
        var rows = js.map(function (j, i) {
          if (!j) return null; var b = j.d.filter(function (x) { return x[0] < y0; }).slice(-1)[0], e = j.d[j.d.length - 1]; if (!b) return null; if (e[0] > last) last = e[0];
          var v = (e[1] / b[1] - 1) * 100; return { n: C[i][1], v: v, lab: pct1(v), sub: '지금 ' + (j.unit === '달러' ? '$' + e[1].toLocaleString(undefined, { maximumFractionDigits: e[1] < 10 ? 2 : 0 }) : e[1].toFixed(1)), c: v >= 0 ? '#D6362C' : '#2B6CD9' };
        }).filter(Boolean).sort(function (a, b) { return b.v - a.v; });
        if (!rows.length) throw new Error('시세 준비 중');
        return { fn: 'bars', o: { h1: '올해 원자재·코인 1등은 ' + rows[0].n, rows: rows }, asof: d8(last), tail: '기준 · 연초 대비 (달러 가격)' };
      });
    } },
    { id: 'travel', name: '환율로 본 해외여행', icon: '✈', build: function () {
      var C = [['usdkrw', '미국', '달러', 1, 'US'], ['jpykrw', '일본', '100엔', 100, 'JP'], ['eurkrw', '유럽', '유로', 1, 'EU'], ['cnykrw', '중국', '위안', 1, 'CN']];
      return Promise.all(C.map(function (c) { return ECO(c[0]); })).then(function (js) {
        var a = ymd(-1), last = 0;
        var rows = js.map(function (j, i) {
          if (!j) return null; var e = j.d[j.d.length - 1], b = j.d.filter(function (x) { return x[0] <= a; }).slice(-1)[0]; if (!b) return null; if (e[0] > last) last = e[0];
          var v = (b[1] / e[1] - 1) * 100;      // + 면 원화로 더 많이 산다 = 여행이 싸졌다
          return { n: C[i][1], v: v, lab: pct1(v), sub: (C[i][3] === 1 ? '1' : '') + C[i][2] + ' = ' + Math.round(e[1] * C[i][3]).toLocaleString() + '원 (1년 전 ' + Math.round(b[1] * C[i][3]).toLocaleString() + '원)', c: v >= 0 ? '#2E9E6B' : '#D9677B', cc: C[i][4] };
        }).filter(Boolean).sort(function (a, b) { return b.v - a.v; });
        if (!rows.length) throw new Error('환율 준비 중');
        return Promise.all(rows.map(function (r) { return img('./logo/idx/' + r.cc + '.png').then(function (i) { r.logo = i; }); })).then(function () {
          var best = rows[0];
          return { fn: 'bars', o: { h1: best.v > 0 ? '1년 전보다 여행비 싸진 곳 1위, ' + best.n : '1년 새 해외여행이 다 비싸졌다', rows: rows, legend: [['원화로 더 많이 산다 (싸짐)', '#2E9E6B'], ['덜 산다 (비싸짐)', '#D9677B']] }, asof: d8(last), tail: '기준 · 같은 원화로 살 수 있는 현지 돈이 1년 새 얼마나 변했나' };
        });
      });
    } },
    { id: 'inflation', name: '한미 물가', icon: '🛒', build: function () {
      return Promise.all([ECO('us_cpi'), ECO('kr_cpi_e'), ECO('kr_cpi')]).then(function (js) {
        function yoy(d, mon) { var m = {}; d.forEach(function (x) { m[mon ? x[0] : Math.floor(x[0] / 100)] = x[1]; }); return Object.keys(m).map(Number).sort().map(function (k) { return m[k - 100] ? [k * 100 + 1, (m[k] / m[k - 100] - 1) * 100] : null; }).filter(Boolean); }
        var S = [];
        if (js[0]) S.push({ n: '미국', c: '#2B6CD9', d: yoy(js[0].d) });
        if (js[1]) S.push({ n: '한국', c: '#D6362C', d: yoy(js[1].d, true) }); else if (js[2]) S.push({ n: '한국', c: '#D6362C', d: yoy(js[2].d) });
        if (!S.length) throw new Error('물가 자료 준비 중');
        var P = TL(S, ymd(-10));
        var txt = P.map(function (s) { return s.n + ' ' + s.pts[s.pts.length - 1][1].toFixed(1) + '%'; }).join(', ');
        var lastK = Math.max.apply(null, js.filter(Boolean).map(function (j) { var k = j.d[j.d.length - 1][0]; return k < 1e7 ? k : Math.floor(k / 100); }));
        return { fn: 'lines', o: { h1: '물가 상승률 ' + txt, series: P, ticks: P.ticks, fmt: function (v) { return v.toFixed(1) + '%'; }, zero: 0, target: 2, targetLabel: '물가 목표 2%' },
          src: ym(lastK) + '까지 · ' + js.filter(Boolean).map(function (j) { return j.src.split(' · ')[0]; }).join(' · ') };
      });
    } },
    { id: 'usdash', name: '미국 경제 한눈에', icon: '▦', build: function () {
      var K = [['us_rate', '기준금리', '%'], ['us_cpi', '물가 상승률', 'yoy'], ['us_unemp', '실업률', '%'], ['us_mort', '30년 모기지 금리', '%'], ['us_gas', '휘발유 (갤런)', '$'], ['us_sent', '소비자심리', 'pt'], ['us_cars', '자동차 판매 (연율)', '대'], ['us10y', '국채 10년', '%']];
      return dash(K, '#2B6CD9').then(function (r) { r.o.h1 = '미국 경제, 숫자 ' + r.o.items.length + '개로 보기'; return r; });
    } },
    { id: 'krdash', name: '한국 경제 한눈에', icon: '▦', build: function () {
      var K = [['kr_base', '기준금리', '%'], ['kr10y', '국채 10년', '%'], ['usdkrw', '원·달러', '원'], ['kr_cpi_e', '물가 상승률', 'yoym'], ['kr_cpi', '물가 상승률', 'yoy'], ['kr_unemp', '실업률', '%'], ['t_semi', '반도체 수출 (월)', 'exp'], ['t_car', '승용차 수출 (월)', 'exp'], ['kr_house', '집값 (실질)', 'pt']];
      return dash(K, '#D6362C').then(function (r) { r.o.h1 = '한국 경제, 숫자 ' + r.o.items.length + '개로 보기'; return r; });
    } },
    { id: 'race1y', name: '코인 vs 금 vs 주식', icon: '⇉', build: function () {
      var C = [['btc', '비트코인', '#F7931A'], ['gold', '금', '#C9A227'], ['ndx', '나스닥 100', '#8C6BD8'], ['kospi', '코스피', '#D6362C']];
      return Promise.all([ECO('btc'), ECO('gold'), JJ('./data/chart/idx/NDX.json'), JJ('./data/chart/idx/KOSPI.json')]).then(function (js) {
        var a = ymd(-1), S = [];
        js.forEach(function (j, i) { if (!j) return; var d = (j.d || []).filter(function (x) { return x[0] >= a; }); if (d.length < 20) return; var b = d[0][1]; S.push({ n: C[i][1], c: C[i][2], d: d.map(function (x) { return [x[0], (x[1] / b - 1) * 100]; }) }); });
        if (S.length < 2) throw new Error('시세 준비 중');
        var P = TL(S, a), best = P.slice().sort(function (x, y) { return y.pts[y.pts.length - 1][1] - x.pts[x.pts.length - 1][1]; })[0];
        return { fn: 'lines', o: { h1: '1년 전 넣었다면, ' + best.n + josa(best.n, '이', '가') + ' ' + pct1(best.pts[best.pts.length - 1][1]), series: P, ticks: P.ticks, fmt: function (v) { return (v > 0 ? '+' : '') + Math.round(v) + '%'; }, zero: 0 }, asof: P.end };
      });
    } },
    /* ---- 2026-11 시장 이벤트 카드 (data/market/breadth.json = 거래소 전 종목 종가로 센 하루 통계, build_market.py) */
    { id: 'limits', name: '상한가·하한가', icon: '⇅', build: function () {
      return JJ('./data/market/breadth.json').then(function (b) {
        var by = {}, y0 = String(b.days[b.days.length - 1][0]).slice(0, 4), U = 0, Dn = 0, best = null;
        b.days.forEach(function (d) { var m = String(d[0]).slice(0, 6); by[m] = by[m] || [0, 0]; by[m][0] += d[4]; by[m][1] += d[5]; if (String(d[0]).slice(0, 4) === y0) { U += d[4]; Dn += d[5]; if (!best || d[4] > best[4]) best = d; } });
        var ms = Object.keys(by).sort().slice(-12), bars = [];
        ms.forEach(function (m) { bars.push({ v: by[m][0], c: '#D6362C', tick: (+m.slice(4)) + '월', hi: true, hiLab: by[m][0] }); bars.push({ v: -by[m][1], c: '#2B6CD9', hi: by[m][1] > 0, hiLab: by[m][1] }); });
        var bs = String(best[0]);
        return { fn: 'columns', o: { h1: y0 + '년 상한가 ' + U.toLocaleString() + '번', bars: bars, fmt: function (v) { return Math.abs(Math.round(v)); },
          stats: [[U.toLocaleString() + '번', '올해 상한가', '#D6362C'], [Dn.toLocaleString() + '번', '올해 하한가', '#2B6CD9'], [(+bs.slice(4, 6)) + '/' + (+bs.slice(6)) + ' ' + best[4] + '종목', '하루 최다 상한가']],
          legend: [['상한가 (종목 수)', '#D6362C'], ['하한가', '#2B6CD9']] }, asof: b.updated.slice(0, 4) + '-' + b.updated.slice(4, 6) + '-' + b.updated.slice(6), tail: '기준 · 거래소 정규장 종가, 직전 종가 대비 ±29.5% 이상' };
      });
    } },
    { id: 'advdec', name: '오른 종목 vs 내린 종목', icon: '⇵', build: function () {
      return Promise.all([JJ('./data/market/breadth.json'), JJ('./data/chart/idx/KOSPI.json')]).then(function (js) {
        var b = js[0], k = {}, kd = js[1].d; for (var i = 1; i < kd.length; i++) k[kd[i][0]] = kd[i][1] / kd[i - 1][1] - 1;
        var days = b.days.slice(-250), odd = 0, S = [], A = [];
        days.forEach(function (d, i) {
          var share = d[1] / Math.max(1, d[1] + d[2]) * 100; A.push(share);
          if (k[d[0]] > 0 && d[2] > d[1]) odd++;
          if (i >= 19) { var a = A.slice(-20).reduce(function (t, x) { return t + x; }, 0) / 20; S.push([d[0], a]); }
        });
        var P = TL([{ n: '오른 종목 비율', c: '#D6362C', d: S }], String(S[0][0]));
        return { fn: 'lines', o: { h1: '코스피는 올랐는데 더 많이 내린 날 ' + odd + '일', series: P, ticks: P.ticks, fmt: function (v) { return Math.round(v) + '%'; }, target: 50, targetLabel: '절반' }, asof: P.end, tail: '기준 · 국내 전 종목, 오른 종목 비율 20일 평균' };
      });
    } },
    { id: 'hilo', name: '신고가·신저가', icon: '⇕', build: function () {
      return JJ('./data/market/breadth.json').then(function (b) {
        var d = b.days.filter(function (x) { return x[6] + x[7] > 0; }), H = [], Lo = [];
        d.forEach(function (x, i) { if (i < 4) return; var w = d.slice(i - 4, i + 1); H.push([x[0], w.reduce(function (t, y) { return t + y[6]; }, 0) / 5]); Lo.push([x[0], w.reduce(function (t, y) { return t + y[7]; }, 0) / 5]); });
        var P = TL([{ n: '52주 신고가', c: '#D6362C', d: H }, { n: '52주 신저가', c: '#2B6CD9', d: Lo }], String(H[0][0])), last = d[d.length - 1];
        return { fn: 'lines', o: { h1: '어제 신고가 ' + last[6] + '종목, 신저가 ' + last[7] + '종목', series: P, ticks: P.ticks, fmt: function (v) { return Math.round(v); }, zero: 0 }, asof: P.end, tail: '기준 · 국내 전 종목, 5일 평균 (52주 = 직전 250거래일 종가)' };
      });
    } },
    { id: 'crash', name: '증시 폭락·폭등의 날', icon: '⚡', opts: [['KOSPI', '코스피'], ['KOSDAQ', '코스닥'], ['IXIC', '나스닥']], build: function (code) {
      return JJ('./data/chart/idx/' + code + '.json').then(function (j) {
        var r = j.r && j.r['10y'], rows = [];
        if (!r) throw new Error('10년 일별 자료 준비 중');
        var lab = function (x) { var s = String(x[0]); return "'" + s.slice(2, 4) + '.' + (+s.slice(4, 6)) + '.' + (+s.slice(6)); };
        r.dn.slice(0, 5).forEach(function (x) { rows.push({ n: lab(x), v: x[1], lab: x[1].toFixed(2) + '%', c: '#2B6CD9' }); });
        r.up.slice(0, 5).forEach(function (x) { rows.push({ n: lab(x), v: x[1], lab: '+' + x[1].toFixed(2) + '%', c: '#D6362C' }); });
        rows.sort(function (a, b) { return a.v - b.v; });
        var e = String(j.r.end), dn = function (x) { var q = String(x); return new Date(+q.slice(0, 4), +q.slice(4, 6) - 1, +q.slice(6)).getTime(); }, t1 = dn(e), t0 = new Date(+e.slice(0, 4) - 10, +e.slice(4, 6) - 1, +e.slice(6)).getTime();
        if (!window.__igOld) {   // 날짜 순서대로 점 — 큰 날이 언제 몰렸는지
          var pts = r.dn.slice(0, 5).map(function (x) { return [x, '#2B6CD9']; }).concat(r.up.slice(0, 5).map(function (x) { return [x, '#D6362C']; })).map(function (q) { var x = q[0]; return { t: (dn(x[0]) - t0) / (t1 - t0), v: x[1], lab: (x[1] > 0 ? '+' : '') + x[1].toFixed(2) + '%', d: lab(x), c: q[1] }; });
          var tk = []; for (var yy = +e.slice(0, 4) - 9; yy <= +e.slice(0, 4); yy++) tk.push([(new Date(yy, 0, 1).getTime() - t0) / (t1 - t0), "'" + String(yy).slice(2)]);
          return { fn: 'timedots', o: { kicker: '최근 10년', h1: IDXN[code] + ' 하루 최대 낙폭 ' + r.dn[0][1].toFixed(2) + '%', pts: pts, ticks: tk }, asof: e.slice(0, 4) + '-' + e.slice(4, 6) + '-' + e.slice(6), tail: '기준 · 하루 등락률 (그날 종가 ÷ 직전 거래일 종가)' };
        }
        return { fn: 'bars', o: { kicker: '최근 10년', h1: IDXN[code] + ' 하루 최대 낙폭 ' + r.dn[0][1].toFixed(2) + '%', rows: rows }, asof: e.slice(0, 4) + '-' + e.slice(4, 6) + '-' + e.slice(6), tail: '기준 · 하루 등락률 (그날 종가 ÷ 직전 거래일 종가)' };
      });
    } },
    { id: 'vix', name: '미국 공포지수 VIX', icon: '😱', build: function () {
      return ECO('vix').then(function (v) {
        var a = ymd(-5), d = v.d.filter(function (x) { return x[0] >= a; }), bands = [], st = null;
        var P = TL([{ n: 'VIX', c: '#7A3FC2', d: d }], a), now = d[d.length - 1][1];
        var t0 = dnum(a), t1 = dnum(d[d.length - 1][0]);
        d.forEach(function (x, i) { if (x[1] >= 30 && st == null) st = x[0]; if ((x[1] < 30 || i === d.length - 1) && st != null) { bands.push([(dnum(st) - t0) / (t1 - t0), (dnum(x[0]) - t0) / (t1 - t0), '']); st = null; } });
        return { fn: 'lines', o: { h1: '공포지수 지금 ' + now.toFixed(1) + (now >= 30 ? ', 공포 구간' : now >= 20 ? ', 불안' : ', 평온'), series: P, ticks: P.ticks, fmt: function (v) { return Math.round(v); }, target: 30, targetLabel: '30 넘으면 공포', targetLeft: true }, asof: P.end, tail: '기준 · S&P 500 옵션으로 본 미국 증시 변동성 · CBOE' };
      });
    } },
    { id: 'curve', name: '장단기 금리 역전', icon: '↯', build: function () {
      return Promise.all([ECO('us10y'), ECO('us2y')]).then(function (js) {
        var m = {}; js[1].d.forEach(function (x) { m[x[0]] = x[1]; });
        var a = ymd(-10), S = js[0].d.filter(function (x) { return x[0] >= a && m[x[0]] != null; }).map(function (x) { return [x[0], x[1] - m[x[0]]]; });
        var P = TL([{ n: '10년 − 2년', c: '#2E7D6B', d: S }], a), t0 = dnum(S[0][0]), t1 = dnum(S[S.length - 1][0]), bands = [], st = null, now = S[S.length - 1][1];
        S.forEach(function (x, i) { if (x[1] < 0 && st == null) st = x[0]; if ((x[1] >= 0 || i === S.length - 1) && st != null) { var ba = (dnum(st) - t0) / (t1 - t0), bb = (dnum(x[0]) - t0) / (t1 - t0), pv = bands[bands.length - 1]; if (pv && ba - pv[1] < 0.03) pv[1] = bb; else bands.push([ba, bb, '']); st = null; } });
        bands = bands.filter(function (b) { return b[1] - b[0] > 0.01; }); bands.forEach(function (b) { if (b[1] - b[0] > 0.08) b[2] = '역전'; });   // 잠깐씩 들락날락한 건 한 구간으로
        return { fn: 'lines', o: { h1: '미국 장단기 금리차 ' + (now >= 0 ? '+' : '') + now.toFixed(2) + '%p', series: P, ticks: P.ticks, fmt: function (v) { return v.toFixed(1) + '%p'; }, zero: 0, bands: bands }, asof: P.end, tail: '기준 · 미국 국채 10년 − 2년 (CNBC)' };
      });
    } },
    { id: 'investor', name: '개인·외국인·기관', icon: '👥', opts: [['KOSPI', '코스피'], ['KOSDAQ', '코스닥']], build: function (ix) {
      return JJ('./data/market/investor.json').then(function (j) {
        var d = j[ix], acc = [0, 0, 0], S = [[], [], []];
        d.forEach(function (x) { for (var k = 0; k < 3; k++) { acc[k] += x[k + 1]; S[k].push([x[0], acc[k] / 1e4]); } });
        var C = [['개인', '#E0A100'], ['외국인', '#2B6CD9'], ['기관', '#2E9E6B']];
        var P = TL(C.map(function (c, k) { return { n: c[0], c: c[1], d: S[k] }; }), String(d[0][0]));
        var win = C[[0, 1, 2].sort(function (a, b) { return acc[b] - acc[a]; })[0]][0];
        return { fn: 'lines', o: { h1: '1년 동안 가장 많이 산 건 ' + win, series: P, ticks: P.ticks, fmt: function (v) { return v !== 0 && Math.abs(v) < 0.95 ? (v > 0 ? '+' : '−') + Math.abs(v).toFixed(1) + '조' : (v > 0 ? '+' : '') + (Math.round(v) || 0) + '조'; }, zero: 0 }, asof: P.end, tail: '기준 · 순매수 누적 (거래소 집계, 네이버 증권)' };
      });
    } },
    { id: 'buyback', name: '자사주 매입 TOP', icon: '🔁', build: function () {
      return JJ('./data/market/buyback.json').then(function (j) {
        var by = {}; j.items.filter(function (x) { return x.code; }).forEach(function (x) {   /* 상장사만 */ var k = x.code || x.name; by[k] = by[k] || { n: x.name, code: x.code, v: 0, k: 0 }; by[k].v += x.won; by[k].k++; });
        var rows = Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return b.v - a.v; }).slice(0, K('buyback', 'n', 10));
        rows.forEach(function (r) { r.lab = r.v >= 1e12 ? (r.v / 1e12).toFixed(1) + '조' : Math.round(r.v / 1e8).toLocaleString() + '억'; r.v = r.v / 1e8; r.c = '#2E7D6B'; });
        return Promise.all(rows.map(function (r) { return r.code ? img('./logo/kr/' + r.code + '.png').then(function (i) { r.logo = i; }) : null; })).then(function () {
          return { fn: 'bars', o: { kicker: j.year + '년 자기주식 취득 결정', h1: '자사주 가장 많이 사겠다는 회사', rows: rows }, asof: j.updated, tail: '기준 · DART 주요사항보고서 (취득 예정 금액 합)' };
        });
      });
    } },
    { id: 'insider', name: '미국 내부자 매수', icon: '🕴️', build: function () {
      return JJ('./data/market/insider_us.json').then(function (j) {
        var who = function (z) {                         // SEC 이름은 '성 이름' 순 · 직책은 한글로
          if (/\b(trust)\b/i.test(z.who)) return '대주주(신탁)';
          if (/\b(inc|llc|l\.?p\.?|corp|ltd|holdings|partners|fund)\b/i.test(z.who)) return '대주주(법인)';
          var nm = z.who.split(/[\s,]+/)[0]; nm = nm.charAt(0) + nm.slice(1).toLowerCase();
          var r = /chief executive|\bceo\b/i.test(z.title) ? 'CEO' : /chair/i.test(z.title) ? '회장' : /chief financial|\bcfo\b/i.test(z.title) ? 'CFO' : /president/i.test(z.title) ? '사장' : z.title ? '임원' : z.dir ? '이사' : z.ten ? '대주주' : '내부자';
          return r + ' ' + (nm.split('-')[0].length > 9 ? nm.split('-')[0].slice(0, 8) + '…' : nm.split('-')[0]);   // 긴 성(Cannon-Brookes)은 앞부분만 — 길면 막대 밑으로 잘려 들어갔다
        };
        var rows = j.buy.slice(0, K('insider', 'n', 10)).map(function (z) { var k = window.US_KO && window.US_KO[z.t]; return { n: (k || z.t) + ' · ' + (z.who2 || who(z)), v: z.usd / 1e6, lab: '$' + (z.usd >= 1e6 ? (z.usd / 1e6).toFixed(1) + 'M' : Math.round(z.usd / 1e3) + 'K'), c: '#2E9E6B', t: z.t }; });
        return Promise.all(rows.map(function (r) { return img('./logo/us/' + r.t + '.png').then(function (i) { r.logo = i; }); })).then(function () {
          return { fn: 'bars', o: { kicker: '최근 30일 · 자기 회사 주식을 장내에서 산 내부자 ' + j.n_buy + '명', h1: '내부자가 가장 크게 산 주식', rows: rows }, asof: j.updated, tail: '기준 · SEC Form 4 장내 매수(P)' };
        });
      });
    } },
    { id: 'ipo', name: '공모주 성적표', icon: '🎟️', build: function () {
      return JJ('./data/market/ipo.json').then(function (j) {
        var it = pricedOffers(j);
        if (!it.length) throw new Error('수정공모가 자료가 없어요');
        var rows = it.map(function (r) { var v = (r.now / r.adjusted - 1) * 100; return { n: r.name, code: r.code, v: v, lab: ipoPct(v) }; }).sort(function (a, b) { return b.v - a.v; }).slice(0, K('ipo', 'n', 15));
        var up = it.filter(function (r) { return r.now > r.adjusted; }).length;
        return Promise.all(rows.map(function (r) { return img('./logo/kr/' + r.code + '.png').then(function (i) { r.logo = i; }); })).then(function () {
          return { fn: 'bars', o: { kicker: '최근 1년 새로 상장한 ' + it.length + '곳', h1: '공모가보다 오른 곳 ' + up + '곳', rows: rows }, asof: String(j.updated || '').replace(/^(\d{4})(\d{2})(\d{2})$/, '$1-$2-$3'), tail: '기준', info: offerInfo(j, it) };
        });
      });
    } },
    { id: 'king', name: '시총 1위의 역사', icon: '👑', build: function () {
      return JJ('./data/rank_monthly.json').then(function (rm) {
        var ks = Object.keys(rm.months).sort(), seg = [];
        ks.forEach(function (k) { var t = (rm.months[k].kospi || [])[0]; if (!t) return; var nm = t[1]; if (seg.length && seg[seg.length - 1].code === t[0]) { seg[seg.length - 1].b = k; seg[seg.length - 1].n++; } else seg.push({ code: t[0], nm: nm, a: k, b: k, n: 1 }); });
        var PAL = { '005930': '#1428A0' }, OTH = ['#E08A00', '#D6362C', '#2E7D6B', '#7B4FD0', '#0E9AA7'], k = 0;
        seg.forEach(function (s) { if (!PAL[s.code]) PAL[s.code] = OTH[k++ % OTH.length]; });
        var segs = seg.map(function (s) { return { code: s.code, n: s.nm, a: s.a.slice(0, 7), b: s.b.slice(0, 7), m: s.n, c: PAL[s.code] }; }), L0 = segs[segs.length - 1];
        return Promise.all(segs.map(function (g) { return logo(g).catch(function () { return g; }); })).then(function () {
          return { fn: 'reign', o: { kicker: '코스피 시가총액 1위', h1: '1위가 바뀐 건 ' + (seg.length - 1) + '번', segs: segs, now: (L0.m >= 12 ? Math.floor(L0.m / 12) + '년째' : L0.m + '개월째') }, asof: rm.updated, tail: '기준 · 월말 시가총액 (거래소)' };
        });
      });
    } },
    /* ---- 2026-11 증권사 보고서식 카드 (data/market/earn_q.json = build_earn.py, 상장사 분기 실적 합계) */
    { id: 'season', name: '실적 시즌 성적표', icon: '📊', build: function () {
      return JJ('./data/market/earn_q.json').then(function (j) {
        var n = j.q.length, last = j.tot[n - 1][0], ya = j.tot[n - 5][0], g = (last / ya - 1) * 100, qn = function (k) { return "'" + k.slice(2, 4) + '.' + k.slice(5) + 'Q'; };
        var bars = j.tot.map(function (t, i) { return { v: t[0] / 1e4, c: i === n - 1 ? '#2E7D6B' : '#A9C9BF', tick: qn(j.q[i]), hi: i === n - 1 || i === n - 5, hiLab: Math.round(t[0] / 1e4) + '조' }; });
        var y = j.yoy, share = j.semi[n - 1] / last * 100;
        return { fn: 'columns', o: { h1: (+j.last.slice(5)) + '분기 상장사 영업이익 ' + Math.round(last / 1e4) + '조', bars: bars, line: j.semi.map(function (v) { return v / 1e4; }), fmt: function (v) { return Math.round(v) + '조'; },
          stats: [[(g >= 0 ? '+' : '') + Math.round(g) + '%', '1년 전 같은 분기보다', g >= 0 ? '#D6362C' : '#2B6CD9'], [Math.round(y.up / y.n * 100) + '%', '이익이 늘어난 회사 (' + y.up.toLocaleString() + '곳)'], [Math.round(share) + '%', '반도체 업종 몫']],
          legend: [['상장사 영업이익 합', '#2E7D6B'], ['반도체 업종', '#101216', true]] }, asof: j.updated, tail: '기준 · 9개 분기를 모두 낸 ' + j.tot[n - 1][2].toLocaleString() + '곳 합계 (금융사 제외, DART 분기 실적)' };
      });
    } },
    /* ---- 2026-12 신문 경제 그래픽식 카드 — 기존 columns·bars 그림을 그대로 쓴다 · 실적 탭 자료(data/CODE.json · data/us/CODE.json)가 있는 회사만 */
    { id: 'qtop', name: '주요 기업 실적표', icon: '☷', opts: [['kospi', '코스피'], ['kosdaq', '코스닥'], ['us', '미국']], build: function (mk) {
      mk = mk || 'kospi';
      var us = mk === 'us';
      var src = us ? JJ('./data/mcap_us.json') : JJ('./data/mcap.json');
      return src.then(function (m) {
        var list = us ? (m.items || m.us || m.stocks || []) : (m[mk] || []);
        return QIDX().then(function (QI) {
        var codes = list.map(function (x) { return x.code || x.t || x.ticker; }).filter(function (c) { return c && (us ? QI.us : QI.kr)[c]; }).slice(0, 25);
        return Promise.all(codes.map(function (c) { return JJ(us ? './data/us/' + c + '.json' : './data/' + c + '.json').then(function (d) { return { c: c, d: d }; }, function () { return null; }); }));
        });
      }).then(async function (all) {
        var quote = us ? await earningsQuote() : null;
        all = all.filter(function (x) { return x && x.d && (x.d.quarterly || []).length && !(us && x.d.fiscal && +x.d.fye !== 12); });   // 미국은 12월 결산만 (회계 분기가 달력 분기와 같은 회사)
        var key = function (x) { return x.y * 10 + x.q; };
        var lastK = {}; all.forEach(function (x) { var q = x.d.quarterly[x.d.quarterly.length - 1]; var k = key(q); lastK[k] = (lastK[k] || 0) + 1; });
        var K0 = +Object.keys(lastK).sort(function (a, b) { return lastK[b] - lastK[a] || b - a; })[0];   // 가장 많은 회사가 낸 분기 하나로만 (분기를 섞지 않는다)
        var rows = [];
        all.forEach(function (x) {
          var q = x.d.quarterly, a = q.filter(function (z) { return key(z) === K0; })[0];
          if (!a || a.op == null || rows.length >= 10) return;
          var b = q.filter(function (z) { return z.y === a.y - 1 && z.q === a.q; })[0];
          var g = b && b.op > 0 ? (a.op / b.op - 1) * 100 : null;
          var turn = b && b.op <= 0 && a.op > 0 ? '흑자 전환' : b && b.op > 0 && a.op <= 0 ? '적자 전환' : b && b.op <= 0 && a.op <= 0 ? '적자 지속' : null;
          var v = us ? a.op / 100 : a.op / 1e4;
          var amt = us ? window.FinanceCards.won(a.op, quote) : Math.abs(a.op) >= 1e4 ? (a.op / 1e4).toFixed(1) + '조' : Math.round(a.op).toLocaleString() + '억';
          var gl = turn || (g != null ? (g >= 0 ? '+' : '') + (Math.abs(g) >= 100 ? Math.round(g).toLocaleString() : g.toFixed(0)) + '%' : '');
          rows.push({ code: x.c, n: us ? ko(x.c, enShort((D.us.stocks[x.c] || {}).n || x.d.name)) : (D.st[x.c] || {}).n || x.d.name, v: v, lab: amt + (gl ? ' · ' + gl : ''), c: (turn ? a.op > 0 : g != null && g >= 0) ? '#D6362C' : g == null && !turn ? '#9AA0A8' : '#2B6CD9' });
        });
        if (rows.length < 5) throw new Error('같은 분기 실적을 낸 회사가 적어요');
        var up = rows.filter(function (r) { return r.c === '#D6362C'; }).length, yq = String(K0).slice(0, 4), qq = String(K0).slice(4);
        return Promise.all(rows.map(function (r) { return logo(r, us).catch(function () { return r; }); })).then(function () {
          return { fn: 'bars', o: { kicker: (us ? '미국' : mk === 'kospi' ? '코스피' : '코스닥') + ' 시총 상위 ' + rows.length + '곳 · ' + qq + '분기 영업이익', h1: (us ? '미국' : mk === 'kospi' ? '코스피' : '코스닥') + ' 시총 상위 ' + rows.length + '곳의 ' + qq + '분기, ' + up + '곳이 이익 늘었다', qq: qq, rows: rows,
            legend: [['1년 전보다 늘어남', '#D6362C'], ['줄어듦', '#2B6CD9']] },
            src: us ? yq + '년 ' + qq + '분기 · ' + quote.label : "'" + yq.slice(2) + '년 ' + qq + '분기 · 연결 · ' + (us ? 'SEC 공시 · 12월 결산 회사만' : 'DART 공시') + ' · 시총 순' };
        });
      });
    } },
    { id: 'closing', name: '오늘의 증시', icon: '◷', opts: [['KOSPI', '코스피'], ['KOSDAQ', '코스닥']], build: function (ix) {
      ix = ix || 'KOSPI';
      var other = ix === 'KOSPI' ? 'KOSDAQ' : 'KOSPI';
      return Promise.all([JJ('./data/chart/idx/' + ix + '.json'), JJ('./data/chart/idx/' + other + '.json'), JJ('./data/fx_usdkrw.json').catch(function () { return null; }), JJ('./data/market/investor.json').catch(function () { return null; })]).then(function (js) {
        var d = js[0].d, n = d.length, last = d[n - 1], day = last[0];
        var o2 = js[1].d.filter(function (x) { return x[0] <= day; }), oi = o2.length - 1;
        if (o2[oi][0] !== day) throw new Error('두 지수 날짜가 달라요');
        var chg = function (a, b) { return (a / b - 1) * 100; };
        var c0 = chg(last[1], d[n - 2][1]), c1 = chg(o2[oi][1], o2[oi - 1][1]);
        var bars = d.slice(-20).map(function (x, i, A) { var p = d[n - 20 + i - 1]; var v = chg(x[1], p[1]); var lastB = i === A.length - 1; return { v: v, c: v >= 0 ? (lastB ? '#D6362C' : '#EBA8A3') : (lastB ? '#2B6CD9' : '#A9BEE6'), tick: i % 4 === 3 || lastB ? (+String(x[0]).slice(4, 6)) + '/' + (+String(x[0]).slice(6)) : '', hi: lastB, hiLab: pct1(v) }; });
        var f2 = function (v) { return v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
        var ds = d8(day), stats = [[(c0 >= 0 ? '▲' : '▼') + Math.abs(c0).toFixed(2) + '%', IDXN[ix] + ' ' + f2(last[1]), c0 >= 0 ? '#D6362C' : '#2B6CD9'], [(c1 >= 0 ? '▲' : '▼') + Math.abs(c1).toFixed(2) + '%', IDXN[other] + ' ' + f2(o2[oi][1]), c1 >= 0 ? '#D6362C' : '#2B6CD9']];
        var fx = js[2] && js[2].rates && js[2].rates[ds];
        var inv = js[3] && (js[3][ix] || []).filter(function (x) { return x[0] === day; })[0];
        if (inv) { var f = inv[2]; stats.push([(f >= 0 ? '+' : '') + Math.round(f).toLocaleString() + '억', '외국인 순매수', f >= 0 ? '#D6362C' : '#2B6CD9']); }
        return { fn: 'columns', o: { h1: IDXN[ix] + ' ' + f2(last[1]) + ', ' + (c0 >= 0 ? Math.abs(c0).toFixed(2) + '% 올랐다' : Math.abs(c0).toFixed(2) + '% 내렸다'), day: (+String(day).slice(4, 6)) + '월 ' + (+String(day).slice(6)) + '일', bars: bars, stats: stats,
          fmt: function (v) { return (v > 0 ? '+' : '') + (Math.abs(v) < 1 && v !== 0 ? v.toFixed(1) : Math.round(v)) + '%'; }, legend: [['하루 등락률 (최근 20거래일)', '#D6362C']] },
          asof: ds, tail: '장 마감 · 네이버 증권' + (inv ? '·거래소' : '') + (fx ? ' · 원·달러 ' + Math.round(fx).toLocaleString() + '원' : '') };
      });
    } },
    /* ---- 2026-12 투자 상식 · 기업 이해 카드 — 매일 모으는 주가·공시 파일에서 바로 계산 (따로 손으로 넣는 값 없음) */
    { id: 'intra', name: '해마다 겪은 하락', icon: '↧', opts: IDX4, build: function (ix) {
      ix = ix || 'KOSPI';
      return idxW(ix).then(function (w) {
        var Y = {}; w.forEach(function (p) { var y = Math.floor(p[0] / 1e4); (Y[y] = Y[y] || []).push(p[1]); });
        var ys = Object.keys(Y).map(Number).sort(), rows = [];
        ys.forEach(function (y) { if (!Y[y - 1]) return; var prev = Y[y - 1][Y[y - 1].length - 1], pk = prev, dd = 0; Y[y].forEach(function (v) { pk = Math.max(pk, v); dd = Math.min(dd, (v / pk - 1) * 100); }); rows.push({ y: y, r: (Y[y][Y[y].length - 1] / prev - 1) * 100, dd: dd }); });
        if (rows.length < 5) throw new Error('기록이 짧아요');
        var up = rows.filter(function (r) { return r.r > 0; }).length, avg = rows.reduce(function (t, r) { return t + r.dd; }, 0) / rows.length, last = rows[rows.length - 1];
        var lastY = String(w[w.length - 1][0]).slice(4, 8) !== '1231';
        return { fn: 'columns', o: { h1: IDXN[ix] + ', ' + rows.length + '해 중 ' + up + '해는 올랐다', up: up, n: rows.length,
          bars: rows.map(function (r, i) { return { v: r.r, c: r.r >= 0 ? '#D6362C' : '#2B6CD9', tick: "'" + String(r.y).slice(2) + (i === rows.length - 1 && lastY ? '*' : ''), hi: true, hiLab: (r.r > 0 ? '+' : '') + r.r.toFixed(Math.abs(r.r) < 0.5 && r.r !== 0 ? 1 : 0), hiC: r.r >= 0 ? '#D6362C' : '#2B6CD9' }; }),
          dots: rows.map(function (r) { return r.dd; }), dotFmt: function (v) { return v.toFixed(0); },
          fmt: function (v) { return (v > 0 ? '+' : '') + Math.round(v) + '%'; },
          stats: [[up + '/' + rows.length + '해', '오른 해'], [avg.toFixed(1) + '%', '해마다 겪은 최대 하락 (평균)', '#E07B00'], [pct1(last.r), (lastY ? '올해 지금까지' : last.y + '년'), last.r >= 0 ? '#D6362C' : '#2B6CD9']],
          legend: [['그해 수익률 (%)', '#D6362C'], ['그해 고점 대비 최대 하락 (%)', '#E07B00']] },
          src: "'" + String(rows[0].y).slice(2) + '~' + fmtD(w[w.length - 1][0]) + ' · 주간 종가 기준' + (lastY ? ' · *올해는 지금까지' : '') + ' · 네이버 증권' };
      });
    } },
    { id: 'holdloss', name: '오래 들고 있으면', icon: '⧗', opts: IDX4, build: function (ix) {
      ix = ix || 'KOSPI';
      return idxW(ix).then(function (w) {
        var rows = [1, 2, 3, 5, 7].map(function (yr) {
          var n = yr * 52, r = []; for (var i = 0; i + n < w.length; i++) r.push((w[i + n][1] / w[i][1] - 1) * 100);
          if (r.length < 52) return null;
          var loss = r.filter(function (x) { return x < 0; }).length / r.length * 100, med = r.slice().sort(function (a, b) { return a - b; })[Math.floor(r.length / 2)];
          return { n: yr + '년 들고 있으면', v: loss, lab: '손해 확률 ' + loss.toFixed(0) + '%', c: '#2B6CD9', yr: yr, med: med };
        }).filter(Boolean);
        if (rows.length < 3) throw new Error('기록이 짧아요');
        var a = rows[0], b = rows[rows.length - 1];
        if (!window.__igOld) return { fn: 'oneline', o: { h1: IDXN[ix] + ' ' + b.yr + '년 들고 있으면 손해 볼 확률 ' + b.v.toFixed(0) + '%', c: '#2B6CD9', pts: rows.map(function (q) { return { x: q.yr, v: q.v, lab: q.v.toFixed(0) + '%' }; }), legend: '아무 주에나 사서 그만큼 들고 있었을 때 손해 본 비율' },
          src: fmtD(w[0][0]) + '~' + fmtD(w[w.length - 1][0]) + ' · 주간 종가 · 배당 빼고' };
        return { fn: 'bars', o: { h1: IDXN[ix] + ' ' + b.yr + '년 들고 있으면 손해 볼 확률 ' + b.v.toFixed(0) + '%', a: a, b: b, noRank: true, rows: rows, legend: [['아무 주에나 사서 그만큼 들고 있었을 때 손해 본 비율', '#2B6CD9']] },
          src: fmtD(w[0][0]) + '~' + fmtD(w[w.length - 1][0]) + ' · 주간 종가 · 배당 빼고' };
      });
    } },
    { id: 'dca', name: '매달 vs 한 번에', icon: '∑', opts: IDX4, build: function (ix) {
      ix = ix || 'KOSPI';
      return idxW(ix).then(function (w) {
        var y0 = Math.floor(w[w.length - 1][0] / 1e4) - 10, st = w.filter(function (p) { return p[0] >= y0 * 1e4 + Math.floor(w[w.length - 1][0] % 1e4 / 100) * 100; });   // 10년 전 같은 달부터
        if (st.length < 300) throw new Error('기록이 짧아요');
        var seen = {}, buys = []; st.forEach(function (p) { var m = Math.floor(p[0] / 100); if (!seen[m]) { seen[m] = 1; buys.push(p); } });
        buys = buys.slice(0, 120); var M = 100000, tot = M * buys.length, p0 = buys[0][1];
        var units = 0, bi = 0, S1 = [], S2 = [], S3 = [];
        st.forEach(function (p) { while (bi < buys.length && buys[bi][0] <= p[0]) { units += M / buys[bi][1]; bi++; } S1.push([p[0], units * p[1]]); S2.push([p[0], tot * p[1] / p0]); S3.push([p[0], M * bi]); });
        var P = TL([{ n: '매달 10만 원씩', c: '#2E7D6B', d: S1 }, { n: '처음에 ' + manwon(tot) + ' 한 번에', c: '#D6362C', d: S2 }, { n: '넣은 돈', c: '#9AA0A8', d: S3, w: 3 }], st[0][0]);
        var a = S1[S1.length - 1][1], b = S2[S2.length - 1][1];
        return { fn: 'lines', o: { h1: '매달 나눠 넣으면 ' + manwon(a) + ', 한 번에 넣으면 ' + manwon(b), series: P, ticks: P.ticks, fmt: function (v) { return v >= 1e8 ? (v / 1e8).toFixed(1) + '억' : (Math.round(v / 1e4) || 0).toLocaleString() + '만'; }, zero: 0 },
          src: fmtD(st[0][0]) + '~' + fmtD(st[st.length - 1][0]) + ' · 매달 첫 주 종가 · 배당·세금 빼고' };
      });
    } },
    { id: 'pxearn', co: true, name: '주가 vs 이익', icon: '⤯', opts: function () { return coOpts(true); }, build: function (key) {
      var k = coKey(key);
      return Promise.all([coFin(k), coPx(k)]).then(function (r) {
        var d = r[0], w = r[1], E = yEnd(w), an = (d.annual || []).filter(function (a) { return a.ni != null && E[a.p]; }).slice(-10);
        var q = d.quarterly || [], lq = q[q.length - 1], pts = an.map(function (a) { return { k: E[a.p][0], px: E[a.p][1], ni: a.ni, lab: "'" + String(a.p).slice(2) }; });
        if (lq && an.length && (lq.y > an[an.length - 1].p) && q.length >= 4 && !k.us) { var t4 = q.slice(-4); if (t4.every(function (x) { return x.ni != null; })) pts.push({ k: w[w.length - 1][0], px: w[w.length - 1][1], ni: t4.reduce(function (t, x) { return t + x.ni; }, 0), ttm: 1 }); }
        else if (pts.length && w[w.length - 1][0] > pts[pts.length - 1].k) pts.push({ k: w[w.length - 1][0], px: w[w.length - 1][1], ni: pts[pts.length - 1].ni, keep: 1 });
        var b = 0; while (b < pts.length && pts[b].ni <= 0) b++; pts = pts.slice(b);
        if (pts.length < 5) throw new Error('흑자였던 해가 5년보다 적어요');
        var p0 = pts[0], S1 = pts.map(function (p) { return [p.k, p.px / p0.px * 100]; }), S2 = pts.map(function (p) { return [p.k, p.ni / p0.ni * 100]; });
        var P = TL([{ n: '주가', c: '#D6362C', d: S1 }, { n: '순이익', c: '#2E7D6B', d: S2 }], p0.k);
        var xp = S1[S1.length - 1][1] / 100, xe = S2[S2.length - 1][1] / 100, f = function (x) { return x >= 1.95 ? x.toFixed(1) + '배' : pct1((x - 1) * 100); };
        return logo({ code: k.code }, k.us).catch(function () { return {}; }).then(function () {
          return { fn: 'lines', o: { h1: k.nm + ', 주가 ' + f(xp) + ' · 순이익 ' + f(xe), series: P, ticks: P.ticks, fmt: function (v) { return (Math.round(v) || 0).toLocaleString(); }, zero: 0, target: 100, targetLabel: "출발점 100 ('" + String(Math.floor(p0.k / 1e4)).slice(2) + '년 말)', targetLeft: true },
            src: '순이익 연간' + (pts[pts.length - 1].ttm ? '(끝은 최근 4개 분기)' : '') + ' · 연말 종가 · 연결 · ' + (k.us ? 'SEC' : 'DART') };
        });
      });
    } },
    { id: 'per100', name: '100원 팔면 남는 돈', icon: '₩', opts: [['kospi', '코스피'], ['kosdaq', '코스닥'], ['us', '미국']], build: function (mk) {
      mk = mk || 'kospi'; var us = mk === 'us';
      var list = us ? (D.us.us || []).filter(function (x) { return (D.us.stocks[x.code] || {}).s !== 'Finance'; }) : (D.kr[mk] || []);
      return JJ('./data/flow/index.json').then(function (fi) {
        var it = (fi && fi.items) || {}; list = list.filter(function (x) { return it[x.code]; });      // 돈의 흐름 카드가 있는 회사만
        return Promise.all(list.slice(0, 40).map(function (x) { return JJ('./data/flow/' + x.code + '.json').catch(function () { return null; }); }));
      }).then(function (fs) {
        var rows = [], skip = 0;
        fs.forEach(function (f, i) {
          if (!f || rows.length >= 10) return;
          if (f.cum && f.cum_ok && f.cum_ok === f.src && f.cum.rev) f = Object.assign({}, f, f.cum);
          var rev = f.rev, tax = f.tax || 0, oth = f.op - tax - f.ni;
          if (!(rev > 0) || f.op <= 0 || f.ni <= 0 || tax < 0 || oth < -rev * 0.0005) { skip++; return; }      // 적자·순이익이 영업이익보다 큰 회사(영업외 이익)는 한 막대에 못 그려 뺀다
          var pc = function (v) { return Math.max(0, v / rev * 100); };
          rows.push({ code: list[i].code, n: us ? ko(list[i].code, enShort(list[i].name)) : list[i].name, parts: [pc(rev - f.op), pc(tax), pc(oth), pc(f.ni)], ni: f.ni / rev * 100 });
        });
        if (rows.length < 5) throw new Error('그릴 회사가 적어요');
        rows.sort(function (a, b) { return b.ni - a.ni; });
        return Promise.all(rows.map(function (r) { return logo(r, us).catch(function () { return r; }); })).then(function () {
          return { fn: 'stack100', o: { h1: '100원 팔면 ' + rows[0].n + ' ' + Math.round(rows[0].ni) + '원 남긴다', top: rows[0], unit: '원', no50: true, rows: rows,
            keys: [['영업비용', '#D9D4C9', '#3a3d44'], ['법인세', '#9AA0A8', '#fff'], ['영업외 비용', '#E8A39D', '#3a3d44'], ['순이익', '#2E7D6B', '#fff']] },
            src: '시총 상위 · 최근 공시' + (us ? '' : '(올해 누적)') + ' · 적자·영업외 이익 큰 곳 빼고' };
        });
      });
    } },
    { id: 'debt', name: '빚은 얼마나', icon: '⚖', opts: [['kospi', '코스피'], ['kosdaq', '코스닥'], ['us', '미국']], build: function (mk) {
      mk = mk || 'kospi'; var us = mk === 'us';
      var list = us ? (D.us.us || []).filter(function (x) { return (D.us.stocks[x.code] || {}).s !== 'Finance'; }) : (D.kr[mk] || []);
      return QIDX().then(function (QI) {
        list = list.filter(function (x) { return (us ? QI.us : QI.kr)[x.code]; }).slice(0, 10);
        return Promise.all(list.map(function (x) { return JJ(us ? './data/us/' + x.code + '.json' : './data/' + x.code + '.json').catch(function () { return null; }); }));
      }).then(function (ds) {
        var rows = [], yr = 0;
        ds.forEach(function (d, i) {
          var a = d && (d.annual || []).filter(function (x) { return x.assets > 0 && x.liab != null && x.equity > 0; }).pop(); if (!a) return;
          yr = Math.max(yr, a.p);
          rows.push({ code: list[i].code, n: us ? ko(list[i].code, enShort(list[i].name)) : list[i].name, parts: [a.liab / a.assets * 100, a.equity / a.assets * 100], dr: a.liab / a.equity * 100 });
        });
        if (rows.length < 5) throw new Error('자료가 적어요');
        rows.sort(function (a, b) { return b.dr - a.dr; });
        rows.forEach(function (r) { r.n = r.n + ' · ' + Math.round(r.dr) + '%'; });
        return Promise.all(rows.map(function (r) { return logo(r, us).catch(function () { return r; }); })).then(function () {
          return { fn: 'stack100', o: { h1: '부채비율 ' + rows[0].n.split(' · ')[0] + ' ' + Math.round(rows[0].dr) + '%, ' + rows[rows.length - 1].n.split(' · ')[0] + ' ' + Math.round(rows[rows.length - 1].dr) + '%', rows: rows,
            keys: [['부채 (빚)', '#2B6CD9', '#fff'], ['자본 (내 돈)', '#2E7D6B', '#fff']] },
            src: '시총 상위 10곳' + (us ? '(금융사 빼고)' : '') + ' · 최근 연간 · 이름 옆은 부채비율' };
        });
      });
    } },
    { id: 'divhist', co: true, name: '배당 10년 기록', icon: '¤', opts: function () { return coOpts(true); }, build: function (key) {
      var k = coKey(key || 'kr:005930');
      return coFin(k).then(function (d) {
        var an = (d.annual || []).slice(-10), A = an.filter(function (a) { return a.dps_adj != null || a.dps != null; });
        if (A.length < 3 || !A.some(function (a) { return (a.dps_adj || a.dps) > 0; })) throw new Error('배당 기록이 없어요');
        var dv = function (a) { return a.dps_adj != null ? a.dps_adj : a.dps || 0; }, last = an[an.length - 1], streak = 0;
        for (var i = an.length - 1; i > 0; i--) { if (dv(an[i]) > 0 && dv(an[i]) >= dv(an[i - 1]) * 0.999) streak++; else break; }
        var money = function (v) { return k.us ? '$' + v.toFixed(2) : Math.round(v).toLocaleString() + '원'; };
        return { fn: 'columns', o: { h1: k.nm + ', 1주당 배당 ' + money(dv(last)), bars: an.map(function (a, i) { return { v: dv(a), c: i === an.length - 1 ? '#2E7D6B' : '#A9C9BF', tick: "'" + String(a.p).slice(2), hi: true, hiLab: k.us ? dv(a).toFixed(2) : Math.round(dv(a)).toLocaleString() }; }),
          fmt: function (v) { return k.us ? '$' + v.toFixed(v < 1 ? 2 : 1) : Math.round(v).toLocaleString(); },
          stats: [[money(dv(last)), "'" + String(last.p).slice(2) + '년 1주당 배당'], last.payout != null ? [Math.round(last.payout) + '%', '배당성향 (순이익 중 배당)'] : null, [streak + '년', '연속 안 줄였다', '#2E7D6B']].filter(Boolean),   // 배당성향이 없으면 '-' 대신 칸을 뺀다
          legend: [['1주당 배당금' + (k.us ? ' (달러)' : ' (원)'), '#2E7D6B']] },
          src: '회계연도 배당 · 액면분할 반영 · ' + (k.us ? 'SEC' : 'DART') + ' 사업보고서' };
      });
    } },
    { id: 'missed', name: '가장 좋은 주를 놓치면', icon: '✂', opts: IDX4, build: function (ix) {
      ix = ix || 'KOSPI';
      return idxW(ix).then(function (w) {
        var y0 = w[w.length - 1][0] - 100000, s = w.filter(function (p) { return p[0] >= y0; });
        var r = []; for (var i = 1; i < s.length; i++) r.push(s[i][1] / s[i - 1][1] - 1);
        var order = r.map(function (x, i) { return i; }).sort(function (a, b) { return r[b] - r[a]; });
        var tot = function (n) { var cut = {}; order.slice(0, n).forEach(function (i) { cut[i] = 1; }); return (r.reduce(function (t, x, i) { return cut[i] ? t : t * (1 + x); }, 1) - 1) * 100; };
        var rows = [[0, '계속 들고 있었다면'], [5, '가장 좋은 5주를 놓치면'], [10, '10주를 놓치면'], [20, '20주를 놓치면']].map(function (q) { var v = tot(q[0]); return { n: q[1], v: v, lab: pct1(v), c: v >= 0 ? '#D6362C' : '#2B6CD9' }; });
        return { fn: 'bars', o: { h1: '10년 중 좋은 10주만 놓쳐도 ' + pct1(rows[0].v) + ' → ' + pct1(rows[2].v), noRank: true, rows: rows },
          src: fmtD(s[0][0]) + '~' + fmtD(s[s.length - 1][0]) + ' · 주간 등락 ' + r.length + '주 · 배당 빼고' };
      });
    } },
    { id: 'totret', co: true, name: '배당까지 받으면', icon: '⊕', opts: function () { return coOpts(true); }, build: function (key) {
      var k = coKey(key || 'kr:005930');
      return Promise.all([coFin(k), coPx(k)]).then(function (r) {
        var d = r[0], w = r[1], E = yEnd(w), ys = Object.keys(E).map(Number).sort(), y0 = ys[0];
        if (ys.length < 6) throw new Error('주가 기록이 짧아요');
        var DV = {}; (d.annual || []).forEach(function (a) { DV[a.p] = a.dps_adj != null ? a.dps_adj : a.dps; });
        var p0 = E[y0][1], sh = 1e6 / p0, cum = 0, cols = ["'" + String(y0).slice(2)], A = [1e6], B = [1e6];
        ys.slice(1).forEach(function (y) { cum += (DV[y] || 0) * sh * (k.us ? 1 : 1); cols.push("'" + String(y).slice(2)); A.push(sh * E[y][1] + cum); B.push(sh * E[y][1]); });
        var won0 = function (v) { return v >= 1e8 ? (v / 1e8).toFixed(1) + '억' : Math.round(v / 1e4).toLocaleString() + '만'; };
        var gA = (A[A.length - 1] / 1e6 - 1) * 100, gB = (B[B.length - 1] / 1e6 - 1) * 100;
        return logo({ code: k.code }, k.us).catch(function () { return {}; }).then(function (lg) {
          return { fn: 'growth', o: { kicker: "'" + String(y0).slice(2) + '년 말 100만 원어치 샀다면', h1: k.nm + ', 배당까지 ' + pct1(gA) + ' (주가만 ' + pct1(gB) + ')', cols: cols,
            series: [{ n: '배당 포함', c: '#2E7D6B', vals: A, logo: lg && lg.logo }, { n: '주가만', c: '#D6362C', vals: B }], money: function (v) { return won0(v) + ' 원'; } },
            src: '연말 종가' + (k.us ? '(달러 기준)' : '') + ' · 배당은 그해 말에 받은 것으로 · 재투자·세금 빼고' };
        });
      });
    } },
    { id: 'corr', name: '같이 움직일까', icon: '⇋', build: function () {
      var S = [['코스피', IDXS('KOSPI')], ['S&P 500', IDXS('SPX')], ['금', ECO('gold').then(function (j) { return j.d; })], ['원·달러', ECO('usdkrw').then(function (j) { return j.d; })], ['비트코인', ECO('btc').then(function (j) { return j.d; })], ['미 국채 10년', ECO('us10y').then(function (j) { return j.d; })]];
      return Promise.all(S.map(function (x) { return x[1]; })).then(function (ds) {
        var cut = ymd(-5), wk = function (k) { var t = dnum(k); var d0 = new Date(t); var day = (d0.getDay() + 6) % 7; return Math.floor((t - day * 864e5) / (7 * 864e5)); };   // 같은 주(월~일)끼리 맞춘다
        var W = ds.map(function (d) { var o = {}; d.forEach(function (p) { if (p[0] >= cut) o[wk(p[0])] = p[1]; }); return o; });
        var keys = Object.keys(W[0]).filter(function (k) { return W.every(function (o) { return o[k] != null; }); }).map(Number).sort(function (a, b) { return a - b; });
        if (keys.length < 100) throw new Error('같은 주 자료가 적어요');
        var R = W.map(function (o, i) { var r = []; for (var j = 1; j < keys.length; j++) r.push(i === 5 ? o[keys[j]] - o[keys[j - 1]] : o[keys[j]] / o[keys[j - 1]] - 1); return r; });
        var cor = function (a, b) { var n = a.length, ma = 0, mb = 0; for (var i = 0; i < n; i++) { ma += a[i]; mb += b[i]; } ma /= n; mb /= n; var s = 0, sa = 0, sb = 0; for (i = 0; i < n; i++) { s += (a[i] - ma) * (b[i] - mb); sa += (a[i] - ma) * (a[i] - ma); sb += (b[i] - mb) * (b[i] - mb); } return s / Math.sqrt(sa * sb); };
        var C = R.map(function (a) { return R.map(function (b) { return cor(a, b); }); });
        var lo = { v: 2 }; for (var i = 0; i < 6; i++) for (var j = 0; j < i; j++) if (C[i][j] < lo.v) lo = { v: C[i][j], a: S[i][0], b: S[j][0] };
        return { fn: 'corrgrid', o: { h1: lo.a + '와 ' + lo.b + ', 가장 반대로 움직였다', names: S.map(function (x) { return x[0]; }), C: C },
          src: '최근 5년 주간 등락 상관계수 (' + keys.length + '주) · 국채는 금리 변화폭' };
      });
    } },
    /* ---- 2026-12 연합 그래픽 형식 참고 (화살표 등락 · 최고·최저 · 지분 도넛) — 기존 카드 틀 그대로 */
    { id: 'movers', name: '오늘 등락 화살표', icon: '⇅', opts: [['world', '세계 증시'], ['krtop', '코스피 시총 상위 (금융사 빼고)'], ['ussemi', '미국 반도체주']], build: function (g) {
      g = g || 'world';
      var W = [['KOSPI', '코스피'], ['KOSDAQ', '코스닥'], ['DJI', '다우'], ['SPX', 'S&P\n500'], ['IXIC', '나스닥'], ['SOX', '필라델피아\n반도체'], ['N225', '닛케이'], ['HSI', '항셍'], ['SSEC', '상하이\n종합']];
      var src = g === 'world' ? W.map(function (x) { return ['idx/' + x[0], x[1]]; }) : g === 'krtop' ? (D.kr.kospi || []).slice(0, 16).map(function (x) { return ['kr/' + x.code, x.name.replace('에너지솔루션', '엔솔').replace('바이오로직스', '바이오')]; })
        : ['NVDA', 'AVGO', 'TSM', 'AMD', 'MU', 'QCOM', 'INTC', 'ARM', 'MRVL'].filter(function (t) { return D.us.stocks[t]; }).map(function (t) { return ['us/' + t, ko(t, enShort(D.us.stocks[t].n))]; });
      return (g === 'krtop' ? QIDX() : Promise.resolve(null)).then(function (QI) {
        if (QI) src = src.filter(function (x) { return QI.kr[x[0].slice(3)]; }).slice(0, 10);     // 주가 기록이 없는 금융사는 빼고 10곳
        return Promise.all(src.map(function (x) { return JJ('./data/chart/' + x[0] + '.json').catch(function () { return null; }); }));
      }).then(function (js) {
        var it = []; js.forEach(function (j, i) { var d = j && j.d; if (!d || d.length < 2) return; var a = d[d.length - 1], b = d[d.length - 2]; it.push({ n: src[i][1], v: (a[1] / b[1] - 1) * 100, day: a[0], sub: (+String(a[0]).slice(4, 6)) + '/' + (+String(a[0]).slice(6)) }); });
        if (it.length < 4) throw new Error('자료가 적어요');
        var days = {}; it.forEach(function (x) { days[x.day] = 1; }); var one = Object.keys(days).length === 1; if (one) it.forEach(function (x) { x.sub = ''; });
        var avg = it.reduce(function (t, x) { return t + x.v; }, 0) / it.length, up = it.filter(function (x) { return x.v > 0; }).length;
        var best = it.slice().sort(function (a, b) { return b.v - a.v; })[0], worst = it.slice().sort(function (a, b) { return a.v - b.v; })[0]; best.hi = worst.hi = true;
        var last = Math.max.apply(null, Object.keys(days).map(Number));
        return { fn: 'arrows', o: { h1: it.length + '곳 중 ' + up + '곳 올랐다, ' + best.n.replace('\n', ' ') + ' ' + pct1(best.v), items: it, avg: g === 'world' ? null : avg, avgLab: '평균 ' + pct1(avg) },
          asof: d8(last), tail: '전 거래일 대비 등락률(%)' + (one ? '' : ' · 날짜는 현지 기준') + ' · 네이버 증권' };
      });
    } },
    { id: 'idxyear', name: '올해 최고·최저', icon: '⌇', opts: IDX4.concat([['wti', 'WTI 유가'], ['gold', '금'], ['usdkrw', '원·달러']]), build: function (ix) {
      ix = ix || 'KOSPI'; var eco = { wti: ['WTI 유가', '달러'], gold: ['금 (온스)', '달러'], usdkrw: ['원·달러', '원'] }[ix];
      var p = eco ? ECO(ix).then(function (j) { return j.d; }) : IDXS(ix);
      return p.then(function (d) {
        var y0 = +String(d[d.length - 1][0]).slice(0, 4) * 1e4, s = d.filter(function (x) { return x[0] > y0; }), pv = d.filter(function (x) { return x[0] < y0; }).slice(-1)[0];
        if (s.length < 20) throw new Error('올해 자료가 적어요');
        var nm = eco ? eco[0] : IDXN[ix], f = function (v) { return v >= 1000 ? v.toLocaleString(undefined, { maximumFractionDigits: 2 }) : v.toFixed(2); };
        var P = TL([{ n: nm, c: '#2B6CD9', d: s }], s[0][0]), pts = P[0].pts, hi = 0, lo = 0;
        pts.forEach(function (q, i) { if (q[1] > pts[hi][1]) hi = i; if (q[1] < pts[lo][1]) lo = i; });
        var dd = function (i) { var k = String(s[Math.round(i / (pts.length - 1) * (s.length - 1))][0]); return (+k.slice(4, 6)) + '월 ' + (+k.slice(6)) + '일'; };
        var Hs = s.reduce(function (m, x) { return x[1] > m[1] ? x : m; }, s[0]), Ls = s.reduce(function (m, x) { return x[1] < m[1] ? x : m; }, s[0]), cur = s[s.length - 1];
        var md = function (k) { k = String(k); return (+k.slice(4, 6)) + '월 ' + (+k.slice(6)) + '일'; };
        var ytd = pv ? (cur[1] / pv[1] - 1) * 100 : null;
        return { fn: 'lines', o: { h1: nm + ' 올해 최고 ' + f(Hs[1]) + ', 지금은 ' + (cur[1] / Hs[1] * 100 - 100).toFixed(1) + '%', series: P, ticks: P.ticks, fmt: function (v) { return f(v).replace(/\.\d+$/, ''); },
          marks: [{ t: pts[hi][0], v: pts[hi][1], c: '#D6362C', lab: '올해 최고 ' + md(Hs[0]), val: f(Hs[1]), up: true }, { t: pts[lo][0], v: pts[lo][1], c: '#2B6CD9', lab: '올해 최저 ' + md(Ls[0]), val: f(Ls[1]), up: false }] },
          asof: d8(cur[0]), tail: '종가' + (ytd != null ? ' · 올해 ' + pct1(ytd) : '') + (eco ? ' · CNBC' : ' · 네이버 증권') };
      });
    } },
    { id: 'owners', co: true, name: '누가 주인인가', icon: '◔', opts: function () { return coOpts(false); }, build: function (key) {
      var k = coKey(key || 'kr:005930');
      return JJ('./data/holders/' + k.code + '.json').then(function (h) {
        if (!h || !h.issued || !(h.major || []).length) throw new Error('지분 자료가 없어요');
        var me = 0, rel = 0, top = (h.major[0] || {}).n || '';
        h.major.forEach(function (x) { if (/본인/.test(x.rel || '')) me += x.pct || 0; else rel += x.pct || 0; });
        var parts = [{ n: top.replace(/\n.*/, '') + ' (최대주주)', v: me, c: '#C0392B' }];
        if (rel > 0.05) parts.push({ n: '특수관계인·계열사', sub: h.major.length - 1 + '곳·명', v: rel, c: '#E8857A' });
        (h.five || []).forEach(function (x) { if (x.pct > 0) parts.push({ n: x.n, sub: '5% 이상 주주', v: x.pct, c: /국민연금/.test(x.n) ? '#1F4E9C' : '#E0A43A' }); });
        var tr = h.treasury ? h.treasury / h.issued * 100 : 0; if (tr > 0.05) parts.push({ n: '자기주식', v: tr, c: '#7A8794' });
        var used = parts.reduce(function (t, p) { return t + p.v; }, 0); if (used > 100.05) throw new Error('지분 합이 100%를 넘어요');
        parts.push({ n: '그 외 (소액주주 등)', v: 100 - used, c: '#E3E0D8', ink: '#3A3E46' });
        return logo({ code: k.code }).catch(function () { return {}; }).then(function (lg) {
          return { fn: 'donut', o: { h1: k.nm + ', 최대주주 측 ' + (me + rel).toFixed(1) + '%', parts: parts, logo: lg && lg.logo }, asof: h.asof, tail: '기준 · ' + h.report + ' · DART' };
        });
      });
    } },
    /* ---- 현금·순현금 — 순현금 = (현금및현금성자산 + 단기금융자산) - 이자 내는 빚 (정홍식 스몰캡 스터디 기준) · data/cash.json · 왼쪽 아래는 몇 분기 기준인지만 */
    { id: 'cashtop', name: '현금 부자 TOP 10', icon: '₩', opts: [['all', '전체'], ['kospi', '코스피'], ['kosdaq', '코스닥']], build: function (mk) {
      mk = mk || 'all';
      return JJ('./data/cash.json').then(function (j) {
        if (!j || j.v !== 2) throw new Error('현금 자료를 모으는 중이에요');
        var it = Object.keys(j.items).map(function (c) { var v = j.items[c]; return { code: c, n: v.n, cash: v.cash + v.stfa, net: v.cash + v.stfa - v.debt, p: v.p }; })
          .filter(function (r) { return mk === 'all' || (D.st[r.code] || {}).m === mk; }).sort(function (a, b) { return b.cash - a.cash; }).slice(0, 10);
        if (it.length < 5) throw new Error('자료가 적어요');
        var jo = function (v) { return Math.abs(v) >= 1e4 ? (v / 1e4).toFixed(Math.abs(v) >= 1e5 ? 0 : 1) + '조' : Math.round(v).toLocaleString() + '억'; };
        var rows = it.map(function (r) { return { code: r.code, n: r.n, v: r.cash / 1e4, lab: jo(r.cash) + ' · 순현금 ' + (r.net >= 0 ? '' : '-') + jo(Math.abs(r.net)), c: r.net >= 0 ? '#2E7D6B' : '#9AA0A8' }; });
        return Promise.all(rows.map(function (r) { return logo(r).catch(function () { return r; }); })).then(function () {
          return { fn: 'bars', o: { h1: '현금 가장 많은 곳은 ' + rows[0].n + ' ' + jo(it[0].cash), rows: rows, legend: [['빚 갚고도 현금이 남는 회사', '#2E7D6B'], ['빚이 더 많은 회사', '#9AA0A8']] },
            src: QLAB(it) };
        });
      });
    } },
    /* ---- 2026-12 확장: 직원 연봉·비상장 영업이익·1조 클럽·흑자 전환 (data/emp.json · rank_unlisted.json · extra_kr.json — 모두 공시 숫자 그대로) */
    { id: 'salary', name: '직원 평균 연봉', icon: '₩', opts: [['big', '직원 1,000명 이상'], ['all', '전체'], ['kospi', '코스피'], ['kosdaq', '코스닥']], build: function (o) {
      o = o || 'big';
      return JJ('./data/emp.json').then(function (j) {
        if (!j || !j.items) throw new Error('직원 현황을 모으는 중이에요');
        var it = Object.keys(j.items).map(function (c) { var v = j.items[c], s = D.st[c] || {}; return { code: c, n: s.n || v.n, emp: v.emp, avg: v.avg, m: s.m }; })
          .filter(function (r) { return o === 'all' ? r.emp >= 100 : o === 'big' ? r.emp >= 1000 : r.m === o && r.emp >= 100; })   // 직원 100명 안쪽(지주사 등)은 평균이 크게 흔들려 뺀다
          .sort(function (a, b) { return b.avg - a.avg; }).slice(0, 12);
        if (it.length < 5) throw new Error('자료가 적어요');
        var ok = function (v) { return v >= 10000 ? (v / 10000).toFixed(2) + '억' : v.toLocaleString() + '만'; };
        var rows = it.map(function (r) { return { code: r.code, n: r.n, v: r.avg, w: r.emp, lab: ok(r.avg), sub: '직원 ' + r.emp.toLocaleString() + '명', c: '#2B6CD9' }; });
        var GRPLOGO = [[/^메리츠/, '138040'], [/^(케이비|KB|국민은행)/, '105560'], [/^신한/, '055550'], [/^우리(은행|금융)/, '316140'], [/^하나은행/, '086790'], [/^(부산|경남)은행/, '138930'],
          [/^(광주|전북)은행/, '175330'], [/^아이엠뱅크/, '139130'], [/^에스케이브로드밴드/, '017670'], [/^동원F&B/, '006040']];   // 상장 안 된 계열사(옛 코드) — 같은 그룹 상장사 로고
        return Promise.all(rows.map(function (r) {
          if (D.st[r.code]) return logo(r).catch(function () { return r; });
          var g = GRPLOGO.filter(function (x) { return x[0].test(r.n); })[0]; if (!g) return r;
          return img('./logo/kr/' + g[1] + '.png').then(function (i) { r.logo = i; return r; }).catch(function () { return r; });
        })).then(function () {
          var V = !window.__igOld, mw = Math.max.apply(null, rows.map(function (r) { return r.w; }));
          return { fn: 'bars', o: { kicker: j.lab + ' · 1인 평균 급여', per: j.lab, h1: rows[0].n + ' ' + rows[0].lab, rows: rows, thick: 0, legend: null }, src: j.lab + ' ' + j.report + ' 직원 현황 (DART) · 급여 총액 ÷ 직원 수' };
        });
      });
    } },
    { id: 'ulop', name: '비상장 순위', icon: '◆', opts: [['op', '영업이익 순위'], ['loss', '적자 큰 회사'], ['grow', '매출 급성장']], build: function (o) {
      o = o || 'op';
      return JJ('./data/rank_unlisted.json').then(function (j) {
        if (!j || !j[o]) throw new Error('비상장 순위를 모으는 중이에요');
        var y = Object.keys(j[o]).sort().pop(), top = j[o][y].slice(0, 12);
        var jo = function (v) { return Math.abs(v) >= 1e4 ? (v / 1e4).toFixed(1) + '조' : Math.round(Math.abs(v)).toLocaleString() + '억'; };
        var rows = top.map(function (r) {
          var nm = window.ulTitle ? window.ulTitle(r[0], r[1]) : r[1];
          if (o === 'grow') return { code: r[0], n: nm, v: r[2] / r[4], lab: (r[2] / r[4]).toFixed(1) + '배', sub: jo(r[4]) + ' → ' + jo(r[2]), c: '#E0A43A' };
          if (o === 'loss') return { code: r[0], n: nm, v: -r[3], lab: '−' + jo(r[3]), sub: '매출 ' + jo(r[2]), c: '#2B6CD9' };
          return { code: r[0], n: nm, v: r[3], lab: jo(r[3]), sub: '매출 ' + jo(r[2]) + ' · 이익률 ' + Math.round(r[3] / r[2] * 100) + '%', c: '#2E9E6B' };
        });
        return Promise.all(rows.map(function (r) { return img('./logo/unlisted/' + r.code + '.png').then(function (i) { r.logo = i; return r; }).catch(function () { return r; }); })).then(function () {
          var k = { op: '영업이익', loss: '영업손실', grow: '매출 1년 사이 몇 배' }[o];
          return { fn: 'bars', o: { kicker: '비상장 · ' + y + '년 ' + k, h1: rows[0].n + ' ' + rows[0].lab, rows: rows }, src: "'" + y.slice(2) + '년 감사·사업보고서 (DART)' + (o === 'grow' ? ' · 전년 매출 100억 이상 · 합병 포함' : '') };
        });
      });
    } },
    /* 비상장 감사보고서 묶음 카드 (2026-12-30) */
    { id: 'chicken', name: '치킨 본사 성적표', icon: '🍗', build: function () {
      var L = [['00656988', 'bhc'], ['00320791', 'BBQ'], ['339770', '교촌', 1], ['00865638', '굽네'], ['01935697', '처갓집'], ['01638970', '60계'], ['00656270', '멕시카나'], ['00765550', '네네']];
      return Promise.all(L.map(function (x) { return JJ(x[2] ? './data/' + x[0] + '.json' : './data/unlisted/' + x[0] + '.json'); })).then(function (js) {
        var yr = 0, rows = js.map(function (d, i) {
          var a = d && d.annual && d.annual.filter(function (r) { return r.rev && r.op != null; }).slice(-1)[0]; if (!a) return null; yr = Math.max(yr, a.p);
          var m = a.op / a.rev * 100;
          return { code: L[i][0], kr: L[i][2], n: L[i][1], v: m, lab: m.toFixed(1) + '%', sub: '매출 ' + eok(a.rev) + ' · 영업이익 ' + eok(a.op), c: '#E0A43A' };
        }).filter(Boolean).sort(function (a, b) { return b.v - a.v; });
        return Promise.all(rows.map(function (r) { return img(r.kr ? './logo/kr/' + r.code + '.png' : './logo/unlisted/' + r.code + '.png').then(function (i) { r.logo = i; return r; }); })).then(function () {
          return { fn: 'bars', o: { h1: '치킨 본사들은 / 얼마나 남길까?', rows: rows }, src: "'" + String(yr).slice(2) + '년 영업이익률 · 감사보고서·사업보고서 (DART) · 교촌은 연결' };
        });
      });
    } },
    { id: 'coffee', name: '커피 본사 성적표', icon: '☕', build: function () {
      return MARGINS([['00359386', '스타벅스'], ['01450239', '메가커피'], ['01755985', '컴포즈'], ['01771947', '텐퍼센트'], ['01833201', '매머드'], ['01275948', '투썸'], ['00960942', '이디야'], ['00989600', '폴바셋'], ['01553749', '블루보틀'], ['00455404', '커피빈']],
        '커피 본사들은 / 얼마나 남길까?', '투썸은 연결');
    } },
    { id: 'pizza', name: '피자 본사 성적표', icon: '🍕', build: function () {
      return MARGINS([['01139664', '피자나라', 0, 0], ['00367738', '도미노'], ['01291104', '피자알볼로'], ['00187822', '피자헛'], ['01638138', '고피자', 0, 0]], '피자 본사들은 / 얼마나 남길까?', '도미노는 연결');
    } },
    { id: 'media', name: '신문·방송사 성적표', icon: '📰', build: function () {
      return MARGINS([['00149044', '조선일보'], ['00116763', '동아일보'], ['00156628', '한국경제'], ['00120890', '매일경제'], ['00121622', 'MBC'], ['00919258', 'TV조선'], ['00927008', '채널A']], '신문·방송사는 / 얼마나 남길까?', '연결 기준 (없으면 별도)');
    } },
    { id: 'games', name: '게임 회사 성적표', icon: '🎮', build: function () {
      return MARGINS([['259960', '크래프톤', 1], ['462870', '시프트업', 1], ['00868194', '스마일게이트'], ['251270', '넷마블', 1], ['112040', '위메이드', 1], ['036570', '엔씨', 1], ['078340', '컴투스', 1], ['263750', '펄어비스', 1], ['293490', '카카오게임즈', 1], ['225570', '넥슨게임즈', 1]],
        '게임 회사들은 / 얼마나 남길까?', '연결 · 스마일게이트는 비상장');
    } },
    { id: 'cheapcoffee', name: '저가 커피 레이스', icon: '🥤', build: function () {
      var L = [['01450239', '메가커피', '#E0A43A'], ['01755985', '컴포즈', '#D6362C'], ['01833201', '매머드', '#2B6CD9'], ['01771947', '텐퍼센트', '#2E9E6B']];
      return Promise.all(L.map(function (x) { return JJ('./data/unlisted/' + x[0] + '.json'); })).then(function (js) {
        var S = js.map(function (d, i) { return { n: L[i][1], c: L[i][2], d: d.annual.filter(function (r) { return r.p >= 2019 && r.rev != null; }).map(function (r) { return [r.p * 10000 + 101, r.rev]; }) }; });
        var P = TL(S, 20190101), a0 = dnum(20190101), b0 = dnum(20250101);
        P.ticks = [2019, 2020, 2021, 2022, 2023, 2024, 2025].map(function (y) { return [(dnum(y * 10000 + 101) - a0) / (b0 - a0), "'" + String(y).slice(2)]; });
        return { fn: 'lines', o: { h1: '저가 커피 본사 / 얼마나 컸을까?', series: P, ticks: P.ticks, fmt: function (v) { return v <= 0.5 ? '0' : eok(v); }, zero: 0 },
          src: '연간 매출 · 감사보고서 별도 (DART)' };
      });
    } },
    { id: 'hybelabels', name: '하이브 레이블 매출', icon: '🎤', build: function () {
      var L = [['01587038', '빅히트뮤직', '#7B5CE6'], ['01304675', '플레디스', '#2B6CD9'], ['01753604', '쏘스뮤직', '#E0A43A'], ['01753525', '어도어', '#2E9E6B'], ['01753419', 'KOZ', '#D9677B']];
      return Promise.all(L.map(function (x) { return JJ('./data/unlisted/' + x[0] + '.json'); })).then(function (js) {
        var ys = [2022, 2023, 2024, 2025];
        var cols = ys.map(function (y) {
          var v = js.map(function (d) { var a = d.annual.filter(function (r) { return r.p === y; })[0]; return a && a.rev > 0 ? a.rev : 0; }), t = v.reduce(function (a, b) { return a + b; }, 0);
          return { n: "'" + String(y).slice(2), parts: v.map(function (x) { return x / t * 100; }), total: eok(t) };
        });
        return Promise.all(L.map(function (x) { return img('./logo/unlisted/' + x[0] + '.png'); })).then(function (lg) {
          return { fn: 'stackcols', o: { h1: '하이브 레이블 중 / 누가 제일 많이 벌까?', cols: cols, keys: L.map(function (x, i) { return [x[1], x[2], '#fff', lg[i]]; }) },
            src: "레이블 5곳 매출 합에서 차지하는 비중 · 감사보고서 별도 (DART) · 빌리프랩 등은 자료 없음" };
        });
      });
    } },
    { id: 'labelrace', name: '소속사 매출 레이스', icon: '📈', build: function () {
      var L = [['01587038', '빅히트뮤직', '#7B5CE6'], ['01304675', '플레디스', '#2B6CD9'], ['01141100', '스타쉽', '#E0A43A'], ['01604812', '갤럭시코퍼레이션', '#D6362C'], ['01753604', '쏘스뮤직', '#2E9E6B'], ['01753419', 'KOZ', '#D9677B']];
      return Promise.all(L.map(function (x) { return JJ('./data/unlisted/' + x[0] + '.json'); })).then(function (js) {
        var S = js.map(function (d, i) { return { n: L[i][1], c: L[i][2], d: d.annual.filter(function (r) { return r.p >= 2018 && r.rev != null; }).map(function (r) { return [r.p * 10000 + 101, r.rev]; }) }; });
        var P = TL(S, 20190101), a0 = dnum(20190101), b0 = dnum(20250101);   // 점이 해마다 1월 1일 자리 → 눈금도 그 자리에
        P.ticks = [2019, 2020, 2021, 2022, 2023, 2024, 2025].map(function (y) { return [(dnum(y * 10000 + 101) - a0) / (b0 - a0), "'" + String(y).slice(2)]; });
        return { fn: 'lines', o: { h1: '아이돌 소속사 / 매출은 얼마나 늘었나?', series: P, ticks: P.ticks, fmt: function (v) { return v <= 0.5 ? '0' : eok(v); }, zero: 0 },
          src: "연간 매출 · 감사보고서 (DART) · 스타쉽·갤럭시는 연결(갤럭시는 '24년부터)" };
      });
    } },
    { id: 'club', name: '1조 클럽', icon: '▥', opts: [['rev', '매출 1조'], ['op', '영업이익 1조']], build: function (o) {
      o = o || 'rev';
      return JJ('./data/extra_kr.json').then(function (j) {
        if (!j || !j.club) throw new Error('자료를 만드는 중이에요');
        if (o === 'op') {
          var P = j.opclub, py = P.years, pb = py.map(function (x, i) { return { v: x[1], c: i === py.length - 1 ? '#E0A43A' : '#2E9E6B', tick: "'" + String(x[0]).slice(2), hi: true, hiLab: x[1] }; });
          return { fn: 'columns', o: { h1: "'" + String(P.y).slice(2) + '년 영업이익 1조 넘은 회사 ' + py[py.length - 1][1] + '곳', bars: pb, fmt: function (v) { return Math.round(v); },
            stats: [[py[py.length - 1][1] + '곳', String(P.y) + '년', '#E0A43A'], [P.list[0][1], '1위']],
            legend: [[P.list.slice(0, 6).map(function (x) { return x[1]; }).join(' · ') + ' 등', '#E0A43A']] }, src: '코스피·코스닥 연간 영업이익 (DART 사업보고서) · 금융사 빼고' };
        }
        var C = j.club, ys = C.years, bars = ys.map(function (x, i) { return { v: x[1], c: i === ys.length - 1 ? '#E0A43A' : '#2B6CD9', tick: "'" + String(x[0]).slice(2), hi: true, hiLab: x[1] }; });
        var nw = C.new.map(function (x) { return x[1]; });
        return { fn: 'columns', o: { h1: "'" + String(C.y).slice(2) + '년 매출 1조 넘는 상장사 ' + ys[ys.length - 1][1] + '곳', bars: bars, fmt: function (v) { return Math.round(v); },
          stats: [[ys[ys.length - 1][1] + '곳', String(C.y) + '년', '#E0A43A'], ['+' + nw.length + '곳', '새로 들어옴'], [C.out.length + '곳', '빠짐']],
          legend: [['새로 들어온 곳 · ' + nw.slice(0, 6).join(' · ') + (nw.length > 6 ? ' 등' : ''), '#E0A43A']] }, src: '코스피·코스닥 연간 매출 (DART 사업보고서)' };
      });
    } },
    { id: 'turn', name: '흑자 전환 · 적자 전환', icon: '⇅', opts: [['up', '흑자로 돌아선 회사'], ['dn', '적자로 돌아선 회사']], build: function (o) {
      o = o || 'up';
      return JJ('./data/extra_kr.json').then(function (j) {
        if (!j || !j.turn) throw new Error('자료를 만드는 중이에요');
        var T = j.turn, list = (o === 'up' ? T.up : T.dn).slice().sort(function (a, b) { return Math.abs(b.now) - Math.abs(a.now); }).slice(0, 10), up = o === 'up';   // 막대는 이번 분기 영업이익 크기 순
        var e = function (v) { return (v < 0 ? '−' : '+') + Math.abs(Math.round(v)).toLocaleString() + '억'; };
        var q = T.q.split('.'), ql = "'" + q[0].slice(2) + '년 ' + q[1].replace('Q', '분기');
        var rows = list.map(function (r) { return { code: r.c, n: r.n, v: Math.abs(r.now), lab: e(r.now), sub: '1년 전 같은 분기 ' + e(r.was), c: up ? '#D6362C' : '#2B6CD9', was: r.was, now: r.now }; });
        return Promise.all(rows.map(function (r) { return logo(r).catch(function () { return r; }); })).then(function () {
          return { fn: !window.__igOld ? 'swing' : 'bars', o: { kicker: ql + ' 영업이익 · 1년 전 같은 분기와 비교', h1: up ? '흑자로 돌아선 회사 ' + T.up_n + '곳' : '적자로 돌아선 회사 ' + T.dn_n + '곳', rows: rows, up: up,
            wasLab: "'" + (+q[0].slice(2) - 1) + '년 ' + q[1].replace('Q', '분기'), nowLab: ql + ' 영업이익',
            hero: [(up ? T.up_n : T.dn_n) + '곳', up ? '1년 만에 흑자로 돌아섰다' : '1년 만에 적자로 돌아섰다', '가장 크게 바뀐 곳 ' + rows[0].n + ' ' + rows[0].lab + ' (1년 전 ' + e(list[0].was) + ')', up ? '#D6362C' : '#2B6CD9'] },
            src: ql + ' 분기보고서 (DART) · 금융사 빼고' };
        });
      });
    } },
    { id: 'netcash', name: '시총 대비 순현금', icon: '%', opts: [['all', '전체'], ['kospi', '코스피'], ['kosdaq', '코스닥']], build: function (mk) {
      mk = mk || 'all';
      return JJ('./data/cash.json').then(function (j) {
        if (!j || j.v !== 2) throw new Error('현금 자료를 모으는 중이에요');
        var it = Object.keys(j.items).map(function (c) { var v = j.items[c], s = D.st[c] || {}; return { code: c, n: v.n, net: v.cash + v.stfa - v.debt, cap: s.c, m: s.m, p: v.p }; })
          .filter(function (r) { return r.cap >= 300 && r.net > 0 && (mk === 'all' || r.m === mk); });       // 시총 300억 넘는 곳만 (아주 작은 회사는 빼고)
        it.forEach(function (r) { r.pct = r.net / r.cap * 100; });
        it.sort(function (a, b) { return b.pct - a.pct; }); it = it.slice(0, 10);
        if (it.length < 5) throw new Error('자료가 적어요');
        var jo = function (v) { return Math.abs(v) >= 1e4 ? (v / 1e4).toFixed(1) + '조' : Math.round(v).toLocaleString() + '억'; };
        var over = it.filter(function (r) { return r.pct >= 100; }).length;
        var rows = it.map(function (r) { return { code: r.code, n: r.n, v: r.pct, lab: Math.round(r.pct) + '% · 순현금 ' + jo(r.net) + ' / 시총 ' + jo(r.cap), c: r.pct >= 100 ? '#D6362C' : '#2E7D6B' }; });
        return Promise.all(rows.map(function (r) { return logo(r).catch(function () { return r; }); })).then(function () {
          return { fn: 'bars', o: { h1: over ? over + '곳은 순현금이 시가총액보다 많다' : '순현금이 시총의 ' + Math.round(it[0].pct) + '%인 곳도', over: over, rows: rows, legend: [['순현금이 시총보다 많음', '#D6362C'], ['시총의 일부', '#2E7D6B']] },
            src: QLAB(it) };
        });
      });
    } },
    { id: 'cashco', co: true, name: '회사 곳간', icon: '▣', opts: function () { return coOpts(false); }, build: function (key) {
      var k = coKey(key || 'kr:005930');
      return JJ('./data/cash.json').then(function (j) {
        if (!j || j.v !== 2) throw new Error('현금 자료를 모으는 중이에요');
        var v = j.items[k.code]; if (!v) throw new Error('현금 자료가 아직 없어요 (금융사는 빼요)');
        var p = v.prev || null, jo = function (x) { return Math.abs(x) >= 1e4 ? (x / 1e4).toFixed(1) + '조' : Math.round(x).toLocaleString() + '억'; };
        var U = Math.max(v.cash, v.stfa, v.debt, Math.abs(v.cash + v.stfa - v.debt)) >= 1e4 ? 1e4 : 1;
        var g = function (a, b) { if (b == null) return null; var d = b !== 0 ? (a / Math.abs(b) - 1) * 100 : null; return d == null ? null : (d >= 0 ? '↑' : '↓') + (Math.abs(d) >= 100 ? Math.round(Math.abs(d)).toLocaleString() : Math.abs(d).toFixed(1)) + '%'; };
        var net = v.cash + v.stfa - v.debt, pn = p ? p.cash + p.stfa - p.debt : null;
        var grp = [['현금성자산', v.cash, p && p.cash], ['단기금융자산', v.stfa, p && p.stfa], ['이자 내는 빚', v.debt, p && p.debt], ['순현금', net, pn]];
        var bars = grp.map(function (x, i) { return { v: (x[2] != null ? x[2] : 0) / U, v2: x[1] / U, c: '#C9D7EF', c2: i === 2 ? '#2B6CD9' : i === 3 ? (x[1] >= 0 ? '#2E7D6B' : '#D6362C') : '#1F4E9C', lab1: x[2] != null ? jo(x[2]) : '', lab2: jo(x[1]), tick: x[0], pill: i === 3 && x[2] != null ? (x[1] >= x[2] ? '+' : '-') + jo(Math.abs(x[1] - x[2])) : null, pillC: x[2] != null && x[1] >= x[2] ? '#D6362C' : '#2B6CD9' }; });
        return logo({ code: k.code }).catch(function () { return {}; }).then(function () {
          var cap = (D.st[k.code] || {}).c;
          return { fn: 'columns', o: { h1: k.nm + ', 순현금 ' + (net >= 0 ? '' : '-') + jo(Math.abs(net)) + (cap ? ' (시총의 ' + Math.round(net / cap * 100) + '%)' : ''), bars: bars, fmt: function (x) { return Math.round(x).toLocaleString(); }, noAxis: true,
            legend: [["작년 말", '#C9D7EF'], [v.p.replace('.', '년 ').replace('Q', '분기') + ' 말', '#1F4E9C']] },
            src: QLAB([v]) };
        });
      });
    } },


    /* ---- StatCounter 점유율 (CC BY-SA 3.0 · 출처 표시 필수) ---- */
    { id: 'scai', name: 'AI 챗봇 점유율', icon: '🤖', opts: [['ww', '세계'], ['US', '미국'], ['KR', '한국']], build: function (rg) {
      return SC('ai', rg || 'ww').then(function (d) {
        var C = { 'ChatGPT': '#10A37F', 'Google Gemini': '#4285F4', 'Perplexity': '#20808D', 'Claude': '#D97757', 'Microsoft Copilot': '#7B4FD0' };
        var S = SCS(d, Object.keys(C), C, '2025-04');
        var P = TL(S, S.cut), top = SCTOP(d), SH = { 'Google Gemini': 'Gemini', 'Microsoft Copilot': 'Copilot' };
        return BL(Object.keys(C)).then(function (LG) {
          P.forEach(function (s) { s.logo = LG[s.n]; s.n = SH[s.n] || s.n; });
          return { fn: 'lines', o: { h1: top[0] + ' ' + top[1].toFixed(0) + '%', series: P, ticks: P.ticks, fmt: function (v) { return v.toFixed(1) + '%'; }, zero: 0 }, src: SCSRC(d) };
        });
      });
    } },
    { id: 'scsearch', name: '검색 점유율', icon: '🔎', opts: [['KR', '한국'], ['US', '미국'], ['ww', '세계']], build: function (rg) {
      return SC('search', rg || 'KR').then(function (d) {
        var C = { 'Google': '#4285F4', 'Naver': '#03C75A', 'bing': '#7B4FD0', 'Daum': '#E8A33A', 'Yahoo!': '#6001D2', 'Baidu': '#D6362C' };
        var keys = Object.keys(C).filter(function (n) { var v = d.series[n]; return v && v[v.length - 1] >= 1; });
        var S = SCS(d, keys, C, null), P = TL(S, S.cut), top = SCTOP(d);
        return BL(keys).then(function (LG) {
          P.forEach(function (s) { s.logo = LG[s.n]; if (s.n === 'bing') s.n = 'Bing'; });
          return { fn: 'lines', o: { h1: top[0] + ' ' + top[1].toFixed(0) + '%', series: P, ticks: P.ticks, fmt: function (v) { return v.toFixed(1) + '%'; }, zero: 0 }, src: SCSRC(d) };
        });
      });
    } },
    { id: 'scplatform', name: '모바일 vs PC', icon: '📱', opts: [['ww', '세계'], ['KR', '한국'], ['US', '미국']], build: function (rg) {
      return SC('platform', rg || 'ww').then(function (d) {
        var C = { 'Mobile': '#D6362C', 'Desktop': '#2B6CD9', 'Tablet': '#8A94A6' }, NM = { 'Mobile': '모바일', 'Desktop': 'PC', 'Tablet': '태블릿' };
        var S = SCS(d, Object.keys(C), C, null); S.forEach(function (s) { s.n = NM[s.n] || s.n; });
        var P = TL(S, S.cut);
        return { fn: 'lines', o: { h1: '모바일 ' + d.series.Mobile[d.series.Mobile.length - 1].toFixed(0) + '%', series: P, ticks: P.ticks, fmt: function (v) { return v.toFixed(1) + '%'; }, zero: 0 }, src: SCSRC(d) };
      });
    } },
    { id: 'scvendor', name: '삼성 vs 애플 (휴대폰)', icon: '📲', build: function () {
      return Promise.all(['KR', 'US', 'ww'].map(function (r) { return SC('vendor', r); })).then(function (ds) {
        var NM = { KR: '한국', US: '미국', ww: '세계' };
        var rows = ds.map(function (d) { var sa = SCL(d, 'Samsung'), ap = SCL(d, 'Apple'), xi = SCL(d, 'Xiaomi'); return { n: NM[d.region], parts: [sa, ap, xi, Math.max(0, 100 - sa - ap - xi)] }; });
        return BL(['Samsung', 'Apple', 'Xiaomi']).then(function (LG) {
          return { fn: 'stackcols', o: { h1: '삼성 vs 애플', cols: rows, keys: [['삼성', '#1428A0', '#fff', LG.Samsung], ['애플', '#A2AAAD', '#111214', LG.Apple], ['샤오미', '#FF6900', '#fff', LG.Xiaomi], ['그 외', 'rgba(140,140,140,0.22)', '#8A8F98']] }, src: SCSRC(ds[0]) };
        });
      });
    } },
    { id: 'scmobileos', name: '안드로이드 vs iOS', icon: '🤖', build: function () {
      return Promise.all(['KR', 'US', 'ww'].map(function (r) { return SC('mobileos', r); })).then(function (ds) {
        var NM = { KR: '한국', US: '미국', ww: '세계' };
        var rows = ds.map(function (d) { var a = SCL(d, 'Android'), i = SCL(d, 'iOS'); return { n: NM[d.region], parts: [a, i, Math.max(0, 100 - a - i)] }; });
        return { fn: 'stackcols', o: { h1: '안드로이드 vs iOS', cols: rows, keys: [['안드로이드', '#3DDC84', '#111214'], ['iOS', '#A2AAAD', '#111214'], ['그 외', 'rgba(140,140,140,0.22)', '#8A8F98']] }, src: SCSRC(ds[0]) };
      });
    } },
    { id: 'scbrowser', name: '브라우저 점유율', icon: '🌐', build: function () {
      return Promise.all(['KR', 'US', 'ww'].map(function (r) { return SC('browser', r); })).then(function (ds) {
        var NM = { KR: '한국', US: '미국', ww: '세계' };
        var K = [['Chrome', '크롬', '#4285F4', '#fff'], ['Safari', '사파리', '#A2AAAD', '#111214'], ['Edge', '엣지', '#0E9AA7', '#fff'], ['Samsung Internet', '삼성 인터넷', '#1428A0', '#fff'], ['Whale Browser', '웨일', '#03C75A', '#111214']];
        var rows = ds.map(function (d) { var ps = K.map(function (k) { return SCL(d, k[0]); }), s = ps.reduce(function (a, b) { return a + b; }, 0); return { n: NM[d.region], parts: ps.concat([Math.max(0, 100 - s)]) }; });
        return BL(K.map(function (k) { return k[0]; })).then(function (LG) {
          return { fn: 'stackcols', o: { h1: '브라우저 점유율', cols: rows, keys: K.map(function (k) { return [k[1], k[2], k[3], LG[k[0]]]; }).concat([['그 외', 'rgba(140,140,140,0.22)', '#8A8F98']]) }, src: SCSRC(ds[0]) };
        });
      });
    } },
    { id: 'scsocial', name: '소셜 유입 점유율', icon: '💬', opts: [['KR', '한국'], ['US', '미국'], ['ww', '세계']], build: function (rg) {
      return SC('social', rg || 'KR').then(function (d) {
        var NM = { 'Facebook': '페이스북', 'YouTube': '유튜브', 'Twitter': 'X (트위터)', 'Instagram': '인스타그램', 'reddit': '레딧', 'Pinterest': '핀터레스트', 'LinkedIn': '링크드인', 'Tumblr': '텀블러' };
        var C = { 'Facebook': '#1877F2', 'YouTube': '#FF0033', 'Twitter': '#A2AAAD', 'Instagram': '#C13584', 'reddit': '#FF4500', 'Pinterest': '#E60023', 'LinkedIn': '#0A66C2' };
        var rows = Object.keys(d.series).filter(function (n) { return n !== 'Other'; }).map(function (n) { var v = SCL(d, n); return { k: n, n: NM[n] || n, v: v, lab: v.toFixed(1) + '%', c: C[n] || '#8A94A6' }; })
          .filter(function (r) { return r.v >= 0.5; }).sort(function (a, b) { return b.v - a.v; }).slice(0, 8);
        return BL(rows.map(function (r) { return r.k; })).then(function (LG) {
          return { fn: 'columns', o: { h1: rows[0].n + ' ' + rows[0].lab, noAxis: true, big: true, fmt: function (v) { return v.toFixed(1) + '%'; },
            bars: rows.map(function (r) { return { v: r.v, c: r.c, hi: true, hiLab: r.lab, tick: r.n === 'X (트위터)' ? 'X' : r.n, logo: LG[r.k] }; }) }, src: SCSRC(d) };
        });
      });
    } },
    { id: 'appusers', name: '앱 사용자 순위', icon: '📱', opts: [['10', '10개'], ['all', '전체'], ['5', '5개'], ['3', '3개']], build: function (k) {
      return WA().then(function (w) {
        var us = w.it.users.slice(0, k && k !== 'all' ? +k : 99);
        return { fn: 'apprank', o: { h1: w.it.name + ' 사용자 TOP' + us.length, wname: w.it.name, colHead: ['월 사용자'], c: '#2B6CD9',
          rows: us.map(function (r) { return { n: r.n, logo: w.logo[r.n], v: r.v, lab: r.v.toLocaleString() + '만' }; }) }, src: w.src };
      });
    } },
    { id: 'apptime', name: '앱 사용시간 순위', icon: '⏱️', opts: [['10', '10개'], ['all', '전체'], ['5', '5개'], ['3', '3개']], build: function (k) {
      return WA().then(function (w) {
        var t = function (v) { var e = v / 100; return e >= 1 ? (e >= 100 ? Math.round(e).toLocaleString() : e.toFixed(e >= 10 ? 0 : 1)) + '억 분' : Math.round(v).toLocaleString() + '백만 분'; };   // 백만 분 → 억 분
        return { fn: 'apprank', o: { h1: w.it.name + ' 사용시간 순위', wname: w.it.name, colHead: ['한 달 총 사용시간'], c: '#D6362C',
          rows: w.it.time.slice(0, k && k !== 'all' ? +k : 99).map(function (r) { return { n: r.n, logo: w.logo[r.n], v: r.v, lab: t(r.v) }; }) }, src: w.src };
      });
    } },
    { id: 'apppercap', name: '1인당 사용시간', icon: '🙋', opts: [['10', '10개'], ['all', '전체'], ['5', '5개'], ['3', '3개']], build: function (k) {
      return WA().then(function (w) {
        var U = {}; w.it.users.forEach(function (r) { U[r.n] = r.v; });
        var rows = w.it.time.filter(function (r) { return U[r.n]; }).map(function (r) { var m = r.v * 1e6 / (U[r.n] * 1e4); return { n: r.n, logo: w.logo[r.n], v: m, lab: (m >= 60 ? Math.floor(m / 60) + '시간 ' : '') + Math.round(m % 60) + '분' }; })
          .sort(function (a, b) { return b.v - a.v; }).slice(0, k && k !== 'all' ? +k : 99);
        return { fn: 'apprank', o: { h1: '1인당 한 달 사용시간', wname: w.it.name, colHead: ['총 사용시간 ÷ 사용자 수 (두 순위에 다 있는 앱)'], c: '#7B4FD0', rows: rows }, src: w.src };
      });
    } },
    { id: 'cloud3', name: '클라우드 3사', icon: '☁️', build: function () {
      // SEC 공시: AWS·구글 클라우드는 사업부문 매출, 애저는 마이크로소프트 매출 세부 표 ('26년 9월 분기부터 따로 공시) — 결산 달이 달라 달력 분기로 맞춘다
      var K = [['AMZN-AWS', 'AWS', '#FF9900'], ['MSFT-AZURE', '애저', '#0078D4'], ['GOOGL-CLOUD', '구글 클라우드', '#34A853']];
      return Promise.all(K.map(function (k) { return JJ('./data/seg/' + k[0] + '.json'); })).then(async function (ds) {
        var cal = function (y, q, fye) { var em = (fye + 3 * q - 1) % 12 + 1, ey = y - (fye + 3 * q <= 12 ? 1 : 0); if (em % 3 === 1) { em -= 1; if (em === 0) { em = 12; ey -= 1; } } return ey * 10 + Math.ceil(em / 3); };
        var M = ds.map(function (d) { var m = {}; if (d && d.quarterly) d.quarterly.forEach(function (r) { m[cal(r.y, r.q, d.fye || 12)] = r.rev; }); return m; });
        var ago = function (c) { return c - 10; };
        var both = Object.keys(M[0]).map(Number).filter(function (c) { return M.every(function (m) { return m[c] != null && m[ago(c)] != null; }); }).sort();
        if (!both.length) throw new Error('세 회사 같은 분기 자료 준비 중');
        var c = both[both.length - 1], ql = function (c) { return "'" + String(Math.floor(c / 10)).slice(2) + '년 ' + (c % 10) + '분기'; };
        var quote = await earningsQuote();
        var amt = function (v) { return window.FinanceCards.won(v, quote); };
        var rows = K.map(function (k, i) { var a = M[i][ago(c)], b = M[i][c]; return { k: k[0], n: k[1], c: k[2], a: a, b: b, g: (b / a - 1) * 100 }; }).sort(function (x, y) { return y.b - x.b; });
        var LGC = {}; return Promise.all(K.map(function (k) { return img('./logo/seg/' + k[0] + '.png').then(function (i) { LGC[k[0]] = i; }, function () {}); })).then(function () { return { fn: 'columns', o: { h1: '클라우드 3사', noAxis: true, pillTop: true, big: true, fmt: function (v) { return amt(v); },
          stats: rows.map(function (r) { return [amt(r.b), r.n + ' · 1년 새 ' + (r.g >= 0 ? '+' : '') + r.g.toFixed(0) + '%', r.c]; }),
          bars: rows.map(function (r) { return { v: r.a, v2: r.b, c: 'rgba(140,140,140,0.35)', c2: r.c, lab1: amt(r.a), lab2: amt(r.b), hi: true, tick: r.n, logo: LGC[r.k],
            pill: (r.g >= 0 ? '+' : '') + r.g.toFixed(0) + '%', pillC: r.g >= 0 ? '#D6362C' : '#2B6CD9' }; }),
          legend: [[ql(ago(c)), 'rgba(140,140,140,0.35)'], [ql(c), '#8A94A6']] }, src: ql(c) + ' 기준 · ' + quote.label } });
      });
    } },
    { id: 'scsearch3', name: '검색 한국·미국·세계', icon: '🔎', build: function () {
      return Promise.all(['KR', 'US', 'ww'].map(function (r) { return SC('search', r); })).then(function (ds) {
        var NM = { KR: '한국', US: '미국', ww: '세계' };
        var K = [['Google', '구글', '#4285F4', '#fff'], ['Naver', '네이버', '#03C75A', '#111214'], ['bing', '빙', '#7B4FD0', '#fff'], ['Daum', '다음', '#E8A33A', '#111214']];
        var rows = ds.map(function (d) { var ps = K.map(function (k) { return SCL(d, k[0]); }), t = ps.reduce(function (a, b) { return a + b; }, 0); return { n: NM[d.region], parts: ps.concat([Math.max(0, 100 - t)]) }; });
        return BL(K.map(function (k) { return k[0]; })).then(function (LG) {
          return { fn: 'stackcols', o: { h1: '검색 점유율', cols: rows, keys: K.map(function (k) { return [k[1], k[2], k[3], LG[k[0]]]; }).concat([['그 외', 'rgba(140,140,140,0.22)', '#8A8F98']]) }, src: SCSRC(ds[0]) };
        });
      });
    } },
    { id: 'scai3', name: 'AI 챗봇 한국·미국·세계', icon: '🤖', build: function () {
      return Promise.all(['KR', 'US', 'ww'].map(function (r) { return SC('ai', r); })).then(function (ds) {
        var NM = { KR: '한국', US: '미국', ww: '세계' };
        var K = [['ChatGPT', 'ChatGPT', '#10A37F', '#fff'], ['Google Gemini', '제미나이', '#4285F4', '#fff'], ['Perplexity', '퍼플렉시티', '#20808D', '#fff'], ['Claude', 'Claude', '#D97757', '#111214'], ['Microsoft Copilot', '코파일럿', '#7B4FD0', '#fff']];
        var rows = ds.map(function (d) { var ps = K.map(function (k) { return SCL(d, k[0]); }), t = ps.reduce(function (a, b) { return a + b; }, 0); return { n: NM[d.region], parts: ps.concat([Math.max(0, 100 - t)]) }; });
        return BL(K.map(function (k) { return k[0]; })).then(function (LG) {
          return { fn: 'stackcols', o: { h1: 'AI 챗봇 점유율', cols: rows, keys: K.map(function (k) { return [k[1], k[2], k[3], LG[k[0]]]; }).concat([['그 외', 'rgba(140,140,140,0.22)', '#8A8F98']]) }, src: SCSRC(ds[0]) };
        });
      });
    } },
    { id: 'scyoy', name: '1년 새 점유율 변화', icon: '🔀', opts: [['ai', 'AI 챗봇'], ['search', '검색'], ['browser', '브라우저'], ['social', '소셜']], build: function (st) {
      st = st || 'ai';
      var rg = st === 'ai' ? 'ww' : 'KR';
      return SC(st, rg).then(function (d) {
        var NM = { 'Google Gemini': '제미나이', 'Microsoft Copilot': '코파일럿', 'Perplexity': '퍼플렉시티', 'Google': '구글', 'Naver': '네이버', 'bing': '빙', 'Daum': '다음', 'Chrome': '크롬', 'Safari': '사파리', 'Edge': '엣지', 'Samsung Internet': '삼성 인터넷', 'Whale Browser': '웨일', 'Facebook': '페이스북', 'YouTube': '유튜브', 'Twitter': 'X', 'Instagram': '인스타', 'Pinterest': '핀터레스트', 'reddit': '레딧' };
        var C = { 'ChatGPT': '#10A37F', 'Google Gemini': '#4285F4', 'Perplexity': '#20808D', 'Claude': '#D97757', 'Microsoft Copilot': '#7B4FD0', 'Google': '#4285F4', 'Naver': '#03C75A', 'bing': '#7B4FD0', 'Daum': '#E8A33A', 'Chrome': '#4285F4', 'Safari': '#A2AAAD', 'Edge': '#0E9AA7', 'Samsung Internet': '#5A78F0', 'Whale Browser': '#03C75A', 'Facebook': '#1877F2', 'YouTube': '#FF0033', 'Twitter': '#A2AAAD', 'Instagram': '#C13584', 'Pinterest': '#E60023', 'reddit': '#FF4500' };
        var L1 = d.months.length - 1, L0 = L1 - 12; if (L0 < 0) throw new Error('1년치 자료가 없어요');
        var rows = Object.keys(d.series).filter(function (n) { return n !== 'Other' && n !== 'Unknown'; }).map(function (n) {
          var a = d.series[n][L0], b = d.series[n][L1]; return { k: n, n: NM[n] || n, a: a || 0, b: b || 0 };
        }).filter(function (r) { return Math.max(r.a, r.b) >= 1; }).sort(function (x, y) { return y.b - x.b; }).slice(0, 6);
        var m0 = d.months[L0], m1 = d.months[L1], ym = function (m) { return "'" + m.slice(2, 4) + '년 ' + (+m.slice(5, 7)) + '월'; };
        var big = rows.slice().sort(function (x, y) { return Math.abs(y.b - y.a) - Math.abs(x.b - x.a); })[0];
        return BL(rows.map(function (r) { return r.k; })).then(function (LG) { return { fn: 'columns', o: { h1: big.n + ' ' + (big.b >= big.a ? '+' : '') + (big.b - big.a).toFixed(1) + '%p', noAxis: true, pillTop: true, fmt: function (v) { return v.toFixed(0) + '%'; },
          bars: rows.map(function (r) { var ch = r.b - r.a; return { v: r.a, v2: r.b, c: 'rgba(140,140,140,0.35)', c2: C[r.k] || '#8A94A6', lab1: r.a.toFixed(1) + '%', lab2: r.b.toFixed(1) + '%', hi: true, tick: r.n,
            pill: (ch >= 0 ? '+' : '') + ch.toFixed(1) + '%p', pillC: ch >= 0 ? '#D6362C' : '#2B6CD9', logo: LG[r.k] }; }),
          legend: [[ym(m0), 'rgba(140,140,140,0.35)'], [ym(m1), '#8A94A6']] }, src: SCSRC(d) }; });
      });
    } },
    /* ---- 새 카드 4종 (2026-12) ---- */
    { id: 'abroad', name: '해외에서 버는 회사', icon: '🌏', opts: [['all', '전체'], ['kospi', '코스피'], ['kosdaq', '코스닥']], build: function (mk) {
      mk = mk || 'all';
      return JJ('./data/flow/index.json').then(function (fi) {
        var DOM = /^(국내|한국|대한민국|내수|Korea|Domestic)/i;
        var it = Object.keys(fi.items).map(function (c) {
          var v = fi.items[c], s = D.st[c] || {}; if (!v.g || !s.c || s.c < 20000 || (mk !== 'all' && s.m !== mk)) return null;
          var tot = 0, dom = 0, ab = []; v.g.forEach(function (x) { if (x[1] <= 0) return; tot += x[1]; if (DOM.test(x[0])) dom += x[1]; else ab.push(x); });
          if (!tot || !dom) return null;                                   // 국내 줄이 없으면 나눌 수 없다
          ab.sort(function (a, b) { return b[1] - a[1]; });
          var chip = ab.map(function (x) { return x[0].replace(/\(.*\)|지역$/g, '').trim(); }).filter(function (n) { return !/기타|외국|해외|수출/.test(n); }).slice(0, 2).join(' · ');
          return { code: c, n: s.n || v.n, p: 1 - dom / tot, chip: chip, gl: v.gl, pp: v.p };
        }).filter(Boolean).sort(function (a, b) { return b.p - a.p; }).slice(0, 10);
        if (it.length < 5) throw new Error('자료가 적어요');
        var gl = {}; it.forEach(function (r) { gl[r.gl] = (gl[r.gl] || 0) + 1; }); var lab = Object.keys(gl).sort(function (a, b) { return gl[b] - gl[a]; })[0] || '';
        var yr = (/'(\d\d)년/.exec(it[0].pp) || [])[1];
        return Promise.all(it.map(function (r) { return logo(r).catch(function () { return r; }); })).then(function () {
          return { fn: 'share', o: { h1: '해외 매출 비중 1위는 ' + it[0].n + ' ' + Math.round(it[0].p * 100) + '%', rows: it, legend: [['해외', '#2B6CD9'], ['국내', '#E4E1D8']] },
            src: (yr ? "'" + yr + '년 ' : '') + (/~/.test(lab) ? lab + ' 누적' : lab) + ' · 시총 2조 이상' };
        });
      });
    } },
    { id: 'heatq', name: '실적 온도계', icon: '🌡️', opts: [['kospi', '코스피'], ['kosdaq', '코스닥']], build: function (mk) {
      mk = mk || 'kospi';
      var codes;
      return JJ('./data/index.json').then(function (ix) {
        var has = {}; (ix.companies || []).forEach(function (c) { has[c.code] = 1; });   // 실적 파일이 있는 회사만 (은행·보험은 없음)
        codes = Object.keys(D.st).filter(function (c) { return has[c] && D.st[c].c && D.st[c].m === mk; }).sort(function (a, b) { return D.st[b].c - D.st[a].c; }).slice(0, 22);
        return Promise.all(codes.map(function (c) { return JJ('./data/' + c + '.json').catch(function () { return null; }); }));
      }).then(function (fs) {
        var rows = [], last = null;
        fs.forEach(function (d, i) {
          if (!d || rows.length >= 15) return;
          var q = {}; (d.quarterly || []).forEach(function (x) { if (x.op != null) q[x.y * 10 + x.q] = x.op; });
          var ks = Object.keys(q).map(Number).sort(); if (ks.length < 6) return;
          ks = ks.slice(-6); if (last && ks[5] !== last) return; last = last || ks[5];
          rows.push({ code: codes[i], n: D.st[codes[i]].n, ks: ks, cells: ks.map(function (k) {
            var a = q[k], b = q[k - 10];
            if (a == null || b == null) return { t: '–', c: 'rgba(16,18,22,0.05)', tc: '#6B7078' };
            if (b > 0 && a > 0) { var v = (a / b - 1) * 100, s = Math.min(Math.abs(v) / 150, 1);
              return { t: v >= 900 ? Math.round(a / b) + '배' : (v > 0 ? '+' : '') + Math.round(v) + '%', c: v >= 0 ? 'rgba(214,54,44,' + (0.12 + 0.78 * s) + ')' : 'rgba(43,108,217,' + (0.12 + 0.78 * s) + ')', tc: s > 0.5 ? '#fff' : '#101216' }; }
            if (b <= 0 && a > 0) return { t: '흑전', c: '#F3C9C5', tc: '#101216' };
            if (b > 0 && a <= 0) return { t: '적전', c: '#C9D8F3', tc: '#101216' };
            return { t: '적지', c: '#E4E2DC', tc: '#101216' };
          }) });
        });
        if (rows.length < 8) throw new Error('자료가 적어요');
        var cols = rows[0].ks.map(function (k) { return "'" + String(Math.floor(k / 10)).slice(2) + '.' + (k % 10) + 'Q'; });
        var hot = rows.filter(function (r) { return /^\+|배|흑전/.test(r.cells[5].t); }).length;
        return Promise.all(rows.map(function (r) { return logo(r).catch(function () { return r; }); })).then(function () {
          return { fn: 'heatrows', o: { h1: '최근 분기 ' + rows.length + '곳 중 ' + hot + '곳이 1년 전보다 더 벌었다', cols: cols, rows: rows,
            legend: [['늘었다', 'rgba(214,54,44,.85)'], ['줄었다', 'rgba(43,108,217,.85)'], ['흑자 전환', '#F3C9C5'], ['적자 전환', '#C9D8F3']] },
            src: "전년 같은 분기 대비 · '" + String(Math.floor(last / 10)).slice(2) + '년 ' + (last % 10) + '분기까지' };
        });
      });
    } },
    { id: 'ipoline', name: '공모주 1년', icon: '🎟️', build: function () {
      return JJ('./data/market/ipo.json').then(function (j) {
        var it = pricedOffers(j);
        if (it.length < 10) throw new Error('자료가 적어요');
        var dt = function (d) { d = String(d); return Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6, 8)); };
        var t0 = Math.min.apply(null, it.map(function (x) { return dt(x.list); })), t1 = Math.max.apply(null, it.map(function (x) { return dt(x.now_d || x.list); }));
        var pts = it.map(function (x) { var v = (x.now / x.adjusted - 1) * 100; return { t: (dt(x.list) - t0) / (t1 - t0), v: v, n: x.name, lab: ipoPct(v) }; });
        var ord = pts.map(function (p, i) { return i; }).sort(function (a, b) { return pts[b].v - pts[a].v; });
        var marks = ord.slice(0, 3).concat(ord.slice(-2)), up = pts.filter(function (p) { return p.v > 0; }).length;
        var ticks = [], d0 = new Date(t0); for (var m = 0; m < 14; m++) { var d = Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth() + m, 1); if (d < t0 || d > t1) continue; var mo = new Date(d).getUTCMonth() + 1; if (mo % 3 === 0) ticks.push([(d - t0) / (t1 - t0), mo + '월']); }
        var nd = String(it[0].now_d || ''); 
        return { fn: 'timeline', o: { h1: it.length + '곳 중 ' + up + '곳만 공모가 위', pts: pts, ticks: ticks, marks: marks, note: it.length + '곳 중 ' + up + '곳만 공모가 위' },
          src: nd ? "'" + nd.slice(2, 4) + '년 ' + (+nd.slice(4, 6)) + '월 ' + (+nd.slice(6, 8)) + '일 종가 기준' : '', info: offerInfo(j, it) };
      });
    } },
    { id: 'divking', name: '미국 배당왕', icon: '👑', opts: DIVF, build: function (f) { return divCard(50, 999, f); } },
    { id: 'divaris', name: '미국 배당귀족', icon: '🎩', opts: DIVF, build: function (f) { return divCard(25, 999, f); } },
    { id: 'legends', name: '전설적 투자자 수익률', icon: '📈', opts: [['base', '기본'], ['sp', 'S&P 500 선']], build: function (f) {   // 출처는 data/legends.json (공개 자료로 확인한 값만 · 수수료 뒤가 있으면 그 값)
      return JJ('./data/legends.json').then(function (j) {
        if (!j || !j.items || !j.items.length) throw new Error('자료를 모으는 중이에요');
        return Promise.all(j.items.map(function (x) { return img('./img/legends/' + x.e + '.png'); })).then(function (F) { j.items.forEach(function (x, i) { x.face = F[i]; }); return j; });
      }).then(function (j) {
        return { fn: 'legendmap', o: { h1: '전설적인 투자자들 / 수익률은 어떻게 될까?', pts: j.items.map(function (x) { return { n: x.n.replace(/ \(.*\)/, ''), e: x.e, r: x.r, yrs: x.yrs, face: x.face }; }), c: '#2E9E6B', mk: f === 'sp' },
          src: '', noSrc: true };   // 이 카드는 왼쪽 아래 날짜를 쓰지 않는다 (사용자 요청)
      });
    } },
    { id: 'vcwall', name: 'VC가 초기 투자한 회사', icon: '🚀', opts: [['altos', '알토스벤처스'], ['primer', '프라이머'], ['mashup', '매쉬업벤처스']], build: function (vid) {
      return JJ('./data/vc.json').then(function (j) {
        var v = (j && j.vcs || []).filter(function (x) { return x.id === (vid || 'altos'); })[0];
        if (!v || !v.cos.length) throw new Error('이 투자사 자료를 모으는 중이에요');
        var hg = function (c) { return /[가-힣]/.test(c.n) ? 0 : 1; }, all = v.cos.slice().sort(function (a, b) { return (b.logo ? 1 : 0) - (a.logo ? 1 : 0) || hg(a) - hg(b) || (a.exit ? 1 : 0) - (b.exit ? 1 : 0); });   // 로고 있는 회사 → 한국에 알려진 회사(한글 이름) 먼저 (그 안에서는 홈페이지 순서)
        var n = Math.min(all.length, K('vcwall', 'n', 40)), items = all.slice(0, n).map(function (c) { return { n: c.n, logoSrc: c.logo ? './logo/' + c.logo + '.png' : null }; });
        return Promise.all(items.map(function (it) { return it.logoSrc ? img(it.logoSrc).then(function (i) { it.logo = i; }).catch(function () {}) : null; })).then(function () {
          return { fn: 'logowall', o: { vc: v.n, total: all.length, tiles: true, left: true, tail: /[가이]$/, cols: Math.max(4, Math.ceil(Math.sqrt(items.length * 0.9))), groups: [{ n: '', items: items }],
            legend: '' },
            src: '전체 ' + all.length + '곳 중 ' + items.length + '곳' };   // 왼쪽 아래: 날짜 대신 회사 수
        });
      });
    } },
    { id: 'cashmap', name: '현금도 많고 장사도 잘하는 기업', icon: '💰', opts: [['3000', '시총 3천억 이상'], ['10000', '시총 1조 이상'], ['50000', '시총 5조 이상']], build: function (cap) {
      cap = +cap || 3000;
      return Promise.all([JJ('./data/cash.json'), JJ('./data/screen.json')]).then(function (r) {
        var j = r[0], sc = r[1]; if (!j || j.v !== 2) throw new Error('현금 자료를 모으는 중이에요');
        var F = sc.fields, ic = F.indexOf('code'), im = F.indexOf('qMargin'), M = {}; sc.rows.forEach(function (x) { M[x[ic]] = x[im]; });
        var pts = Object.keys(j.items).map(function (c) {
          var v = j.items[c], s = D.st[c] || {}, m = M[c]; if (!s.c || s.c < cap || m == null) return null;
          var x = (v.cash + v.stfa - v.debt) / s.c * 100; if (m > 100 || m < -20 || x < -100 || x > 150) return null;   // 지도 밖(빚이 시총보다 큰 회사·큰 적자·지분법 이익 지주사)은 그리지 않는다 — 가장자리 화살표 없이
          return { code: c, n: v.n, x: x, y: m, v: s.c, p: v.p, c: x > 0 && m >= 10 ? '#2E7D6B' : '#9AA0A8' };
        }).filter(Boolean);
        pts = pts.sort(function (a, b) { return b.v - a.v; }).slice(0, K('cashmap', 'n', 150));   // 시총 큰 순으로 고른 수만큼
        if (pts.length < 10) throw new Error('자료가 적어요');
        // 눈금은 자료 범위에 맞춘다 — 가장자리에 화살표로 몰리는 회사가 없게 (빚이 시총의 몇 배인 회사는 왼쪽으로 길게)
        var YT = [-20, 0]; while (YT[YT.length - 1] < Math.max(40, Math.max.apply(null, pts.map(function (p) { return p.y; })))) YT.push(YT[YT.length - 1] + 20);   // 위쪽 눈금은 가장 높은 이익률까지
        var good = pts.filter(function (p) { return p.x > 0 && p.y >= 10; }).sort(function (a, b) { return b.v - a.v; });
        return Promise.all(pts.map(function (p) { return logo(p).catch(function () { return p; }); })).then(function () {   // 모든 회사를 로고로 (크기 = 시총)
          return { fn: 'scatter', o: { h1: '현금도 많고 잘 버는 회사 ' + good.length + '곳', pts: good.concat(pts.filter(function (p) { return good.indexOf(p) < 0; })), labels: 8, logoDots: true, labelSet: (function () {   // 이름표: 오른쪽 끝·위쪽 끝·시총 큰 회사
              var by = function (f) { return pts.slice().sort(f).slice(0, 5); }, L = {};
              by(function (a, b) { return b.x - a.x; }).concat(by(function (a, b) { return b.y - a.y; }), by(function (a, b) { return b.v - a.v; })).forEach(function (p) { L[p.code] = 1; }); return L; })(),
            xr: [-100, 150], yr: [-20, YT[YT.length - 1] + 8], xt: [-100, -50, 0, 50, 100, 150], yt: YT, xl: '순현금 ÷ 시가총액 →', yl: '최근 분기 영업이익률 →', q1: '현금 많고 잘 버는 회사', q3: '' },
            src: QLAB(pts) };
        });
      });
    } },
    { id: 'indgrowth', name: '업종별 이익 증가율', icon: '🏭', build: function () {
      return JJ('./data/market/earn_q.json').then(function (j) {
        var rows = j.ind.filter(function (r) { return r[3] >= 5; }).slice(0, K('indgrowth', 'n', 12)).map(function (r) {
          var turn = r[2] <= 0 && r[1] > 0, loss = r[1] <= 0 && r[2] > 0, v = turn ? 300 : loss ? -100 : (r[1] / r[2] - 1) * 100;
          return { n: r[0], v: Math.max(-100, Math.min(300, v)), cut: v > 300 && !turn, raw: v, lab: turn ? '흑자전환' : loss ? '적자전환' : r[2] < 0 ? '적자 지속' : (v >= 0 ? '+' : '') + Math.round(v).toLocaleString() + '%', c: v >= 0 ? '#D6362C' : '#2B6CD9' };
        });
        rows.sort(function (a, b) { return b.raw - a.raw; });                 // 많이 는 업종부터 — 순서만 봐도 읽히게
        var up = rows.filter(function (r) { return r.v > 0; }).length;
        return { fn: 'bars', o: { kicker: "'" + j.last.slice(2, 4) + '년 ' + j.last.slice(5) + '분기 · 1년 전 같은 분기 대비', h1: '시총 큰 업종 ' + rows.length + '곳 중 ' + up + '곳 이익 늘었다', rows: rows }, asof: j.updated, tail: '기준 · 업종 영업이익 합 (틈 난 막대는 +300%에서 자름 · 네이버 업종, DART)' };
      });
    } },
    { id: 'marginchg', name: '이익률 개선 TOP', icon: '📈', build: function () {
      return JJ('./data/market/earn_q.json').then(function (j) {
        var ok = j.marg.filter(function (r) { return Math.abs(r[2]) <= 90 && Math.abs(r[3]) <= 90; });
        var rows = ok.map(function (r) { return { n: r[1], code: r[0], v: r[2] - r[3], lab: '+' + (r[2] - r[3]).toFixed(1) + '%p (' + r[3].toFixed(1) + '→' + r[2].toFixed(1) + '%)', c: '#2E9E6B' }; })
          .sort(function (a, b) { return b.v - a.v; }).slice(0, K('marginchg', 'n', 10));
        return Promise.all(rows.map(function (r) { return img('./logo/kr/' + r.code + '.png').then(function (i) { r.logo = i; }); })).then(function () {
          return { fn: 'bars', o: { kicker: "'" + j.last.slice(2, 4) + '년 ' + j.last.slice(5) + '분기 · 시가총액 1조 이상 ' + ok.length + '곳', h1: '1년 새 영업이익률이 가장 많이 오른 회사', rows: rows }, asof: j.updated, tail: '기준 · 영업이익 ÷ 매출, 1년 전 같은 분기와 비교 (DART)' };
        });
      });
    } },
    { id: 'kqrel', name: '코스닥 vs 코스피', icon: '⚖️', build: function () {
      return Promise.all([IDXS('KOSPI'), IDXS('KOSDAQ')]).then(function (js) {
        var a = ymd(-5), k = {}; js[0].forEach(function (p) { k[p[0]] = p[1]; });
        var d = js[1].filter(function (p) { return p[0] >= a && k[p[0]]; }), b0 = d[0][1] / k[d[0][0]];
        var S = d.map(function (p) { return [p[0], (p[1] / k[p[0]]) / b0 * 100]; }), now = S[S.length - 1][1];
        var P = TL([{ n: '코스닥 ÷ 코스피', c: '#7A3FC2', d: S }], String(S[0][0]));
        return { fn: 'lines', o: { h1: '5년 동안 코스닥이 코스피보다 ' + Math.abs(Math.round(now - 100)) + '% ' + (now >= 100 ? '더 올랐다' : '뒤처졌다'), series: P, ticks: P.ticks, fmt: function (v) { return Math.round(v); }, target: 100, targetLabel: '5년 전 = 100' }, asof: P.end, tail: '기준 · 코스닥 지수 ÷ 코스피 지수 (5년 전 = 100, 올라가면 코스닥이 더 강함)' };
      });
    } },
    { id: 'fedpath', name: '미국 기준금리 vs 2년물', icon: '🏦', build: function () {
      return Promise.all([ECO('us_rate'), ECO('us2y')]).then(function (js) {
        var a = ymd(-5), R = js[0].d.filter(function (x) { return x[0] >= a; }), Y = js[1].d.filter(function (x) { return x[0] >= a; });
        var P = TL([{ n: '기준금리', c: '#101216', d: R }, { n: '국채 2년', c: '#D6362C', d: Y }], String(a)), r = R[R.length - 1][1], y2 = Y[Y.length - 1][1], gap = y2 - r;
        return { fn: 'lines', o: { h1: Math.abs(gap) < 0.1 ? '2년물 ≈ 기준금리, 시장은 동결을 본다' : gap < 0 ? '2년물이 기준금리보다 ' + Math.abs(gap).toFixed(2) + '%p 낮다 → 인하 예상' : '2년물이 기준금리보다 ' + gap.toFixed(2) + '%p 높다 → 인상 예상', series: P, ticks: P.ticks, fmt: function (v) { return v.toFixed(1) + '%'; } }, asof: P.end, tail: '기준 · 미국 연방기금금리(FRED) · 국채 2년 금리(CNBC)' };
      });
    } }

  ];

  /* ---------------------------------------------------------------- 화면 */
  function init() {
    var cv = $('card'); if (!cv) return;
    var X = cv.getContext('2d'), cur = null, last = null, cache = {};
    var bar = $('kinds');
    var GRP = [['한국 증시', ['treemap', 'ranked', 'sectors', 'tiers', 'breadth', 'contrib', 'concentration', 'range52', 'rotation', 'dumbbell', 'radial', 'compare', 'kqrel']], ['순위·역사', ['bump', 'slope', 'thennow', 'drawdown', 'monthly', 'calendar', 'king']], ['시장 이벤트', ['closing', 'movers', 'idxyear', 'limits', 'advdec', 'hilo', 'crash', 'vix', 'curve', 'investor', 'buyback', 'insider', 'ipo', 'ipoline']], ['투자 상식', ['intra', 'holdloss', 'dca', 'missed', 'corr']],
      ['실적·배당', ['sankey', 'salary', 'turn', 'club', 'ulop', 'season', 'qtop', 'pxearn', 'per100', 'debt', 'cashtop', 'netcash', 'cashco', 'cashmap', 'heatq', 'abroad', 'divhist', 'divking', 'divaris', 'totret', 'indgrowth', 'marginchg', 'surprise', 'margin', 'profit', 'profitshare', 'scatter', 'dividend', 'revgrowth', 'roe', 'streak', 'unlisted', 'vcwall']], ['미국·세계', ['voronoi', 'usmap', 'usranked', 'world', 'rivals', 'cloud3', 'fx']],
      ['투자·주주', ['quilt', 'growth', 'waffle', 'gurucommon', 'legends', 'holders', 'owners']], ['앱 사용', ['appusers', 'apptime', 'apppercap']], ['웹 점유율', ['scai', 'scai3', 'scyoy', 'scsearch', 'scsearch3', 'scvendor', 'scmobileos', 'scbrowser', 'scsocial', 'scplatform']], ['경제·생활', ['krdash', 'usdash', 'exportboard', 'exportitem', 'kconsumer', 'rates', 'fedpath', 'inflation', 'goldkrw', 'commod', 'race1y', 'travel']]], gbox = {};
    if (!ONLY && window.HistoryCards) window.HistoryCards.install({ cards: CARDS, menu: GRP, read: JJ, img: img, titlesById: TITLE });
    if (!ONLY && window.InvestmentCards) window.InvestmentCards.install({ cards: CARDS, menu: GRP, read: JJ, img: img, market: D, titlesById: TITLE });
    if (!ONLY && window.FinanceCards) window.FinanceCards.install({ cards: CARDS, menu: GRP, read: JJ, img: img });
    var library, gallery;
    if (!ONLY && window.FinanceLibrary) {
      library = window.FinanceLibrary.mount({
        build: CARDS.find(function (c) { return c.id === 'finance'; }).build,
        getQuote: earningsQuote,
        pick: function (code) { sel.finance = code; pick('finance'); }
      });
      // 페이지를 오래 열어 두어도 같은 날 새로 고시된 환율을 반영한다.
      var checkedFX = Date.now();
      function refreshFX() {
        if (document.hidden || Date.now() - checkedFX < 600000) return;
        checkedFX = Date.now();
        delete MEMO['./data/fx_kr.json'];
        for (var k in cache) {
          if (/^(cloud3|qtop\|us|fx\||finance\|)/.test(k)) delete cache[k];
        }
        if (cur === 'cloud3' || cur === 'qtop' && sel.qtop === 'us' ||
            cur === 'finance' && window.FinanceCards.needsRate(+sel.finance)) pick(cur);
      }
      document.addEventListener('visibilitychange', refreshFX);
      setInterval(refreshFX, 60000);
    }
    if (ONLY) bar.style.display = 'none';
    GRP.forEach(function (g) { var d = document.createElement('div'); d.className = 'kgrp'; d.innerHTML = '<span>' + g[0] + '</span>'; bar.appendChild(d); g[1].forEach(function (id) { gbox[id] = d; }); });
    CARDS.forEach(function (c) {
      if (ONLY ? c.id !== ONLY : c.id === 'sankey' || c.id === 'owners') return;
      if (c.draft && !/[?&]draft=1/.test(location.search)) return;   // 시안 카드 — 승인 전에는 목록에 안 보임 (주소 ?draft=1 로만)   // 돈의 흐름은 따로 탭 · '누가 주인인가'는 주주 탭과 같은 내용이라 뺀다
      var b = document.createElement('button'); b.className = 'preset'; b.dataset.k = c.id; b.setAttribute('aria-pressed', 'false');
      b.innerHTML = '<span aria-hidden="true">' + c.icon + '</span> ' + c.name; (gbox[c.id] || bar.lastChild).appendChild(b);
      b.addEventListener('click', function () { pick(c.id); });
    });
    // 검색 목록의 단추만 센다. 경제 지표 색인과 시세는 어느 쪽이 먼저 도착해도 된다.
    var sourceReady = false;
    function listed(b) { return !b.hidden && b.style.display !== 'none'; }
    function showCount() {
      if (!sourceReady || ONLY) return;
      var count = Array.prototype.filter.call(bar.querySelectorAll('button[data-k]'), listed).length;
      $('src-pill').textContent = '인포그래픽 ' + count + '종 · ' + md(D.asof) + ' 기준';
    }
    if (!ONLY) JJ('./data/econ/index.json').then(function (ix) {   // 수출 자료(관세청)가 아직 없으면 수출 카드 단추는 숨긴다
      var it = (ix && ix.items) || {}, any = Object.keys(it).some(function (k) { return k.indexOf('t_') === 0 && it[k].ok; });
      if (!any) ['exportboard', 'exportitem', 'kconsumer'].forEach(function (id) { var b = bar.querySelector('[data-k="' + id + '"]'); if (b) b.style.display = 'none'; });
      var kr = Object.keys(it).filter(function (k) { return k.indexOf('kr_') === 0 && it[k].ok; }).length;   // 한국 지표(한국은행)가 아직 없으면 한국 경제 카드도 숨긴다
      if (kr < 2) { var kb = bar.querySelector('[data-k="krdash"]'); if (kb) kb.style.display = 'none'; }
      showCount();
    }).catch(function () {});
    // 검색 창 + 드롭다운 (기업 검색과 같은 모양) — 단추 묶음은 숨기고 고른 상태만 들고 있는다
    var qi = $('igq'), sg = $('igsug');
    if (qi && sg && !ONLY) {
      bar.style.display = 'none';
      var grpOf = {}; GRP.forEach(function (g) { g[1].forEach(function (id) { grpOf[id] = g[0]; }); });
      var items = function () { return Array.prototype.map.call(bar.querySelectorAll('button'), function (b) { var c = CARDS.filter(function (x) { return x.id === b.dataset.k; })[0]; var t = ''; try { t = TITLE[c.id] ? TITLE[c.id]('', { o: {} }) : ''; } catch (e) { t = ''; } return !listed(b) ? null : { id: c.id, n: c.name, ic: c.icon, g: grpOf[c.id] || '기타', t: t.replace(/ \/ /, ' ') + ({ cashmap: ' 현금 순현금', cashco: ' 현금 빚', netcash: ' 순현금 빚' }[c.id] || '') }; }).filter(Boolean); };   // 카드 제목 글자로도 찾는다
      var hi = -1, shown = [];
      var esc = function (t) { return String(t).replace(/[&<>"]/g, function (m) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]; }); };
      function norm(t) {
        return String(t).normalize('NFC').toLowerCase().replace(/[^a-z0-9가-힣ㄱ-ㅎㅏ-ㅣ]+/g, '');
      }
      var synonyms = {삼전:'삼성전자', 하닉:'하이닉스', 구글:'알파벳', google:'알파벳',
        애플:'AAPL', apple:'AAPL', 마이크로소프트:'MSFT', 엔비디아:'NVDA', 현대자동차:'현대차',
        sk하닉:'하이닉스', 코카콜라:'KO', 맥날:'맥도날드', 스벅:'스타벅스'};
      var detail = (window.FinanceCards ? window.FinanceCards.list : []).map(function (r) {
        return { id:'finance', code:r.code, n:r.label, title:r.title, sub:r.sub, ic:'', g:r.topic,
          t:r.terms + ' ' + r.keys.join(' ') + (r.series ? ' 신규 새카드 ' : ''), keys:r.keys };
      });
      detail.sort(function (a,b) { return Number(+b.code >= 154) - Number(+a.code >= 154); });
      function match(x, words, whole) {
        var main = norm(x.n + ' ' + x.g + ' ' + (x.t || ''));
        if (x.code && /^\d{1,3}$/.test(whole) && +x.code === +whole) return true;
        if (/^\d{6}(?:\d{2})?$/.test(whole) && x.keys) return x.keys.includes(whole);
        return main.includes(whole) || words.every(function (w) {
          var alias = synonyms[w];
          return main.includes(w) || window.DGSearch?.query(w)(main) || (alias && (x.keys?.includes(alias) ||
            (!/^[A-Z]/.test(alias) && main.includes(norm(alias)))));
        });
      }
      if (library && window.InfographicGallery) {
        gallery = window.InfographicGallery.mount({
          library:library,
          match:function(r,q){ return match(r,q.trim().split(/\s+/).map(norm).filter(Boolean),norm(q)); },
          select:function(r){ if (r.code) sel.finance=r.code; pick(r.id); },
          other:function(){return items().filter(function(r){return r.id!=='finance';}).map(function(r){
            r.key='card:'+r.id;
            r.group=/배당|현금|부채/.test(r.n)?'배당·현금':/증시|역사|시장/.test(r.g)?'시장 기록':
              /실적/.test(r.g)?'기업 실적':/생활|앱 사용/.test(r.g)?'생활 속 기업':/라이벌|비교/.test(r.n)?'기업 라이벌':'기타';
            return r;
          });},
          build:function(r){
            var c=CARDS.find(function(c){return c.id===r.id;}), opts=optsOf(c);
            return c.build(r.code || (opts && opts.length ? opts[0][0] : undefined));
          }
        });
      }
      function close() {
        sg.style.display = 'none';
        qi.setAttribute('aria-expanded','false');
        qi.removeAttribute('aria-activedescendant');
        hi = -1;
      }
      function render(reset) {
        var q = norm(qi.value), all = items();
        var words = qi.value.trim().split(/\s+/).map(norm).filter(Boolean);
        shown = q ? detail.concat(all).filter(function(x) { return match(x, words, q); }) : all;
        if (/^\d{1,3}$/.test(q)) shown.sort(function (a,b) { return Number(+b.code === +q) - Number(+a.code === +q); });
        if (reset) hi = q && shown.length ? 0 : -1;
        var html = '<li class="head" role="presentation">' +
          (q ? '검색 결과 ' + shown.length + '개' : '회사명 · 종목코드 · 주제 검색　예) 신규') + '</li>', lastG = '';
        shown.forEach(function (x, i) {
          if (x.g !== lastG) { html += '<li class="grp" role="presentation">' + esc(x.g) + '</li>'; lastG = x.g; }
          var content = x.code ? '<span class="ig-num">' + esc(x.code) + '</span><span class="ig-detail"><strong>' +
            esc(x.title) + '</strong><small>' + esc(x.sub) + '</small></span>' :
            '<span><span class="ic" aria-hidden="true">' + esc(x.ic) + '</span> ' + esc(x.n) + '</span>';
          html += '<li role="option" id="ig-hit-' + i + '" data-i="' + i + '" aria-selected="' +
            (i === hi) + '"' + (x.id === cur && (!x.code || sel[x.id] === x.code) ? ' class="on"' : '') +
            '>' + content + '</li>';
        });
        if (!shown.length) html += '<li class="empty">다른 회사명이나 주제로 검색해 보세요.</li>';
        sg.innerHTML = html;
        sg.style.display = 'block';
        qi.setAttribute('aria-expanded','true');
        if (hi >= 0) qi.setAttribute('aria-activedescendant', 'ig-hit-' + hi);
        else qi.removeAttribute('aria-activedescendant');
        if (reset) sg.scrollTop = 0;
        else if (hi >= 0) $('ig-hit-' + hi).scrollIntoView({block:'nearest'});
      }
      function choose(i) {
        var x = shown[i]; if (!x) return;
        qi.value = ''; close(); qi.blur();
        if (x.code) sel[x.id] = x.code;
        pick(x.id);
      }
      qi.addEventListener('focus', function () { render(true); });
      qi.addEventListener('input', function () { render(true); });
      qi.addEventListener('keydown', function (e) {
        if (e.isComposing || e.keyCode === 229) return;
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          hi = Math.min(shown.length - 1, Math.max(0, hi + (e.key === 'ArrowDown' ? 1 : -1)));
          render(false); e.preventDefault();
        } else if (e.key === 'Enter') { choose(hi < 0 ? 0 : hi); e.preventDefault(); }
        else if (e.key === 'Escape' || e.key === 'Tab') { close(); if (e.key === 'Escape') qi.blur(); }
      });
      sg.addEventListener('mousedown', function (e) { e.preventDefault(); });
      sg.addEventListener('click', function (e) { var li = e.target.closest('li[data-i]'); if (li) choose(+li.dataset.i); });
      document.addEventListener('click', function (e) { if (!e.target.closest('.igsearch')) close(); });
      window.__igSetQ = function (id) { var c = CARDS.filter(function (x) { return x.id === id; })[0]; if (c) qi.placeholder = c.icon + ' ' + c.name + ' (눌러서 다른 카드)'; };
    }
    // 사진 얹기 — 국내·해외 실적 탭과 같은 기능 (뒤로 보낸 사진은 배경 바로 위, 앞 사진은 그림 위)
    var OV = window.CardOverlay ? window.CardOverlay.attach({ canvas: cv, width: 1080, height: 1350, mount: document.querySelector('.cardctl'), redraw: function () { draw(); } }) : null;
    if (OV && !window.__vc.__ovHooked) { var g0 = window.__vc.grainOnly; window.__vc.grainOnly = function (G) { g0(G); OV.paintBack(G); }; window.__vc.__ovHooked = true; }
    function draw() {
      if (!last) return;
      X.setTransform(1, 0, 0, 1, 0, 0);
      // 글꼴·로고가 늦게 들어와 다시 그릴 때 이전 프레임을 먼저 비운다.
      X.clearRect(0, 0, cv.width, cv.height);
      window.__vc[last.fn](X, last.o);
      if (OV) { OV.paintFront(X); OV.paintSelection(X); }
    }
    var sel = {};
    function optsOf(c) { return typeof c.opts === 'function' ? c.opts() : c.opts; }
    function drawOpts(c) {
      if (typeof c.opts === 'function' && !_qv) QIDX().then(function () { if (cur === c.id) drawOpts(c); });   // 회사 목록은 실적 자료가 있는 회사만 — 목록을 받으면 다시 그린다
      var box = $('opts'), list = optsOf(c); box.innerHTML = ''; box.hidden = !list;
      var finance = c.id === 'finance';
      box.classList.toggle('finance-options', finance);
      if (library) library.show(finance ? sel[c.id] : null);
      if ($('finance-open')) $('finance-open').hidden = finance;
      if ($('finance-credit')) $('finance-credit').hidden = !finance;
      if (finance) {
        window.FinanceCards.controls(box, sel[c.id], function (code) { sel[c.id] = code; pick(c.id); });
        return;
      }
      if (!list) return;
      if ((ONLY && c.id === 'sankey') || c.co) {   // 회사가 많아서 (돈의 흐름 · 회사 고르는 인포그래픽) 국내/해외/비상장 + 찾기 + 고르기 상자
        var mk = sel.__mk || 'all';                // 찾는 범위: 전체(기본) · 국내 · 해외 · 비상장
        var b0 = document.createElement('button'); b0.className = 'chip'; b0.textContent = '전체 ' + list.length.toLocaleString(); b0.setAttribute('aria-pressed', String(mk === 'all'));
        b0.addEventListener('click', function () { sel.__mk = 'all'; drawOpts(c); var qq = box.querySelector('.co-q'); if (qq) qq.focus(); }); box.appendChild(b0);
        [['kr:', '국내'], ['us:', '해외'], ['ul:', '비상장']].forEach(function (m) {
          var n = list.filter(function (o) { return o[0].slice(0, 3) === m[0]; }).length; if (!n) return;
          var b = document.createElement('button'); b.className = 'chip'; b.textContent = m[1] + ' ' + n.toLocaleString(); b.setAttribute('aria-pressed', String(mk === m[0]));
          b.addEventListener('click', function () { sel.__mk = m[0]; var f = list.filter(function (o) { return o[0].slice(0, 3) === m[0]; })[0]; if (f && (sel[c.id] || '').slice(0, 3) !== m[0]) { sel[c.id] = f[0]; pick(c.id); } else drawOpts(c); }); box.appendChild(b);
        });
        // 기간: 분기(3개월) · 누적(그해 1~9월 등) — 국내 카드는 같은 보고서의 누적 칸으로
        if (c.id === 'sankey') {
        var cl = document.createElement('label'); cl.className = 'cum-chk'; cl.title = '그해 처음부터 이번 분기까지 (예: 1~9월)';
        var cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = !!window.__flowCum;
        cb.addEventListener('change', function () { window.__flowCum = cb.checked; drawOpts(c); pick(c.id); });
        cl.appendChild(cb); cl.appendChild(document.createTextNode(' 누적으로 보기 (그해 1월부터)')); box.appendChild(cl);
        }
        // 회사 찾기 — 국내·해외 실적 탭처럼 입력칸을 누르면 목록이 펼쳐지고, 글자를 치면 바로 좁혀진다
        var MK = { 'kr:': '국내', 'us:': '해외', 'ul:': '비상장', all: '전체' };
        var wrap = document.createElement('div'); wrap.className = 'co-wrap';
        var q = document.createElement('input'); q.type = 'text'; q.className = 'co-q'; q.autocomplete = 'off'; q.spellcheck = false;
        q.setAttribute('autocorrect', 'off'); q.setAttribute('autocapitalize', 'off'); q.setAttribute('aria-label', '회사 이름 찾기');
        q.placeholder = '회사·서비스 이름이나 코드 (눌러서 전체 보기)';   // 지금 고른 회사 이름은 넣지 않는다 — 검색 창은 늘 빈칸 (2026-12)
        var ul = document.createElement('ul'); ul.className = 'co-sug'; ul.setAttribute('role', 'listbox');
        var items = [], act = -1;
        function norm(s) { return String(s).toLowerCase().replace(/[\s·.,()&-]/g, ''); }
        function open() {
          var w = norm(q.value), pool = mk === 'all' ? list : list.filter(function (o) { return o[0].slice(0, 3) === mk; });
          var rk = function (o) { var n = norm(o[1]); return n.indexOf(w) === 0 ? 0 : n.indexOf(w) >= 0 ? 1 : o[0].slice(3).toLowerCase().indexOf(w) === 0 ? 2 : norm(o[2] || '').indexOf(w) >= 0 || norm(o[3] || '').indexOf(w) >= 0 ? 3 : window.DGSearch?.query(w)(o.join(' ') + (o[0].startsWith('ul:') ? ' ' + (window.DGSearch.termsFor?.(o[0].slice(3)) || '') : '')) ? 4 : 9; };
          items = w ? pool.filter(function (o) { return rk(o) < 9; }).sort(function (a, b) { return rk(a) - rk(b); }) : pool;
          items = items.slice(0, 300);
          var html = '<div class="head">' + (w ? items.length.toLocaleString() + '곳 일치' : MK[mk] + ' ' + pool.length.toLocaleString() + '곳 · 이름이나 코드를 입력해 보세요') + '</div>';
          html += items.length ? items.map(function (o, i) {
            return '<li role="option" data-i="' + i + '"' + (o[0] === sel[c.id] ? ' class="on"' : '') + '><span>' + o[1].replace(/</g, '&lt;') + '</span><span class="code">' + (w || mk === 'all' ? MK[o[0].slice(0, 3)] + ' · ' : '') + (o[2] ? String(o[2]).replace(/</g, '&lt;') : o[0].slice(3)) + '</span></li>';
          }).join('') : '<li class="empty">일치하는 회사가 없어요</li>';
          ul.innerHTML = html; ul.style.display = 'block'; act = -1;
        }
        function close() { ul.style.display = 'none'; act = -1; }
        function choose(o) { if (!o) return; close(); q.value = ''; q.blur(); sel.__q = ''; sel[c.id] = o[0]; pick(c.id); }
        q.addEventListener('focus', open); q.addEventListener('input', function () { sel.__q = q.value; open(); });
        ul.addEventListener('mousedown', function (e) { var li = e.target.closest('li[data-i]'); if (!li) return; e.preventDefault(); choose(items[+li.dataset.i]); });
        q.addEventListener('keydown', function (e) {
          if (ul.style.display !== 'block') return;
          var lis = ul.querySelectorAll('li[data-i]');
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault(); if (!lis.length) return;
            act += e.key === 'ArrowDown' ? 1 : -1; if (act < 0) act = lis.length - 1; if (act >= lis.length) act = 0;
            for (var i = 0; i < lis.length; i++) lis[i].setAttribute('aria-selected', String(i === act));
            lis[act].scrollIntoView({ block: 'nearest' });
          } else if (e.key === 'Enter') { e.preventDefault(); choose(items[act >= 0 ? act : 0]); }
          else if (e.key === 'Escape') close();
        });
        window.__coClose = close;
        if (!window.__coHooked) { window.__coHooked = true; document.addEventListener('click', function (e) { if ((!e.target.closest || !e.target.closest('.co-wrap')) && window.__coClose) window.__coClose(); }); }
        wrap.appendChild(q); wrap.appendChild(ul); box.appendChild(wrap);
        if (sel.__q) { q.value = sel.__q; }
        return;
      }
      list.forEach(function (o) {
        var b = document.createElement('button'); b.className = 'chip'; b.textContent = o[1]; b.setAttribute('aria-pressed', String(sel[c.id] === o[0]));
        b.addEventListener('click', function () { sel[c.id] = o[0]; pick(c.id); }); box.appendChild(b);
      });
    }
    function pick(id) {
      cur = id; if (window.__igSetQ) window.__igSetQ(id);
      Array.prototype.forEach.call(bar.querySelectorAll('button'), function (b) { b.setAttribute('aria-pressed', String(b.dataset.k === id)); });
      var c = CARDS.filter(function (x) { return x.id === id; })[0], list = optsOf(c);
      if (list && !list.some(function (o) { return o[0] === sel[id]; })) sel[id] = list[0][0];
      drawOpts(c); drawCfg(c);
      var keyOf = function () { return id + (list ? '|' + sel[id] : '') + (CFG[id] ? '|' + JSON.stringify(CFG[id]) : '') + (id === 'sankey' && window.__flowCum ? '|cum' : ''); }, key = keyOf();
      try { history.replaceState(null, '', '?k=' + id + (list ? '&o=' + encodeURIComponent(sel[id]) : '')); } catch (e) { /* 미리보기 */ }
      last = null;
      $('c-dl').disabled = true;
      $('c-hint').textContent = '그리는 중…';
      (cache[key] || (cache[key] = c.build(list ? sel[id] : undefined))).then(function (r) {
        if (cur !== id || key !== keyOf()) return;
        // 카드 아래 한 줄은 날짜만, 제목 아래 회색 설명 줄은 넣지 않는다
        var a = r.asof || (id === 'voronoi' ? D.us.asof : D.asof) || '', p = a.split('-');
        r.o.h2 = ''; r.o.note = ''; r.o.src = r.noSrc ? '' : r.src || (p.length === 3 ? "'" + p[0].slice(2) + '년 ' + (+p[1]) + '월 ' + (+p[2]) + '일 ' + (r.tail || '종가 기준') : '');
        cv.parentElement.classList.remove('no-data');
        $('c-dl').disabled = false;
        if (r.fn === 'finance' && OV) r.o.paintBack = function (g) { OV.paintBack(g); };
        last = r; last.name = c.name + (list ? '_' + list.filter(function (o) { return o[0] === sel[id]; })[0][1] : '');
        if (!r.auto) r.auto = { k: '', h: (EMOJI[id] ? EMOJI[id] + ' ' : '') + (TITLE[id] ? TITLE[id](list ? sel[id] : undefined, r) : r.o.h1) };   // 빨간 윗줄은 쓰지 않는다 · 앞에 이모지
        r.auto.src = r.o.src;
        // 직접 고친 제목·아래 글은 같은 카드·같은 선택지로 돌아와도 남는다
        var ed = edits[key], sv = ed ? null : keptTitle(skey(id, list), r.auto.h);
        if (r.o.ans == null) r.o.ans = r.o.h1;   // 만든 쪽이 쓴 '답' 문장 (제목은 질문형으로 바뀌어도 남겨 둔다 — 시안의 답 줄)
        r.o.kicker = ''; r.o.h1 = ed ? ed.h : sv || r.auto.h; r.o.src = ed ? ed.src : r.auto.src; last.key = key; last.skey = skey(id, list);
        fillInputs();
        draw(); if (gallery) gallery(id,sel[id]); $('c-hint').textContent = r.info || c.name + ' · 최신 자료로 방금 다시 계산했어요. 제목과 왼쪽 아래 글은 직접 고칠 수 있어요.';
      }).catch(function (e) {
        if (cur !== id || key !== keyOf()) return;
        cv.parentElement.classList.add('no-data');
        $('c-dl').disabled = true;
        delete cache[key]; last = null; try { console.error('draw-fail', e && e.stack); } catch (_) {} $('c-hint').textContent = '이 카드를 그리지 못했어요 (' + (e && e.message || e) + ').';
        X.setTransform(1, 0, 0, 1, 0, 0); window.__vc.grainOnly(X); X.fillStyle = '#6B7078'; X.font = "800 40px 'Noto Sans KR', sans-serif"; X.textAlign = 'center'; X.fillText((e && e.message) || '자료 준비 중', 540, 680);
      });
    }
    // 세부 설정 — 카드마다 고를 수 있는 것(항목 수·순서)만 보여 준다
    function drawCfg(c) {
      var box = $('cfg'); if (!box) return;
      var sp = SPEC[c.id]; box.innerHTML = ''; box.hidden = !sp;
      if (!sp) return;
      var h = document.createElement('div'); h.className = 'cfg-h'; h.textContent = '세부 설정'; box.appendChild(h);
      var row = document.createElement('div'); row.className = 'row2'; box.appendChild(row);
      sp.forEach(function (f) {
        var lab = document.createElement('label'); lab.textContent = f[1] + ' ';
        var se = document.createElement('select');
        var opts = f[0] === 'ord' ? [['up', '많이 오른 순'], ['down', '많이 내린 순']] : (function () { var a = []; for (var v = f[2]; v <= f[3]; v += (f[3] - f[2] > 40 ? 10 : f[3] - f[2] > 20 ? 5 : 1)) a.push([v, v + (f[0] === 'n' ? '개' : '')]); if (a.map(function (x) { return x[0]; }).indexOf(f[4]) < 0) a.push([f[4], f[4] + '개']); return a.sort(function (x, y) { return x[0] - y[0]; }); })();
        var curv = K(c.id, f[0], f[0] === 'ord' ? 'up' : f[4]);
        opts.forEach(function (o) { var op = document.createElement('option'); op.value = o[0]; op.textContent = o[1] + (o[0] === f[4] ? ' (기본)' : ''); if (String(o[0]) === String(curv)) op.selected = true; se.appendChild(op); });
        se.addEventListener('change', function () {
          var v = f[0] === 'ord' ? se.value : +se.value;
          CFG[c.id] = CFG[c.id] || {};
          if ((f[0] === 'ord' && v === 'up') || v === f[4]) delete CFG[c.id][f[0]]; else CFG[c.id][f[0]] = v;
          if (!Object.keys(CFG[c.id]).length) delete CFG[c.id];
          pick(c.id);
        });
        lab.appendChild(se); row.appendChild(lab);
      });
    }
    var edits = {};
    /* 고친 제목 기억 (2026-12): 제목을 고치고 PNG 를 받으면 이 브라우저에 남겨, 다음에 열어도 그 제목으로.
       기본 제목 안의 날짜·기간·숫자처럼 저절로 바뀌는 낱말은 고친 제목에서도 같이 바꾼다 (예: 3분기 → 4분기).
       기본 제목의 모양이 통째로 바뀌어 맞출 수 없으면 기본 제목으로 돌아간다. */
    var TK = 'igTitles1';
    function skey(id, list) { return id + (list ? '|' + sel[id] : ''); }
    function kept() { try { return JSON.parse(localStorage.getItem(TK) || '{}'); } catch (e) { return {}; } }
    function keep(k, v) { try { var m = kept(); if (v) m[k] = v; else delete m[k]; localStorage.setItem(TK, JSON.stringify(m)); } catch (e) { /* 저장 안 되는 브라우저 */ } }
    function keptTitle(k, auto) {
      var v = kept()[k]; if (!v || !v.h) return null;
      if (k.startsWith('finance|') && /억 달러/.test(v.h) && !/억 달러/.test(auto)) return null;
      if (v.base === auto) return v.h;
      var sp = function (t) { return t.split(/(\s+|\s\/\s)/).filter(function (x) { return x.trim() && x.trim() !== '/'; }); };
      var a = sp(v.base), b = sp(auto); if (a.length !== b.length) { keep(k, null); return null; }
      var out = v.h;
      for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) { if (out.indexOf(a[i]) < 0 && v.h.indexOf(a[i]) < 0) continue; out = out.split(a[i]).join(b[i]); }
      return out;
    }
    function split2(h) { var i = h.indexOf(' / '), k = 3; if (i < 0) { i = h.indexOf(', '); k = 2; } return i > 0 ? [h.slice(0, i), h.slice(i + k)] : [h, '']; }
    function fillInputs() { var t = split2(last.o.h1 || ''); $('c-title1').value = t[0]; $('c-title2').value = t[1]; $('c-src').value = last.o.src || ''; }
    function onEdit() {
      if (!last) return; var a = $('c-title1').value.trim(), b = $('c-title2').value.trim();
      last.o.h1 = b ? a + ' / ' + b : a; last.o.src = $('c-src').value; edits[last.key] = { h: last.o.h1, src: last.o.src, customSource: last.o.src !== last.auto.src }; draw();
    }
    ['c-title1', 'c-title2', 'c-src'].forEach(function (i) { $(i).addEventListener('input', onEdit); });
    if ($('c-margin')) { window.__flowMargin = $('c-margin').checked = true;      // 이익률은 기본으로 보인다 (끄면 그 브라우저에서 기억)
      try { if (localStorage.getItem('flowMargin2') === '0') window.__flowMargin = $('c-margin').checked = false; } catch (e) {}
      $('c-margin').addEventListener('change', function () { window.__flowMargin = this.checked; try { localStorage.setItem('flowMargin2', this.checked ? '1' : '0'); } catch (e) {} draw(); }); }
    $('c-reset').addEventListener('click', function () { if (!last) return; delete edits[last.key]; if (last.skey) keep(last.skey, null); last.o.h1 = last.auto.h; last.o.src = last.auto.src; fillInputs(); draw(); });
    function renderCard(preview) {
      if (!last) return null;
      window.CARD_RATIO_TB = last.o.dividend ? 244 : /^(study|finance)$/.test(last.fn) ? 314 : 285;
      window.CARD_RATIO_CAP = /^(radial|waffle|compare|voronoi|finance)$/.test(last.fn) ? 1 : 0;
      window.CARD_RATIO_FLEX = /^(bars|waffle|radial|compare|calendar|growth|line|lines|columns|multiples|hist|butterfly|heatgrid|underwater|scatter|slope|range|tiles|timedots|oneline|diag|swing|logowall|logostack|yrbars|legendmap|finance)$/.test(last.fn);   // 축이 있는 그림(막대·선·열지도 등): 넓은 비율에서 글자는 그대로, 그림만 오른쪽 끝까지 넓힌다 · 원·네모 칸 그림은 펼치지 않는다 (CAP)
      var mk = function () { var cv = document.createElement('canvas'); var gg = cv.getContext('2d');
        if (preview) preview(gg);
        else { cv.width = 1080 * 3; cv.height = 1350 * 3; gg.scale(3, 3); }
        window.__vc[last.fn](gg, last.o); if (OV) OV.paintFront(gg); return [cv, gg]; };
      var mm = mk();
      if (window.CardRatio && window.CardRatio.overlap(mm[1])) { window.CARD_RATIO_NOBOOST = 1; try { mm[0].width = 1; mm = mk(); } finally { window.CARD_RATIO_NOBOOST = 0; } }   // 넓은 비율에서 키운 글자가 겹치면 키우지 않고 다시 그린다
      return mm[0];
    }
    // 본문만 가리고 원래 배경·제목·기준일과 사용자가 얹은 사진은 그대로 둔다.
    function drawDiagram(g, card, blank) {
      var T0 = window.__vcTitle, F0 = window.__vcFoot, clipped = 0, hasTitle = false;
      if (blank) {                      // 제목·바닥 글만: 제목을 그린 뒤부터 바닥 글 전까지 아무것도 안 보이게
        window.__vcTitle = function (X) { var r = T0.apply(this, arguments); if (X === g && !clipped) { hasTitle = true; X.save(); X.beginPath(); X.rect(0, 0, 0, 0); X.clip(); clipped = 1; } return r; };
        window.__vcFoot = function (X) { if (X === g && clipped) { X.restore(); clipped = 0; } return F0.apply(this, arguments); };
      }
      try { window.__vc[card.fn](g, card.o); } finally { window.__vcTitle = T0; window.__vcFoot = F0; if (clipped) g.restore(); }
      if (OV) OV.paintFront(g);
      return hasTitle;
    }
    window.cardMotionSource = function () {
      if (!last) return null;
      var card = last;
      var nativeMotion = /^(yrbars|bars|calendar|finance)$/.test(card.fn);
      return { name: card.name, kind: card.fn, capture: renderCard, animate: nativeMotion,
        backdrop: function (g) { return drawDiagram(g, card, true); },
        draw: function (g) { drawDiagram(g, card, false); },
        top: card.o.dividend ? 244 : /^(study|finance)$/.test(card.fn) ? 314 : 285 };
    };
    $('c-dl').renderPreview = renderCard;
    $('c-dl').addEventListener('click', function (event) {
      if (!last) return;
      var recordCode = event.isTrusted && last.fn === 'finance' ? sel.finance : null;
      if (last.skey) keep(last.skey, last.o.h1 !== last.auto.h ? { h: last.o.h1, base: last.auto.h } : null);   // 고친 제목으로 받았으면 기억 · 기본 제목이면 지운다
      var big = renderCard();
      var suffix = last.fn === 'finance' ? last.auto.src.replace(/ 기준$/, '') + '_' + big.width + 'x' + big.height : D.asof;
      var fname = '돈굴돈굴_' + (last.fn === 'finance' ? last.name.replace(/[?*:/\\<>|"]/g, '') : last.name) + '_' + suffix + '.png';   // 받는 사이 다른 카드로 바꿔도 이름이 남게
      big.toBlob(function (blob) {
        if (!blob) { alert('그림을 만들지 못했습니다. 새로고침 후 다시 눌러 주세요.'); return; }
        var a = document.createElement('a'); a.href = URL.createObjectURL(blob);
        a.download = fname;
        if (library && recordCode) library.record(recordCode);
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 10000);
      }, 'image/png');
    });
    // 영상·GIF (2026-11, 돈의 흐름): 제목이 먼저 나오고 생키 다이어그램이 왼쪽(매출)에서 오른쪽(순이익)으로 걷히며 나타난다
    if (ONLY === 'sankey' && window.CardVideo) {
      var ease = function (p) { return p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; };
      window.CardVideo.mount({
        mount: $('c-dl').parentNode, display: cv,
        controls: [{ id: 'dur', label: '펼치는 시간', min: 1.5, max: 10, step: 0.5, value: 3.5 }, { id: 'hold', label: '끝 정지', min: 0.5, max: 5, step: 0.5, value: 2.5 }],
        note: '제목이 먼저 나오고, 매출에서 순이익까지 왼쪽에서 오른쪽으로 펼쳐집니다. 펼치는 시간이 짧을수록 빨라요',
        ready: function () { return last ? '' : '먼저 회사를 고르세요'; },
        duration: function (v) { return 0.6 + v.dur + v.hold; },
        wipe: function (t, v) { return ease(window.CardVideo.prog(t, 0.6, v.dur)); },
        draw: function (g, t, v, mode) {
          window.CARD_RATIO_TB = last.o.dividend ? 244 : /^(study|finance)$/.test(last.fn) ? 314 : 285;
          window.CARD_RATIO_CAP = /^(radial|waffle|compare|voronoi|finance)$/.test(last.fn) ? 1 : 0; window.CARD_RATIO_FLEX = false;
          drawDiagram(g, last, mode === 'blank');
        },
        name: function () { return '돈굴돈굴_' + (last ? last.name : '돈의흐름'); }
      });
    }
    $('btn-mode').addEventListener('click', function () { var r = document.documentElement; r.setAttribute('data-mode', r.getAttribute('data-mode') === 'dark' ? 'light' : 'dark'); draw(); });
    $('c-hint').textContent = '자료 불러오는 중…';
    // 캔버스 글자는 웹 글꼴이 다 받아진 뒤에 그린다 — fonts.ready 만 기다리면 아직 안 쓴 굵기(800·900)는 안 받아져
    // 휴대폰에서 기본 글꼴(가는 고딕)로 그려지는 때가 있었다 (2026-12-15 동원F&B 저장 그림). 굵기마다 직접 불러 둔다.
    var fontsP = !document.fonts ? Promise.resolve() : Promise.all(['400', '500', '600', '700', '800', '900'].map(function (w) {
      return document.fonts.load(w + " 40px 'Noto Sans KR'", '가A1');
    })).catch(function () {});
    if (document.fonts) document.fonts.addEventListener && document.fonts.addEventListener('loadingdone', function () { try { draw(); } catch (e) { } });   // 늦게 받아지면 다시 그린다
    loadAll().then(function () { return fontsP; }).then(function () { return document.fonts && document.fonts.ready; }).then(function () {
      sourceReady = true;
      if (ONLY) $('src-pill').textContent = '돈의 흐름 · 국내·미국 ' + Object.keys(D.flow || {}).length + '곳';
      else showCount();
      window.__ig = { ids: function () { return CARDS.map(function (c) { var l = optsOf(c); return [c.id, l ? l.map(function (o) { return o[0]; }) : null, c.name, l ? l.map(function (o) { return o[1]; }) : null, (GRP.filter(function (g) { return g[1].indexOf(c.id) >= 0; })[0] || [''])[0], !!c.draft]; }); }, go: function (k, o) { if (o != null) sel[k] = o; pick(k); } };   // 점검 도구용 (카드·선택지 목록)
      var qs = new URLSearchParams(location.search), k0 = qs.get('k'); if (qs.get('o')) sel[k0] = qs.get('o'); if (k0 && (qs.get('n') || qs.get('ord'))) { CFG[k0] = {}; if (qs.get('n')) CFG[k0].n = +qs.get('n'); if (qs.get('ord')) CFG[k0].ord = qs.get('ord'); }   // 세부 설정을 주소로도 (확인용)
      if (!ONLY && $('finance-open') && window.FinanceCards) {
        $('finance-open').textContent = '기업 재무 ' + window.FinanceCards.list.length + '장 보기 ›';
        $('finance-open').hidden = false;
        $('finance-open').onclick = function () { pick('finance'); };
      }
      pick(ONLY || (CARDS.some(function (c) { return c.id === k0 && c.id !== 'sankey'; }) ? k0 : CARDS[0].id));
      // 경제·생활 카드는 자료가 아직 안 모인 게 있을 수 있다 → 미리 그려 보고 안 되면 단추를 숨긴다
      CARDS.forEach(function (c) {
        if (ONLY || ECON_IDS.indexOf(c.id) < 0) return;
        var list = optsOf(c), key = c.id + (list ? '|' + list[0][0] : '');
        (cache[key] || (cache[key] = c.build(list ? list[0][0] : undefined))).catch(function () {
          delete cache[key];
          var b = bar.querySelector('button[data-k="' + c.id + '"]'); if (b) b.hidden = true;
        });
      });
    });
  }
  window.__ig = { cards: CARDS, data: D, load: loadAll };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
