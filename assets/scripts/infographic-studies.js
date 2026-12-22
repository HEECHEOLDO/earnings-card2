// 검증 기간을 고정한 역사 비교·가상 실험. 오늘의 시세로 해석하지 않는다.
(function () {
  'use strict';
  const ids = [
    'goalmonth',
    'goalstart',
    'goalreach',
    'goalstep',
    'fxflip',
    'fxsplit',
    'fxrecover',
    'fxloss',
    'leaderagain',
    'laggardchip',
    'chipweights',
    'goldbond',
    'chipmatch',
    'nvdashare',
    'portdrift',
    'assetpair',
    'appledps',
    'applecash',
    'cashdist',
    'samsungwon',
    'retireorder',
    'retirepay',
    'retirecost',
    'retirecash',
  ];
  const groups = ['목돈 마련', '환율과 투자', '업종과 방어 자산', 'ETF와 자산 배분', '기업과 분배금', '은퇴 시뮬레이션'];
  const titles = [
    '🎯 10년 적립해 1억 / 매달 얼마가 필요했을까?',
    '⏳ 똑같은 목표 1억 / 시작을 5년 늦췄다면?',
    '🌱 매달 50만 원씩 / 언제 1억을 처음 넘었을까?',
    '🗓️ 같은 원금 6천만 원 / 매년 납입액을 5%씩 늘렸다면?',
    '💱 미국 주식과 환율 / 원화로 바꾸면 손익이 뒤집힐까?',
    '💵 1년 치 달러 환전 / 한 번에 할까, 매달 나눠 할까?',
    '📉 미국 주식 회복기 / 원화와 달러 중 어느 쪽이 빨랐나?',
    '💸 2022년 미국 주식 / 환율이 손실을 얼마나 줄였나?',
    '🏆 1위 업종의 성적표 / 다음 해에도 1위를 지켰을까?',
    '🔄 꼴찌 업종의 반등 / 3년 안에 1~2위로 올라섰을까?',
    '🔬 반도체 8사 비중 / 두 ETF가 담은 비율은 얼마나 다를까?',
    '🛡️ 미국 주식이 내린 달 / 금과 장기채는 어땠을까?',
    '🧩 같은 반도체 8종 / 투자 비중은 얼마나 겹칠까?',
    '엔비디아에 얼마? / 100만 원을 나눠 담았을 때의 금액',
    '⚖️ 주식 60, 채권 40 / 10년 동안 사고팔지 않았다면?',
    '📈 주식·채권·금 / 어떤 자산이 함께 움직였을까?',
    '애플의 이익과 배당 / 순이익이 줄어도 배당은 늘었다',
    '애플의 현금흐름 / 투자하고 배당한 뒤 얼마가 남았나?',
    '💰 분배금의 쓰임새 / 현금으로 모을까, 다시 살까?',
    '삼성전자 수익성 / 100원 팔아 얼마를 남겼을까?',
    '🏖️ 은퇴 자금 3억 원 / 같은 수익률도 순서가 바뀐다면?',
    '🧾 매달 꺼내 쓰는 돈 / 월 인출액에 따라 얼마나 남았을까?',
    '🛒 월 150만 원 생활비 / 매년 오른다면 20년 뒤엔 얼마일까?',
    '🏦 생활비 2년 치 / 현금을 먼저 쓰면 결과가 달라질까?',
  ];

  const brand = { 50: 'NVDA', 53: 'AAPL', 54: 'AAPL', 56: '005930' };
  window.HistoryCards = {
    install({ cards, menu, read, img, titlesById }) {
      groups.forEach((g, j) => menu.push([g, ids.slice(4 * j, 4 * j + 4)]));
      ids.forEach((id, j) => {
        const i = j + 37,
          title = titles[j],
          icon = brand[i] ? '📊' : title.split(' ')[0],
          name = title.split(' / ')[0].replace(icon, '').trim();
        titlesById[id] = () => title;
        cards.push({
          id,
          name,
          icon,
          async build() {
            const study = (await read('./data/infographic-studies.json'))[i];
            if (study?.id !== i || !study.rows.length) throw Error('기간별 검증 자료 없음');
            const logos = {},
              keys = i === 47 ? study.rows.map((r) => r[0]) : brand[i] ? [brand[i]] : [];
            await Promise.all(
              keys.map(async (k) => {
                logos[k] = await img('./logo/' + (k === '005930' ? 'kr' : 'us') + '/' + k + '.png');
              }),
            );
            const date = [47, 49, 50].includes(i)
              ? "'26년 12월 18일"
              : i === 53 || i === 54
                ? "'25년 9월 27일"
                : i === 56
                  ? "'26년 3분기"
                  : i === 59
                    ? "'26년 12월 22일"
                    : i === 44
                      ? "'22년 말"
                      : i === 43
                        ? "'24년 말"
                        : i === 57
                          ? "'13~'25년 수익률"
                          : "'25년 12월 말";

            return {
              fn: 'study',
              o: { study, logos, h1: title },
              src: date + ' 기준',
              info: [study.type, study.period, study.source, study.formula, study.notes].join(' · '),
            };
          },
        });
      });
    },
  };
  window.__vc.study = drawStudy;
  function drawStudy(X, { study, logos, h1, src }) {
    const i = study.id;
    const W = '#101216',
      G = '#6B7078',
      H = '#E6E4DD',
      green = '#2E9E6B',
      red = '#D6362C',
      blue = '#2B6CD9',
      gold = '#E08A00',
      purple = '#7B4FD0',
      teal = '#0E9AA7',
      pink = '#CF5360',
      soft = '#3A3E46',
      gray = '#C9C6BC';
    const cols = [blue, green, gold, purple, teal, red, '#BA578C', '#697C8F'];
    const L = 100,
      R = 980,
      C = 540,
      B = 1140;
    function font(size, w) {
      X.font = w + ' ' + size + "px 'Noto Sans KR', sans-serif";
    }
    function t(x, y, v, z = 33, c = W, align = 'left', mx = 880, w = 800) {
      X.fillStyle = c;
      X.textAlign = align;
      X.textBaseline = 'middle';
      font(z, w);
      while (X.measureText(v).width > mx && z > 17) font(--z, w);
      X.fillText(v, x, y);
    }
    const rt = (x, y, v, z = 33, c = W, mx = 350, w = 900) => t(x, y, v, z, c, 'right', mx, w),
      ct = (x, y, v, z = 33, c = W, mx = 320, w = 800) => t(x, y, v, z, c, 'center', mx, w);
    function rect(x, y, w, h, c, r = 5, alpha = 1) {
      if (!(w > 0 && h > 0)) return;
      X.save();
      X.fillStyle = c;
      X.globalAlpha = alpha;
      X.beginPath();
      X.roundRect(x, y, w, h, Math.min(w / 2, h / 2, r));
      X.fill();
      X.restore();
    }
    function dot(x, y, r, c) {
      X.fillStyle = c;
      X.beginPath();
      X.arc(x, y, r, 0, 7);
      X.fill();
    }
    function logo(k, x, y, d) {
      const im = logos[k];
      if (!im) return;
      X.save();
      X.beginPath();
      X.arc(x, y, d / 2, 0, 7);
      X.clip();
      X.fillStyle = '#fff';
      X.fillRect(x - d / 2, y - d / 2, d, d);
      X.drawImage(im, x - d / 2, y - d / 2, d, d);
      X.restore();
    }
    function line(x, y, x2, y2, col = H, w = 1.5) {
      X.strokeStyle = col;
      X.lineWidth = w;
      X.beginPath();
      X.moveTo(x, y);
      X.lineTo(x2, y2);
      X.stroke();
    }
    const sep = (y) => line(L, y, R, y),
      unit = (v, l = '') => {
        t(L, 362, l, 27, G, 'left', 600, 700);
        rt(R - 2, 362, v, 27, G, 480, 700);
      };
    const yn = (x) => (Number.parseFloat(x) > 0 ? red : Number.parseFloat(x) < 0 ? blue : G);
    const split = (a, n) => Array.from({ length: a.length / n }, (_, j) => a.slice(n * j, n * (j + 1)));
    const pos = (n, N, a, b) => a + ((b - a) * n) / (N - 1);
    function key(x, y, col, v, mx = 245) {
      rect(x, y - 13, 26, 26, col, 5);
      t(x + 39, y, v, 29, soft, 'left', mx, 800);
    }

    const { rows: a, key: h } = study,
      last = a.at(-1),
      num = (x, d = 0) => x.toLocaleString('ko-KR', { minimumFractionDigits: d, maximumFractionDigits: d }),
      sign = (x, d = 1) => (x > 0 ? '+' : '') + num(x, d),
      pct = (x, d = 1) => num(x, d) + '%',
      short = (y) => '’' + String(y).slice(-2),
      eok = (x) => num(x / 1e8, 2) + '억 원',
      man = (x) => num(x / 1e4) + '만 원';
    const headLogo = brand[i];
    window.__vc.grainOnly(X);
    X.fillStyle = W;
    X.save();
    window.__vcTitle(X, h1, logos[headLogo]);
    X.restore();
    const label = (x, y, v, w = 300) => t(x, y, v, 29, G, 'left', w, 700),
      note = (v, y = 1121) => t(L, y, v, 29, G, 'left', 880, 700);
    function summary(left, right, c = green) {
      sep(1053);
      t(L, 1111, left, 34, W, 'left', 486);
      rt(R, 1109, right, 43, c, 376);
    }
    function plot(vals, c, x0, x1, top, bot, min, max, lw = 7, points = false, highlight = -1) {
      const xx = (j) => pos(j, vals.length, x0, x1),
        yy = (z) => bot - ((z - min) / (max - min)) * (bot - top);
      if (vals.some((z) => z > max || z < min || !Number.isFinite(z)))
        throw Error([i, min, max, Math.min(...vals), Math.max(...vals)]);
      X.save();
      X.lineJoin = 'round';
      X.lineCap = 'round';
      X.strokeStyle = c;
      X.lineWidth = lw;
      X.beginPath();
      vals.forEach((z, j) => (j ? X.lineTo(xx(j), yy(z)) : X.moveTo(xx(j), yy(z))));
      X.stroke();
      X.restore();
      vals.forEach((z, j) => {
        if (points || j === vals.length - 1 || j === highlight)
          dot(xx(j), yy(z), j === highlight ? 12 : points ? 8 : lw + 2, c);
      });
    }
    function axes(x0, x1, top, bot, min, max, ticks, bottom, format = (v) => v, ref = null) {
      ticks.forEach((z) => {
        let y = bot - ((z - min) / (max - min)) * (bot - top);
        rt(x0 - 25, y, String(format(z)), 27, G, x0 - 120, 700);
        line(x0, y, x1, y, z === ref ? G : H, z === ref ? 2.4 : 1.8);
      });
      bottom.forEach(([f, v]) => ct(x0 + (x1 - x0) * f, bot + 48, v, 28, G, 142, 700));
    }
    const names = { XLK: '기술', XLE: '에너지', XLV: '헬스케어', XLU: '유틸리티', XLF: '금융' };
    const semi = {
      NVDA: '엔비디아',
      MU: '마이크론',
      AMD: 'AMD',
      QCOM: '퀄컴',
      KLAC: 'KLA',
      TXN: '텍사스 인스트루먼트',
      AMAT: '어플라이드',
      LRCX: '램리서치',
    };
    const dual = (v, w, c1 = blue, c2 = green) => {
      key(L, 433, c1, v, 382);
      key(545, 433, c2, w, 382);
    };
    const pp = (n, d = 2) => sign(n, d) + '%p';
    const baseDca = 'SPY · 원화 · 세전 모의실험';
    if (i === 37) {
      unit('2013~2025년', baseDca);
      // 한 달 간격으로 시작한 구간을 월 납입액 순으로 정렬한 자료.
      const mid = Math.floor(a.length / 2);
      ct(C, 460, '10년씩 적립한 ' + a.length + '개 구간의 중앙값', 34, soft, 850);
      ct(C, 565, '월 ' + num(a[mid][0]) + '원', 102, green, 860, 900);
      a.forEach(([v], j) => {
        const height = (262 * v) / last[0];
        const color = j === mid ? green : j === 0 || j === a.length - 1 ? blue : gray;
        rect(pos(j, a.length, 115, 965) - 8, 927 - height, 16, height, color, 4);
      });
      line(L, 928, R, 928);
      t(L, 977, '최소  ' + num(a[0][0]) + '원', 34);
      rt(R, 977, '최대  ' + num(last[0]) + '원', 34);
      sep(1036);
      note('시작 월을 한 달씩 이동 · 월말 매수 · 분배금 재투자', 1104);
    }
    if (i === 38) {
      unit('2025년 말 목표', baseDca);
      label(L, 432, '월 납입액 · 원');
      rt(R - 2, 432, '각 연도 1월 시작', 29, G);
      const b = 938;
      a.forEach(([y, n, z], j) => {
        let x = 171 + 147.5 * j,
          dh = (360 * z) / last[2],
          c = j === 0 ? green : j === 5 ? red : blue;
        rect(x - 45, b - dh, 90, dh, c, 6);
        ct(x, b - dh - 41, num(z), 32, W, 139, 900);
        ct(x, b + 48, y + '년', 32, soft, 136);
      });
      line(L, b + 2, R, b + 2, H, 2);
      summary('5년 늦게 시작한 월 부담', '+' + num(h['월 차액']) + '원', red);
    }
    if (i === 39) {
      unit('단위 · 만 원', baseDca);
      key(L, 440, blue, '납입 원금');
      key(357, 440, green, '투자 손익');
      rt(R, 440, '연말 평가액', 30, G);
      sep(482);
      a.filter((t) => t[0].endsWith('-12')).forEach(([m, p, n], j) => {
        let y = 526 + 54 * j,
          b = (538 * p) / last[2];
        t(L, y, m.slice(0, 4) + '년', 32);
        rect(258, y - 16, b, 32, blue, 2);
        rect(258 + b, y - 16, (n / last[2]) * 538 - b, 32, green, 2);
        rt(R, y, num(n / 10000), 34);
      });
      summary('월말 기준 1억 첫 돌파', h['처음'].slice(0, 4) + '년 ' + Number(h['처음'].slice(-2)) + '월');
    }
    if (i === 40) {
      unit('2016~2025년', baseDca);
      dual('매월 50만 원', '매년 5%씩 증액', green, blue);
      const x = (j) => pos(j, 10, 157, 923);
      a.forEach(([yr, q, p], j) => {
        let y = 875 - (p / 1e4) * 4.7;
        rect(x(j) - 23, y, 46, 875 - y, blue, 4);
        ct(x(j), 539, num(p / 1e4, 1), 29, soft, 75);
        ct(x(j), 915, short(yr), 28, G, 77);
      });
      X.setLineDash([10, 9]);
      line(L, 640, R, 640, green, 4);
      X.setLineDash([]);
      note('연도별 월 납입액 · 만 원', 483);
      t(L, 997, '정액  ' + man(last[3]), 34, green);
      rt(R, 997, '증액  ' + man(last[4]), 34, blue, 413);
      summary('정액으로 더 모은 금액', '약 ' + man(h['정액−증액']));
    }
    if (i === 41) {
      unit('2013~2025년', 'SPY · 월수익률 · 분배금 재투자');
      ct(C, 461, a.length + '개월 중 손익이 뒤집힌 기간', 34, soft, 850);
      ct(C, 564, h['+-'] + h['-+'] + '개월', 104, W, 850, 900);
      // 각 열은 한 해, 각 행은 1~12월. 두 통화의 손익 방향이 다른 달만 강조한다.
      const years = [...new Set(a.map(([date]) => date.slice(0, 4)))];
      const x = (j) => pos(j, years.length, 131, 949);
      a.forEach(([date, , , k]) => {
        const color = k === '+-' ? blue : k === '-+' ? red : gray;
        const month = Number(date.slice(5, 7)) - 1;
        rect(x(years.indexOf(date.slice(0, 4))) - 23, 660 + month * 21, 46, 16, color, 3);
      });
      years.forEach((year, j) => ct(x(j), 948, short(year), 26, G, 61));
      sep(989);
      key(L, 1040, blue, '달러 수익 → 원화 손실', 365);
      rt(R, 1040, h['+-'] + '개월', 34, blue);
      key(L, 1113, red, '달러 손실 → 원화 수익', 365);
      rt(R, 1113, h['-+'] + '개월', 34, red);
    }
    if (i === 42) {
      unit('단위 · 만 원', 'SPY · 연 600만 원 · 모의실험');
      key(L, 436, blue, '매월 환전 우위');
      key(575, 436, green, '전년 말 환전 우위', 340);
      sep(478);
      const x = 505;
      line(x, 496, x, 1008, G, 2);
      a.forEach(([yr, q, p, z], j) => {
        const y = 521 + 51 * j,
          b = (Math.abs(z) / 5e5) * 282;
        t(L, y, yr + '년', 30);
        rect(z > 0 ? x : x - b, y - 15, b, 30, z > 0 ? green : blue, 3);
        rt(R, y, sign(z / 1e4, 1), 33, z > 0 ? green : blue);
      });
      summary('미리 바꾼 쪽이 앞선 해', h['연도 수'] + '년 중 ' + h['선환전 우위'] + '년');
    }
    if (i === 43) {
      unit('2021년 말 = 100', 'SPY · 분배금 재투자 · 월말 기준');
      dual('달러 기준', '원화 기준');
      axes(
        200,
        930,
        514,
        920,
        70,
        170,
        [75, 100, 125, 150, 170],
        [
          [0, '’21.12'],
          [1 / 3, '’22.12'],
          [2 / 3, '’23.12'],
          [1, '’24.12'],
        ],
        String,
        100,
      );
      [1, 2].forEach((k) =>
        plot(
          a.map((r) => r[k]),
          k === 1 ? blue : green,
          200,
          930,
          514,
          920,
          70,
          170,
          6,
          false,
          a.findIndex((t) => t[0] === h[k === 1 ? '달러' : '원화']),
        ),
      );
      sep(1032);
      label(L, 1108, '원금 회복');
      rt(623, 1106, '원화  ’23년 4월', 36, green);
      rt(R, 1106, '달러  ’23년 12월', 36, blue);
    }
    if (i === 44) {
      unit('단위 · %p', 'SPY · 2021년 말 → 2022년 말');
      const y = (v) => 495 - v * 22,
        x = (j) => 193 + j * 231;
      let s = 0;
      line(L, 495, R, 495, H, 2);
      a.forEach(([t0, v], j) => {
        let u = j === 3 ? 0 : s,
          w = u + v,
          c = j === 3 ? teal : v > 0 ? green : blue;
        if (j !== 3) s = w;
        rect(x(j) - 61, Math.min(y(u), y(w)), 122, Math.abs(v) * 22, c, 3);
        if (j < 3) line(x(j) + 61, y(w), x(j + 1) - 61, y(w), gray, 2);
        ct(x(j), 435, sign(v, 2) + (j === 3 || j === 0 ? '%' : ''), 34, c, 198);
        ct(x(j), 966, ['달러 수익률', '환율 변화', '교차 효과', '원화 수익률'][j], 32, W, 212);
      });
      summary('환율이 줄인 손실', pp(h['환율 순효과 %p']));
    }

    if (i === 45) {
      unit('2017~2025년', '미국 업종 ETF 5종 · 달러 수익률');
      label(L, 432, '1위 연도');
      label(306, 432, '업종');
      ct(694, 432, '이듬해 순위', 29, G, 310);
      sep(470);
      const x = (j) => 515 + 89 * j;
      for (let j = 0; j < 5; j++) ct(x(j), 519, j + 1 + '위', 27, G, 68);
      a.forEach(([y, k, ret, rank], j) => {
        let z = 577 + j * 60;
        t(L, z, y + '년', 31);
        t(300, z, names[k], 30, W, 'left', 170);
        for (let f = 0; f < 5; f++)
          dot(x(f), z, rank === f + 1 ? 18 : 7, rank === f + 1 ? (rank === 1 ? green : blue) : H);
        rt(R, z, rank + '위', 28, rank === 1 ? green : soft, 85);
      });
      summary('이듬해 1위를 지킨 횟수', a.length + '회 중 ' + h['1위 유지'] + '회');
    }
    if (i === 46) {
      unit('2017~2025년', '미국 업종 ETF 5종 · 달러 수익률');
      label(L, 439, '5위 연도');
      label(306, 439, '업종');
      [1, 2, 3].forEach((n, j) => ct(552 + j * 170, 439, n + '년 뒤', 29, G));
      sep(480);
      a.forEach(([y, k, ...rr], j) => {
        let z = 536 + j * 63;
        t(L, z, y + '년', 30);
        t(307, z, names[k], 29, W, 'left', 158);
        rr.forEach((r, n) => {
          const x = 552 + 170 * n;
          let c = r && r <= 2 ? green : G;
          if (r) dot(x - 48, z, 11, c);
          ct(x + 12, z, r ? r + '위' : '—', 31, c, 85);
        });
      });
      summary('3년 모두 관측한 6회 중', h['3년 내 상위 2위'] + '회 진입');
    }
    if (i === 47) {
      unit('2026년 12월 18일', '각 ETF의 반도체 8종만 100%로 환산');
      label(L, 438, '선별 기업');
      key(407, 438, blue, 'SPY');
      key(711, 438, green, 'XLK');
      sep(480);
      a.forEach(([k, p, q], j) => {
        let y = 534 + 73 * j;
        logo(k, 124, y, 47);
        t(165, y, k, 30, W, 'left', 168);
        [p, q].forEach((z, n) => {
          const x = 335 + n * 338;
          rect(x, y - 13, (170 * z) / 54, 26, n ? green : blue, 4);
          rt(x + 303, y, pct(z), 32, W, 122);
        });
      });
      note('보유 수량 × 미국 종가 기준 · ETF 전체 비중과 다름');
    }
    if (i === 48) {
      unit('달러 · 2014~2025년', 'SPY 하락 ' + a.length + '개월 · 분배금 재투자');
      const cs = [green, gold, teal, blue],
        groups = ['++', '+-', '-+', '--'].map((k) => h[k]);
      let ix = 0;
      groups.forEach((v, j) => {
        for (let m = 0; m < v; m++, ix++) rect(L + (ix % 11) * 81, 443 + Math.floor(ix / 11) * 92, 70, 78, cs[j], 7);
      });
      ['금·채권 상승', '금만 상승', '채권만 상승', '금·채권 하락'].forEach((name, j) => {
        let x = L + (j % 2) * 461,
          y = 883 + Math.floor(j / 2) * 96;
        key(x, y, cs[j], name);
        rt(x + 418, y, groups[j] + '개월', 36, W, 154);
      });
      sep(1045);
      note('한 칸은 한 달 · 금 GLD · 미국 장기채 TLT');
    }
    if (i === 49) {
      unit('2026년 12월 18일', 'SPY·XLK에서 같은 반도체 8종만 선별');
      const overlap = h['공통 비중'],
        rest = h['서로 다른 몫'],
        cols = [green, teal, blue, gold, purple, red, pink, gray];
      t(L, 486, pct(overlap, 2), 84, green);
      rt(R, 494, '두 바구니의 공통 비중', 36, W, 430);
      const parts = a.slice().sort((u, v) => v[1] - u[1]);
      let x = L;
      for (const [j, r] of parts.entries()) {
        let w = (880 * r[1]) / 100;
        rect(x, 581, w - 2, 110, cols[j], 3);
        x += w;
      }
      rect(x, 581, (880 * rest) / 100, 110, H, 3);
      parts.forEach(([k, q], j) => {
        let x = L + (j % 2) * 460,
          y = 770 + Math.floor(j / 2) * 72;
        key(x, y, cols[j], k, 180);
        rt(x + 413, y, pct(q, 2), 33, W, 168);
      });
      sep(1046);
      note('8종을 각각 100%로 환산해 종목별 작은 비중을 합산');
    }
    if (i === 50) {
      unit('가상 배분 · 원', '직접 매수 후 나머지는 두 바구니에 절반씩');
      key(L, 431, blue, '직접 매수');
      key(397, 431, green, '간접 보유');
      rt(R, 431, '합계', 30, G);
      sep(477);
      a.forEach(([q, x, y, w], j) => {
        let z = 533 + 83 * j;
        t(L, z, num(q / 10000) + '만 원', 31, soft, 'left', 153);
        rect(277, z - 20, (q / 750000) * 481, 40, blue, 3);
        rect(277 + (q / 750000) * 481, z - 20, ((x + y) / 750000) * 481, 40, green, 3);
        rt(R, z, num(w) + '원', 34, j === 2 ? green : W, 213);
      });
      sep(1021);
      note('SPY·XLK에서 고른 반도체 8종을 각각 100%로 환산', 1080);
      note('각 바구니의 엔비디아 비중은 53.87%와 39.14%', 1124);
    }
    if (i === 51) {
      unit('모의실험 · 달러', 'SPY·TLT · 2015년 말 100으로 출발');
      key(L, 439, blue, '주식');
      key(367, 439, teal, '장기채');
      rt(R, 439, '주식 비중', 29, G);
      sep(478);
      a.filter((r, j) => j % 2 === 0).forEach(([yr, v, u, p], j) => {
        let y = 539 + 78 * j,
          w = (494 * p) / 100;
        t(L, y, yr + '년', 32);
        rect(277, y - 17, w, 34, blue, 3);
        rect(277 + w, y - 17, 494 - w, 34, teal, 3);
        rt(R, y, pct(p), 36, W, 175);
      });
      sep(996);
      label(L, 1041, '10년 뒤 평가액 지수', 444);
      t(L, 1110, '그대로 보유  ' + num(last[1], 2), 35, blue);
      rt(R, 1110, '매년 재조정  ' + num(last[2], 2), 35, teal, 440);
    }
    if (i === 52) {
      unit('달러 · −1 ~ +1', '직전 36개월 월수익률 상관계수');
      ['주식과 채권', '주식과 금', '채권과 금'].forEach((s, j) => {
        const y = 422 + j * 202,
          c = [green, gold, teal][j];
        t(L, y, s, 31);
        rt(R, y, Math.abs(last[j + 1]) < 0.005 ? '약 0' : sign(last[j + 1], 2), 36, c);
        const cy = y + 91;
        rt(165, cy, '0', 25, G, 58);
        line(190, cy, 920, cy, G, 2);
        plot(
          a.map((r) => r[j + 1]),
          c,
          190,
          920,
          cy - 80,
          cy + 80,
          -1,
          1,
          5,
        );
      });
      ['’16.12', '’19.12', '’22.12', '’25.12'].forEach((k, j) => ct(190 + (730 * j) / 3, 1027, k, 28, G));
      sep(1069);
      note('주식 SPY · 미국 장기채 TLT · 금 GLD');
    }
    if (i === 53) {
      unit('9월 결산', '2023~2025 회계연도 · 달러 기준');
      [
        ['순이익 · 억 달러', 1, 1e2, 1150, blue],
        ['주당배당 · 달러', 2, 1, 1.06, green],
      ].forEach(([s, k, scale, max, c], j) => {
        let y = 442 + j * 302;
        t(L, y, s, 34);
        rt(R, y, '2024년  ' + sign(h[j ? 'FY24 배당 %' : 'FY24 순이익 %'], 2) + '%', 34, c);
        a.forEach((r, u) => {
          let z = y + 70 + 62 * u;
          t(L, z, r[0] + '년', 29, soft);
          rect(285, z - 15, (461 * r[k]) / scale / max, 30, c, 3, u === 1 ? 1 : 0.62);
          rt(R, z, num(r[k] / scale, 2), 33, W, 187);
        });
        sep(y + 249);
      });
      note('2024년 전년 대비 변화 · 주당배당은 회계연도 합계');
    }
    if (i === 54) {
      unit('단위 · 억 달러', '2025 회계연도 · 연결 현금흐름표');
      let amt = 0;
      a.forEach(([s, z], j) => {
        const before = j === 3 ? 0 : amt,
          end = before + z,
          y = 462 + 142 * j,
          c = [blue, gold, teal, green][j],
          f = 880 / a[0][1];
        t(L, y, ['영업활동 순현금', '유형자산 취득액', '배당금 지급액', '두 항목 차감 후'][j], 34, W, 'left', 530);
        rt(R, y, num(z / 100, 2), 40, c);
        rect(L + Math.min(before, end) * f, y + 43, Math.abs(z) * f, 42, c, 4);
        if (j < 3) amt = end;
      });
      sep(1048);
      note('자사주 매입 등 다른 지출을 빼기 전 금액');
    }

    if (i === 55) {
      unit('세전 모의실험 · 달러', '2015년 말 SPY 1주로 시작');
      dual('현금 보유', '지급일 재투자');
      const xs = 211,
        xe = 930;
      axes(
        xs,
        xe,
        521,
        911,
        200,
        850,
        [200, 400, 600, 800],
        [
          [0, '’15'],
          [0.2, '’17'],
          [0.4, '’19'],
          [0.6, '’21'],
          [0.8, '’23'],
          [1, '’25'],
        ],
      );
      [4, 5].forEach((j) =>
        plot([h['초기 USD'], ...a.map((r) => r[j])], j === 4 ? blue : green, xs, xe, 521, 911, 200, 850, 6, true),
      );
      t(L, 1034, num(last[4], 2) + '달러', 40, blue);
      rt(R, 1034, num(last[5], 2) + '달러', 40, green);
      note('연말 미수금 포함 · 현금에 붙는 이자 0%');
    }
    if (i === 56) {
      unit('단위 · 원', '3분기 연결 기준 · 매출 100원당 이익');
      dual('2025년 3분기', '2026년 3분기');
      ['영업이익', '순이익'].forEach((s, j) => {
        let y = 526 + j * 267;
        t(L, y, s, 37);
        rt(R, y, sign(h['변화 원'][j], 2) + '원', 37, green);
        a.forEach((r, k) => {
          let z = y + 77 + k * 71;
          rect(L, z - 22, (r[j + 1] / 60) * 673, 44, k ? green : blue, 4);
          rt(R, z, num(r[j + 1], 2) + '원', 36, W, 181);
        });
        sep(y + 210);
      });
      note('두 이익을 각각 매출로 나눠 비교');
    }
    if (i === 57) {
      unit('13년 모의실험', 'SPY 원화 · 월말 150만 원 인출');
      ct(C, 460, '수익률 순서만 바꿨을 때 잔액 차이', 34, soft, 850);
      ct(C, 564, '약 ' + man(Math.abs(last[1] - last[2])), 98, W, 850, 900);
      axes(
        192, 926, 669, 924, 0, 18, [0, 6, 12, 18],
        [0, 3, 6, 9, 13].map((n) => [n / 13, n ? n + '년' : '시작']),
        (v) => v + '억',
      );
      [1, 2].forEach((j) =>
        plot(a.map((r) => r[j] / 1e8), j === 1 ? blue : green, 192, 926, 669, 924, 0, 18, 7),
      );
      sep(1010);
      key(L, 1063, blue, '실제 순서');
      key(552, 1063, green, '역순');
      t(L, 1127, eok(last[1]), 46, blue);
      t(552, 1127, eok(last[2]), 46, green);
    }
    if (i === 58) {
      unit('2013~2025년', '3억 원 · SPY 원화 · 모의실험');
      label(L, 438, '월 인출액');
      rt(R, 438, '13년 뒤 잔액', 30, G);
      sep(480);
      [100, 150, 200, 300, 400, 500].forEach((n, j) => {
        let z = 539 + j * 85,
          v = last[j + 1];
        t(L, z, n + '만 원', 34);
        if (v > 0) rect(292, z - 19, (v / last[1]) * 428, 38, green, 4);
        else dot(300, z, 8, red);
        rt(R, z, v > 0 ? eok(v) : '소진', 36, v ? W : red, 240);
      });
      sep(1030);
      note('월 500만 원은 121개월까지 전액 인출', 1078);
      note('나머지 조건은 관찰 기간이 끝날 때까지 잔액 유지', 1124);
    }
    if (i === 59) {
      unit('가상 조건 · 만 원', '해마다 한 번 인상 · 실측 물가 제외');
      ['동결', '연 2%', '연 4%'].forEach((s, j) => key(L + j * 307, 439, [blue, green, gold][j], s));
      axes(
        207,
        931,
        513,
        934,
        120,
        350,
        [150, 200, 250, 300, 350],
        [0, 5, 10, 15, 20].map((n) => [n / 20, n ? n + '년 뒤' : '현재']),
      );
      [1, 2, 3].forEach((j) =>
        plot(
          a.map((r) => r[j] / 10000),
          [blue, green, gold][j - 1],
          207,
          931,
          513,
          934,
          120,
          350,
          7,
        ),
      );
      sep(1048);
      [1, 2, 3].forEach((j) => t(L + (j - 1) * 307, 1108, man(last[j]), 38, [blue, green, gold][j - 1]));
    }
    if (i === 60) {
      unit('2022~2025년', '3억 원 · SPY 원화 · 모의실험');
      t(L, 440, '매월 말 150만 원 인출', 33);
      rt(R, 440, '현금 이자 0%', 30, G);
      sep(485);
      label(L, 543, '처음에 나눈 금액', 366);
      key(L, 617, blue, '주식 2억 6,400만 원', 398);
      key(590, 617, gold, '현금 3,600만 원', 344);
      rect(L, 671, 880 * 0.88, 62, blue, 4);
      rect(L + 880 * 0.88, 671, 880 * 0.12, 62, gold, 4);
      label(L, 808, '4년 뒤 총자산');
      rt(R, 808, '현금 소진 후 주식 매도', 28, G, 420);
      ['처음부터 전액 투자', '현금부터 인출'].forEach((s, j) => {
        let z = 891 + j * 85;
        t(L, z, s, 34);
        rt(R, z, num(last[j + 1]) + '원', 39, j ? green : W, 406);
      });
      summary('현금을 먼저 쓴 쪽이', '약 ' + man(h['현금분리−전액투자']) + ' 더 많음');
    }

    window.__vcFoot(X, src);
  }
})();
