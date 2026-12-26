// 검증된 2025 결산 특집. 번호는 153개 기존 카드 뒤에 부여하며 시안 번호와 분리한다.
(function () {
  'use strict';
  const specs = [
    [1, '기업 맞대결', '삼성전자 vs SK하이닉스', '분기별 영업이익, 누가 앞섰나', '005930 000660', 'duel'],
    [2, '기업 맞대결', '현대차 vs 기아', '매출 1만 원에서 남은 영업이익', '005380 000270', 'mirror'],
    [5, '기업 맞대결', '코카콜라 vs 펩시코', '10년간 순이익 승자는?', 'KO PEP', 'wins'],
    [7, '기업 맞대결', '스타벅스 vs 맥도날드', '매출 1만 원당 영업이익', 'SBUX MCD', 'duopic'],
    [9, '시간으로 본 실적', '삼성전자의 1초', '영업이익을 시간으로 나누면', '005930', 'clock'],
    [
      11,
      '시간으로 본 실적',
      '국내 10사, 한 시간에',
      '시간당 영업이익 순위',
      '005930 000660 015760 005380 000270 066570 035420 028260 012330 009540',
      'bars',
    ],
    [
      12,
      '시간으로 본 실적',
      '1조 원을 벌기까지',
      '영업이익 1조 원에 걸리는 시간',
      '000660 005930 015760 005380 000270',
      'bars',
    ],
    [
      13,
      '시간으로 본 실적',
      '연봉 5천만 원이라면',
      '같은 영업이익을 내는 시간',
      '000660 005930 015760 005380 035420',
      'bars',
    ],
    [
      15,
      '시간으로 본 실적',
      '국내 10사의 하루',
      '하루 평균 매출이 큰 순서',
      '005930 000660 015760 005380 000270 066570 035420 028260 012330 009540',
      'bars',
    ],
    [
      16,
      '시간으로 본 실적',
      '하루 영업이익 1천억',
      '삼성과 하이닉스의 하루 평균',
      '005930 000660',
      'bubble',
    ],
    [
      17,
      '이익의 반전',
      '매출은 늘고 이익은 줄고',
      '전년 대비 매출과 영업이익',
      '005380 000270 066570 352820',
      'tworows',
    ],
    [
      19,
      '이익의 반전',
      '삼성전자 vs SK하이닉스',
      '영업이익과 순이익의 승자는?',
      '005930 000660',
      'compare',
    ],
    [
      23,
      '이익의 반전',
      '매출 1위가 이익도 1위?',
      '5개사의 순위 뒤집기',
      '005930 000660 005380 000270 015760',
      'slope',
    ],
    [24, '이익의 반전', '적자에서 47조 원까지', 'SK하이닉스 영업이익', '000660', 'signed'],
    [37, '배당 계산', '월 100만 원 배당', '가정 배당률별 세전 필요 원금', '', 'bars'],
    [38, '배당 계산', '월 300만 원 배당', '가정 배당률별 세전 필요 원금', '', 'bars'],
    [39, '배당 계산', '배당으로 원금만큼', '배당률이 같다면 몇 년 걸릴까?', '', 'bars'],
    [47, '사업별 매출', '애플의 매출 구성', '아이폰과 서비스가 차지한 몫', 'AAPL', 'ring'],
    [50, '사업별 매출', '아마존의 이익은 어디서?', 'AWS가 차지한 몫', 'AMZN', 'rings'],
    [
      64,
      '기업 맞대결',
      '영업이익 선두의 변화',
      '하이닉스와 완성차 2사의 순위',
      '000660 005380 000270',
      'bump',
    ],
    [65, '기업 맞대결', '삼성전자 vs SK하이닉스', '분기별 영업이익률', '005930 000660', 'radar'],
  ];
  const names = {
    '005930': '삼성전자',
    '000660': 'SK하이닉스',
    '005380': '현대차',
    '000270': '기아',
    '015760': '한국전력',
    '066570': 'LG전자',
    '035420': '네이버',
    '028260': '삼성물산',
    '012330': '현대모비스',
    '009540': 'HD한국조선해양',
    352820: '하이브',
    AAPL: '애플',
    AMZN: '아마존',
    GOOGL: '알파벳',
    MSFT: 'MS',
    META: '메타',
    NVDA: '엔비디아',
    AMD: 'AMD',
    TSLA: '테슬라',
    KO: '코카콜라',
    PEP: '펩시코',
    MCD: '맥도날드',
    SBUX: '스타벅스',
  };
  const list = specs.map(([ref, topic, title, sub, symbols, kind], index) => {
    const id = 154 + index,
      code = String(id),
      keys = symbols ? symbols.split(' ') : [];
    return {
      id,
      code,
      ref,
      topic,
      title,
      sub,
      kind,
      keys,
      label: code + ' · ' + title + ' · ' + sub,
      terms: [
        topic,
        ...keys,
        ...keys.map((k) => names[k]),
        ref === 47
          ? '아이폰 서비스'
          : ref === 50
            ? '클라우드 AWS'
            : ref === 65
              ? '반도체'
              : ref === 39
                ? '배당수익률'
                : '',
      ].join(' '),
    };
  });
  const num = (n) => Math.round(n).toLocaleString('ko-KR');
  function ensure(x) {
    if (!x) throw Error('결산 기간과 원자료를 확인해 주세요.');
  }
  function one(a, fn) {
    const r = a.filter(fn);
    ensure(r.length === 1);
    return r[0];
  }
  const firm = (k) => /^\d{6}$/.test(k);
  async function build(spec, read, image) {
    const { ref, keys, title, sub, kind } = spec;
    const docs = {},
      img = {};
    await Promise.all(
      keys.map(async (k) => {
        const kr = firm(k);
        const [d, logo] = await Promise.all([
          read('./data/' + (kr ? '' : 'us/') + k + '.json'),
          image('./logo/' + (kr ? 'kr' : 'us') + '/' + k + '.png'),
        ]);
        ensure(d?.code === k && logo && Array.isArray(d.annual));
        if (kr) ensure(d.fy_end === 12 && !d.calendar_change && !d.noRev);
        else
          ensure(
            d.currency === 'USD' &&
              d.unit === '백만달러' &&
              d.fye === ({ AAPL: 9, NVDA: 1, MSFT: 6, SBUX: 9 }[k] || 12),
          );
        docs[k] = d;
        img[k] = logo;
      }),
    );
    // 같은 회계연도의 실제 분기 4개와 연간값을 비교한다. 반올림 오차는 억 원 단위에서만 허용한다.
    function quarters(k, field, year) {
      return [1, 2, 3, 4].map((q) => {
        const r = one(docs[k].quarterly, (r) => r.y === year && r.q === q);
        ensure(Number.isFinite(r[field]) && (!r.end_month || r.end_month === q * 3));
        return r[field];
      });
    }
    function val(k, field = 'op', y = 2025) {
      const a = one(docs[k].annual, (r) => r.p === y)[field];
      ensure(Number.isFinite(a) && (field !== 'rev' || a > 0));
      if (firm(k) && docs[k].quarterly.filter((r) => r.y === y).length >= 4)
        ensure(Math.abs(quarters(k, field, y).reduce((a, b) => a + b, 0) - a) <= 0.251);
      return a;
    }
    const op = (k) => val(k),
      rev = (k) => val(k, 'rev'),
      ni = (k) => val(k, 'ni');
    const row = (k, n, z) => {
      ensure(Number.isFinite(n));
      return [names[k], n, z, k];
    };

    const both = (series) => ({ ks: keys, series, labels: ['영업이익', '순이익'] });
    let v,
      src = '2025년 결산 기준',
      hero = '';
    const years = [2023, 2024, 2025];
    switch (ref) {
      case 1:
      case 65:
        v = both(
          keys.map((k) => {
            const series = quarters(k, 'op', 2025);
            if (ref === 1) return [...series, op(k)];
            op(k);
            rev(k);
            return quarters(k, 'rev', 2025).map((r, i) => {
              ensure(r > 0 && series[i] >= 0 && series[i] <= r * 0.6);
              return (100 * series[i]) / r;
            });
          }),
        );
        v.labels = ['1분기', '2분기', '3분기', '4분기', '연간'];
        ensure(v.series.flat().every((n) => n >= 0) && Math.max(...v.series.flat()) > 0);
        break;
      case 2:
        v = both(keys.map((k) => years.map((y) => (val(k, 'op', y) * 10000) / val(k, 'rev', y))));
        v.labels = years;
        src = '2023~2025년 결산 기준';
        ensure(v.series.flat().every((n) => n > 0));
        break;
      case 5:
        v = Array.from({ length: 10 }, (_, i) => {
          const [a, b] = keys.map((k) => val(k, 'ni', 2016 + i));
          ensure(a !== b);
          return a > b;
        });
        src = '2016~2025년 결산 기준';
        break;
      case 16:
        v = keys.map((k) => {
          const n = op(k) / 365;
          ensure(n >= 1000);
          return row(k, n, num(n) + '억 원');
        });
        break;
      case 7:
        v = keys.map((k) => {
          const n = (op(k) * 10000) / rev(k);
          return row(k, n, num(n) + '원');
        });
        src = '2025년 9월 · 12월 결산 기준';
        break;
      case 9: {
        const n = op(keys[0]) / 365;
        v = [
          ['1초', num((n * 1e8) / 86400) + '원'],
          ['1분', num((n * 1e4) / 1440) + '만 원'],
          ['1시간', num(n / 24) + '억 원'],
          ['하루', num(n) + '억 원'],
        ];
        break;
      }
      case 11:
      case 12:
      case 13:
      case 15:
        v = keys
          .map((k) => {
            const n =
              ref === 11
                ? op(k) / 8760
                : ref === 12
                  ? (365 * 10000) / op(k)
                  : ref === 13
                    ? (31536000 * 0.5) / op(k)
                    : rev(k) / 365;
            ensure(n > 0);
            return row(
              k,
              n,
              ref === 12 ? n.toFixed(1) + '일' : ref === 13 ? n.toFixed(1) + '초' : num(n) + '억 원',
            );
          })
          .sort((a, b) => ([12, 13].includes(ref) ? a[1] - b[1] : b[1] - a[1]));
        break;
      case 17:
        v = keys.map((k) => {
          const [a, b] = ['rev', 'op'].map((f) => {
            const prev = val(k, f, 2024);
            ensure(prev > 0);
            return (val(k, f) / prev - 1) * 100;
          });
          ensure(a > 0 && b < 0);
          return [names[k], a, b, k];
        });
        break;
      case 19:
        v = both(keys.map((k) => [op(k), ni(k)]));
        ensure(v.series.flat().every((n) => n > 0));
        break;
      case 23:
        v = keys.map((k) => [names[k], rev(k), op(k), k]);
        for (const n of [1, 2]) ensure(new Set(v.map((a) => a[n])).size === v.length);
        break;
      case 24:
        v = years.map((y) => {
          const n = val(keys[0], 'op', y);
          return [y, n, num(n) + '억 원'];
        });
        ensure(v[0][1] < 0 && Math.abs(v[0][1]) < v[2][1] * 0.34 && Math.round(v[2][1] / 10000) === 47);
        src = '2023~2025년 결산 기준';
        break;
      case 37:
      case 38:
      case 39:
        v = (ref === 39 ? [2, 3, 4, 5, 6, 8] : [2, 3, 4, 5, 6]).map((rate) => {
          const amount = ref === 39 ? 100 / rate : ((ref === 37 ? 100 : 300) * 12) / (100 * rate);
          const tenths = Math.round(amount * 10);
          return [
            rate + '%',
            amount,
            ref === 39
              ? amount.toFixed(1) + '년'
              : Math.floor(tenths / 10) + '억' + (tenths % 10 ? ' ' + (tenths % 10) + '천만' : '') + ' 원',
          ];
        });
        src = '가정 연 배당률 · 세전 기준';
        break;
      case 47:
      case 50: {
        const parent = keys[0];
        const parts = await Promise.all(
          (ref === 47 ? ['AAPL-IPHONE', 'AAPL-SVC'] : ['AMZN-AWS']).map(async (code) => {
            const d = await read('./data/seg/' + code + '.json');
            ensure(
              d?.code === code &&
                d.parent === parent &&
                d.unit === '백만달러' &&
                d.currency === 'USD' &&
                d.fye === docs[parent].fye,
            );
            const r = one(d.annual, (a) => a.p === 2025 && a.y === 2025);
            ensure(Number.isFinite(r.rev) && r.rev > 0);
            return r;
          }),
        );
        const total = rev(parent);
        if (ref === 47) {
          const [a, b] = parts.map((p) => p.rev);
          ensure(total >= a + b);
          v = [
            ['아이폰', a],
            ['서비스', b],
            ['기타 제품', total - a - b],
          ];
          hero = ((100 * a) / total).toFixed(1) + '%';
          src = '2025년 9월 결산 기준';
        } else {
          const p = parts[0];
          ensure(
            Number.isFinite(p.op) && p.op >= 0 && op(parent) > 0 && p.op <= op(parent) && p.rev <= total,
          );
          v = [
            ['매출', p.rev / total],
            ['영업이익', p.op / op(parent)],
          ];
        }
        break;
      }
      case 64: {
        const ranks = years.map((y) => {
          const a = keys.map((k) => [k, val(k, 'op', y)]).sort((a, b) => b[1] - a[1]);
          ensure(new Set(a.map((x) => x[1])).size === 3);
          return a.map((x) => x[0]);
        });
        v = keys.map((k) => [names[k], ranks.map((a) => a.indexOf(k) + 1), k]);
        src = '2023~2025년 결산 기준';
        break;
      }
      default:
        throw Error('카드 번호를 확인해 주세요.');
    }

    const story = {
      kind,
      ref,
      vals: v,
      ks: keys,
      names: keys.map((k) => names[k]),
      hero,
      center: '아이폰',
      pics: keys,
    };
    return {
      fn: 'finance',
      src,
      info: src + ' · ' + (ref >= 37 && ref <= 39 ? '배당 일정·재투자·세금 제외' : '연간 결산 비교'),
      o: { keys, img, id: spec.id, story, h1: title + ' / ' + sub },
    };
  }
  window.FinanceStories = { build, list };
})();
