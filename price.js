/* 주가 추이 카드 (price.html) — 2026-11
   국내: data/chart/kr/{코드}.json  (collect_anchor.py 가 평일마다 만든다)
   해외: data/chart/us/{티커}.json  이 있으면 그것, 없으면 data/monthly_us.json 의 월말 종가 + 최근 종가(nc)
   파일 모양: {"u":"KRW"|"USD", "d":[[YYYYMMDD,종가]...] 최근 약 400일 일별, "w":[[YYYYMMDD,종가]...] 약 11년 주별} */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var T = { paper: '#fafaf8', ink: '#101216', inkSoft: '#6B7078', rule: '#E6E4DD', grid: '#EAE8E1', axis: '#C9C6BC',
            tick: '#9AA0A8', footer: '#3A3E46', up: '#D6362C', down: '#2B6CD9' };
  var LIGHT = Object.assign({ dark: false }, T), DARK = { dark: true, paper: '#17191D', ink: '#F3F2EE', inkSoft: '#A2A7AF', rule: '#2E3137', grid: '#2A2D33', axis: '#4A4E56', tick: '#80868F', footer: '#C9CCD1', up: '#FF5A4E', down: '#4C8DFF' };
  function theme(dark) { Object.assign(T, dark ? DARK : LIGHT); }   // 카드 바탕: 밝게 / 어둡게
  var FF = "'Noto Sans KR', 'Noto Sans CJK KR', sans-serif";
  function font(w, px) { return w + ' ' + px + 'px ' + FF; }
  var CW = 1080, CH = 1350, L = 100, R = 980;
  var SPANS = { ytd: { label: '올해' }, '1m': { m: 1 }, '3m': { m: 3 }, '6m': { m: 6 }, '1y': { y: 1 },
                '2y': { y: 2 }, '3y': { y: 3 }, '4y': { y: 4 }, '5y': { y: 5 }, '6y': { y: 6 }, '7y': { y: 7 }, '8y': { y: 8 }, '9y': { y: 9 }, '10y': { y: 10 } };   // 2·4·6~9년은 등락 순위 탭에서만

  var state = { cmp: [], cmpData: {}, item: null, view: window.__MOVES ? 'dd' : 'line', span: '1y', data: null, color: null, nEp: 5, colorUser: false, name: '', title: '', titleUser: false, nameUser: false };
  var LIST = [], BY = {}, MON = null;
  // 주요 시장 지수 — data/chart/idx/{코드}.json (collect_chart_idx.py). 이름·코드는 그쪽 INDICES 와 맞춘다
  // 셋째 칸: 로고 자리에 넣을 국기 (logo/idx/{나라}.png)
  var INDICES = [['KOSPI', '코스피', 'KR'], ['KOSDAQ', '코스닥', 'KR'], ['KOSPI200', '코스피 200', 'KR'], ['SPX', 'S&P 500', 'US'],
    ['IXIC', '나스닥 종합', 'US'], ['NDX', '나스닥 100', 'US'], ['DJI', '다우존스', 'US'], ['SOX', '필라델피아 반도체', 'US'],
    ['RUT', '러셀 2000', 'US'], ['N225', '닛케이 225', 'JP'], ['HSI', '항셍', 'HK'], ['SSEC', '상하이 종합', 'CN']];
  // 주요 코인 — 시세 파일은 지수와 같은 곳(data/chart/idx/{코드}.json, 원화 = CNBC 달러 시세 × 그날 원·달러 환율), 로고는 logo/coin/{코드}.png
  var COINS = [['BTC', '비트코인'], ['ETH', '이더리움'], ['XRP', '리플'], ['SOL', '솔라나'], ['BNB', 'BNB'], ['DOGE', '도지코인'], ['ADA', '에이다']];
  var LOGO = {};

  /* ------------------------------------------------------------ 자료 */
  function ymd(n) { n = String(n); return { y: +n.slice(0, 4), m: +n.slice(4, 6), d: +n.slice(6, 8), n: +n }; }
  function toN(dt) { return dt.getFullYear() * 10000 + (dt.getMonth() + 1) * 100 + dt.getDate(); }

  // 화면에서 쓰기 직전에 시장, 날짜 순서, 단위를 확인한다. 일부 행만 골라 등락률을 만들지 않는다.
  function chartRows(rows, stock) {
    var last = 0;
    return Array.isArray(rows) && rows.every(function (p) {
      if (!Array.isArray(p) || p.length !== 2 || !Number.isInteger(p[0]) || p[0] <= last ||
          !Number.isFinite(p[1]) || p[1] <= 0) return false;
      var t = ymd(p[0]), day = new Date(t.y, t.m - 1, t.d);
      last = p[0];
      return toN(day) === last && (!stock || (day.getDay() !== 0 && day.getDay() !== 6));
    });
  }
  function validChart(j, item) {
    var unit = item.coin ? 'KRWC' : item.ix ? 'PT' : item.kr ? 'KRW' : 'USD';
    return j && j.u === unit && (!j.code || j.code === item.code) &&
      chartRows(j.d || [], !item.ix) && chartRows(j.w || [], false) &&
      ((j.d && j.d.length) || (j.w && j.w.length));
  }
  function loadUS(code) {
    return fetch('./data/chart/us/' + code + '.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; }).then(function (j) {
        if (j && j.d && j.d.length) return validChart(j, {code:code}) ? j : null;
        if (window.__MOVES) return null;
        // 일별 파일이 아직 없으면 월말 종가 + 최근 종가로 (점이 성글다)
        return (MON ? Promise.resolve(MON) : fetch('./data/monthly_us.json', { cache: 'no-cache' }).then(function (r) { return r.json(); })
          .then(function (m) { if (m && m.items) MON = m; return m; })).then(function (m) {
            var it = (m.items || {})[code];
            if (!it || !Array.isArray(it.v) || !/^\d{4}-(0[1-9]|1[0-2])$/.test(it.s)) return null;
            var y0 = +it.s.slice(0, 4), m0 = +it.s.slice(5, 7) - 1, w = [];
            it.v.forEach(function (v, i) {
              if (!v) return;
              var mm = m0 + i, y = y0 + Math.floor(mm / 12), mo = mm % 12 + 1;
              var last = new Date(y, mo, 0);                         // 그 달 마지막 날 (주말이어도 표시용)
              w.push([toN(last), v]);
            });
            var nc = it.nc, d = [];
            if (nc && nc[2] && nc[0] > 0 && nc[1] > 0 && it.asof && nc[2] >= it.asof) {
              var n = +nc[2].replace(/-/g, '');
              w = w.filter(function (p) { return Math.floor(p[0] / 100) < Math.floor(n / 100); });   // 진행 중인 달 빼고
              // 월말 조정종가에 미조정 종가를 직접 붙이지 않는다. 매수 탭과 같은 기준으로 연결한다.
              var index = (+it.asof.slice(0,4) - y0) * 12 + (+it.asof.slice(5,7) - 1) - m0;
              var base = it.v[index];
              if (!(base > 0)) return null;
              w = w.filter(function (p) { return Math.floor(p[0] / 100) < +it.asof.slice(0,7).replace('-', ''); });
              d = w.slice(-14).concat([[n, base * nc[1] / nc[0]]]);
            } else d = w.slice(-14);
            if (!chartRows(d, false) || !chartRows(w, false)) return null;
            return { u: 'USD', d: d, w: w, coarse: true };
          });
      });
  }
  function load(item) {
    if (!item.ix && !item.kr) return loadUS(item.code).catch(function () { return null; });
    return fetch('./data/chart/' + (item.ix ? 'idx' : 'kr') + '/' + item.code + '.json', { cache: 'no-cache' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { return validChart(j, item) ? j : null; }).catch(function () { return null; });
  }

  // 고른 기간의 점들 [{n, v}] — 시작점은 '기간 시작일 이전 마지막 종가'
  function series(data, span) {
    if (!data) return null;
    var d = (data.d || []).filter(function (p) { return p[1] > 0; });
    var w = (data.w || []).filter(function (p) { return p[1] > 0; });
    if (!d.length && !w.length) return null;
    var lastP = d.length ? d[d.length - 1] : w[w.length - 1];
    if (w.length && w[w.length - 1][0] > lastP[0]) lastP = w[w.length - 1];
    var end = ymd(lastP[0]), sp = SPANS[span], start;
    if (span === 'ytd') start = (end.y - 1) * 10000 + 1231;
    else {
      var dt = new Date(end.y, end.m - 1, end.d);
      if (sp.m) dt.setMonth(dt.getMonth() - sp.m); else dt.setFullYear(dt.getFullYear() - sp.y);
      start = toN(dt);
    }
    var daily = span === 'ytd' || !!sp.m || sp.y <= 1, src;
    if (daily) {
      // 1년 이하: 일별. 일별이 기간 시작까지 안 닿으면 그 앞은 주별로 잇는다
      var cut = d.length ? d[0][0] : 99999999;
      src = (d.length && d[0][0] <= start) ? d : w.filter(function (p) { return p[0] < cut; }).concat(d);
    } else {
      // 3년 이상: 주별, 끝에는 가장 최근 종가
      src = w.slice();
      if (!src.length || src[src.length - 1][0] < lastP[0]) src.push(lastP);
    }
    var base = null, out = [];
    src.forEach(function (p) { if (p[0] <= start) base = p; else out.push(p); });
    if (base) out.unshift(base);
    var listed = !base;                            // 기간 시작 때 아직 상장 전 (처음부터 그린다)
    if (listed && out.length) {                    // 가진 주가 자료가 기간 시작 바로 뒤(2주 안)부터면 상장이 아니라 자료가 거기서 시작한 것 (예: 버크셔 10년)
      var f0 = ymd(out[0][0]), s0 = ymd(start);
      if ((new Date(f0.y, f0.m - 1, f0.d) - new Date(s0.y, s0.m - 1, s0.d)) / 864e5 <= 14) listed = false;
    }
    var pts = out.map(function (p) { var o = ymd(p[0]); o.v = p[1]; return o; });
    if (pts.length < 2) return null;
    return { pts: pts, listed: listed, coarse: !!data.coarse };
  }

  /* ------------------------------------------------------------ 글자 */
  // kr: true(원) · false(달러) · 'ix'(지수 — 단위 없이 포인트)
  function money(v, kr) {
    if (kr === 'coin') return (v >= 100 ? Math.round(v).toLocaleString('ko-KR') : v >= 1 ? v.toFixed(1) : v.toFixed(3)) + '원';   // 코인: 원화 (100원 아래 코인도 읽히게)
    if (kr === 'ix') return v.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });   // 지수는 소수점 한 자리
    if (kr) return Math.round(v).toLocaleString('ko-KR') + '원';
    return '$' + (v >= 1000 ? Math.round(v).toLocaleString('en-US') : v >= 1 ? v.toFixed(2) : v.toFixed(3));
  }
  function tickTxt(v, kr, st) {
    if (kr === 'coin') { var dc = 0; while (dc < 6 && Math.abs(Math.round(st * Math.pow(10, dc)) - st * Math.pow(10, dc)) > 1e-6) dc++; if (v >= 1e8 && st >= 1e6) return (v / 1e8).toFixed(st >= 1e7 ? 1 : 2).replace(/\.?0+$/, '') + '억'; if (v >= 1e5 && st >= 1e3) return Math.round(v / 1e4).toLocaleString('ko-KR') + '만'; return v >= 1000 ? Math.round(v).toLocaleString('ko-KR') : v.toFixed(dc); }   // 큰 값 눈금은 억·만으로 짧게
    if (kr === 'ix') return v.toLocaleString('en-US', { maximumFractionDigits: st >= 1 ? 0 : 2 });
    if (kr) return Math.round(v).toLocaleString('ko-KR');
    var dec = st >= 1 ? 0 : st >= 0.1 ? 1 : 2;
    return '$' + (v >= 1000 ? Math.round(v).toLocaleString('en-US') : v.toFixed(dec));
  }
  function dlab(p) { return p.y + '.' + (p.m < 10 ? '0' : '') + p.m + '.' + (p.d < 10 ? '0' : '') + p.d; }
  function pct(x) { var a = Math.abs(x); return (a >= 1000 ? Math.round(a).toLocaleString('en-US') : a.toFixed(1)) + '%'; }
  function autoTitle(s) {
    if (!s) return '';
    if (state.view === 'dd' || state.view === 'up') {             // 고른 기간에 맞춰: 올해 / 최근 3개월간 / 최근 10년간
      var sq = SPANS[state.span] || {}, per = state.span === 'ytd' ? '올해' : '최근 ' + (sq.m ? sq.m + '개월간' : sq.y + '년간');
      return per + ' ' + (state.view === 'dd' ? '하락폭' : '상승폭') + ' 순위';
    }
    var what = state.item && state.item.coin ? ' 시세 추이' : state.item && state.item.ix ? ' 지수 추이' : ' 주가 추이';
    if (s.listed && state.span !== 'ytd') return '상장 후' + what;          // 고른 기간보다 늦게 상장 — '최근 1년'이 아니다
    if (state.span === 'ytd') return s.pts[s.pts.length - 1].y + '년' + what;
    var sp = SPANS[state.span];
    return '최근 ' + (sp.m ? sp.m + '개월' : sp.y + '년') + what;
  }

  /* ------------------------------------------------------------ 로고·색 */
  function logoPath(it) { if (it.coin) return './logo/coin/' + it.code + '.png'; if (it.ix) return './logo/idx/' + it.cc + '.png'; return it.kr ? './logo/kr/' + it.code + '.png' : './logo/us/' + it.code + '.png'; }
  function logoImg(it, cb) {
    // 전용 로고가 없는 국내 지수 ETF는 종목명만 표시한다.
    if (it.kr && /^(KODEX|TIGER|SOL) /.test(it.name)) { cb(null); return; }
    var src = logoPath(it);
    if (LOGO[src] !== undefined) { cb(LOGO[src]); return; }
    var im = new Image();
    im.onload = function () { LOGO[src] = im; cb(im); };
    im.onerror = function () { LOGO[src] = null; cb(null); };
    im.src = src;
  }
  function logoColor(im) {
    if (!im || !im.naturalWidth) return null;
    var n = 48, cv = document.createElement('canvas'); cv.width = cv.height = n;
    var g = cv.getContext('2d'); g.drawImage(im, 0, 0, n, n);
    var px; try { px = g.getImageData(0, 0, n, n).data; } catch (e) { return null; }
    var bins = {}, dark = {};
    for (var i = 0; i < px.length; i += 4) {
      var r = px[i], gg = px[i + 1], b = px[i + 2], a = px[i + 3];
      if (a < 200) continue;
      var mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), sat = mx ? (mx - mn) / mx : 0;
      if (mn > 225) continue;
      var key = (r >> 4) + ',' + (gg >> 4) + ',' + (b >> 4);
      var lu = (0.299 * r + 0.587 * gg + 0.114 * b) / 255;
      if (sat > 0.25 && mx > 50) bins[key] = (bins[key] || 0) + sat * sat * Math.max(0.05, 1.15 - lu);
      else dark[key] = (dark[key] || 0) + 1;
    }
    var pickBin = function (o) { var k = Object.keys(o).sort(function (x, y) { return o[y] - o[x]; })[0]; return k ? k.split(',').map(function (v) { return +v * 16 + 8; }) : null; };
    var tot = function (o) { return Object.keys(o).reduce(function (s0, k) { return s0 + o[k]; }, 0); };
    var rgb = tot(bins) >= 4 ? pickBin(bins) : pickBin(dark);
    if (!rgb) return null;
    var lum = (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255;
    if (lum > 0.62) rgb = rgb.map(function (v) { return Math.round(v * 0.62 / lum); });   // 너무 옅으면 종이 위에서 안 보인다
    return '#' + rgb.map(function (v) { return ('0' + Math.max(0, Math.min(255, v)).toString(16)).slice(-2); }).join('');
  }

  /* ------------------------------------------------------------ 그리기 */
  // 어두운 바탕에서 남색·검정 같은 진한 회사 색은 안 보이니 밝힌다
  function forDark(c) {
    var h = c.replace('#', ''), a = [0, 2, 4].map(function (k) { return parseInt(h.substr(k, 2), 16) / 255; });
    if (!T.dark || a.some(isNaN)) return c;
    var lu = 0.299 * a[0] + 0.587 * a[1] + 0.114 * a[2];
    if (lu >= 0.3) return c;                                   // 빨강·초록·노랑 같은 밝은 색은 그대로
    var mx = Math.max.apply(null, a), mn = Math.min.apply(null, a), l = (mx + mn) / 2, d = mx - mn, hh = 0, sat = 0;
    if (d) {
      sat = d / (1 - Math.abs(2 * l - 1));
      hh = mx === a[0] ? ((a[1] - a[2]) / d) % 6 : mx === a[1] ? (a[2] - a[0]) / d + 2 : (a[0] - a[1]) / d + 4;
      hh *= 60; if (hh < 0) hh += 360;
    }
    l = 0.64; sat = Math.min(1, Math.max(sat, d ? 0.6 : 0));   // 색은 그대로, 밝기만 올린다 (남색 → 선명한 파랑)
    var C = (1 - Math.abs(2 * l - 1)) * sat, x = C * (1 - Math.abs((hh / 60) % 2 - 1)), m = l - C / 2;
    var rgb = hh < 60 ? [C, x, 0] : hh < 120 ? [x, C, 0] : hh < 180 ? [0, C, x] : hh < 240 ? [0, x, C] : hh < 300 ? [x, 0, C] : [C, 0, x];
    return '#' + rgb.map(function (v) { return ('0' + Math.round((v + m) * 255).toString(16)).slice(-2); }).join('');
  }
  // 바탕 질감: 밝은 종이 / 어두운 판 (아주 옅은 빛 번짐 + 고운 입자 + 드문 반짝임)
  var GRAINS = {};
  function grain(X) {
    var key = T.paper;
    if (!GRAINS[key]) {
      var cv = document.createElement('canvas'); cv.width = CW; cv.height = CH;
      cv.__noTheme = true;                          // 질감은 늘 밝은 종이로 만들고, 다크 모드면 card-theme.js 가 쓸 때 바꾼다
      var g = cv.getContext('2d'); g.fillStyle = T.paper; g.fillRect(0, 0, CW, CH);
      var dark = T.dark;
      if (dark) {                                   // 왼쪽 위에서 아주 옅게 빛이 번지는 느낌
        var rg = g.createRadialGradient(CW * 0.28, CH * 0.12, 40, CW * 0.45, CH * 0.35, CH * 0.95);
        rg.addColorStop(0, 'rgba(255,255,255,0.075)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = rg; g.fillRect(0, 0, CW, CH);
        var vg = g.createRadialGradient(CW / 2, CH / 2, CH * 0.45, CW / 2, CH / 2, CH * 0.85);
        vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.28)');
        g.fillStyle = vg; g.fillRect(0, 0, CW, CH);
      }
      var im = g.getImageData(0, 0, CW, CH), d = im.data, seed = 7, amp = dark ? 16 : 14;
      for (var i = 0; i < d.length; i += 4) {
        seed = (seed * 16807) % 2147483647;
        var r = seed / 2147483647, k = (r - 0.5) * amp;
        if (dark && r > 0.9993) k += 38;            // 드문 밝은 입자 (돌판·종이 섬유 느낌)
        d[i] += k; d[i + 1] += k; d[i + 2] += k;
      }
      g.putImageData(im, 0, 0);
      GRAINS[key] = cv;
    }
    X.drawImage(GRAINS[key], 0, 0);
  }

  function draw(X, s, opt) {
    var feed = X.canvas.width * 5 === X.canvas.height * 4, footer = feed ? 1206 : 1224;
    var kr = opt.kr, color, pts = s.pts, n = pts.length, last = n - 1;
    X.save();
    X.textAlign = 'left'; X.textBaseline = 'alphabetic';
    theme(!!opt.dark); grain(X); if (OV) OV.paintBack(X); color = forDark(opt.color || '#2B59C3');

    // 머리: 로고 + 이름 + 제목
    var y0 = feed ? 215 : 205, nx = L;
    if (opt.logo) {
      X.save(); X.beginPath(); X.arc(L + 36, y0 - 30, 36, 0, 7); X.clip();
      X.fillStyle = '#fff'; X.fillRect(L, y0 - 66, 72, 72);
      X.drawImage(opt.logo, L, y0 - 66, 72, 72); X.restore();
      nx = L + 90;
    }
    var nameFs = 92;
    X.font = font(900, nameFs);
    while (nameFs > 52 && X.measureText(opt.name).width > R - nx) { nameFs -= 4; X.font = font(900, nameFs); }
    X.fillStyle = T.ink; X.fillText(opt.name, nx, y0);
    var tFs = 56; X.font = font(900, tFs);
    while (tFs > 34 && X.measureText(opt.title).width > R - L) { tFs -= 2; X.font = font(900, tFs); }
    X.fillText(opt.title, L, y0 + 82);

    // 눈금
    // 그래프는 안전 영역(L~R) 안에서 최대한 넓게 — 오른쪽은 끝값 글자 폭만큼만 남긴다
    X.font = font(900, 36); var endW = X.measureText(money(pts[last].v, kr)).width;
    X.font = font(700, 23); var chgW = X.measureText('▲ ' + pct((pts[last].v / pts[0].v - 1) * 100)).width;
    var ENDTOP = window.__endTop !== false;         // 끝값을 점 옆 빈 곳에 — 그래프를 오른쪽 안전 영역 끝까지
    var top = y0 + 160, bot = 1120, pl = L + 40, pr = ENDTOP ? R - 14 : R - Math.max(endW, chgW, 90) - 26;
    var vs = pts.map(function (p) { return p.v; });
    var mn = Math.min.apply(null, vs), mx = Math.max.apply(null, vs);
    var span0 = mx - mn; if (!(span0 > 0)) span0 = Math.max(Math.abs(mx) * 0.1, 1e-6);
    var raw = span0 / 4, step = Math.pow(10, Math.floor(Math.log10(raw)));
    var st = [1, 2, 2.5, 5, 10].map(function (k) { return k * step; }).filter(function (k) { return span0 / k <= 5; })[0] || step * 10;
    var lo = Math.floor(mn / st) * st, hi = Math.ceil(mx / st) * st;
    if (hi === lo) { hi += st; lo = Math.max(0, lo - st); }
    if (mn - lo < 0.12 * (hi - lo) && lo - st >= 0) lo -= st;
    if (hi - mx < 0.08 * (hi - lo)) hi += st;
    // 왼쪽 눈금 글자가 길면 그래프를 오른쪽으로 민다
    X.font = font(600, 22);
    var tw = 0; for (var t0 = lo; t0 <= hi + st * 1e-6; t0 += st) tw = Math.max(tw, X.measureText(tickTxt(t0, kr, st)).width);
    pl = Math.max(pl, L + tw + 14);
    function xA(i) { return n === 1 ? (pl + pr) / 2 : pl + (pr - pl) * i / (n - 1); }
    function yA(v) { return bot - (v - lo) / (hi - lo) * (bot - top); }
    // 영상: opt.prog(0~1) 만큼만 선을 그린다 — 눈금·자리 잡기는 전체 기준 그대로라 끝 장면이 사진과 똑같다
    var PG = opt.prog == null ? 1 : Math.max(0, Math.min(1, opt.prog)), ANIM = PG < 1, FI = PG * last, CI = Math.floor(FI);
    var EA = ANIM ? 0 : (opt.endA == null ? 1 : opt.endA), GA = 1;   // EA: 끝값 상자 투명도 · GA: 지금 그리는 표시점 투명도
    var HX = xA(FI), HY = CI >= last ? yA(pts[last].v) : yA(pts[CI].v + (pts[CI + 1].v - pts[CI].v) * (FI - CI));
    function pathTo(f) { for (var i = 0; i <= Math.min(CI, last); i++) X.lineTo(xA(i), yA(pts[i].v)); if (ANIM) X.lineTo(HX, HY); }

    X.strokeStyle = T.grid; X.lineWidth = 1.5; X.fillStyle = T.tick; X.textAlign = 'right';
    var tickBoxes = [];
    for (var t = lo; t <= hi + st * 1e-6; t += st) {
      var gy = yA(t), tt = tickTxt(t, kr, st), tw2 = X.measureText(tt).width;
      X.beginPath(); X.moveTo(pl, gy); X.lineTo(Math.min(R, pr + 40), gy); X.stroke();
      X.fillText(tt, pl - 12, gy + 7);
      tickBoxes.push([pl - 12 - tw2, gy - 12, tw2, 22]);         // 숫자 표시가 눈금 글자 위에 얹히지 않게
    }
    X.textAlign = 'left';

    // 선과 면
    var grad = X.createLinearGradient(0, top, 0, bot); grad.addColorStop(0, color + '33'); grad.addColorStop(1, color + '00');
    X.beginPath(); X.moveTo(xA(0), bot);
    pathTo();
    X.lineTo(ANIM ? HX : xA(last), bot); X.closePath(); X.fillStyle = grad; X.fill();
    X.beginPath(); X.moveTo(xA(0), yA(pts[0].v)); pathTo();
    X.strokeStyle = color; X.lineWidth = n > 300 ? 4 : 5; X.lineJoin = 'round'; X.lineCap = 'round'; X.stroke();
    X.strokeStyle = T.axis; X.lineWidth = 3; X.beginPath(); X.moveTo(pl, bot); X.lineTo(Math.min(R, pr + 40), bot); X.stroke();

    // 표시점: 시작·최고·최저·마지막
    var iHi = vs.indexOf(mx), iLo = vs.lastIndexOf(mn);
    var placed = tickBoxes.slice(), dates = [], VD = [];   // VD: 지금 보이는 날짜 (영상)
    function segHit(x1, y1, x2, y2, b) {
      var L2 = b[0] - 9, R2 = b[0] + b[2] + 9, T2 = b[1] - 9, B2 = b[1] + b[3] + 9;   // 선 굵기 절반 + 여유
      if (Math.max(x1, x2) < L2 || Math.min(x1, x2) > R2 || Math.max(y1, y2) < T2 || Math.min(y1, y2) > B2) return false;
      var a0 = 0, a1 = 1, dx = x2 - x1, dy = y2 - y1, P = [-dx, dx, -dy, dy], Q = [x1 - L2, R2 - x1, y1 - T2, B2 - y1];
      for (var k = 0; k < 4; k++) {
        if (P[k] === 0) { if (Q[k] < 0) return false; continue; }
        var tt = Q[k] / P[k];
        if (P[k] < 0) { if (tt > a1) return false; if (tt > a0) a0 = tt; } else { if (tt < a0) return false; if (tt < a1) a1 = tt; }
      }
      return true;
    }
    var keyPts = [0, iHi, iLo, last];
    function freeBox(b, own) {
      if (b[0] < L || b[0] + b[2] > R || b[1] < top - 40 || b[1] + b[3] > bot - 10) return false;   // 바닥 축선에 글자 아래가 닿지 않게
      if (placed.some(function (q) { return b[0] < q[0] + q[2] + 6 && b[0] + b[2] + 6 > q[0] && b[1] < q[1] + q[3] + 4 && b[1] + b[3] + 4 > q[1]; })) return false;
      function dist(i) { var px = xA(i), py = yA(pts[i].v); var dx = Math.max(b[0] - px, 0, px - b[0] - b[2]), dy = Math.max(b[1] - py, 0, py - b[1] - b[3]); return Math.sqrt(dx * dx + dy * dy); }
      var dOwn = dist(own), ox = xA(own), oy = yA(pts[own].v);
      // 다른 표시점에 더 가까우면 그 점의 숫자처럼 보인다 (아주 붙어 있는 점끼리는 어차피 같은 자리라 따지지 않는다)
      if (keyPts.some(function (i) {
        if (i === own) return false;
        var ddx = xA(i) - ox, ddy = yA(pts[i].v) - oy;
        if (ddx * ddx + ddy * ddy < 45 * 45) return false;
        return dist(i) < dOwn + 10;
      })) return false;
      // 선분 검사는 상자 근처만 (일별 점이 많아도 빠르게)
      var i0 = Math.max(1, Math.floor((b[0] - 10 - pl) / (pr - pl) * (n - 1))), i1 = Math.min(last, Math.ceil((b[0] + b[2] + 10 - pl) / (pr - pl) * (n - 1)) + 1);
      for (var k = i0; k <= i1; k++) if (segHit(xA(k - 1), yA(pts[k - 1].v), xA(k), yA(pts[k].v), b)) return false;
      return true;
    }
    function dateAt(i) {
      var x = xA(i), txt = dlab(pts[i]);
      X.font = font(600, 22); var w = X.measureText(txt).width;
      var lx = Math.max(L, Math.min(R - w, x - w / 2));
      if (dates.some(function (q) { return lx < q[0] + q[1] + 14 && lx + w + 14 > q[0]; })) return;
      dates.push([lx, w]); if (GA > 0.3) VD.push([lx, w]);
      X.fillStyle = T.inkSoft; X.fillText(txt, lx, bot + 36);
    }
    function mark(i, txt, above, sub) {
      var x = xA(i), y = yA(pts[i].v);
      X.setLineDash([5, 7]); X.strokeStyle = T.axis; X.lineWidth = 2; X.beginPath(); X.moveTo(x, y + 10); X.lineTo(x, bot); X.stroke(); X.setLineDash([]);
      X.fillStyle = T.paper; X.beginPath(); X.arc(x, y, 10, 0, 7); X.fill(); X.strokeStyle = color; X.lineWidth = 5; X.stroke();
      X.font = font(600, 22); var ws = X.measureText(sub + ' ').width;
      X.font = font(800, 30); var w = ws + X.measureText(txt).width, h = 34;
      var ys = [], cands = [];
      // 고른 쪽(위/아래)으로 그래프 끝까지 조금씩 떨어뜨려 보고, 안 되면 반대쪽
      for (var lv = 0; lv < 14; lv++) ys.push(above ? y - 20 - h - lv * h * 0.8 : y + 20 + lv * h * 0.8);
      for (var lv2 = 0; lv2 < 14; lv2++) ys.push(above ? y + 20 + lv2 * h * 0.8 : y - 20 - h - lv2 * h * 0.8);
      var xs = [x - w / 2, x + 14, x - 14 - w, x + 50, x - 50 - w];
      if (i === 0) xs.push(pl - 4);                // 시작점: 그래프 왼쪽 끝에 맞춘 자리
      ys.forEach(function (yy) { xs.forEach(function (xx) { cands.push([xx, yy, w, h]); }); });
      var b = null, stack = false;
      for (var c = 0; c < cands.length; c++) if (freeBox(cands[c], i)) { b = cands[c]; break; }
      if (!b) {
        // 한 줄로 놓을 자리가 없으면 두 줄('시작' 위, 숫자 아래)로 좁혀 다시 찾는다
        var wv = w - ws, w2 = Math.max(ws, wv), h2 = 58, c2 = [];
        var ys2 = [];
        for (var l3 = 0; l3 < 12; l3++) { ys2.push(y - 18 - h2 - l3 * 20); ys2.push(y + 18 + l3 * 20); }
        ys2.forEach(function (yy) { [x - w2 / 2, x + 14, x - 14 - w2].forEach(function (xx) { c2.push([xx, yy, w2, h2]); }); });
        for (var k2 = 0; k2 < c2.length; k2++) if (freeBox(c2[k2], i)) { b = c2[k2]; stack = true; break; }
      }
      if (b && stack) {
        placed.push(b);
        X.font = font(600, 22); X.fillStyle = T.inkSoft; X.fillText(sub, b[0], b[1] + 20);
        X.font = font(800, 30); X.fillStyle = color; X.fillText(txt, b[0], b[1] + 52);
      } else if (b) {
        placed.push(b);
        var ny = Math.max(b[1], Math.min(b[1] + b[3], y));
        if (Math.abs(ny - y) > 40) {
          X.strokeStyle = color; X.globalAlpha = 0.5 * GA; X.lineWidth = 1.5; X.beginPath();
          X.moveTo(x, y + (ny > y ? 12 : -12)); X.lineTo(x, ny > y ? b[1] - 4 : b[1] + b[3] + 2); X.stroke(); X.globalAlpha = GA;
        }
        X.font = font(600, 22); X.fillStyle = T.inkSoft; X.fillText(sub + ' ', b[0], b[1] + h - 6);
        X.font = font(800, 30); X.fillStyle = color; X.fillText(txt, b[0] + ws, b[1] + h - 4);
      }
      dateAt(i);
      return !!b;
    }
    // 마지막 점 (가장 최근 종가) — 크게
    var lx = xA(last), ly = yA(pts[last].v);
    GA = EA; X.globalAlpha = EA;
    X.fillStyle = color; X.beginPath(); X.arc(lx, ly, 13, 0, 7); X.fill(); X.strokeStyle = T.paper; X.lineWidth = 5; X.stroke();
    var endTxt = money(pts[last].v, kr), efs = 36;
    if (ENDTOP) {
      // 끝값 상자 (값 + 등락) 를 오른쪽 끝에 맞추고, 그 아래를 지나는 선보다 위에 둔다 — 위가 모자라면 선 아래로
      X.font = font(900, efs); var ew = X.measureText(endTxt).width;
      var chg0 = (pts[last].v / pts[0].v - 1) * 100;
      X.font = font(700, 23); var cw = X.measureText('▲ ' + pct(chg0)).width;
      var bw = Math.max(ew, cw), bh = 76, cands = [];
      // 점 왼쪽 → 점 바로 위·아래 → 조금씩 멀리(그래프 높이 끝까지·왼쪽으로도), 선과 안 겹치는 가장 가까운 자리
      var KY = Math.ceil((bot - top + 80) / 18);
      for (var k = 0; k < KY; k++) {
        cands.push([lx - 24 - bw, ly - bh / 2 - k * 18], [lx - 24 - bw, ly - bh / 2 + k * 18]);
        cands.push([R - bw, ly - 26 - bh - k * 18], [R - bw, ly + 26 + k * 18]);
      }
      for (var sx = 1; sx <= 10; sx++) for (var k3 = 0; k3 < KY; k3++) {
        cands.push([lx - 24 - bw - sx * 40, ly - bh / 2 - k3 * 18], [lx - 24 - bw - sx * 40, ly - bh / 2 + k3 * 18]);
      }
      function lineHits(cb) {
        var cnt = 0, j0 = Math.max(1, Math.floor((cb[0] - 10 - pl) / (pr - pl) * (n - 1))), j1 = Math.min(last, Math.ceil((cb[0] + cb[2] + 10 - pl) / (pr - pl) * (n - 1)) + 1);
        for (var jj = j0; jj <= j1; jj++) if (segHit(xA(jj - 1), yA(pts[jj - 1].v), xA(jj), yA(pts[jj].v), cb)) cnt++;
        return cnt;
      }
      var by = null, bx = R - bw, best = null;
      for (var c0 = 0; c0 < cands.length; c0++) {
        var cb = [cands[c0][0], cands[c0][1], bw, bh];
        if (cb[0] < L || cb[0] + bw > R || cb[1] < top - 40 || cb[1] + bh > bot - 4) continue;
        var nh = lineHits(cb);
        if (!nh) { bx = cb[0]; by = cb[1]; break; }
        if (!best || nh < best[2]) best = [cb[0], cb[1], nh];
      }
      if (by === null && best) { bx = best[0]; by = best[1]; }      // 어디든 걸치면 가장 덜 걸치는 자리
      if (by === null) { bx = R - bw; by = ly - 26 - bh; }
      var cyb = Math.max(by, Math.min(by + bh, ly));
      if (Math.abs(cyb - ly) > 40 && bx + bw > lx - 10) { X.strokeStyle = color; X.globalAlpha = 0.5; X.lineWidth = 1.5; X.beginPath(); X.moveTo(lx, ly + (cyb > ly ? 14 : -14)); X.lineTo(lx, cyb > ly ? by - 4 : by + bh + 2); X.stroke(); X.globalAlpha = EA; }
      X.font = font(900, efs); X.fillStyle = T.ink; X.textAlign = 'right'; X.fillText(endTxt, bx + bw, by + 34);
      X.font = font(700, 23); X.fillStyle = Math.abs(chg0) < 0.05 ? T.inkSoft : chg0 >= 0 ? T.up : T.down;
      X.fillText((Math.abs(chg0) < 0.05 ? '' : chg0 >= 0 ? '▲ ' : '▼ ') + pct(chg0), bx + bw, by + 68); X.textAlign = 'left';
      placed.push([bx - 6, by, bw + 6, bh]);
    }
    var eShift = Math.min(0, bot - 10 - (ly + 52));       // 끝이 바닥 가까이면 글자를 올려 날짜 줄과 안 겹치게
    eShift = Math.max(eShift, top - 30 - (ly - 26));
    if (!ENDTOP) {
    X.font = font(900, efs);
    while (efs > 26 && lx + 22 + X.measureText(endTxt).width > R) { efs -= 2; X.font = font(900, efs); }
    X.fillStyle = T.ink; X.fillText(endTxt, lx + 22, ly + 12 + eShift);
    var chg = (pts[last].v / pts[0].v - 1) * 100, up = chg >= 0;
    X.font = font(700, 23); X.fillStyle = Math.abs(chg) < 0.05 ? T.inkSoft : up ? T.up : T.down;
    X.fillText((Math.abs(chg) < 0.05 ? '' : up ? '▲ ' : '▼ ') + pct(chg), lx + 22, ly + 46 + eShift);
    placed.push([lx + 16, ly - 26 + eShift, Math.max(X.measureText(endTxt).width, 120) + 12, 82]);
    }
    X.font = font(600, 22); var lw = X.measureText(dlab(pts[last])).width;
    var llx = Math.min(R - lw, lx - lw / 2); dates.push([llx, lw]);
    X.fillStyle = T.inkSoft; X.fillText(dlab(pts[last]), llx, bot + 36);

    X.globalAlpha = 1; GA = 1;
    function reach(i) { return ANIM ? Math.max(0, Math.min(1, (FI - i) / Math.max(1, last * 0.04))) : 1; }   // 선이 지나가면 표시점이 나타난다
    var shown = { start: false, hi: false, lo: false };
    shown.start = mark(0, money(pts[0].v, kr), pts[0].v >= (mx + mn) / 2, opt.ytd ? '연초' : s.listed ? '상장' : '시작');
    // 끝점 바로 옆(40px 안)의 최고·최저는 끝값과 겹쳐 보이므로 따로 적지 않는다
    var nearEnd = function (i) { return Math.abs(xA(i) - lx) < 40 && Math.abs(yA(pts[i].v) - ly) < 60; };
    GA = reach(iHi); X.globalAlpha = GA;
    if (iHi !== last && iHi !== 0 && !nearEnd(iHi)) shown.hi = mark(iHi, money(mx, kr), true, '최고');
    GA = reach(iLo); X.globalAlpha = GA;
    if (iLo !== last && iLo !== 0 && iLo !== iHi && !nearEnd(iLo)) shown.lo = mark(iLo, money(mn, kr), false, '최저');
    GA = 1; X.globalAlpha = 1;
    if (ANIM && FI > 0) {                        // 선 끝(지금 날짜): 점 + 그날 종가 · 아래에 날짜
      var cv0 = pts[Math.min(CI, last)];
      X.fillStyle = color; X.beginPath(); X.arc(HX, HY, 12, 0, 7); X.fill(); X.strokeStyle = T.paper; X.lineWidth = 5; X.stroke();
      var ht = money(cv0.v, kr); X.font = font(900, 32); var hw = X.measureText(ht).width;
      var hx = Math.max(L, Math.min(R - hw, HX - hw / 2)), hy = HY - 30;
      if (hy - 30 < top - 40) hy = HY + 56;
      X.fillStyle = T.ink; X.fillText(ht, hx, hy);
      X.font = font(600, 22); var dt = dlab(cv0), dw = X.measureText(dt).width, dx = Math.max(L, Math.min(R - dw, HX - dw / 2));
      if (!VD.some(function (q) { return dx < q[0] + q[1] + 14 && dx + dw + 14 > q[0]; })) { X.fillStyle = T.inkSoft; X.fillText(dt, dx, bot + 36); }
    }

    X.fillStyle = T.rule; X.fillRect(L, footer - 44, R - L, 2);
    var pz = pts[pts.length - 1];                                        // 왼쪽 아래는 기준일 (다른 탭과 같게)
    X.font = font(700, 26); X.fillStyle = T.footer; X.fillText("'" + String(pz.y).slice(2) + '년 ' + pz.m + '월 ' + pz.d + '일 기준', L, footer);
    X.textAlign = 'right'; X.fillText('@돈굴돈굴', R, footer); X.textAlign = 'left';
    if (OV) { OV.paintFront(X); if (opt.sel) OV.paintSelection(X); }
    X.restore();
    return { shown: shown, iHi: nearEnd(iHi) ? last : iHi, iLo: nearEnd(iLo) ? last : iLo, last: last, n: n };
  }


  /* ------------------------------------------------------------ 역대 상승폭 · 하락폭 순위 (하루 등락률) */
  // 하루 등락률 = 그날 종가 ÷ 직전 거래일 종가 − 1. 큰 순서로 5일.
  // 1년 이하는 화면의 일별 종가로 센다. 3·5·10년은 모으는 쪽이 긴 일별 종가로 미리 뽑은 data.r 을 쓴다 (daily_rank.py)
  function episodes(pts, mode, span, data, N) {
    var sp = SPANS[span] || {}, daily = span === 'ytd' || !!sp.m || sp.y <= 1, out = [];
    if (data && data.coarse) return null;
    if (daily) {
      // 선 그래프의 시작점 보완용 주별 종가는 하루 등락으로 계산하지 않는다.
      if (data && data.d && data.d.length) pts = pts.filter(function (p) { return p.n >= data.d[0][0]; });
      for (var i = 1; i < pts.length; i++) {
        var r = pts[i].v / pts[i - 1].v, v = Math.round((r - 1) * 10000) / 100;
        if (data && data.u === 'KRW' && (r > 1.305 || r < 0.695)) continue;      // 가격제한폭(±30%) 밖은 거래가 아니다
        if (mode === 'up' ? v > 0 : v < 0) out.push({ d: pts[i], v: v });
      }
    } else {
      var rr = data && data.r && data.r[span];
      if (!rr) return null;                                                     // 긴 일별 종가가 아직 없다
      out = (mode === 'up' ? rr.up : rr.dn).map(function (x) { return { d: ymd(x[0]), v: x[1] }; });
    }
    out.sort(function (x, y) { return Math.abs(y.v) - Math.abs(x.v); });
    return out.slice(0, N || 5);
  }
  function drawEp(X, s, opt) {
    var feed = X.canvas.width * 5 === X.canvas.height * 4, footer = feed ? 1206 : 1224;
    var mode = opt.view, pts = s.pts, N = opt.n || 5, eps0 = episodes(pts, mode, opt.span, opt.data, N), eps = eps0 || [];
    X.save(); X.textAlign = 'left'; X.textBaseline = 'alphabetic';
    theme(!!opt.dark); grain(X); if (OV) OV.paintBack(X);
    var SUB = T.dark ? '#A2A7AF' : '#4B4F58';
    // 머리 — 주가 추이 카드와 같은 자리·크기 + 조사
    var y0 = feed ? 215 : 205, nx = L;
    if (opt.logo) {
      X.save(); X.beginPath(); X.arc(L + 36, y0 - 30, 36, 0, 7); X.clip();
      X.fillStyle = '#fff'; X.fillRect(L, y0 - 66, 72, 72);
      X.drawImage(opt.logo, L, y0 - 66, 72, 72); X.restore();
      nx = L + 90;
    }
    var nameFs = 92;                                // 둘째 줄이 '역대 하락폭 순위'라 조사(는)는 붙이지 않는다
    X.font = font(900, nameFs);
    while (nameFs > 52 && X.measureText(opt.name).width > R - nx) { nameFs -= 4; X.font = font(900, nameFs); }
    X.fillStyle = T.ink; X.fillText(opt.name, nx, y0);
    var tFs = 56; X.font = font(900, tFs);
    while (tFs > 34 && X.measureText(opt.title).width > R - L) { tFs -= 2; X.font = font(900, tFs); }
    X.fillStyle = SUB; X.fillText(opt.title, L, y0 + 82);

    var col = forDark(opt.color || '#2B59C3'), n = eps.length;   // 막대 색: 로고 색(기본) 또는 고른 색
    if (!n) {
      X.fillStyle = T.inkSoft; X.font = font(700, 34); X.textAlign = 'center';
      X.fillText(!eps0 ? '이 종목은 2년 이상 일별 주가를 아직 모으는 중이에요' : mode === 'dd' ? '이 기간에는 떨어진 날이 없어요' : '이 기간에는 오른 날이 없어요', CW / 2, 720);
      if (!eps0) { X.font = font(600, 26); X.fillText('1년 이하 기간을 골라 보세요', CW / 2, 770); }
    } else {
      var mx = Math.max.apply(null, eps.map(function (e) { return Math.abs(e.v); }));   // 하루 등락률
      var st = [1, 2, 2.5, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000].filter(function (k) { return mx / k <= 5; })[0] || 10000;
      var maxLen = mode === 'dd' ? 610 : 590, sc = maxLen / mx;
      var zeroY = mode === 'dd' ? 440 : 1020;
      var yOf = function (p) { return mode === 'dd' ? zeroY + p * sc : zeroY - p * sc; };
      X.font = font(600, 22); X.textAlign = 'right';
      var tl = function (g) { return (mode === 'dd' ? '−' : '+') + (g % 1 ? g.toFixed(1) : g.toLocaleString('en-US')) + '%'; }, tw = 0, g;
      for (g = st; g <= mx + 1e-9; g += st) tw = Math.max(tw, X.measureText(tl(g)).width);
      var gl = L + Math.max(tw, 56) + 14;                                // 눈금 글자가 길면(+1,000%) 그만큼 안쪽에서
      for (g = st; g <= mx + 1e-9; g += st) {
        var gy = yOf(g); X.strokeStyle = T.grid; X.lineWidth = 1.5; X.beginPath(); X.moveTo(gl, gy); X.lineTo(R, gy); X.stroke();
        X.fillStyle = T.tick; X.fillText(tl(g), gl - 14, gy + 8);
      }
      X.strokeStyle = T.rule; X.lineWidth = 2; X.beginPath(); X.moveTo(L, zeroY); X.lineTo(R, zeroY); X.stroke();
      X.textAlign = 'center';
      var cw = (R - (gl + 10)) / Math.max(n, 3), x0 = gl + 10 + (Math.max(n, 3) - n) * cw / 2;      // 자료가 고른 개수보다 적으면 있는 막대로 폭을 채운다
      var vtx = function (e) { return (e.v > 0 ? '+' : '−') + Math.abs(e.v).toFixed(2) + '%'; }, dtx = function (e) { return e.d.m + '월 ' + e.d.d + '일'; };
      var fit = function (w0, w1, f, txt) { var fs = w0; X.font = font(w1, fs); while (fs > f && eps.some(function (e) { return X.measureText(txt(e)).width > cw - 8; })) { fs -= 1; X.font = font(w1, fs); } return fs; };
      var DF = fit(26, 600, 15, dtx), VF = fit(44, 900, 17, vtx);   // 막대가 많으면 날짜·숫자 글자를 모두 같은 크기로 줄인다
      eps.forEach(function (e, i) {
        var cx = x0 + cw * (i + 0.5), len = Math.max(Math.abs(e.v) * sc, 4), dB = e.d;
        var progress = X.motion ? X.motion.step(eps.length - i - 1, eps.length, .38) : 1;
        var hy = mode === 'dd' ? 380 : zeroY + 50;                     // 그날 날짜
        var df = DF, dt = dtx(e); X.font = font(600, df);
        X.fillStyle = SUB;
        X.fillText(dB.y + '년', cx, hy); X.fillText(dt, cx, hy + Math.round(df * 1.38));
        if (X.motion) { if (progress <= 0) return; len = Math.max(2.1, len * progress); }
        var bw = Math.min(110, cw * 0.62), sg = mode === 'dd' ? 1 : -1, y1 = zeroY + sg * 2, tip = zeroY + sg * len;   // 막대: 기준선에서 끝으로, 끝만 둥글게
        var rr = Math.min(12, len / 2), xl = cx - bw / 2, xr = cx + bw / 2;
        var gr = X.createLinearGradient(0, y1, 0, tip); gr.addColorStop(0, col + 'B3'); gr.addColorStop(1, col);
        X.fillStyle = gr; X.beginPath();
        X.moveTo(xl, y1); X.lineTo(xr, y1); X.lineTo(xr, tip - sg * rr);
        X.quadraticCurveTo(xr, tip, xr - rr, tip); X.lineTo(xl + rr, tip); X.quadraticCurveTo(xl, tip, xl, tip - sg * rr);
        X.closePath(); X.fill();
        if (progress < .94) return;
        var vt = vtx(e), vf = VF; X.font = font(900, vf);
        X.fillStyle = col; X.fillText(vt, cx, mode === 'dd' ? tip + Math.round(vf * 0.6 + 24) : tip - 18);
      });
    }
    X.textAlign = 'left';
    var p0 = pts[0], p1 = pts[pts.length - 1], yy = function (p) { return "'" + String(p.y).slice(2) + '.' + (p.m < 10 ? '0' : '') + p.m + '.' + (p.d < 10 ? '0' : '') + p.d; };
    X.fillStyle = T.rule; X.fillRect(L, footer - 44, R - L, 2);
    X.font = font(600, 24); X.fillStyle = SUB; X.fillText(s.partial ? '자료 시작일 ~ ' + yy(p1) : yy(p0) + ' ~ ' + yy(p1), L, footer);
    X.font = font(700, 26); X.fillStyle = T.footer; X.textAlign = 'right'; X.fillText('@돈굴돈굴', R, footer); X.textAlign = 'left';
    if (OV) { OV.paintFront(X); if (opt.sel) OV.paintSelection(X); }
    X.restore();
    return eps;
  }


  /* ------------------------------------------------------------ 여러 종목 비교 (2026-12) */
  // 같은 출발선: 각 종목의 기간 시작일 종가 = 0%, 이후 등락률. 가로축은 날짜 (국내·해외 거래일이 달라서)
  var PAL = ['#2B59C3', '#D6362C', '#1E9E6A', '#E08A00', '#7B4FD0', '#0E9AA7'];
  function hexRgb(c) { var h = (c || '').replace('#', ''); return [0, 2, 4].map(function (k) { return parseInt(h.substr(k, 2), 16); }); }
  function cdist(a, b) { a = hexRgb(a); b = hexRgb(b); var d = 0; for (var i = 0; i < 3; i++) d += (a[i] - b[i]) * (a[i] - b[i]); return Math.sqrt(d); }
  function cmpColors(ents) {
    if (isFive() && !indexBars && ents.length === FIVE.length) {
      ents.forEach(function (e) { e.color = indexLineColor(e.it.code); });
      return;
    }
    // 로고 색이 비슷하면 다음 종목부터 기본 색으로
    var used = [], near = function (c) { return used.some(function (u) { return cdist(u, c) < 90; }); };
    ents.forEach(function (e) {                        // 1) 로고 색 — 앞 종목과 겹치지 않는 것만
      var c = e.it.ix && !e.it.coin ? null : logoColor(e.logo);
      e.color = c && !near(c) ? c : null; if (e.color) used.push(c);
    });
    ents.forEach(function (e) {                        // 2) 나머지는 남은 기본 색 중 안 겹치는 것
      if (e.color) return;
      var c = PAL.filter(function (q) { return !near(q); })[0] || PAL[used.length % PAL.length];
      used.push(c); e.color = c;
    });
  }
  function tms(p) { return Date.UTC(p.y, p.m - 1, p.d); }
  // 다섯 지수 모두 같은 기준의 선과 막대. 머리·바탕·꼬리·편집 레이어는 drawCmp에서 공용으로 그린다.
  function indexChange(v) {
    return { color: Math.abs(v) < .05 ? T.inkSoft : v > 0 ? T.up : T.down,
      label: (v >= .05 ? '+' : v <= -.05 ? '−' : '') + Math.abs(v).toFixed(1) + '%' };
  }
  function drawIndexBars(X, ents) {
    var rows = ents.map(function (e) {
      var pts = e.s.pts;
      return { name: e.it.name, value: (pts[pts.length - 1].v / pts[0].v - 1) * 100 };
    }).sort(function (a, b) { return b.value - a.value; });
    var hi = Math.max(0, rows[0].value), lo = Math.min(0, rows[rows.length - 1].value);
    var unit = (R - L) / (hi - lo || 1), zero = L - lo * unit;
    function bar(x, y, width, color) {
      if (width <= 0) return;
      X.fillStyle = color;
      if (X.roundRect) { X.beginPath(); X.roundRect(x, y, width, 26, 7); X.fill(); }
      else X.fillRect(x, y, width, 26);
    }
    rows.forEach(function (row, i) {
      var y = 428 + i * 156, v = row.value, change = indexChange(v);
      X.textAlign = 'left'; X.fillStyle = T.ink; X.font = font(800, 50);
      X.fillText(row.name, L, y);
      X.textAlign = 'right'; X.fillStyle = change.color; X.font = font(900, 62);
      var progress = X.motion ? X.motion.step(i, rows.length, .66) : 1;
      if (progress > .9) X.fillText(change.label, R, y);
      bar(L, y + 26, R - L, T.rule);
      bar(Math.min(zero, zero + v * unit * progress), y + 26, Math.abs(v * unit) * progress, change.color);
      // 상승과 하락이 섞인 기간에도 지수별 막대의 시작점을 같은 위치에 맞춘다.
      if (lo < 0 && hi > 0) {
        X.fillStyle = T.inkSoft; X.fillRect(zero - 1.5, y + 19, 3, 40);
      }
    });
  }

  function cmpFooter(X, footer, ents, five) {
    var dates = ents.map(function (e) { return e.s.pts[e.s.pts.length - 1]; })
      .sort(function (a, b) { return a.n - b.n; });
    var first = dates[0], last = dates[dates.length - 1];
    var label = five && first.n !== last.n ? dlab(first) + ' ~ ' + dlab(last)
                : "'" + String(last.y).slice(2) + '년 ' + last.m + '월 ' + last.d + '일';
    if (five && !indexBars && first.n !== last.n) {
      var ends = FIVE.map(function (code) {
        var pts = ents.find(function (e) { return e.it.code === code; }).s.pts;
        return pts[pts.length - 1];
      });
      if (ends[0].n === ends[1].n && ends[2].n === ends[3].n && ends[2].n === ends[4].n) {
        label = '한국 ' + dlab(ends[0]) + ' · 미국 ' + dlab(ends[2]);
      }
    }
    X.textAlign = 'left'; X.fillStyle = T.rule; X.fillRect(L, footer - 44, R - L, 2);
    X.font = font(700, 26); X.fillStyle = T.footer; X.fillText(label + ' 기준', L, footer);
    X.textAlign = 'right'; X.fillText('@돈굴돈굴', R, footer); X.textAlign = 'left';
  }

  // 지수마다 고정된 색을 쓴다. 선택 순서나 최종 순위가 바뀌어도 같은 지수를 따라갈 수 있다.
  function indexLineColor(code) {
    var dark = window.CardTheme ? CardTheme.isDark() : T.dark;
    var colors = dark ? ['#ff8475', '#74b4ff', '#57dab2', '#ffcf61', '#bf9cff']
                      : ['#ce4538', '#2665bf', '#0a8563', '#af6900', '#804ab8'];
    return colors[FIVE.indexOf(code)];
  }

  function drawIndexLines(X, ents, series) {
    var rows = ents.map(function (e, i) {
      return { code: e.it.code, name: e.it.name, color: e.color, pts: series[i], end: series[i][series[i].length - 1] };
    }).sort(function (a,b) { return FIVE.indexOf(a.code) - FIVE.indexOf(b.code); });
    function label(s, x, y, size, weight, color, align, max) {
      X.textAlign = align || 'center'; X.fillStyle = color; X.font = font(weight, size);
      X.fillText(s, x, y, max || R - L);
    }
    var slot = (R - L) / rows.length;
    rows.forEach(function (r, i) {
      var x = L + (i + .5) * slot;
      label(r.name, x, 395, 32, 800, r.color, 'center', slot - 9);
      if (!X.motion || X.motion.p > .89) label(indexChange(r.end.v).label, x, 450, 44, 900, T.ink, 'center', slot - 10);
    });

    // 모든 지수에 같은 날짜축과 0% 기준선을 쓴다. 눈금의 실제 폭만큼 왼쪽을 비운다.
    var top = 510, bot = 1088;
    var low = 0, high = 0, start, end;
    rows.forEach(function (r) {
      if (!start || r.pts[0].t < start.t) start = r.pts[0];
      if (!end || r.end.t > end.t) end = r.end;
      r.pts.forEach(function (q) { low = Math.min(low, q.v); high = Math.max(high, q.v); });
    });
    var span = Math.max(high - low, 1), raw = span / 5, scale = Math.pow(10, Math.floor(Math.log10(raw)));
    var step = [1, 2, 2.5, 3, 4, 5, 10].find(function (s) { return s * scale >= raw; }) * scale;
    var lo = low - span * .065, hi = high + span * .065;
    var marks = [], pad = 0;
    X.font = font(700, 26);
    for (var k = Math.ceil(lo / step); k <= Math.floor(hi / step); k++) {
      var value = k * step, text = (k < 0 ? '−' : k > 0 ? '+' : '') + Number(Math.abs(value).toFixed(2)) + '%';
      marks.push({v: value, text: text}); pad = Math.max(pad, X.measureText(text).width);
    }
    var left = L + pad + 20, right = R - 10;
    function px(t) { return left + (right - left) * (t - start.t) / (end.t - start.t || 1); }
    function py(v) { return bot - (bot - top) * (v - lo) / (hi - lo); }
    marks.forEach(function (m) {
      var y = py(m.v);
      X.strokeStyle = m.v ? T.rule : T.tick; X.lineWidth = m.v ? 1.5 : 2;
      X.setLineDash(m.v ? [] : [9, 8]); X.beginPath(); X.moveTo(left, y); X.lineTo(right, y); X.stroke();
      label(m.text, left - 16, y + 9, 26, 700, T.inkSoft, 'right');
    });
    X.setLineDash([]); X.lineCap = 'round'; X.lineJoin = 'round';
    if (X.motion) X.motion.trace(X, left - 10, right - left + 20);
    rows.slice().sort(function (a,b) { return a.end.v - b.end.v; }).forEach(function (r) {
      X.beginPath();
      r.pts.forEach(function (q,i) { if (i) X.lineTo(px(q.t),py(q.v)); else X.moveTo(px(q.t),py(q.v)); });
      X.strokeStyle = r.color; X.lineWidth = r.pts.length > 300 ? 4 : 5; X.stroke();
    });
    rows.forEach(function (r) {
      X.beginPath(); X.arc(px(r.end.t), py(r.end.v), 7, 0, 2 * Math.PI);
      X.fillStyle = r.color; X.fill(); X.lineWidth = 2; X.strokeStyle = T.paper; X.stroke();
    });
    if (X.motion) X.restore();
    label(dlab(start.p), left, bot + 39, 25, 650, T.inkSoft, 'left');
    label(dlab(end.p), right, bot + 39, 25, 650, T.inkSoft, 'right');
  }

  function drawCmp(X, ents, opt) {
    var feed = X.canvas.width * 5 === X.canvas.height * 4, footer = feed ? 1206 : 1224;
    X.save(); X.textAlign = 'left'; X.textBaseline = 'alphabetic';
    theme(!!opt.dark); X.fillStyle = T.paper; X.fillRect(0, 0, CW, CH); grain(X); if (OV) OV.paintBack(X);
    // 머리: 로고 줄 + '주가 비교' / 최근 1년 주가 추이
    var y0 = feed ? 215 : 205, ls = 72, step = ents.length > 3 ? 54 : 60, nx = L;
    var five = isFive() && ents.length === FIVE.length;
    // 제목의 국기는 국가별로 한 번만 표시한다.
    var logos = five ? ['KOSPI', 'SPX'].map(function (code) {
      return ents.find(function (e) { return e.it.code === code; });
    }) : ents;
    logos.forEach(function (e, i) {
      var cx = L + 36 + i * step, cy = y0 - 30;
      X.save(); X.beginPath(); X.arc(cx, cy, 39, 0, 7); X.fillStyle = T.paper; X.fill();
      X.beginPath(); X.arc(cx, cy, 36, 0, 7); X.clip(); X.fillStyle = '#fff'; X.fillRect(cx - 36, cy - 36, ls, ls);
      if (e.logo) X.drawImage(e.logo, cx - 36, cy - 36, ls, ls);
      else { X.fillStyle = e.color; X.fillRect(cx - 36, cy - 36, ls, ls); X.fillStyle = '#fff'; X.font = font(900, 34); X.textAlign = 'center'; X.fillText(e.it.name.charAt(0), cx, cy + 12); X.textAlign = 'left'; }
      X.restore();
    });
    nx = L + 36 + (logos.length - 1) * step + 36 + 22;
    var nameFs = 92; X.font = font(900, nameFs);
    while (nameFs > 52 && X.measureText(opt.name).width > R - nx) { nameFs -= 4; X.font = font(900, nameFs); }
    X.fillStyle = T.ink; X.fillText(opt.name, nx, y0, R - nx);
    var tFs = 56; X.font = font(900, tFs);
    while (tFs > 34 && X.measureText(opt.title).width > R - L) { tFs -= 2; X.font = font(900, tFs); }
    if (five) X.fillStyle = T.inkSoft;
    X.fillText(opt.title, L, y0 + 82, R - L);
    // 막대는 처음과 마지막 종가만 필요하다.
    var S = five && indexBars ? null : ents.map(function (e) { var b = e.s.pts[0].v; return e.s.pts.map(function (p) { return { t: tms(p), v: (p.v / b - 1) * 100, p: p }; }); });
    if (five) {
      if (indexBars) drawIndexBars(X, ents);
      else drawIndexLines(X, ents, S);
      cmpFooter(X, footer, ents, true);
      if (OV) { OV.paintFront(X); if (opt.sel) OV.paintSelection(X); }
      X.restore();
      return S;
    }
    var t0 = Math.min.apply(null, S.map(function (r) { return r[0].t; })), t1 = Math.max.apply(null, S.map(function (r) { return r[r.length - 1].t; }));
    var all = []; S.forEach(function (r) { r.forEach(function (q) { all.push(q.v); }); });
    var mn = Math.min(0, Math.min.apply(null, all)), mx = Math.max(0, Math.max.apply(null, all)), sp0 = Math.max(mx - mn, 1);
    var st0 = Math.pow(10, Math.floor(Math.log10(sp0 / 4)));
    var st = [1, 2, 2.5, 5, 10].map(function (k) { return k * st0; }).filter(function (k) { return sp0 / k <= 5; })[0] || st0 * 10;
    var lo = Math.floor(mn / st) * st, hi = Math.ceil(mx / st) * st;
    if (mn - lo < 0.06 * (hi - lo)) lo -= st;
    if (hi - mx < 0.06 * (hi - lo)) hi += st;
    if (lo < -100) lo = Math.max(lo, Math.min(-100, mn - 0.04 * (hi - mn)));   // 주가는 −100% 밑으로 못 간다
    var g0 = Math.ceil(lo / st - 1e-9) * st;
    var tk = function (v) { var a = Math.abs(v), t = (a >= 1000 ? Math.round(a).toLocaleString('en-US') : (st < 1 ? a.toFixed(1) : String(Math.round(a)))) + '%'; return v > 1e-9 ? '+' + t : v < -1e-9 ? '−' + t : '0%'; };
    var endTx = function (v) { return (v >= 0.05 ? '+' : v <= -0.05 ? '−' : '') + pct(v); };
    // 오른쪽 끝 이름표 폭만큼 그래프를 줄인다
    var LW = 40, lbW = 0;
    ents.forEach(function (e, i) {
      X.font = font(800, 24); var a = X.measureText(e.it.name).width;
      X.font = font(900, 30); var b = X.measureText(endTx(S[i][S[i].length - 1].v)).width;
      lbW = Math.max(lbW, a, b);
    });
    lbW = Math.min(lbW, 220);
    var top = y0 + 170, bot = 1110, pr = R - (16 + LW + 10 + lbW);
    X.font = font(600, 22);
    var tw = 0; for (var g = g0; g <= hi + st * 1e-6; g += st) tw = Math.max(tw, X.measureText(tk(g)).width);
    var pl = L + tw + 14;
    var xA = function (t) { return t1 === t0 ? (pl + pr) / 2 : pl + (pr - pl) * (t - t0) / (t1 - t0); };
    var yA = function (v) { return bot - (v - lo) / (hi - lo) * (bot - top); };
    X.lineWidth = 1.5; X.textAlign = 'right';
    for (g = g0; g <= hi + st * 1e-6; g += st) {
      var gy = yA(g), z = Math.abs(g) < st * 1e-6;
      X.strokeStyle = z ? T.axis : T.grid; X.lineWidth = z ? 2.5 : 1.5; X.setLineDash(z ? [10, 7] : []);
      X.beginPath(); X.moveTo(pl, gy); X.lineTo(pr, gy); X.stroke(); X.setLineDash([]);
      X.fillStyle = z ? T.inkSoft : T.tick; X.font = font(z ? 800 : 600, 22); X.fillText(tk(g), pl - 12, gy + 7);
    }
    X.textAlign = 'left';
    // 선: 많이 오른 종목을 맨 위에
    var order = ents.map(function (e, i) { return i; }).sort(function (a, b) { return S[a][S[a].length - 1].v - S[b][S[b].length - 1].v; });
    var lw = Math.max.apply(null, S.map(function (r) { return r.length; })) > 300 ? 4 : 5;
    if (X.motion) X.motion.trace(X, L, pr - L + 10);
    order.forEach(function (i) {
      var r = S[i]; X.strokeStyle = forDark(ents[i].color); X.lineWidth = lw; X.lineJoin = 'round'; X.lineCap = 'round';
      X.beginPath(); r.forEach(function (q, j) { if (j) X.lineTo(xA(q.t), yA(q.v)); else X.moveTo(xA(q.t), yA(q.v)); }); X.stroke();
    });
    if (X.motion) X.restore();
    // '시작 = 0%' — 0% 선 아래 왼쪽, 선이 지나가지 않을 때만
    X.font = font(800, 22); var zt = '시작 = 0%', zw = X.measureText(zt).width, zx = pl + 10, zy = yA(0) + 32;
    var hit = function (bx, by, bw, bh) { return S.some(function (r) { return r.some(function (q) { var x = xA(q.t), y = yA(q.v); return x > bx - 6 && x < bx + bw + 6 && y > by - 6 && y < by + bh + 6; }); }); };
    if (zy < bot - 4 && !hit(zx, zy - 20, zw, 26)) { X.fillStyle = T.inkSoft; X.fillText(zt, zx, zy); }
    else if (!hit(zx, yA(0) - 34, zw, 26)) { X.fillStyle = T.inkSoft; X.fillText(zt, zx, yA(0) - 12); }
    X.strokeStyle = T.axis; X.lineWidth = 3; X.beginPath(); X.moveTo(pl, bot); X.lineTo(pr, bot); X.stroke();
    // 끝 이름표: 로고 + 이름 + 등락률, 세로로 겹치지 않게 밀기
    var ends = ents.map(function (e, i) { var q = S[i][S[i].length - 1]; return { i: i, x: xA(q.t), y0: yA(q.v), y: yA(q.v), v: q.v }; });
    ends.sort(function (a, b) { return a.y - b.y; });
    var GAP = 72, k;
    for (k = 1; k < ends.length; k++) if (ends[k].y - ends[k - 1].y < GAP) ends[k].y = ends[k - 1].y + GAP;
    var over = ends[ends.length - 1].y - (bot + 10); if (over > 0) ends.forEach(function (e) { e.y -= over; });
    for (k = ends.length - 2; k >= 0; k--) if (ends[k + 1].y - ends[k].y < GAP) ends[k].y = ends[k + 1].y - GAP;
    var lx = pr + 16;
    if (X.motion && X.motion.p < .92) ends = [];
    ends.forEach(function (e) {
      var en = ents[e.i], c = forDark(en.color);
      if (Math.abs(e.y - e.y0) > 6) { X.strokeStyle = c; X.lineWidth = 2; X.beginPath(); X.moveTo(e.x, e.y0); X.lineTo(lx - 4, e.y); X.stroke(); }
      X.fillStyle = c; X.beginPath(); X.arc(e.x, e.y0, 9, 0, 7); X.fill(); X.strokeStyle = T.paper; X.lineWidth = 3; X.stroke();
      var cy = e.y;
      X.save(); X.beginPath(); X.arc(lx + LW / 2, cy - 8, LW / 2, 0, 7); X.clip(); X.fillStyle = '#fff'; X.fillRect(lx, cy - 8 - LW / 2, LW, LW);
      if (en.logo) X.drawImage(en.logo, lx, cy - 8 - LW / 2, LW, LW);
      else { X.fillStyle = en.color; X.fillRect(lx, cy - 8 - LW / 2, LW, LW); X.fillStyle = '#fff'; X.font = font(900, 20); X.textAlign = 'center'; X.fillText(en.it.name.charAt(0), lx + LW / 2, cy - 1); X.textAlign = 'left'; }
      X.restore();
      var tx = lx + LW + 10, fs = 24; X.font = font(800, fs);
      while (fs > 16 && X.measureText(en.it.name).width > R - tx) { fs -= 1; X.font = font(800, fs); }
      X.fillStyle = T.ink; X.fillText(en.it.name, tx, cy - 12);
      X.font = font(900, 30); X.fillStyle = Math.abs(e.v) < 0.05 ? T.inkSoft : e.v > 0 ? T.up : T.down;
      X.fillText(endTx(e.v), tx, cy + 22);
    });
    // 날짜: 처음 · 끝
    var d0 = ymd(new Date(t0).toISOString().slice(0, 10).replace(/-/g, '')), d1 = ymd(new Date(t1).toISOString().slice(0, 10).replace(/-/g, ''));
    X.font = font(600, 22); X.fillStyle = T.inkSoft;
    X.fillText(dlab(d0), pl, bot + 36); X.textAlign = 'right'; X.fillText(dlab(d1), pr, bot + 36); X.textAlign = 'left';
    cmpFooter(X, footer, ents, five);
    if (OV) { OV.paintFront(X); if (opt.sel) OV.paintSelection(X); }
    X.restore();
    return S;
  }

  /* ------------------------------------------------------------ 화면 */
  var cv = $('card'), X = cv.getContext('2d');
  // 이미지 넣기 — 다른 탭과 같은 card-overlay.js (끌어서 위치 · 크기·회전·투명도 · 앞/뒤 · 배경 지우기)
  var OV = window.CardOverlay ? window.CardOverlay.attach({ canvas: cv, width: CW, height: CH, mount: document.querySelector('.cardctl'), redraw: function () { render(); } }) : null;
  function selectedSeries() {
    if (state.view === 'line') return series(state.data, state.span);
    if (!state.data || state.data.coarse) return null;
    var span = SPANS[state.span];
    if (state.span === 'ytd' || span.m || span.y <= 1) {
      return series({d: state.data.d || []}, state.span);
    }
    // 장기 순위는 수집 시점의 일봉으로 계산해 둔다. 이후 붙인 종가로 집계일을 늘리지 않는다.
    var rank = state.data.r, daily = state.data.d || [];
    if (!rank || !rank[state.span] || !daily.length || !chartRows([[rank.end, 1]], !state.item.ix) ||
        rank.end > daily[daily.length - 1][0]) return null;
    var end = ymd(rank.end), year = end.y - span.y;
    var start = new Date(year, end.m - 1, Math.min(end.d, new Date(year, end.m, 0).getDate()));
    var first = toN(start);
    var rr = rank[state.span];
    if (!['up','dn'].every(function (side) {
      return Array.isArray(rr[side]) && rr[side].every(function (point) {
        return Array.isArray(point) && point[0] > first && point[0] <= rank.end &&
          Number.isFinite(point[1]) && (side === 'up' ? point[1] > 0 : point[1] < 0);
      });
    })) return null;
    return { pts: [ymd(first), end], partial: !!rr.all };
  }
  var FIVE = ['KOSPI', 'KOSDAQ', 'SPX', 'IXIC', 'DJI'], indexBars = false;
  function previewFive(setup) {
    if ($('c-dl').disabled) return null;
    var c = document.createElement('canvas'), g = c.getContext('2d');
    setup(g);
    var es = cmpEnts().filter(function (e) { return e.s; });
    cmpColors(es); drawCmp(g, es, cmpOpt(es));
    return c;
  }
  function isFive() {
    return state.cmp.length === 4 && [state.item].concat(state.cmp).every(function (it) {
      return it.ix && FIVE.indexOf(it.code) !== -1;
    });
  }
  function syncIndexChoice() {
    if (!$('five-indices')) return;
    var five = isFive();
    if (!five) indexBars = false;
    $('five-indices').setAttribute('aria-pressed', String(five));
    $('chart-choice').hidden = !five;
    // 비율 변경 시 고해상도 PNG 저장을 흉내 내지 않고 같은 그림을 바로 그린다.
    $('c-dl').renderPreview = five ? previewFive : null;
    $('spans').parentNode.classList.toggle('five-periods', five);
    $('c-color').parentNode.style.display = $('c-auto').style.display = indexBars ? 'none' : '';
    $('card').setAttribute('aria-label', indexBars ? '한·미 5대 지수 수익률 가로 막대 그래프' : '주가 추이 카드 미리보기');
    $('chart-choice').querySelectorAll('button').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.chart === (indexBars ? 'bar' : 'line')));
    });
  }
  function pickFive(bars) {
    setAdd(false); closeSuggest();
    state.cmp = []; state.cmpData = {};
    pick(BY[FIVE[0]]);
    FIVE.slice(1).forEach(function (code) { addCmp(BY[code]); });
    indexBars = bars; render();
  }
  function render() {
    var it = state.item;
    if (!it) return;
    syncIndexChoice();
    chips();
    var pending = state.loading || state.cmp.some(function (x) { return state.cmpData[x.code].loading; });
    if (pending) {
      $('c-dl').disabled = true;
      X.clearRect(0, 0, CW, CH);
      $('c-hint').textContent = '주가 자료를 불러오는 중…';
      return;
    }
    if (!state.nameUser) $('c-name').value = state.cmp.length ? cmpWord() : state.name;
    if (state.cmp.length) { renderCmp(); return; }
    var s = selectedSeries();
    $('c-dl').disabled = !s;
    if (!s) {
      X.setTransform(1, 0, 0, 1, 0, 0); grain(X);
      X.fillStyle = T.inkSoft; X.font = font(700, 34); X.textAlign = 'center';
      X.fillText(state.data ? '이 기간에는 주가가 없어요' : '주가 자료가 아직 없어요', CW / 2, CH / 2); X.textAlign = 'left';
      $('c-hint').textContent = state.data ? '상장한 지 얼마 안 됐거나 거래가 멈춘 종목일 수 있어요. 다른 기간을 골라 보세요.'
                                           : '이 종목은 아직 주가를 모으지 못했어요.';
      if (state.view !== 'line' && SPANS[state.span].y >= 2) {
        $('c-hint').textContent = '장기 순위의 집계 기간을 확인할 수 없어요. 1년 이하 기간을 골라 보세요.';
      }
      return;
    }
    if (!state.titleUser) { state.title = autoTitle(s); $('c-title').value = state.title; }
    var a = s.pts[0], b = s.pts[s.pts.length - 1];
    if (state.view !== 'line') {
      var eps = drawEp(X, s, { view: state.view, span: state.span, data: state.data, n: state.nEp, color: state.color, name: state.name || it.name, title: state.title, logo: state.logo, sel: true });
      $('c-dl').disabled = !eps.length;
      $('c-hint').textContent = (s.partial ? '자료 시작일' : dlab(a)) + ' ~ ' + dlab(b) +
        ' · 하루 등락률(그날 종가 ÷ 직전 거래일 종가) 큰 순서 ' + eps.length + '일';
      return;
    }
    draw(X, s, { kr: it.coin ? 'coin' : it.ix ? 'ix' : it.kr, color: state.color, name: state.name || it.name, title: state.title, logo: state.logo, ytd: state.span === 'ytd', sel: true });
    $('c-hint').textContent = dlab(a) + ' ~ ' + dlab(b) + ' · ' + s.pts.length + '개 점' +
      (s.coarse ? ' · 이 종목은 아직 일별 주가가 없어 월말 종가로 그렸어요' : '') +
      (s.listed ? ' · 기간 중간에 상장해 상장일부터 그렸어요' : '');
  }
  // 비교: 고른 종목(state.item) + 더한 종목들. 자료·로고는 한 번 받아 둔다
  function cmpEnts() {
    var es = [state.item].concat(state.cmp).map(function (it) {
      var c = state.cmpData[it.code] || {};
      return { it: it, data: it === state.item ? state.data : c.data, logo: it === state.item ? state.logo : c.logo };
    });
    es.forEach(function (e) { e.s = series(e.data, state.span); });
    return es;
  }
  function cmpWord() { if (isFive()) return '한·미 5대 지수'; var all = [state.item].concat(state.cmp); return all.every(function (it) { return it.coin; }) ? '코인 비교' : all.every(function (it) { return it.ix && !it.coin; }) ? '지수 비교' : '주가 비교'; }
  function cmpOpt(es) {
    var partial = isFive() && es.length < FIVE.length;
    return { name: state.nameUser ? state.name : partial ? '지수 비교' : cmpWord(), title: state.title, ents: es };
  }
  function renderCmp() {
    var es = cmpEnts(), ok = es.filter(function (e) { return e.s; }), miss = es.filter(function (e) { return !e.s; });
    $('c-dl').disabled = ok.length < 2;
    if (indexBars && (miss.length || ok.some(function (e) { return e.s.listed; }))) {
      $('c-dl').disabled = true;
      X.clearRect(0, 0, CW, CH); grain(X);
      X.save(); X.fillStyle = T.inkSoft; X.font = font(700, 34); X.textAlign = 'center';
      X.fillText('5개 지수의 기간 자료가 모두 필요해요', CW / 2, CH / 2); X.restore();
      var missing = es.filter(function (e) { return !e.s || e.s.listed; });
      $('c-hint').textContent = missing.map(function (e) { return e.it.name; }).join(', ') + ' 자료 부족 · 다른 기간을 고르거나 다시 불러오세요.';
      return;
    }
    if (ok.length < 2) {
      X.setTransform(1, 0, 0, 1, 0, 0); grain(X);
      X.fillStyle = T.inkSoft; X.font = font(700, 34); X.textAlign = 'center';
      X.fillText('비교할 주가가 두 종목 이상 있어야 해요', CW / 2, CH / 2); X.textAlign = 'left';
      $('c-hint').textContent = (miss.length ? miss.map(function (e) { return e.it.name; }).join(', ') + ' · 이 기간 주가가 없어요. ' : '') + '다른 기간을 고르거나 종목을 더해 보세요.';
      return;
    }
    cmpColors(ok);
    if (!state.titleUser) {
      var sp = SPANS[state.span];
      var period = sp.label || '최근 ' + (sp.m ? sp.m + '개월' : sp.y + '년');
      state.title = isFive() && ok.length === FIVE.length ? period + (indexBars ? ' 수익률' : ' 수익률 추이') : autoTitle(ok[0].s);
      $('c-title').value = state.title;
    }
    var o = cmpOpt(ok); o.sel = true;
    drawCmp(X, ok, o);
    if (indexBars) {
      $('c-hint').textContent = '배당·환율 제외 · 각 지수의 시작 종가 대비 수익률 순' +
        ok.map(function (e) { var pts = e.s.pts; return ' · ' + e.it.name + ' ' + dlab(pts[0]) + ' ~ ' + dlab(pts[pts.length - 1]); }).join('');
      return;
    }
    $('c-hint').textContent = '여러 종목 비교 · 각 종목의 기간 시작일 종가를 0%로 놓은 등락률' +
      (miss.length ? ' · ' + miss.map(function (e) { return e.it.name; }).join(', ') + '은(는) 이 기간 주가가 없어 뺐어요' : '') +
      (ok.some(function (e) { return e.s.listed; }) ? ' · ' + ok.filter(function (e) { return e.s.listed; }).map(function (e) { return e.it.name; }).join(', ') + '은(는) 기간 중 상장해 상장일부터' : '') +
      (ok.some(function (e) { return e.s.coarse; }) ? ' · 일부 종목은 월말 종가' : '');
  }
  function chips() {
    var box = $('cmp-chips'); if (!box) return;
    if (!state.cmp.length) { box.innerHTML = ''; return; }
    var es = [state.item].concat(state.cmp);
    var ok = cmpEnts().filter(function (e) { return e.s; }); cmpColors(ok);
    var col = {}; ok.forEach(function (e) {
      var pts = e.s.pts, change = indexChange((pts[pts.length - 1].v / pts[0].v - 1) * 100);
      col[e.it.code] = indexBars ? change.color : e.color;
    });
    box.innerHTML = es.map(function (it, i) {
      return '<span class="cmp-chip"><i style="background:' + (col[it.code] || '#999') + '"></i>' + esc(it.name) + '<button data-i="' + i + '" aria-label="' + esc(it.name) + ' 빼기">×</button></span>';
    }).join('') + (es.length < 5 ? '' : '<small style="padding:0;flex-basis:auto">최대 5개</small>');
  }
  function addCmp(it) {
    if (!it || !state.item) return;
    if (it.code === state.item.code || state.cmp.some(function (x) { return x.code === it.code; })) { $('qmsg').textContent = it.name + '은(는) 이미 비교에 있어요.'; return; }
    if (state.cmp.length >= 4) { $('qmsg').textContent = '비교는 5개까지 할 수 있어요.'; return; }
    state.cmp.push(it); state.titleUser = false;
    var c = state.cmpData[it.code] = {loading:true};
    $('qmsg').textContent = it.name + ' 불러오는 중…';
    render();
    loadCard(it).then(function (pair) {
      if (state.cmpData[it.code] !== c || state.cmp.indexOf(it) < 0) return;
      c.data = pair[0]; c.logo = pair[1]; c.loading = false;
      $('qmsg').textContent = (state.cmp.length + 1) + '개 종목 비교 · ＋ 비교로 더하고 ×로 빼요';
      render();
    });
  }
  function dropCmp(i) {
    if (i === 0) {                                      // 첫 종목을 빼면 다음 종목이 첫 자리로
      var nx = state.cmp.shift(), c = state.cmpData[nx.code] || {};
      if (c.loading) { pick(nx); return; }
      requestId++; state.loading = false;
      state.item = nx; state.data = c.data; state.logo = c.logo; state.name = nx.name; $('c-name').value = nx.name; $('q').value = '';
      if (!state.colorUser) { state.color = (nx.ix && !nx.coin ? null : logoColor(nx.logo)) || '#2B59C3'; $('c-color').value = state.color; }
    } else state.cmp.splice(i - 1, 1);
    state.titleUser = false; render();
  }
  if ($('cmp-chips')) $('cmp-chips').addEventListener('click', function (e) { var b = e.target.closest('button[data-i]'); if (b) dropCmp(+b.dataset.i); });
  var requestId = 0;
  function loadCard(it) {
    return Promise.all([load(it), new Promise(function (resolve) { logoImg(it, resolve); })]);
  }
  function pick(it) {
    if (!it) return;
    if ($('chart-choice') && !$('chart-choice').hidden) state.cmp = [];
    var id = ++requestId;
    state.cmp = state.cmp.filter(function (x) { return x.code !== it.code; });
    state.loading = true;
    $('qmsg').textContent = it.name + ' 불러오는 중…';
    state.item = it; state.data = null; state.logo = null; state.titleUser = false; state.nameUser = false;
    state.name = it.name; $('c-name').value = it.name; $('q').value = '';
    if (!state.colorUser) state.color = '#2B59C3';
    render();
    loadCard(it).then(function (pair) {
      if (requestId !== id) return;
      state.data = pair[0]; state.logo = pair[1]; state.loading = false;
      if (!state.colorUser) { state.color = (it.ix && !it.coin ? null : logoColor(state.logo)) || '#2B59C3'; $('c-color').value = state.color; }   // 국기 색은 선 색으로 안 쓴다
      $('qmsg').textContent = it.name + ' · ' + (it.coin ? it.code + ' · 코인 (원화 · 달러 시세 × 그날 환율)' : it.ix ? '시장 지수' : it.kr ? it.code + ' · 국내' : it.code + ' · 해외');
      render();
    });
  }
  function find(q) {
    q = (q || '').trim(); if (!q) return null;
    var lq = q.toLowerCase();
    var hit = LIST.filter(function (x) { return x.name === q || x.code.toLowerCase() === lq; })[0];
    if (hit) return hit;
    var m = /\(([^)]+)\)\s*$/.exec(q);
    if (m && BY[m[1].toUpperCase()]) return BY[m[1].toUpperCase()];
    return LIST.filter(function (x) { return x.name.toLowerCase().indexOf(lq) === 0; })[0] ||
           LIST.filter(function (x) { return x.name.toLowerCase().indexOf(lq) >= 0; })[0] || null;
  }

  /* ------------------------------------------------------------ 검색 (실적 탭과 같은 드롭다운) */
  var MKT = 'all', sugItems = [], sugActive = -1, qIn = $('q'), sugBox = $('suggest');
  var MKT_NAME = { all: '전체', kr: '국내', us: '해외', ix: '지수', coin: '코인' };
  var CC_NAME = { KR: '한국', US: '미국', JP: '일본', HK: '홍콩', CN: '중국' };
  function inMkt(x) {
    return MKT === 'all' || (MKT === 'coin' ? x.coin : MKT === 'ix' ? (x.ix && !x.coin) : MKT === 'kr' ? (x.kr && !x.ix) : (!x.kr && !x.ix));
  }
  function search(q) {
    q = (q || '').trim().toLowerCase();
    if (state.item && q === state.item.name.toLowerCase()) q = '';     // 지금 고른 종목 이름이면 전체 보기
    var pool = LIST.filter(inMkt);
    if (!q) return { q: '', items: pool, total: pool.length };
    var a = [], b = [], c = [], matches = window.DGSearch?.query(q);
    pool.forEach(function (x) {
      var n = x.name.toLowerCase(), k = x.code.toLowerCase();
      if (n === q || k === q) a.push(x);
      else if (n.indexOf(q) === 0 || k.indexOf(q) === 0) b.push(x);
      else if (n.indexOf(q) >= 0 || k.indexOf(q) >= 0 || (matches && matches(x.name+' '+k))) c.push(x);
    });
    return { q: q, items: a.concat(b, c), total: pool.length };
  }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (m) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]; }); }
  function closeSuggest() { sugBox.style.display = 'none'; sugActive = -1; }
  function openSuggest() {
    var r = search(qIn.value);
    sugItems = r.items.slice(0, 300);
    var html = '<div class="head">' + (r.q ? r.items.length.toLocaleString() + '개 일치'
      : (MKT === 'ix' ? '지수 ' + r.total + '개' : MKT === 'coin' ? '코인 ' + r.total + '개' : MKT_NAME[MKT] + ' ' + r.total.toLocaleString() + '종목') + ' · 이름이나 코드를 입력해보세요') + '</div>';
    html += sugItems.length ? sugItems.map(function (x, i) {
      return '<li role="option" data-i="' + i + '"><span>' + esc(x.name) + '</span><span class="code">' +
        (x.coin ? esc(x.code) + ' · 코인' : x.ix ? (CC_NAME[x.cc] || '') + ' 지수' : esc(x.code) + (MKT === 'all' ? ' · ' + (x.kr ? '국내' : '해외') : '')) + '</span></li>';
    }).join('') : '<li class="empty">일치하는 종목이 없습니다</li>';
    sugBox.innerHTML = html; sugBox.style.display = 'block'; sugBox.scrollTop = 0; sugActive = -1;
  }
  var ADD = false;                                       // '＋ 비교'를 누른 뒤 고르면 비교에 더한다
  function setAdd(on) { ADD = on; var b = $('cmp-add'); if (b) b.setAttribute('aria-pressed', String(on)); qIn.placeholder = on ? '비교할 종목을 고르세요' : '종목명 또는 코드·티커 (눌러서 전체 보기)'; }
  function choose(it) {
    if (!it) return; closeSuggest(); qIn.blur();
    if (ADD) { setAdd(false); qIn.value = state.item ? state.item.name : ''; addCmp(it); return; }
    pick(it);
  }
  if ($('cmp-add')) $('cmp-add').addEventListener('click', function () { setAdd(!ADD); if (ADD) { qIn.value = ''; qIn.focus(); openSuggest(); } else qIn.value = state.item ? state.item.name : ''; });
  qIn.addEventListener('focus', openSuggest);
  qIn.addEventListener('input', openSuggest);
  sugBox.addEventListener('mousedown', function (e) {
    var li = e.target.closest('li[data-i]'); if (!li) return;
    e.preventDefault(); choose(sugItems[+li.dataset.i]);
  });
  qIn.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); $('go').click(); return; }
    if (sugBox.style.display !== 'block') return;
    var lis = sugBox.querySelectorAll('li[data-i]');
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault(); if (!lis.length) return;
      sugActive += e.key === 'ArrowDown' ? 1 : -1;
      if (sugActive < 0) sugActive = lis.length - 1; if (sugActive >= lis.length) sugActive = 0;
      for (var i = 0; i < lis.length; i++) lis[i].setAttribute('aria-selected', String(i === sugActive));
      lis[sugActive].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Escape') closeSuggest();
  });
  document.addEventListener('click', function (e) { if (!e.target.closest('.search-wrap') && !e.target.closest('#mkts')) closeSuggest(); });
  $('go').addEventListener('click', function () {
    var it = sugBox.style.display === 'block' && sugActive >= 0 ? sugItems[sugActive] : null;
    if (!it) { var r = search(qIn.value); it = r.q ? r.items[0] : find(qIn.value); }
    if (it) choose(it); else $('qmsg').textContent = '찾는 종목이 없어요. 이름이나 종목코드·티커로 찾아 보세요.';
  });
  Array.prototype.forEach.call(document.querySelectorAll('#mkts .preset'), function (b) {
    b.addEventListener('click', function () {
      MKT = b.dataset.m;
      Array.prototype.forEach.call(document.querySelectorAll('#mkts .preset'), function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      qIn.value = ''; qIn.focus(); openSuggest();
    });
  });
  Array.prototype.forEach.call(document.querySelectorAll('#spans .preset'), function (b) {
    b.addEventListener('click', function () {
      state.span = b.dataset.s; state.titleUser = false;
      Array.prototype.forEach.call(document.querySelectorAll('#spans .preset'), function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      render();
    });
  });
  Array.prototype.forEach.call(document.querySelectorAll('#views .preset'), function (b) {
    b.addEventListener('click', function () {
      state.view = b.dataset.v; state.titleUser = false;
      Array.prototype.forEach.call(document.querySelectorAll('#views .preset'), function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      render();
    });
  });
  $('c-name').addEventListener('input', function () { state.name = this.value; state.nameUser = true; render(); });
  $('c-title').addEventListener('input', function () { state.title = this.value; state.titleUser = true; render(); });
  if ($('c-n')) $('c-n').addEventListener('change', function () { state.nEp = +this.value; render(); });
  $('c-color').addEventListener('input', function () { state.color = this.value; state.colorUser = true; render(); });
  $('c-auto').addEventListener('click', function () { state.colorUser = false; state.color = (state.item && state.item.ix && !state.item.coin ? null : logoColor(state.logo)) || '#2B59C3'; $('c-color').value = state.color; render(); });
  window.cardMotionSource = function () {
    var cmp = state.cmp.length > 0, es = cmp ? cmpEnts().filter(function (e) { return e.s; }) : null;
    var s = selectedSeries();
    if (cmp ? es.length < 2 : !s) return null;
    if (cmp) cmpColors(es);
    var opt = cmp ? cmpOpt(es) : {
      kr: state.item.coin ? 'coin' : state.item.ix ? 'ix' : state.item.kr, view: state.view, span: state.span,
      data: state.data, n: state.nEp, color: state.color, name: state.name || state.item.name,
      title: state.title, logo: state.logo, ytd: state.span === 'ytd'
    };
    return { name: (cmp ? es.map(function (e) { return e.it.name; }).join('_') : opt.name) + '_' + state.span,
      animate: true, draw: function (g, p) {
        if (cmp) drawCmp(g, es, opt);
        else if (opt.view !== 'line') drawEp(g, s, opt);
        else draw(g, s, Object.assign({}, opt, { prog: Math.min(1, p / .88), endA: CardVideo.easeOut(CardVideo.prog(p, .88, .12)) }));
      }
    };
  };

  $('c-dl').addEventListener('click', function () {
    var cmpOn = state.cmp.length > 0, es = cmpOn ? cmpEnts().filter(function (e) { return e.s; }) : null;
    var s = selectedSeries(); if (cmpOn ? es.length < 2 : !s) return;
    var big = document.createElement('canvas'); big.width = CW * 3; big.height = CH * 3;
    var g = big.getContext('2d'); g.scale(3, 3);
    if (cmpOn) { cmpColors(es); drawCmp(g, es, cmpOpt(es)); }
    else if (state.view !== 'line') drawEp(g, s, { view: state.view, span: state.span, data: state.data, n: state.nEp, color: state.color, name: state.name || state.item.name, title: state.title, logo: state.logo });
    else draw(g, s, { kr: state.item.coin ? 'coin' : state.item.ix ? 'ix' : state.item.kr, color: state.color, name: state.name || state.item.name, title: state.title, logo: state.logo, ytd: state.span === 'ytd' });
    var fileName = indexBars ? '한미5대지수_수익률_' + state.span + '.png' : cmpOn ? es.map(function (e) { return e.it.name; }).join('_') + '_주가비교_' + state.span + '.png' : (state.name || state.item.name) + '_' + ({ line: '주가추이', dd: '하락폭순위', up: '상승폭순위' })[state.view] + '_' + state.span + '.png';
    big.toBlob(function (blob) {
      if (!blob) { alert('그림을 만들지 못했습니다. 새로고침 후 다시 눌러 주세요.'); return; }
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob);
      a.download = fileName;
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 10000);
    }, 'image/png');
  });
  $('btn-mode').addEventListener('click', function () {
    var r = document.documentElement; r.setAttribute('data-mode', r.getAttribute('data-mode') === 'dark' ? 'light' : 'dark'); render();
  });

  // 영상 내려받기 (2026-11): 주가 선이 왼쪽에서 오른쪽으로 그려진다 — 비율 4개 · 그리는 시간은 사용자가
  if (window.CardVideo && !window.__MOVES) {
    var VS = null, VK = '';
    var vser = function () { var k = (state.item && state.item.code) + '|' + state.span + '|' + (state.data ? 1 : 0); if (k !== VK) { VK = k; VS = series(state.data, state.span); } return VS; };
    window.CardVideo.mount({
      mount: $('c-dl').parentNode, display: cv,
      controls: [{ id: 'dur', label: '그리는 시간', min: 2, max: 20, step: 0.5, value: 6 }, { id: 'hold', label: '끝 정지', min: 0.5, max: 5, step: 0.5, value: 2 }],
      note: '제목·눈금이 먼저 나오고, 선이 첫날부터 마지막 날까지 그려진 뒤 끝값이 나타납니다. 그리는 시간이 짧을수록 빨라요',
      ready: function () { return state.cmp.length ? '영상은 한 종목일 때만 만들 수 있어요' : state.view !== 'line' ? '영상은 주가 추이 그래프에서만 만들 수 있어요' : !state.item || !vser() ? '먼저 종목을 고르세요' : ''; },
      duration: function (v) { return 0.6 + v.dur + 0.6 + v.hold; },
      draw: function (g, t, v) {
        var s = vser(), CVd = window.CardVideo;
        draw(g, s, { kr: state.item.coin ? 'coin' : state.item.ix ? 'ix' : state.item.kr, color: state.color, name: state.name || state.item.name, title: state.title, logo: state.logo, ytd: state.span === 'ytd',
          prog: CVd.prog(t, 0.6, v.dur), endA: CVd.easeOut(CVd.prog(t, 0.6 + v.dur, 0.6)) });
      },
      name: function () { return (state.name || (state.item && state.item.name) || '주가') + '_주가추이_' + state.span; }
    });
  }

  // 종목 목록: 국내는 data/index.json(실적 회사) + data/returns.json(ETF 포함), 해외는 returns.json 의 미국 종목
  Promise.all([
    fetch('./data/returns.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).catch(function () { return {}; }),
    fetch('./data/index.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).catch(function () { return {}; }),
    fetch('./data/anchor.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).catch(function () { return {}; }),
    fetch('./data/chart/us_list.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).catch(function () { return {}; })
  ]).then(function (res) {
    var ret = (res[0] && res[0].items) || {}, idx = ((res[1] && res[1].companies) || []), KO = window.US_KO || {};
    var seen = {};
    function add(code, name, kr) {
      if (!code || seen[code]) return;
      seen[code] = 1;
      var it = { code: code, name: name || code, kr: kr };
      LIST.push(it); BY[code.toUpperCase()] = it;
    }
    INDICES.forEach(function (x) { add(x[0], x[1], false); LIST[LIST.length - 1].ix = true; LIST[LIST.length - 1].cc = x[2]; });   // 지수 먼저
    COINS.forEach(function (x) { add(x[0], x[1], false); var it = LIST[LIST.length - 1]; it.ix = true; it.coin = true; });   // 그다음 코인
    Object.keys(KO).forEach(function (t) { if (ret[t]) add(t, KO[t], false); });            // 한글 이름 있는 해외 먼저
    idx.forEach(function (c) { add(c.code, c.name, true); });
    Object.keys(ret).forEach(function (c) { var v = ret[c]; add(c, v.market === 'US' ? (KO[c] || v.name) : v.name, v.market !== 'US'); });
    var ul = (res[3] && res[3].items) || {};   // 미국 일별 주가 파일이 있는 종목 전부 (실적 목록·새 상장사 — 앤트로픽 등)
    Object.keys(ul).forEach(function (c) { add(c, KO[c] || ul[c], false); });
    var kr = res[2] && res[2].kr;
    // 국내는 주가를 모으는 종목(anchor.json)만 남긴다 — 실적만 있고 주가가 없는 종목은 고를 수 없게
    if (kr && kr.items) {
      var yg = {}; (kr.young || []).forEach(function (c) { yg[c] = 1; });   // 상장 1년 안 된 회사도 (엘리스 등)
      LIST = LIST.filter(function (x) { return !x.kr || kr.items[x.code] || yg[x.code]; });
      BY = {}; LIST.forEach(function (x) { BY[x.code.toUpperCase()] = x; });
    }
    $('src-pill').textContent = '국내 ' + ((kr && kr.asof) || '') + ' 종가 기준';
    var q = new URLSearchParams(location.search), c0 = (q.get('code') || '005930').toUpperCase();
    if (q.get('span') && SPANS[q.get('span')]) {
      state.span = q.get('span');
      Array.prototype.forEach.call(document.querySelectorAll('#spans .preset'), function (x) { x.setAttribute('aria-pressed', x.dataset.s === state.span ? 'true' : 'false'); });
    }
    if (+q.get('n') >= 3 && +q.get('n') <= 10 && $('c-n')) { state.nEp = +q.get('n'); $('c-n').value = String(state.nEp); }
    if (/^(dd|up)$/.test(q.get('view') || '')) { var vb = document.querySelector('#views .preset[data-v="' + q.get('view') + '"]'); if (vb) vb.click(); }
    if ($('five-indices')) {
      $('five-indices').disabled = false;
      $('five-indices').addEventListener('click', function () { pickFive(false); });
      $('chart-choice').addEventListener('click', function (event) {
        var b = event.target.closest('button[data-chart]');
        if (!b || b.getAttribute('aria-pressed') === 'true') return;
        indexBars = b.dataset.chart === 'bar'; state.titleUser = false; render();
      });
    }
    if ($('five-indices') && q.get('indices') === '5') {
      pickFive(q.get('chart') === 'bar');
    } else if (q.get('code') && !BY[c0]) {
      $('qmsg').textContent = '선택한 종목을 목록에서 찾을 수 없습니다.';
      $('c-dl').disabled = true;
    } else {
      pick(BY[c0] || BY['005930'] || LIST[0]);
      (q.get('cmp') || '').split(',').forEach(function (c) { if (c && BY[c.toUpperCase()]) addCmp(BY[c.toUpperCase()]); });
    }
    Array.prototype.forEach.call(document.querySelectorAll('#ixs [data-c]'), function (b) {
      b.addEventListener('click', function () { var it = BY[b.dataset.c]; if (it) pick(it); });
    });
  });

  window.__pc = { go: function (c) { var it = BY[String(c).toUpperCase()]; if (it) pick(it); return !!it; }, series: series, draw: draw, episodes: episodes, load: load, list: function () { return LIST; }, state: state };
})();
