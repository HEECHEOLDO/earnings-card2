// 승인된 재무 카드 번호는 공유 주소와 편집 기록의 영구 식별자다.
(function () {
  'use strict';
  const names = {
    AMZN: '아마존',
    META: '메타',
    NFLX: '넷플릭스',
    GOOGL: '알파벳',
    UBER: '우버',
    ABNB: '에어비앤비',
    PLTR: '팔란티어',
    KO: '코카콜라',
    MCD: '맥도날드',
    PYPL: '페이팔',
    CMG: '치폴레',
    VRT: '버티브',
    ISRG: '인튜이티브',
    LMT: '록히드마틴',
    MRK: '머크',
    PFE: '화이자',
    IBM: 'IBM',
    UPS: 'UPS',
    DASH: '도어대시',
    MAR: '메리어트',
    HLT: '힐튼',
    NOW: '서비스나우',
    LLY: '일라이 릴리',
    VZ: '버라이즌',
    TMUS: 'T모바일',
    SHOP: '쇼피파이',
    GE: 'GE 에어로',
    SNAP: '스냅',
    RBLX: '로블록스',
    AXON: '액손',
    '005930': '삼성전자',
    '000660': 'SK하이닉스',
  };
  const pool =
    'GOOGL AMZN META NFLX KO MCD PLTR UBER ABNB PYPL CMG VRT ISRG LMT MRK PFE IBM UPS DASH MAR HLT NOW LLY VZ TMUS';
  // 번호, 제목 두 줄, 비교 대상. 숫자는 종목별 실적 파일에서만 읽는다.
  const rows = [
    [1, '코카콜라 vs 맥도날드', '매출 100달러당 순이익', 'KO MCD'],
    [2, 'SK하이닉스', '석 달 만에 작년 매출 돌파', '000660'],
    [3, '넷플릭스', '전년 대비 성장률', 'NFLX'],
    [4, '삼성전자', '100원 팔면 영업이익은?', '005930'],
    [5, '아마존 vs 메타', '영업이익은 누가 앞설까?', 'AMZN META'],
    [6, 'SK하이닉스', '영업이익률이 1%p 오르면?', '000660'],
    [7, '미국 7개사', '매출과 영업이익 순위', 'AMZN META NFLX GOOGL UBER ABNB PLTR'],
    [8, '미국 기술주 7곳', '매출 성장률과 영업이익률', 'AMZN META NFLX GOOGL UBER ABNB PLTR'],
    [9, '미국 6개사', '더 팔고도 덜 남긴 곳은?', 'META ABNB AMZN NFLX GOOGL UBER'],
    [10, '미국 7개사', '영업이익 비중', 'AMZN META NFLX GOOGL UBER ABNB PLTR'],
    [11, '아마존', '100달러 팔면 영업이익은?', 'AMZN'],
    [12, '삼성전자 영업이익', '매출과 이익률의 영향', '005930'],
    [13, '삼성전자 vs SK하이닉스', '영업이익 추이 (1분기=100)', '005930 000660'],
    [14, '미국 7개사', '매출과 이익 증감률', 'AMZN META NFLX GOOGL UBER ABNB PLTR'],
    [15, '미국 7개사', '영업이익률 변화', 'AMZN META NFLX GOOGL UBER ABNB PLTR'],
    [16, '넷플릭스 vs 아마존', '매출 100달러당 영업이익', 'NFLX AMZN'],
    [17, '아마존 vs 메타', '매출과 영업이익률', 'AMZN META'],
    [18, '삼성전자 vs SK하이닉스', '3분기 실적 비교', '005930 000660'],
    [19, '코카콜라 vs 넷플릭스', '매출과 순이익 비교', 'KO NFLX'],
    [20, '미국 7개사', '매출 100달러당 순이익', 'AMZN META NFLX GOOGL UBER ABNB PLTR'],
    [21, '삼성전자 vs SK하이닉스', '영업이익률 격차', '005930 000660'],
    [22, '넷플릭스', '매출에서 비용을 빼면?', 'NFLX'],
    [23, '삼성전자 vs SK하이닉스', '1~3분기 누적 매출', '005930 000660'],
    [24, '삼성전자 vs SK하이닉스', '1~9월 영업이익 중 3분기 몫', '005930 000660'],
    [25, '맥도날드 vs 치폴레', '순이익률이 높은 곳은?', 'MCD CMG'],
    [26, '코카콜라 vs 맥도날드', '순이익은 누가 앞설까?', 'KO MCD'],
    [27, '메리어트 vs 힐튼', '매출과 순이익률 비교', 'MAR HLT'],
    [28, '알파벳 vs 메타', '순이익 차이는?', 'GOOGL META'],
    [29, '우버 vs 도어대시', '순이익률 비교', 'UBER DASH'],
    [30, '일라이 릴리 vs 화이자', '순이익 격차는?', 'LLY PFE'],
    [31, '버라이즌 vs T모바일', '두 회사의 순이익률은?', 'VZ TMUS'],
    [32, '에어비앤비 vs 힐튼', '순이익률 차이는?', 'ABNB HLT'],
    [33, '팔란티어 vs 서비스나우', '순이익률 격차는?', 'PLTR NOW'],
    [34, '아마존 vs 쇼피파이', '매출과 순이익률 비교', 'AMZN SHOP'],
    [35, '코카콜라', '매출 100달러당 순이익', 'KO'],
    [36, '맥도날드', '매출 100달러당 순이익', 'MCD'],
    [37, '팔란티어', '매출 100달러당 순이익', 'PLTR'],
    [38, '쇼피파이', '매출 100달러당 순이익', 'SHOP'],
    [39, '넷플릭스', '매출 100달러당 순이익', 'NFLX'],
    [40, '도어대시', '매출 100달러당 순이익', 'DASH'],
    [41, '일라이 릴리', '매출 100달러당 순이익', 'LLY'],
    [42, '알파벳', '매출 100달러당 순이익', 'GOOGL'],
    [43, '버티브', '매출 100달러당 순이익', 'VRT'],
    [44, 'IBM', '매출 100달러당 순이익', 'IBM'],
    [45, '메타', '매출은 늘고 순이익은 줄었다', 'META'],
    [46, '에어비앤비', '매출은 늘고 순이익은 줄었다', 'ABNB'],
    [47, '힐튼', '매출은 늘고 순이익은 줄었다', 'HLT'],
    [48, '록히드마틴', '매출은 늘고 순이익은 줄었다', 'LMT'],
    [49, '버라이즌', '매출은 늘고 순이익은 줄었다', 'VZ'],
    [50, 'T모바일', '매출은 늘고 순이익은 줄었다', 'TMUS'],
    [51, '쇼피파이', '매출은 늘고 순이익은 줄었다', 'SHOP'],
    [52, '액손', '매출은 늘고 순이익은 줄었다', 'AXON'],
    [53, '화이자', '매출과 순이익 모두 감소', 'PFE'],
    [54, 'UPS', '매출과 순이익 모두 감소', 'UPS'],
    [55, '매출', '25곳 중 상위 6곳', 'pool'],
    [56, '순이익', '25곳 중 상위 6곳', 'pool'],
    [57, '매출 증가율', '25곳 중 상위 6곳', 'pool'],
    [58, '순이익률', '25곳 중 상위 6곳', 'pool'],
    [59, '순이익률 상승폭', '25곳 중 상위 6곳', 'pool'],
    [60, '순이익률 하락폭', '25곳 중 상위 6곳', 'pool'],
    [61, '매출 증가액', '25곳 중 상위 6곳', 'pool'],
    [62, '순이익 증가액', '25곳 중 상위 6곳', 'pool'],
    [63, '순이익 감소액', '25곳 중 상위 6곳', 'pool'],
    [64, '순이익 증가율', '25곳 중 상위 6곳', 'pool'],
    [65, '아마존 vs 알파벳', '순이익률이 1%p 오르면?', 'AMZN GOOGL'],
    [66, '메타 vs 넷플릭스', '순이익률이 1%p 오르면?', 'META NFLX'],
    [67, '우버 vs 에어비앤비', '순이익률이 1%p 오르면?', 'UBER ABNB'],
    [68, '팔란티어 vs 서비스나우', '순이익률이 1%p 오르면?', 'PLTR NOW'],
    [69, '코카콜라 vs 맥도날드', '순이익률이 1%p 오르면?', 'KO MCD'],
    [70, '페이팔 vs 쇼피파이', '순이익률이 1%p 오르면?', 'PYPL SHOP'],
    [71, '버라이즌 vs T모바일', '순이익률이 1%p 오르면?', 'VZ TMUS'],
    [72, '일라이 릴리 vs 머크', '순이익률이 1%p 오르면?', 'LLY MRK'],
    [73, '힐튼 vs 메리어트', '순이익률이 1%p 오르면?', 'HLT MAR'],
    [74, '도어대시 vs 치폴레', '순이익률이 1%p 오르면?', 'DASH CMG'],
    [75, '알파벳 순이익', '매출과 이익률의 영향', 'GOOGL'],
    [76, '아마존 순이익', '매출과 이익률의 영향', 'AMZN'],
    [77, '메타 순이익', '매출과 이익률의 영향', 'META'],
    [78, '넷플릭스 순이익', '매출과 이익률의 영향', 'NFLX'],
    [79, '팔란티어 순이익', '매출과 이익률의 영향', 'PLTR'],
    [80, '우버 순이익', '매출과 이익률의 영향', 'UBER'],
    [81, '에어비앤비 순이익', '매출과 이익률의 영향', 'ABNB'],
    [82, '인튜이티브 순이익', '매출과 이익률의 영향', 'ISRG'],
    [83, '일라이 릴리 순이익', '매출과 이익률의 영향', 'LLY'],
    [84, '도어대시 순이익', '매출과 이익률의 영향', 'DASH'],
    [85, '숙박 3사', '회사별 순이익 비중', 'ABNB HLT MAR'],
    [86, '플랫폼 3사', '회사별 순이익 비중', 'UBER DASH ABNB'],
    [87, '광고·콘텐츠 3사', '회사별 순이익 비중', 'GOOGL META NFLX'],
    [88, '소프트웨어 3사', '회사별 순이익 비중', 'PLTR NOW IBM'],
    [89, '제약 3사', '회사별 순이익 비중', 'LLY MRK PFE'],
    [90, '외식·음료 3사', '회사별 순이익 비중', 'KO CMG MCD'],
    [91, '온라인 거래 3사', '회사별 순이익 비중', 'AMZN SHOP PYPL'],
    [92, '미국 통신 2사', '회사별 순이익 비중', 'VZ TMUS'],
    [93, '여행·이동 4사', '회사별 순이익 비중', 'ABNB MAR HLT UBER'],
    [94, '빅테크 3사', '회사별 순이익 비중', 'GOOGL META AMZN'],
    [95, '팔란티어 2년 실적', '영업이익률은 얼마나 올랐나?', 'PLTR'],
    [96, '알파벳 2년 실적', '순이익이 영업이익을 넘었다', 'GOOGL'],
    [97, '메타 2년 실적', '매출과 순이익의 엇갈림', 'META'],
    [98, '넷플릭스 2년 실적', '순이익률은 얼마나 올랐나?', 'NFLX'],
    [99, '아마존 2년 실적', '두 이익률의 격차는?', 'AMZN'],
    [100, '우버 2년 실적', '순이익이 영업이익보다 크다', 'UBER'],
    [101, '에어비앤비 2년 실적', '매출은 늘고 이익률은 하락', 'ABNB'],
    [102, '인튜이티브 2년 실적', '매출과 이익률의 변화', 'ISRG'],
    [103, '스냅 2년 실적', '순손실은 얼마나 줄었나?', 'SNAP'],
    [104, '로블록스 2년 실적', '매출도 손실도 늘었다', 'RBLX'],
    [105, '숙박 3사', '매출 100달러당 순이익', 'ABNB HLT MAR'],
    [106, '플랫폼 3사', '매출 100달러당 순이익', 'UBER DASH ABNB'],
    [107, '광고·콘텐츠 3사', '매출 100달러당 순이익', 'GOOGL META NFLX'],
    [108, '소프트웨어 3사', '매출 100달러당 순이익', 'PLTR NOW IBM'],
    [109, '제약 3사', '매출 100달러당 순이익', 'LLY MRK PFE'],
    [110, '외식·음료 3사', '매출 100달러당 순이익', 'KO CMG MCD'],
    [111, '온라인 거래 3사', '매출 100달러당 순이익', 'AMZN SHOP PYPL'],
    [112, '미국 통신 2사', '매출 100달러당 순이익', 'VZ TMUS'],
    [113, '여행·이동 4사', '매출 100달러당 순이익', 'ABNB MAR HLT UBER'],
    [114, '빅테크 3사', '매출 100달러당 순이익', 'GOOGL META AMZN'],
    [115, '삼성전자 매출', '분기별 비중', '005930'],
    [116, '삼성전자 영업이익', '분기별 비중', '005930'],
    [117, '삼성전자 3분기', '작년 동기보다 얼마나 늘었나?', '005930'],
    [118, '삼성전자 영업비용', '매출 100원당 얼마?', '005930'],
    [119, '삼성전자', '올해 9개월 vs 작년 한 해', '005930'],
    [120, 'SK하이닉스 매출', '분기별 비중', '000660'],
    [121, 'SK하이닉스 영업이익', '분기별 비중', '000660'],
    [122, 'SK하이닉스 3분기', '작년 동기보다 얼마나 늘었나?', '000660'],
    [123, 'SK하이닉스 영업비용', '매출 100원당 얼마?', '000660'],
    [124, 'SK하이닉스', '올해 9개월 vs 작년 한 해', '000660'],
    [125, '알파벳 혼자서', '두 회사 순이익을 넘을까?', 'GOOGL AMZN META'],
    [126, '코카콜라 순이익', '맥도날드 몇 배일까?', 'KO MCD'],
    [127, '빅테크 3사', '하루 평균 순이익', 'GOOGL AMZN META'],
    [128, '넷플릭스 1년 매출', '아마존의 며칠치일까?', 'NFLX AMZN'],
    [129, '팔란티어 vs 넷플릭스', '순이익률 역전', 'PLTR NFLX'],
    [130, '에어비앤비 vs 힐튼', '매출은 비슷한데 순이익은?', 'ABNB HLT'],
    [131, '메타 순이익', '작년 수준을 회복하려면?', 'META'],
    [132, '스냅 vs 로블록스', '매출 100달러당 순손실', 'SNAP RBLX'],
    [133, '아마존 매출', '네 회사를 합치면?', 'AMZN GOOGL META NFLX UBER'],
    [134, '알파벳 vs 팔란티어', '매출 성장률과 증가액', 'GOOGL PLTR'],
    [135, '넷플릭스', '매출 100달러 늘 때 이익은?', 'NFLX'],
    [136, '순이익 2배 이상', '25곳 중 딱 3곳', 'pool'],
    [137, '메타의 성적표', '매출과 이익, 얼마나 변했나?', 'META'],
    [138, '아마존 vs 메타', '매출부터 순이익까지', 'AMZN META'],
    [139, '코카콜라 vs 맥도날드', '순이익 1천억 원까지 몇 시간?', 'KO MCD'],
    [140, '빅테크 3사', '매출 비중과 순이익 비중', 'AMZN GOOGL META'],
    [141, '넷플릭스', '매출 100달러당 영업이익', 'NFLX'],
    [142, '빅테크 3사', '순이익은 얼마나 늘었나?', 'GOOGL AMZN META'],
    [143, '삼성전자 vs SK하이닉스', '하루 평균 영업이익', '005930 000660'],
    [144, '삼성전자 vs SK하이닉스', '영업이익률, 1년 전과 비교', '005930 000660'],
    [145, '빅테크 3사', '1분마다 남기는 순이익', 'GOOGL AMZN META'],
    [146, '일상 속 세 기업', '1분마다 남기는 순이익', 'NFLX KO MCD'],
    [147, '온라인 플랫폼 3사', '1분마다 남기는 순이익', 'AMZN META NFLX'],
    [148, '메타의 1년', '매출부터 순이익까지', 'META'],
    [149, '넷플릭스의 1년', '매출부터 순이익까지', 'NFLX'],
    [150, '아마존의 1년', '매출부터 순이익까지', 'AMZN'],
    [151, '알파벳 vs 메타', '하루 순이익 차이는?', 'GOOGL META'],
    [152, '아마존 vs 알파벳', '하루 순이익 차이는?', 'AMZN GOOGL'],
    [153, '넷플릭스 vs 메타', '하루 순이익 차이는?', 'NFLX META'],
  ];
  // 카드별 원자료만 읽는다. 결산일과 단위가 다른 숫자는 한 그래프에 섞지 않는다.
  const topics = [
    ['추천 비교', [128, 125, 129, 130, 133, 126, 127, 134, 135, 131, 132, 136]],
    ['분당 순이익', [145, 146, 147]],
    ['기업의 1년', [148, 149, 150]],
    ['하루 격차', [151, 152, 153]],
    ['실적 한 컷', [137, 138, 139, 140, 141, 142, 143, 144]],
    ['한눈에 보는 실적', [1, 5, 2, 3, 4, 6, 7, 8, 9, 10, 11, 12]],
    ['실적 비교와 추이', [13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24]],
    ...[
      '라이벌 기업',
      '100달러당 순이익',
      '엇갈린 실적',
      '25개사 순위',
      '이익률 1%p의 효과',
      '순이익 변화',
      '업종별 순이익 비중',
      '2년 실적표',
      '업종별 순이익률',
      '국내 분기 실적',
    ].map((title, i) => [title, Array.from({ length: 10 }, (_, j) => 25 + i * 10 + j)]),
  ];
  const list = topics.flatMap(([topic, ids]) =>
    ids.map((id) => {
      const [, title, sub, symbols] = rows.find((row) => row[0] === id);
      const keys = (symbols === 'pool' ? pool : symbols).split(' ');
      const code = String(id).padStart(3, '0');
      const terms = keys.length > 8 ? '' : keys.map((k) => names[k] + ' ' + k).join(' ');
      return {
        id,
        topic,
        keys,
        code,
        title,
        sub,
        label: code + ' · ' + title + ' · ' + sub,
        terms: topic + ' ' + terms,
      };
    }),
  );
  const additions = [...(window.FinanceStories?.list || []), ...(window.FinanceSeries?.list || [])];
  for (const card of additions) {
    let entry = topics.find(([name]) => name === card.topic);
    if (!entry) {
      entry = [card.topic, []];
      topics.push(entry);
    }
    entry[1].push(card.id);
    list.push(card);
  }
  function ensure(value) {
    if (!value) throw Error('같은 결산 기간의 실적 자료를 확인해 주세요.');
  }
  function one(rows, test) {
    const found = rows.filter(test);
    ensure(found.length === 1);
    return found[0];
  }
  function domestic(d) {
    const result = {};
    for (const [y, q] of [
      [2025, 3],
      [2026, 1],
      [2026, 2],
      [2026, 3],
      [2025, 0],
    ]) {
      const row = q ? one(d.quarterly, (r) => r.y === y && r.q === q) : one(d.annual, (r) => r.p === y);
      ensure(Number.isFinite(row.rev) && row.rev > 0 && Number.isFinite(row.op) && row.op > 0);
      result[y + (q ? 'Q' + q : 'FY')] = [row.rev / 10000, row.op / 10000];
    }
    return result;
  }
  // 기사형 제목과 특정 분기 비교는 승인 당시 기간을 유지한다.
  // 반복 사용 가능한 비교표는 두 해가 모두 있는 최신 공통 연도로 이동한다.
  function annualPeriod(id, files) {
    const rolling =
      [1, 3, 5, 7, 10, 11, 14, 16, 17, 19, 22, 125, 126, 127, 130, 133, 134].includes(id) ||
      (id >= 137 && id <= 142) || id >= 145 ||
      (id >= 25 && id <= 44) ||
      (id >= 65 && id <= 94) ||
      (id >= 105 && id <= 114);
    if (!rolling) return 2025;
    const years = files[0].annual
      .map((r) => r.p)
      .filter(
        (y) =>
          Number.isInteger(y) &&
          y >= 2025 &&
          files.every((d) => d.annual.some((r) => r.p === y) && d.annual.some((r) => r.p === y - 1)),
      );
    ensure(years.length);
    return Math.max(...years);
  }
  function annual(d, id, year) {
    const op = [3, 5, 7, 8, 10, 11, 14, 15, 16, 17, 22, 135, 137, 138, 141, 148, 149, 150].includes(id) || (id >= 95 && id <= 102);
    return [year - 1, year].map((y) => {
      const r = one(d.annual, (row) => row.p === y);
      ensure(Number.isFinite(r.rev) && r.rev > 0 && Number.isFinite(r.ni) && (!op || Number.isFinite(r.op)));
      if (id !== 132 && id !== 103 && id !== 104) ensure(r.ni > 0);
      return [r.rev, op ? r.op : null, r.ni];
    });
  }
  // 과거 실적도 열람 시점의 한 환율로 환산한다. 비율과 순위는 원자료에서 계산한다.
  function needsRate(id) {
    if (id >= 154) return false;
    return [3, 5, 10, 17, 19, 22, 55, 56, 61, 62, 63, 125, 126, 127, 128, 130, 131,
      133, 134, 135, 136, 138, 139, 142].includes(id) || (id >= 25 && id <= 34) ||
      (id >= 45 && id <= 54) || (id >= 65 && id <= 104) || id >= 145;
  }
  function quote(doc, now = Date.now()) {
    const today = new Date(now + 9 * 3600e3).toISOString().slice(0, 10);
    const dates = Object.keys(doc?.rates || {}).filter(day => /^\d{4}-\d{2}-\d{2}$/.test(day) &&
      day <= today && Number.isFinite(Date.parse(day)) && new Date(day).toISOString().startsWith(day));
    const day = dates.sort().pop(), rate = doc?.rates?.[day];
    if (!day || !Number.isFinite(rate) || rate <= 0 || Date.parse(today) - Date.parse(day) > 7 * 864e5)
      throw Error('최근 원·달러 환율을 확인할 수 없습니다.');
    return {day, rate, label: '환율 ' + day.slice(2).replaceAll('-', '.') + ' ' +
      rate.toLocaleString('ko-KR', {maximumFractionDigits: 2}) + '원'};
  }
  // 입력은 SEC 백만 달러. 단위를 고르기 전에는 반올림하지 않는다.
  function won(million, fx, signed = false) {
    if (!Number.isFinite(million) || !Number.isFinite(fx?.rate) || fx.rate <= 0) throw Error('환산 자료 누락');
    const v = million * fx.rate;
    // 1분 순이익처럼 작은 금액은 억 단위 반올림으로 순위가 같아 보이지 않게 한다.
    if (Math.abs(v) >= 100 && Math.abs(v) < 1000) {
      const man = Math.round(Math.abs(v) * 100), rest = man % 10000;
      const sign = v < 0 ? '-' : signed ? '+' : '';
      return sign + Math.floor(man / 10000) + '억' +
        (rest ? ' ' + rest.toLocaleString('ko-KR') + '만' : '') + ' 원';
    }
    const [divisor, unit] = Math.abs(v) >= 1e6 ? [1e6, '조 원'] :
      Math.abs(v) >= 100 ? [100, '억 원'] : Math.abs(v) >= .01 ? [.01, '만 원'] : [.000001, '원'];
    return (signed && v > 0 ? '+' : '') + (v / divisor).toLocaleString('ko-KR', {
      maximumFractionDigits: 0,
    }) + unit;
  }
  async function build(code, read, image, snapshot) {
    const item = list.find((r) => r.code === code);
    ensure(item);
    if (item.series) return window.FinanceSeries.build(item, read, image);
    if (item.ref) return window.FinanceStories.build(item, read, image);
    const { id, title, sub, keys } = item;
    const kr = keys[0].startsWith('0');
    const files = await Promise.all(keys.map((k) => read('./data/' + (kr ? '' : 'us/') + k + '.json')));
    files.forEach((d, i) =>
      ensure(
        d &&
          d.code === keys[i] &&
          Array.isArray(d.annual) &&
          (kr ? Array.isArray(d.quarterly) : d.currency === 'USD' && d.unit === '백만달러' && d.fye === 12),
      ),
    );
    if (id === 143 || id === 144) {
      // 두 회사가 모두 공시한 가장 최근 분기만 사용한다. 한쪽의 전년 동기 누락도 차단한다.
      ensure(files.every((d) => d.fy_end === 12 && !d.calendar_change && !d.noRev));
      const periods = files[0].quarterly.filter(({ y, q }) =>
        Number.isInteger(y) && Number.isInteger(q) && q >= 1 && q <= 4 &&
        files.every((d) => d.quarterly.some((r) => r.y === y && r.q === q)));
      ensure(periods.length);
      const { y, q } = periods.sort((a, b) => b.y - a.y || b.q - a.q)[0];
      const D = {};
      files.forEach((d) => {
        D[d.code] = [y - 1, y].map((yr) => {
          const row = one(d.quarterly, (r) => r.y === yr && r.q === q);
          ensure(Number.isFinite(row.rev) && row.rev > 0 && Number.isFinite(row.op) &&
            row.op > 0 && row.op <= row.rev && (!row.end_month || row.end_month === q * 3));
          return [row.rev, row.op]; // 억원
        });
      });
      const img = {};
      await Promise.all(keys.map(async (k) => {
        img[k] = await image('./logo/kr/' + k + '.png');
        ensure(img[k]);
      }));
      const src = y + '년 ' + q + '분기 기준';
      return { fn: 'finance', o: { id, keys, names, D, img, year: y, quarter: q, h1: title + ' / ' + sub },
        src, info: '국내 연결 실적 · ' + src };
    }
    const year = kr ? 2026 : annualPeriod(id, files);
    const D = Object.fromEntries(keys.map((k, i) => [k, kr ? domestic(files[i]) : annual(files[i], id, year)]));
    if (id === 141) ensure(D.NFLX.every(([rev, op]) => op >= 0 && op <= rev));
    if (id === 137 || id === 138 || (id >= 148 && id <= 150)) ensure(keys.every((k) => D[k].every((r) => r[1] > 0)));
    const paths = keys.map((k) => [k, './logo/' + (kr ? 'kr' : 'us') + '/' + k + '.png']);
    const photo = [1, 19, 25, 26, 35, 36, 69, 126, 139].includes(id);
    if (photo) {
      if (keys.includes('KO')) paths.push(['bottle', './img/finance/bottle.png']);
      if (keys.includes('MCD')) paths.push(['bigmac', './img/finance/bigmac.png']);
    }
    const img = Object.fromEntries(
      await Promise.all(
        paths.map(async ([k, path]) => {
          const im = await image(path);
          if (!im) throw Error('로고 또는 제품 사진을 불러오지 못했습니다.');
          return [k, im];
        }),
      ),
    );
    const fx = needsRate(id) ? snapshot || quote(await read('./data/fx_kr.json')) : null;
    const src = kr ? (id === 13 ? '2026년 1~3분기 기준' : '2026년 3분기 기준') : year + '년 12월 결산 기준' + (fx ? ' · ' + fx.label : '');
    return {
      fn: 'finance',
      o: { id, keys, names, D, img, year, fx, h1: title + ' / ' + sub },
      src,
      info: kr ? '국내 연결 실적 · 2026년 3분기 비교' : '미국 SEC 연간 실적 · ' + year + '년 12월 결산' + (fx ? ' · 하나은행 매매기준율 · ' + fx.label : ''),
    };
  }
  function install({ cards, menu, read, img }) {
    cards.push({
      id: 'finance',
      name: '기업 재무',
      icon: '📊',
      opts: list.map((r) => [r.code, r.label]),
      build: (code, snapshot) => build(code, read, img, snapshot),
    });
    menu.unshift(['기업 재무', ['finance']]);
  }
  function controls(box, code, choose) {
    const index = list.findIndex((x) => x.code === code),
      current = list[index];
    function select(label, items, value, change) {
      const el = document.createElement('select');
      el.setAttribute('aria-label', label);
      for (const [k, v] of items) el.add(new Option(v, k));
      el.value = value;
      el.onchange = () => change(el.value);
      return el;
    }
    const category = select(
      '기업 재무 주제',
      topics.map(([t, ids]) => [t, t + ' · ' + ids.length + '장']),
      current.topic,
      (v) => choose(list.find((x) => x.topic === v).code),
    );
    const entries = list.filter((x) => x.topic === current.topic).map((x) => [x.code, x.label]);
    const card = select('재무 카드 선택', entries, code, choose);
    const nav = document.createElement('div');
    nav.className = 'finance-nav';
    const count = document.createElement('span');
    count.setAttribute('aria-live', 'polite');
    count.textContent = '주제 내 ' + (card.selectedIndex + 1) + ' / ' + entries.length;
    function button(step) {
      const b = document.createElement('button');
      b.className = 'chip';
      b.textContent = step < 0 ? '‹ 이전' : '다음 ›';
      b.onclick = () => choose(entries[(card.selectedIndex + step + entries.length) % entries.length][0]);
      return b;
    }
    nav.append(button(-1), count, button(1));
    box.append(category, card, nav);
  }
  window.FinanceCards = { install, controls, list, quote, won, needsRate };
})();
