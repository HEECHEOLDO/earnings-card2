// 시장별 결산·배당·환산 규칙을 카드와 실적 표에서 같이 사용한다.
// 같은 회사의 마지막 분기에 붙은 공시 누적 열만 사용한다. 비교 탭도 이 조건을 공유한다.
window.krReportedYtd = function (company, quarters) {
  const n = quarters.length, last = quarters[n - 1];
  if ((company.fy_end || 12) !== 12 || company.noRev || (n !== 2 && n !== 3) ||
      !quarters.every((r, i) => r.y === last.y && r.q === i + 1)) return null;
  const ytd = last.ytd;
  return ytd && (!last.receipt || last.receipt === ytd.src) && /^\d{14}$/.test(ytd.src) && ['rev', 'op', 'ni'].every(k => Number.isFinite(ytd[k])) &&
    ytd.rev > 0 && ytd.rev >= last.rev ? ytd : null;
};

window.createEarningsSeries = function (market, conv) {
  'use strict';
  if (!['kr', 'us', 'unlisted'].includes(market)) throw new Error('지원하지 않는 시장');
  const us = market === 'us', domestic = market === 'kr';
  if (us && typeof conv !== 'function') throw new Error('해외 실적 환산 함수 필요');
  const amount = us ? conv : value => value;
  const unlisted = market === 'unlisted';
  const netIncome = v => unlisted && v == null ? null : amount(num(v));
  function num(v) { return (v === null || v === undefined || isNaN(v)) ? 0 : v; }

  function buildSeries(company, period, count) {
    const noRev = domestic && company.noRev;
    if (period === 'quarterly') {
      const qs = company.quarterly.slice(-(count || company.quarterly.length));
      return qs.map(function (d, i) {
        const row = {
          y: d.y, q: d.q, label: d.y + '.' + d.q + 'Q', short: d.q + 'Q',
          yearMark: (i === 0 || d.q === 1) ? d.y + '년' : null,
          bar1: amount(num(noRev ? d.op : d.rev)), bar2: amount(num(noRev ? d.ni : d.op)),
          line: !noRev && d.rev && d.op != null ? num(d.op) / d.rev * 100 : null,
          ni: netIncome(d.ni)
        };
        if (domestic) {
          row.noRev = !!noRev;
          row.fs = d.fs;
          if (d.end_month && d.end_month % 3) {
            row.short = d.end_month + '월';
            row.label = d.y + '.' + d.end_month + '월 말';
          }
        }
        if (us) {
          row.restated = !!d.restated;
          if (row.restated) row.short += '*';
          row.netMargin = d.ni == null ? null : d.rev ? num(d.ni) / d.rev * 100 : 0;
        }
        return row;
      });
    }

    // 음수 배당금·수익률은 확인 전 숨긴다. 적자 기업의 음수 배당성향은 유효하다.
    function dividendValue(value) {
      if (!us && (value == null || value < 0)) return null;
      return num(value);
    }
    let rows = company.annual.map(function (d) {
      const row = {
        label: String(d.p), short: "'" + String(d.p).slice(2), yearMark: null,
        rev: amount(num(d.rev)), op: amount(num(d.op)), ni: netIncome(d.ni),
        // 주당배당금은 화폐 환산 없이 분할 보정값을 우선한다.
        dps: dividendValue(d.dps_adj != null ? d.dps_adj : d.dps), dpsRaw: dividendValue(d.dps),
        payout: d.payout == null ? null : num(d.payout),
        yield: us && d.yield == null ? null : dividendValue(d.yield),
        // 영업이익이 빈 해(공시에 영업이익 줄이 없는 해)는 0% 가 아니라 빈칸 — 선이 그 해를 건너뛴다
        margin: d.op == null || (unlisted && !d.rev) ? null : d.rev ? num(d.op) / d.rev * 100 : 0
      };
      if (unlisted && company.fy_end === 12 && /^\d{4}-\d{2}-\d{2}$/.test(d.period_start) &&
          +d.period_start.slice(0, 4) === d.p && d.period_start.slice(5) !== '01-01') {
        row.yearMark = '첫 결산';
        row.periodLabel = row.label + ' (' + d.period_start.slice(5).replace('-', '.') + '~12.31)';
      }
      if (domestic) row.fs = d.fs;
      if (us) row.netMargin = d.ni == null ? null : d.rev ? num(d.ni) / d.rev * 100 : 0;
      return row;
    });

    if (period === 'dividend') {
      let first = 0;
      while (first < rows.length && rows[first].dps <= 0) first++;
      rows = rows.slice(first);
      rows.forEach(function (r) { r.bar1 = r.dps; r.line = r.payout; });
      return rows.slice(-(count || rows.length));
    }

    const fill = us && quarterYear(company);
    if (fill) rows.push(fill);
    let started = !us;
    rows.forEach(function (r) {
      if (r.dps > 0) started = true;
      r.bar1 = r.rev; r.bar2 = r.op; r.line = started ? r.dps : null;
    });
    rows = rows.slice(-(count || rows.length));
    const extra = domestic ? domesticYtd(company) : us ? overseasYtd(company, fill ? fill.year : null) : null;
    if (extra) rows.push(extra);
    if (noRev) rows.forEach(function (r) { r.bar1 = r.op; r.bar2 = r.ni; r.margin = null; r.noRev = true; });
    return rows;
  }

  // 국내는 연속 분기와 전년 같은 기간, 미국은 결산연도와 누락된 연간 공시를 구분한다.
  function domesticYtd(company) {
    var q = company.quarterly || [], a = company.annual || [];
    if (!q.length || company.fy_end % 3) return null;
    var Y = q[q.length - 1].y;
    if (a.length && a[a.length - 1].p >= Y) return null;
    if (a.length && a[a.length - 1].p !== Y - 1) return null;          // 작년 연간도 없으면 이어 붙이지 않는다
    var cur = q.filter(function (x) { return x.y === Y; });
    for (var i = 0; i < cur.length; i++) if (cur[i].q !== i + 1 || (cur[i].rev == null && !company.noRev) || cur[i].op == null) return null;
    var n = cur.length; if (!n) return null;
    var noOp = cur.some(function (x) { return x.op == null; });
    var sum = function (k) { return cur.reduce(function (s0, x) { return s0 + num(x[k]); }, 0); };
    var rev = sum('rev'), op = noOp ? null : sum('op'), ni = cur.every(function (x) { return x.ni != null; }) ? sum('ni') : null;
    var reported = window.krReportedYtd(company, cur);
    if (reported) { rev = reported.rev; op = reported.op; ni = reported.ni; }
    var summed = n > 1 && !reported;
    var span = n === 1 ? '1분기' : '1~' + n + '분기';
    var prevQ = q.filter(function (x) { return x.y === Y - 1 && x.q <= n && x.op != null; });
    var prevOp = prevQ.length === n ? prevQ.reduce(function (s0, x) { return s0 + x.op; }, 0) : null;   // 작년 같은 기간
    return {
      label: Y + ' ' + (n === 1 ? '1Q' : '1~' + n + 'Q'), short: "'" + String(Y).slice(2),
      yearMark: n === 1 ? '1Q' : '1~' + n + 'Q' + (summed ? ' 합' : ' 누적'),
      partial: true, summed: summed, span: span, year: Y, fs: reported || n === 1 ? cur[n - 1].fs : null,
      rev: (rev), op: (num(op)), ni: (num(ni)), bar1: (rev), bar2: (num(op)),
      dps: null, dpsRaw: null, payout: null, yield: null, line: null, prevOp: reported ? null : prevOp,
      margin: op == null ? null : rev ? op / rev * 100 : 0,
      netMargin: ni == null ? null : rev ? ni / rev * 100 : 0
    };
  }

  function quarterYear(company) {
    var q = company.quarterly || [], a = company.annual || [];
    if (!q.length || !a.length) return null;
    var Y = a[a.length - 1].p + 1;
    var qs = q.filter(function (x) { return x.y === Y; });
    if (qs.length !== 4 || qs.some(function (x, i) { return x.q !== i + 1 || x.rev == null; })) return null;
    if (!q.some(function (x) { return x.y > Y; })) return null;     // 다음 해 분기가 나온 뒤에만 (연간 공시 지연으로 확정)
    var sum = function (k) { return qs.every(function (x) { return x[k] != null; }) ? qs.reduce(function (s0, x) { return s0 + x[k]; }, 0) : null; };
    var rev = sum('rev'), op = sum('op'), ni = sum('ni');
    return {
      label: String(Y), short: "'" + String(Y).slice(2), yearMark: null, year: Y, fromQ: true,
      rev: conv(rev), op: op == null ? null : conv(op), ni: conv(ni || 0), dps: null, dpsRaw: null, payout: null, yield: null,
      margin: op == null ? null : rev ? op / rev * 100 : 0, netMargin: ni == null ? null : rev ? ni / rev * 100 : 0
    };
  }

  function overseasYtd(company, filledYear) {
    var q = company.quarterly || [], a = company.annual || [];
    if (!q.length) return null;
    var Y = q[q.length - 1].y;
    var lastP = filledYear || (a.length ? a[a.length - 1].p : null);
    if (lastP != null && lastP >= Y) return null;
    if (lastP != null && lastP !== Y - 1) return null;                 // 작년 연간도 없으면 이어 붙이지 않는다
    var cur = q.filter(function (x) { return x.y === Y; });
    // 1분기부터 이어지는 데까지만 (얌브랜즈처럼 3분기 매출이 빠졌으면 1~2분기 누적)
    var k = 0;
    while (k < cur.length && cur[k].q === k + 1 && cur[k].rev != null) k++;
    cur = cur.slice(0, k);
    var n = cur.length; if (!n) return null;
    var noOp = cur.some(function (x) { return x.op == null; });
    var sum = function (k) { return cur.reduce(function (s0, x) { return s0 + num(x[k]); }, 0); };
    var rev = sum('rev'), op = noOp ? null : sum('op'), ni = cur.every(function (x) { return x.ni != null; }) ? sum('ni') : null;
    var span = n === 1 ? '1분기' : '1~' + n + '분기';
    return {
      label: Y + ' ' + (n === 1 ? '1Q' : '1~' + n + 'Q'), short: "'" + String(Y).slice(2),
      yearMark: n === 4 ? '분기 합' : (n === 1 ? '1Q' : '1~' + n + 'Q') + ' 누적', partial: true, span: span, year: Y,
      rev: conv(rev), op: op == null ? null : conv(num(op)), ni: conv(num(ni)), bar1: conv(rev), bar2: op == null ? null : conv(num(op)),
      dps: null, dpsRaw: null, payout: null, yield: null, line: null,
      margin: op == null ? null : rev ? op / rev * 100 : 0,
      netMargin: ni == null ? null : rev ? ni / rev * 100 : 0
    };
  }

  function maxCount(company, period) {
    if (period === 'quarterly') return (company.quarterly || []).length;
    var a = company.annual || [];
    if (period !== 'dividend') return a.length;
    var first = 0;
    while (first < a.length && !(a[first].dps > 0)) first++;
    return a.length - first;
  }

  return { buildSeries, maxCount };
};
