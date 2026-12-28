// 국내·해외·비상장 실적 공통. 종목이 바뀌면 이전 요청의 결과는 폐기한다.
window.Earnings = (function () {
  function loader(adapter, state, clear, show) {
    var serial = 0;
    var meta = document.getElementById('meta');
    function pending(message) {
      state.company = null;
      state.rows = [];
      meta.dataset.wait = '1';
      document.querySelectorAll('img[alt="저장될 카드 미리보기"]').forEach(function (img) { img.removeAttribute('src'); });
      meta.textContent = message;
      document.getElementById('btn-png').disabled = true;
      document.getElementById('btn-csv').disabled = true;
      clear();
    }
    function fail(message, retry) {
      pending(message + ' ');
      var button = document.createElement('button');
      button.type = 'button';
      button.textContent = '다시 시도';
      button.onclick = retry;
      meta.appendChild(button);
    }
    function select(hit) {
      var request = ++serial;
      pending(hit.name + ' 실적을 불러오는 중입니다.');
      return adapter.load(hit.code).then(function (company) {
        if (request !== serial) return;
        if (!company || company.code !== hit.code ||
            (!company.annual.length && !company.quarterly.length)) {
          return fail(hit.name + ' 실적을 확인할 수 없습니다.', function () { select(hit); });
        }
        if (!company.market) {
          company.market = hit.market || '';
          company.sector = hit.sector || '';
        }
        state.company = company;
        delete meta.dataset.wait;
        show();
        document.getElementById('btn-png').disabled = !state.rows.length;
        document.getElementById('btn-csv').disabled = !state.rows.length;
      });
    }
    function start(index, defaultName, badge) {
      var pill = document.getElementById('src-pill');
      if (!index || !adapter.index.length) {
        pill.textContent = '기업 목록을 불러오지 못했습니다.';
        return fail(pill.textContent, function () { location.reload(); });
      }
      pill.textContent = badge(index, adapter.index.length);
      // 목록보다 먼저 입력한 검색어를 다시 표시한다. 전체 검색은 통합 목록이 도착할 때 갱신한다.
      var q = document.getElementById('q'), box = document.getElementById('suggest');
      if (!(window.AllSearch && AllSearch.on) && q && document.activeElement === q && box && box.style.display === 'block') {
        q.dispatchEvent(new Event('input'));
      }
      var code = new URLSearchParams(location.search).get('code');
      var first = code === null ? adapter.match(defaultName) || adapter.index[0]
        : adapter.index.find(function (row) { return row.code === code.trim().toUpperCase(); });
      if (!first) return fail('요청한 종목 코드가 목록에 없습니다. 기업을 검색해 주세요.', function () { location.reload(); });
      return select(first);
    }
    return { start: start, select: select };
  }

  function mean(rows, value) {
    var values = rows.map(value).filter(Number.isFinite);
    return values.length ? values.reduce(function (a, b) { return a + b; }, 0) / values.length : null;
  }
  function pct(value, signed) {
    if (!Number.isFinite(value)) return '-';
    return (signed && value >= 0 ? '+' : '') + value.toFixed(1) + '%';
  }
  function previous(rows, last) {
    if (!last) return null;
    return rows.find(function (r) { return +r.y === +last.y - 1 && +r.q === +last.q; });
  }
  function growth(now, before) {
    if (!Number.isFinite(before) || before <= 0 || !Number.isFinite(now)) return '-';
    return pct((now / before - 1) * 100, true);
  }
  function margin(row) {
    return row && row.rev && Number.isFinite(row.op) ? row.op / row.rev * 100 : null;
  }
  return { loader: loader, mean: mean, pct: pct, previous: previous, growth: growth, margin: margin };
})();
