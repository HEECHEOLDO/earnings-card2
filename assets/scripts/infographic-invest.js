/* 투자 인포그래픽. 자료는 선택한 카드에 필요한 파일만 읽고 기존 JJ 캐시와 로고를 공유한다.
 * 번호는 승인된 시안과 같은 순서다. URL은 순서와 무관한 영문 식별자를 쓴다. */
(function (root) {
  'use strict';
  const groups = ['한국 시총', '글로벌 기업', '투자 기간', '시장 비교', '기업 실적', '투자 전략'];
  const definitions = [
    ['secondcap', '코스피 시총 2위의 역사'],
    ['topretention', '10년 뒤에도 시총 10위 안에 남은 기업'],
    ['toptwoshare', '시총 1·2위 집중도'],
    ['topbridge', '5년 전과 지금 시총 TOP 10'],
    ['topfrequency', '시총 5위 안에 든 횟수'],
    ['capgap', '코스피·코스닥 같은 순위의 시총'],
    ['usleader', '미국 증시 시총 1위의 역사'],
    ['usleaders', '미국 시총 상위 5곳의 변천사'],
    ['chipcaps', '반도체 기업 8곳 시총 비교'],
    ['sevenweights', '빅테크 7곳 시총 비중'],
    ['applems', '애플과 MS 시총 역전'],
    ['trillionclub', '시총 1조 달러 클럽'],
    ['spyhist', 'SPY 월 수익률 분포'],
    ['spygrid', 'SPY 매수 연도별 보유 수익률'],
    ['spyrecovery', 'SPY 급락과 전고점 회복 기간'],
    ['spyrange', 'SPY 보유 기간별 최고·최저'],
    ['spynext', 'SPY 전월 등락과 다음 달 상승 비율'],
    ['breakgain', '손실 만회에 필요한 상승률'],
    ['indexrace', '한미 증시 같은 100에서 출발'],
    ['indexmonths', '한미일 월별 지수 성적표'],
    ['together', '코스피와 코스닥의 동반 상승·하락'],
    ['indexrisk', '세계 지수 변동성 순위'],
    ['indexextremes', '세계 지수 최고·최저 월 수익률'],
    ['kospidays', '코스피 일별 등락 달력'],
    ['samsungbridge', '삼성전자 매출에서 영업이익까지'],
    ['chipmargins', '삼성전자와 SK하이닉스 영업이익률'],
    ['growthmix', '매출과 영업이익 증감 비교'],
    ['samsungdps', '삼성전자 주당 배당금 10년'],
    ['balanceparts', '주요 기업 자산 중 부채와 자본'],
    ['autogrowth', '현대차와 기아 매출 성장 속도'],
    ['spywon', 'SPY 원화와 달러 수익률 비교'],
    ['defenseyears', '미국 주식 하락 연도의 금과 장기채'],
    ['sectorrace', '미국 업종 ETF 수익률 순위'],
    ['missmonths', '최고·최저 수익률을 기록한 달을 빼면'],
    ['spyentry', 'SPY 일시 매수와 분할 매수'],
    ['stockbond', '미국 주식과 장기채 비중별 성과'],
  ];
  const titles = [
    '🥈 코스피 시총 2위 / 연말마다 누가 차지했을까',
    '🔍 코스피 시총 TOP 10 / 10년 뒤에도 남은 기업은 몇 곳?',
    '🍰 코스피 시총 TOP 10 / 1·2위가 차지하는 비중은?',
    '🔄 코스피 시총 TOP 10 / 5년 뒤에도 남은 기업은?',
    '🏆 코스피 시총 TOP 5 / 가장 자주 이름을 올린 기업은?',
    '⚖️ 코스피 vs 코스닥 / 같은 순위의 시총은 몇 배 차이?',
    '👑 미국 증시 시총 1위 / 연말마다 누가 차지했을까',
    '🏆 미국 증시 시총 TOP 5 / 25년 동안 어떻게 바뀌었나',
    '🧩 반도체 기업 8곳 / 시가총액이 가장 큰 분야는?',
    '💰 미국 빅테크 7곳 / 시가총액에서 각자 차지하는 몫은?',
    '🍎 애플 vs MS / 시가총액은 언제 역전됐나',
    '💎 시총 1조 달러 클럽 / 미국 증시에 몇 곳이나 있을까',
    '📊 미국 주식 20년 / 한 달 수익률은 몇 %가 흔할까',
    '📆 SPY 누적 수익률 / 언제 사서 몇 년을 보유했나',
    '⏳ 미국 주식 급락기 / 전고점 회복까지 몇 달 걸렸나',
    '📈 미국 주식 20년 / 보유 기간별 최고·최저 수익률은?',
    '🔎 미국 주식 20년 / 전월 등락률에 따라 다음 달은?',
    '🧮 주식으로 본 손실 / 원금 회복에 필요한 상승률은?',
    '🏁 한미 증시 수익률 / 작년 말에 100으로 출발했다면?',
    '🥇 한·미·일 증시 / 매달 어디가 가장 많이 올랐나',
    '🧭 코스피와 코스닥 / 같은 방향으로 움직인 날은?',
    '🌊 세계 주요 지수 / 하루 변동성이 가장 큰 지수는?',
    '📉 세계 주요 지수 / 가장 좋았던 달과 나빴던 달은?',
    '🗓️ 코스피 11월 / 하루하루 얼마나 오르내렸나',
    '삼성전자 / 매출에서 영업이익까지',
    '📈 삼성전자 vs SK하이닉스 / 10년간 영업이익률은 어땠나',
    '📊 국내 기업 8곳 / 매출이 늘고 영업이익이 준 곳은?',
    '삼성전자 / 10년간 주당 배당금은 얼마였나',
    '🏢 국내 기업 6곳 / 자산 중 부채와 자본의 비중은?',
    '🚗 현대차 vs 기아 / 10년간 매출이 더 빨리 늘어난 곳은?',
    '💱 미국 주식 수익률 / 원화로 바꾸면 얼마나 달라질까',
    '🛡️ 미국 주식이 내린 해 / 지난 20년간 금과 장기 국채는?',
    '🏅 미국 업종별 ETF / 해마다 수익률 1위는 어디였나',
    '⏱️ 미국 주식에 100달러 / 가장 많이 오른 달을 놓쳤다면?',
    '📅 미국 주식 매수 시점 / 연초에 한 번 vs 매달 나눠서',
    '⚖️ 미국 주식과 장기채 / 비중에 따라 수익과 낙폭은?',
  ];
  const names = {
    '005930': '삼성전자',
    '000660': 'SK하이닉스',
    '005380': '현대차',
    '000270': '기아',
    '035420': '네이버',
    '035720': '카카오',
    '066570': 'LG전자',
    '051910': 'LG화학',
    AAPL: '애플',
    NVDA: '엔비디아',
    MSFT: '마이크로소프트',
    GOOGL: '알파벳',
    META: '메타',
    TSLA: '테슬라',
    AMZN: '아마존',
    GE: 'GE',
    XOM: '엑슨모빌',
  };
  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  const sum = (xs) => xs.reduce((a, b) => a + b, 0);
  const rate = (a, b) => (b / a - 1) * 100;
  const changes = (xs) => xs.slice(1).map((v, j) => rate(xs[j], v));
  const percent = (v) => (Math.abs(v) < 0.05 ? '0.0%' : (v > 0 ? '+' : '') + v.toFixed(1) + '%');
  const fmt = (v, d = 0) => v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  const index100 = (xs) => xs.map((x) => (x / xs[0]) * 100);
  const finite = (x) => Number.isFinite(x);
  const positive = (x) => finite(x) && x > 0;
  const pad = (n) => String(n).padStart(2, '0');
  const year2 = (y) => "'" + String(y).slice(-2) + '년';
  function check(ok, msg = '필요한 기간의 자료가 부족합니다.') {
    if (!ok) throw Error(msg);
  }
  function setYear(a, y) {
    a.year = y;
    a.src = year2(y) + ' 12월 말 기준';
  }
  function asof(a, day) {
    check(/^\d{4}-\d\d-\d\d$/.test(day));
    const [y, m, d] = day.split('-').map(Number);
    a.src = year2(y) + ' ' + m + '월 ' + d + '일 종가 기준';
  }

  async function caps(a, load, market) {
    const { i, s } = a;
    if (i === 6) {
      asof(a, market.kr.asof);
      s.push('순위', '코스피', '코스닥', '규모 차이');
      for (const k of [0, 1, 2, 4, 6, 9, 19, 29]) {
        const [v, w] = ['kospi', 'kosdaq'].map((m) => market.kr[m][k]?.cap);
        check(positive(v) && positive(w));
        s.push(k + 1 + '위', fmt(v / 10000, 1), fmt(w / 10000, 1), (v / w).toFixed(1) + '배');
      }
      return;
    }
    if (i === 9 || i === 10) {
      asof(a, market.us.asof);
      // 고정 종목은 상위 60위에서 빠질 수 있다. 같은 기준일 파일에 든 종목별 시총을 함께 확인한다.
      const ranked = new Map(market.us.us.map((r) => [r.code, r.cap]));
      const caps = (a.caps = {});
      function useCaps(codes) {
        for (const k of codes) {
          const stock = market.us.stocks?.[k]?.c;
          const rank = ranked.get(k);
          check(stock == null || rank == null || stock === rank, k + ' 시가총액 불일치');
          caps[k] = stock ?? rank;
          check(positive(caps[k]), k + ' 시가총액 누락');
        }
      }
      if (i === 9) {
        a.chips = [
          ['설계', ['NVDA', 'AVGO', 'AMD']],
          ['파운드리', ['TSM']],
          ['메모리', ['MU']],
          ['장비', ['ASML', 'AMAT', 'LRCX']],
        ];
        a.codes = a.chips.flatMap((r) => r[1]);
        useCaps(a.codes);
        const total = sum(a.codes.map((k) => caps[k]));
        a.chips.forEach(([title, ids]) => {
          const v = sum(ids.map((k) => caps[k]));
          s.push(title, ((v / total) * 100).toFixed(1) + '%', ids.join(' · '), fmt(v) + '억 달러');
        });
        a.info = '미국 상장 8개사의 전체 시총을 주력 사업으로 분류했습니다. 산업 전체 점유율과 다릅니다.';
      } else {
        a.codes = a.big = 'AAPL MSFT GOOGL AMZN META NVDA TSLA'.split(' ');
        useCaps(a.big);
        a.big.sort((x, y) => caps[y] - caps[x]);
        const total = sum(a.big.map((k) => caps[k]));
        for (const k of a.big) s.push(names[k], fmt(caps[k]) + '억 달러', ((caps[k] / total) * 100).toFixed(1) + '%');
      }
      return;
    }
    const us = i >= 7,
      db = await load(us ? 'rank_monthly_us' : 'rank_monthly');
    const end = Math.max(
      ...Object.keys(db.months)
        .filter((t) => t.endsWith('-12') && t < db.updated.slice(0, 7))
        .map((t) => +t.slice(0, 4))
    );
    check(Number.isInteger(end) && end >= 2025);
    setYear(a, end);
    const rows = us ? (a.us = {}) : (a.kr = {});
    for (const y of range(us ? 1996 : 1995, end)) {
      const list = db.months[y + '-12']?.[us ? 'us' : 'kospi'];
      check(list?.length >= 10 && list.slice(0, 10).every((r) => positive(r[2])));
      rows[y] = list.slice(0, 10);
    }
    a.info = us
      ? 'CompaniesMarketCap 미국 상장사 표본의 연말 시총입니다. 과거 상장폐지 기업은 누락될 수 있습니다.'
      : '한국거래소 연말 시총 순위입니다. 동일 종목 코드로 비교합니다.';
    if (i === 1 || i === 7) {
      a.first = us ? 1996 : 2000;
      a.sequence = [];
      for (const y of range(a.first, end)) {
        const [code, n] = rows[y][us ? 0 : 1],
          prev = a.sequence.at(-1);
        if (prev?.code === code) prev.b = y;
        else a.sequence.push({ a: y, b: y, code, name: us ? names[code] || n : code === '005490' ? '포스코' : n });
      }
      a.codes = a.sequence.map((r) => r.code);
    }
    if (i === 2)
      for (let y = end - 30; y <= end - 10; y += 4) {
        const next = new Set(rows[y + 10].map((r) => r[0]));
        s.push(y + ' → ' + (y + 10), rows[y].filter((r) => next.has(r[0])).length + '곳');
      }
    if (i === 3)
      for (let y = end - 30; y <= end; y += 5) {
        const v = rows[y].map((r) => r[2]);
        s.push(y, (((v[0] + v[1]) / sum(v)) * 100).toFixed(1) + '%');
      }
    if (i === 4) a.codes = rows[end - 5].concat(rows[end]).map((r) => r[0]);
    if (i === 5) {
      const freq = new Map();
      for (let y = 2000; y <= end; y++)
        for (const [k, n] of rows[y].slice(0, 5)) freq.set(k, [k, n, (freq.get(k)?.[2] || 0) + 1]);
      a.company = [...freq.values()].sort((a, b) => b[2] - a[2]).slice(0, 8);
      a.codes = a.company.map((r) => r[0]);
    }
    if (i === 8) a.codes = range(0, 5).flatMap((k) => rows[end - 25 + k * 5].slice(0, 5).map((r) => r[0]));
    if (i === 11) {
      a.codes = ['AAPL', 'MSFT'];
      a.tech = a.codes.map((k) =>
        range(end - 9, end).map((y) => {
          const cap = db.months[y + '-12'].us.find((r) => r[0] === k)?.[2];
          check(positive(cap));
          return cap / 10000;
        })
      );
    }
    if (i === 12)
      for (let y = end - 8; y <= end; y++)
        s.push(y, db.months[y + '-12'].us.filter((r) => r[2] >= 10000).length + '곳');
  }

  // 월말 조정종가로만 계산한다. 당월 잠정값(nc)은 섞지 않는다.
  function monthly(db, id) {
    const item = db.items[id];
    check(item && item.s && item.v.length);
    const [y, m] = item.s.split('-').map(Number);
    const zero = y * 12 + m - 1;
    return {
      end: zero + item.v.length - 1,
      at(k) {
        const v = item.v[k - zero];
        check(positive(v), id + ' 월말 종가 누락');
        return v;
      },
    };
  }
  function drawdowns(values) {
    let high = 0,
      trough = 0;
    const rows = [];
    for (let j = 1; j < values.length; j++) {
      if (values[j] >= values[high]) {
        if (high !== trough) rows.push([high, trough, j, rate(values[high], values[trough])]);
        high = trough = j;
      } else if (values[j] < values[trough]) trough = j;
    }
    if (high !== trough) rows.push([high, trough, null, rate(values[high], values[trough])]);
    return rows.sort((x, y) => x[3] - y[3]);
  }
  function median(v) {
    const u = v.slice().sort((a, b) => a - b),
      n = u.length;
    return (u[Math.floor(n / 2)] + u[Math.floor((n - 1) / 2)]) / 2;
  }
  async function investing(a, load) {
    const { i, s } = a;
    if (i === 18) {
      for (let n = 10; n < 90; n += 10) s.push('−' + n + '%', percent((100 * n) / (100 - n)));
      a.info = '하락 전 원금을 회복하는 데 필요한 상승률입니다. 세금과 비용은 제외합니다.';
      return;
    }
    const db = await load('monthly_us');
    const sectors = { XLK: '기술', XLF: '금융', XLE: '에너지', XLV: '헬스', XLU: '전력 등' };
    const ids =
      i === 33 ? Object.keys(sectors) : i === 32 ? ['SPY', 'GLD', 'TLT'] : i === 36 ? ['SPY', 'TLT'] : ['SPY'];
    const funds = Object.fromEntries(ids.map((k) => [k, monthly(db, k)]));
    const [yy, mm] = db.updated.split('-').map(Number);
    const last = Math.min(yy * 12 + mm - 2, ...ids.map((k) => funds[k].end));
    const end = Math.floor((last + 1) / 12) - 1,
      first = end - 20;
    check(end >= 2025);
    setYear(a, end);
    a.info = '달러 기준 월말 조정종가로 분배금 재투자를 반영했습니다. 세금·거래 비용·물가 변동은 제외합니다.';
    const december = (y) => 12 * y + 11;
    const monthlySeries = (k) => range(december(first), december(end)).map((t) => funds[k].at(t));
    const annual = (k, y) => rate(funds[k].at(december(y - 1)), funds[k].at(december(y)));
    const spy = i === 33 ? [] : monthlySeries('SPY'),
      months = changes(spy);
    const timeline = (k) => {
      const t = december(first) + k;
      return Math.floor(t / 12) + '.' + pad((t % 12) + 1);
    };
    if (i === 13 || i === 17) {
      const bounds = i === 13 ? [-Infinity, -8, -5, -2, 0, 2, 5, 8, Infinity] : [-Infinity, -5, -2, 0, 2, 5, Infinity];
      for (let j = 1; j < bounds.length; j++) {
        const lo = bounds[j - 1],
          hi = bounds[j];
        const label = (
          j === 1 ? hi + '% 미만' : j === bounds.length - 1 ? lo + '% 이상' : lo + ' ~ ' + hi + '%'
        ).replaceAll('-', '−');
        const sample = months
          .map((v, k) => [v, months[k + 1]])
          .filter(([v, next]) => v >= lo && v < hi && (i === 13 || finite(next)));
        const n = sample.length,
          wins = sample.filter((r) => r[1] > 0).length;
        if (i === 13) s.push(label, n + '회');
        else s.push(label, wins + ' / ' + n + '회', n ? ((wins / n) * 100).toFixed(1) + '%' : '—');
      }
      a.info += ' 각 구간은 하한을 포함하고 상한을 제외합니다.';
    }
    if (i === 14) {
      const periods = [1, 2, 3, 5, 7];
      s.push(...periods.map((t) => t + '년'));
      for (let y = end - 9; y < end; y++)
        s.push(
          y,
          ...periods.map((t) => {
            if (y + t > end) return '·';
            const v = rate(funds.SPY.at(december(y)), funds.SPY.at(december(y + t)));
            return Math.abs(v) < 0.5 ? '0' : (v > 0 ? '+' : '') + v.toFixed(0);
          })
        );
    }
    if (i === 15) {
      a.events = drawdowns(spy)
        .slice(0, 5)
        .map(([h, l, r, v]) => [
          timeline(h),
          timeline(l),
          r == null ? '미회복' : timeline(r),
          l - h,
          (r ?? months.length) - l,
          v,
        ]);
      a.info += ' 미회복 구간은 마지막 월말까지 집계합니다.';
    }
    if (i === 16)
      for (const n of [1, 2, 3, 5, 7, 10]) {
        const v = spy.slice(12 * n).map((p, j) => 100 * ((p / spy[j]) ** (1 / n) - 1));
        s.push(n + '년', ...[Math.min(...v), median(v), Math.max(...v)].map(percent));
      }
    if (i === 31) {
      s.push('연도', '달러 기준', '원화 기준', '차이');
      const fx = (await load('fx_monthly')).rates;
      for (let y = end - 7; y <= end; y++) {
        const x = fx[y - 1 + '-12'],
          z = fx[y + '-12'];
        check(positive(x) && positive(z));
        const usd = annual('SPY', y),
          won = (((1 + usd / 100) * z) / x - 1) * 100;
        s.push(y, percent(usd), percent(won), percent(won - usd) + 'p');
      }
      a.info = 'SPY의 달러 수익률과 연말 원/달러 환율을 곱해서 환산했습니다. 차이는 반올림 전 계산합니다.';
    }
    if (i === 32)
      for (let y = first + 1; y <= end; y++) {
        if (annual('SPY', y) < 0) s.push(y, ...ids.map((k) => percent(annual(k, y))));
      }
    if (i === 32) check(s.length > 0, '해당 기간에 하락한 해가 없습니다.');
    if (i === 33)
      for (let y = end - 9; y <= end; y++) {
        s.push(
          y,
          ...ids
            .slice()
            .sort((k, l) => annual(l, y) - annual(k, y))
            .map((k) => sectors[k])
        );
      }
    if (i === 34) {
      const value = (arr) => '$' + fmt(arr.reduce((v, r) => v * (1 + r / 100), 100));
      const sorted = months.slice().sort((a, b) => a - b);
      s.push('매달 보유', value(months));
      for (const sign of [1, -1])
        for (const n of [1, 3, 5])
          s.push(
            (sign === 1 ? '최고 ' : '최저 ') + n + '개월 제외',
            value(sign === 1 ? sorted.slice(0, -n) : sorted.slice(n))
          );
      a.info += ' 사후에 고른 달의 수익률을 0%로 둔 가정입니다.';
    }
    if (i === 35) s.push('연도', '일시 매수', '분할 매수', '우세');
    if (i === 35)
      for (let y = end - 7; y <= end; y++) {
        const one = annual('SPY', y),
          p = funds.SPY.at(december(y));
        const split = (sum(range(0, 11).map((j) => p / funds.SPY.at(december(y - 1) + j))) / 12 - 1) * 100;
        s.push(y, percent(one), percent(split), one === split ? '동률' : one > split ? '일시' : '분할');
        a.info =
          '매년 같은 투자금을 직전 연말에 모두 매수하거나 그때부터 12개월간 나눠 매수한 결과입니다. 대기 자금 이자는 제외합니다.';
      }
    if (i === 36) {
      const bonds = changes(monthlySeries('TLT'));
      for (let n = 100; n >= 0; n -= 20) {
        const values = [100];
        months.forEach((r, j) => values.push(values.at(-1) * (1 + (r * n + bonds[j] * (100 - n)) / 10000)));
        s.push(
          n + ' / ' + (100 - n),
          percent(((values.at(-1) / 100) ** (1 / 20) - 1) * 100),
          percent(drawdowns(values)[0]?.[3] ?? 0)
        );
      }
    }
  }

  // 직전 월말까지의 공통 기간만 사용한다. 지수 수익률은 배당·환율 제외.
  async function markets(a, load) {
    const { i, s } = a;
    const labels = {
      KOSPI: '코스피',
      KOSDAQ: '코스닥',
      SPX: 'S&P 500',
      NDX: '나스닥 100',
      N225: '닛케이 225',
      DJI: '다우존스',
      SOX: '필라델피아 반도체',
      HSI: '항셍',
      SSEC: '상하이종합',
    };
    const keys = {
      19: ['KOSPI', 'KOSDAQ', 'SPX'],
      20: ['KOSPI', 'SPX', 'N225'],
      21: ['KOSPI', 'KOSDAQ'],
      22: Object.keys(labels),
      23: ['KOSPI', 'KOSDAQ', 'SPX', 'NDX', 'N225', 'SOX'],
      24: ['KOSPI'],
    }[i];
    const raw = await Promise.all(keys.map((k) => load('chart/idx/' + k)));
    const latest = Math.min(...raw.map((x) => Math.floor(x.d.at(-1)[0] / 100)));
    const y = (a.year = Math.floor(latest / 100) - (latest % 100 === 1 ? 1 : 0));
    const m = (a.month = latest % 100 === 1 ? 12 : (latest % 100) - 1);
    check(m >= 1 && m <= 12);
    a.src = year2(y) + ' ' + m + '월 말 기준';
    a.info = '현지 거래일의 일별 종가로 계산한 가격지수입니다. 배당과 환율 효과는 제외합니다.';
    const series = raw.map((x) => {
      const from = i === 24 && m > 1 ? y * 100 + m - 1 : (y - 1) * 100 + 12;
      const rows = x.d.filter(([d]) => Math.floor(d / 100) >= from && Math.floor(d / 100) <= y * 100 + m);
      check(rows.length && rows.every(([d, p], j) => positive(p) && (!j || d > rows[j - 1][0])));
      const monthEnd = new Map(rows.map(([d, p]) => [Math.floor(d / 100), p]));
      check(monthEnd.has(from) && monthEnd.size === (i === 24 ? 2 : m + 1));
      const daily = rows.filter(([d]) => Math.floor(d / 100) > from);
      check(daily[0][0] % 100 <= 12 && daily.at(-1)[0] % 100 >= 20);
      return {
        monthly: [...monthEnd.values()],
        daily,
        prev: monthEnd.get(from),
        returns: changes([monthEnd.get(from), ...daily.map((r) => r[1])]),
      };
    });
    const list = series.map((r) => changes(r.monthly));
    if (i === 19) a.markets = series.map((r) => index100(r.monthly));
    if (i === 20) {
      s.push(...keys.map((k) => labels[k]));
      for (let j = 0; j < m; j++)
        s.push(j + 1 + '월', ...list.map((r) => (r[j] > 0 ? '+' : '') + r[j].toFixed(Math.abs(r[j]) < 0.05 ? 3 : 1)));
    }
    if (i === 21) {
      const [one, two] = series;
      check(
        one.daily.length === two.daily.length && one.daily.every((t, j) => t[0] === two.daily[j][0]),
        '두 시장의 거래일이 일치하지 않습니다.'
      );
      const c = [0, 0, 0, 0];
      one.returns.forEach((x, j) => {
        const z = two.returns[j];
        if (x && z) c[(x < 0 ? 2 : 0) + (z < 0 ? 1 : 0)]++;
      });
      a.days = one.daily.length;
      a.flat = a.days - sum(c);
      ['둘 다 상승', '코스피만 상승', '코스닥만 상승', '둘 다 하락'].forEach((l, j) => s.push(l, c[j] + '일'));
    }
    if (i === 22)
      a.vol = series
        .map(({ returns: r }, j) => {
          check(r.length > 1);
          const avg = sum(r) / r.length;
          return [labels[keys[j]], Math.sqrt(sum(r.map((x) => (x - avg) ** 2)) / (r.length - 1))];
        })
        .sort((u, v) => v[1] - u[1]);
    if (i === 23)
      list.forEach((r, j) => {
        const tag = (v) => r.indexOf(v) + 1 + '월  ' + percent(v);
        s.push(labels[keys[j]], tag(Math.min(...r)), tag(Math.max(...r)));
      });
    if (i === 24) {
      const weekday = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
      // 첫 주가 토·일뿐이면 빈 주를 생략해 거래일을 다섯 줄 안에 배치한다.
      a.offset = weekday === 6 ? -2 : weekday - 1;
      a.calendar = series[0].daily.map(([d], j) => {
        const slot = a.offset + (d % 100) - 1;
        check(slot % 7 < 5);
        return [slot % 7, Math.floor(slot / 7), series[0].returns[j]];
      });
    }
  }
  async function companies(a, load) {
    const { i, s } = a;
    if (i === 25) {
      const f = await load('flow/005930');
      const [y, m] = f.end.split('-').map(Number);
      check(
        [3, 6, 9, 12].includes(m) &&
          f.unit === '억원' &&
          [f.rev, f.cogs, f.sga, f.op].every(finite) &&
          positive(f.rev) &&
          [f.cogs, f.sga, f.op].every((v) => v >= 0) &&
          Math.abs(f.rev - f.cogs - f.sga - f.op) < 0.3
      );
      a.period = y + '년 ' + m / 3 + '분기 연결 실적';
      a.src = year2(y) + ' ' + m / 3 + '분기 기준';
      a.sam = [f.rev, f.cogs, f.sga, f.op].map((x) => x / 10000);
      a.codes = ['005930'];
      return;
    }
    a.codes = a.firms =
      i === 30
        ? ['005380', '000270']
        : ['005930', '000660', '005380', '000270', '035420', '035720', '066570', '051910'].slice(
            0,
            { 26: 2, 27: 8, 28: 1, 29: 6 }[i]
          );
    const data = await Promise.all(a.firms.map((k) => load(k)));
    const end = (a.year = Math.min(...data.map((r) => r.annual.at(-1).p)));
    check(Number.isInteger(end));
    a.src = year2(end) + ' 실적 기준';
    const annual = (k, y = end) => {
      const t = data[k].annual.find((t) => t.p === y);
      check(t);
      return t;
    };
    const decade = (fn) =>
      a.firms.map((_, k) =>
        range(end - 9, end).map((y) => {
          const v = fn(annual(k, y));
          check(finite(v));
          return v;
        })
      );
    if (i === 26)
      a.margin = decade((r) => {
        check(finite(r.op) && positive(r.rev));
        return (100 * r.op) / r.rev;
      });
    if (i === 30)
      a.cars = decade((r) => {
        check(positive(r.rev));
        return r.rev;
      }).map(index100);
    if (i === 28) {
      a.dps = decade((r) => r.dps_adj)[0];
      check(a.dps.every((v) => v >= 0) && Math.max(...a.dps) > 0);
    }
    if (i === 27) {
      s.push('기업', '매출', '영업이익', '방향');
      a.firms.forEach((c, j) => {
        const x = annual(j, end - 1),
          z = annual(j);
        check(
          positive(x.rev) && positive(z.rev) && positive(x.op) && positive(z.op),
          '영업이익이 양수인 두 해만 비교합니다.'
        );
        const v = rate(x.rev, z.rev),
          w = rate(x.op, z.op);
        s.push(names[c], percent(v), percent(w), v * w < 0 ? '엇갈림' : v * w === 0 ? '보합' : '같음');
      });
    }
    if (i === 29)
      a.firms.forEach((k, j) => {
        const { assets, liab, equity } = annual(j);
        check(positive(assets) && positive(liab) && positive(equity) && Math.abs(assets - liab - equity) < 1);
        s.push(names[k], [liab, equity].map((v) => ((v / assets) * 100).toFixed(1) + '%').join('   /   '));
      });
  }
  async function build(i, load, market) {
    const a = { i, s: [], codes: [], src: '', info: '' };
    if (i <= 12) await caps(a, load, market);
    else if (i <= 18 || i >= 31) await investing(a, load);
    else if (i <= 24) await markets(a, load);
    else await companies(a, load);
    check(!/NaN|Infinity|undefined/.test(JSON.stringify(a.s)));
    return a;
  }
  function install({ cards, menu, read, img, market, titlesById }) {
    groups.forEach((group, j) => {
      const entries = definitions.slice(j * 6, j * 6 + 6);
      menu.push([group, entries.map((r) => r[0])]);
      entries.forEach(([id, name], k) => {
        const n = j * 6 + k + 1,
          title = titles[n - 1],
          icon = [25, 28].includes(n) ? '🏢' : title.split(' ')[0];
        titlesById[id] = (_, r) => r?.o?.h1 || title;
        const label = String(n).padStart(2, '0') + ' ' + name;
        cards.push({
          id,
          name: label,
          icon,
          async build() {
            const data = await build(
              n,
              async (path) => {
                const obj = await read('./data/' + path + '.json');
                check(obj, '자료를 불러오지 못했습니다. 다시 열어 주세요.');
                return obj;
              },
              market
            );
            const logos = {};
            await Promise.all(
              [...new Set(data.codes)].map(async (code) => {
                if (/^[A-Z0-9.-]+$/.test(code))
                  logos[code] = await img('./logo/' + (/^\d/.test(code) ? 'kr' : 'us') + '/' + code + '.png');
              })
            );
            const h1 = n === 24 ? title.replace('11월', data.month + '월') : title;
            return { fn: 'investment', o: { h1, data, logos }, src: data.src, noSrc: n === 18, info: data.info };
          },
        });
      });
    });
  }
  root.InvestmentCards = { build, install, definitions, drawdowns };
})(typeof window === 'undefined' ? module.exports : window);
