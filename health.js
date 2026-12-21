/* 데이터 상태 한 줄 — 모든 화면의 메뉴 아래에 붙는다 (add_tab.py 가 넣는다).
   data/health.json (check_health.py 가 매일 아침 만든다)을 읽어
   ● 정기 점검 정상 · 10.18 09:12 점검   처럼 보여주고, 누르면 status.html 로 간다.
   이 화면과 관련된 탭에 문제가 있으면 그 내용을 앞에 적는다. 파일이 없으면 아무것도 안 그린다. */
(function () {
  var nav = document.querySelector('nav.nav');
  if (!nav || document.getElementById('health-line')) return;
  var page = (location.pathname.split('/').pop() || 'index.html');
  if (page === 'status.html') return;      // 상태 화면에는 이미 다 나온다

  var css = document.createElement('style');
  css.textContent =
    '#health-line{display:flex;justify-content:flex-end;margin:6px 4px 0;font-size:12px;line-height:1.4}' +
    '#health-line a{display:inline-flex;align-items:center;gap:6px;text-decoration:none;' +
    'color:var(--text-mute,#8894A2);padding:2px 0}' +
    '#health-line a:hover{color:var(--text-soft,#5A6673)}' +
    '#health-line .dot{width:7px;height:7px;border-radius:50%;flex:none}' +
    '#health-line .warn{color:#9A6A00;font-weight:600}' +
    '#health-line .bad{color:#B32B22;font-weight:600}';
  document.head.appendChild(css);
  css.textContent +=
    '#health-line{align-items:center;gap:12px;flex-wrap:wrap}' +
    '#data-refresh{font:inherit;font-size:12px;font-weight:600;display:inline-flex;align-items:center;gap:5px;cursor:pointer;' +
    'background:transparent;color:var(--text-soft,#5A6673);border:1px solid var(--border-strong,#C9D1DA);border-radius:999px;padding:3px 10px}' +
    '#data-refresh:hover{border-color:var(--accent,#2B6CD9);color:var(--accent,#2B6CD9)}' +
    '#data-refresh.new{background:var(--accent,#2B6CD9);border-color:transparent;color:#fff}' +
    '#data-refresh svg{width:13px;height:13px;stroke:currentColor;fill:none;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}' +
    '#data-refresh.spin svg{animation:drspin .8s linear infinite}@keyframes drspin{to{transform:rotate(360deg)}}';

  /* 새로고침 단추 — 누르면 사이트에 올라온 가장 최신 자료로 다시 그린다 (자료 파일은 모두 no-cache 로 받는다).
     열어 둔 동안에는 5분마다 새 자료가 올라왔는지 보고, 있으면 단추가 파랗게 바뀐다.
     자료 수집 자체는 GitHub Actions 예약으로 자동으로 돈다 (국내 종가 16:40, 미국 07:10 등). */
  var line = document.createElement('div');
  line.id = 'health-line';
  nav.parentNode.insertBefore(line, nav.nextSibling);
  var rb = document.createElement('button');
  rb.id = 'data-refresh'; rb.type = 'button'; rb.title = '가장 최신 자료로 다시 불러오기';
  rb.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 4v5h-5"/></svg><span>새로고침</span>';
  rb.addEventListener('click', function () { rb.classList.add('spin'); location.reload(); });
  line.appendChild(rb);
  var loaded = Date.now();
  function checkNew() {          // data 폴더에 마지막으로 올라온 커밋 시각 (GitHub 공개 API · 한 시간 60번 안쪽)
    if (document.hidden) return;
    fetch('https://api.github.com/repos/HEECHEOLDO/earnings-card2/commits?path=data&per_page=1', { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (c) {
        var t = new Date(((c[0] || {}).commit || {}).committer ? c[0].commit.committer.date : 0).getTime();
        if (t && t + 3 * 60e3 > loaded && Date.now() - t > 3 * 60e3) {   // 올라온 뒤 3분(사이트 배포 시간) 지났으면
          rb.classList.add('new'); rb.querySelector('span').textContent = '새 자료 있음 · 새로고침';
        }
      }).catch(function () {});
  }
  setInterval(checkNew, 5 * 60e3);
  document.addEventListener('visibilitychange', function () { if (!document.hidden && Date.now() - loaded > 5 * 60e3) checkNew(); });

  fetch('./data/health.json', { cache: 'no-cache' })
    .then(function (r) { if (!r.ok) throw 0; return r.json(); })
    .then(function (h) {
      var color = { ok: '#1D6E4E', warn: '#C8900A', bad: '#B32B22' };
      // 점검 자체가 이틀 넘게 멈췄으면 그게 먼저다
      var ck = new Date((h.checked || '').replace(' ', 'T') + ':00+09:00');
      var stale = isNaN(ck) || (Date.now() - ck.getTime()) > 2 * 864e5;
      var mine = (h.sources || []).filter(function (s) { return s.page === page && s.status !== 'ok'; });
      var st = stale ? 'warn' : (mine.length ? mine.reduce(function (a, s) {
        return s.status === 'bad' ? 'bad' : a; }, 'warn') : (h.status || 'ok'));
      var text;
      if (stale) text = '<span class="warn">데이터 점검이 멈춰 있습니다</span>';
      else if (mine.length) text = '<span class="' + st + '">' +
        mine.map(function (s) { return s.name + ' ' + s.msg; }).join(' · ') + '</span>';
      else if (h.status !== 'ok') text = '다른 화면 점검 필요';
      else text = '정기 점검 정상';
      var when = (h.checked || '').slice(5).replace('-', '.');
      var box = line, ha = document.createElement('a');
      ha.href = './status.html'; ha.title = '정기 점검 대상과 시각 보기 · 개별 종목은 별도 확인';
      ha.innerHTML = '<span class="dot" style="background:' + color[st] + '"></span>' + text + (when ? ' · ' + when + ' 점검' : '');
      box.insertBefore(ha, rb);
      // 카드 목록 (AI 에이전트용 catalog.txt) — 맨 왼쪽 작은 링크
      var cat = document.createElement('a');
      cat.href = './catalog.html'; cat.title = '이 사이트에서 만들 수 있는 카드 전체 목록 (AI 에이전트에게 주는 글 주소)';
      cat.style.marginRight = '14px'; cat.style.color = 'var(--accent-text,#1E4E8C)'; cat.style.fontWeight = '600';
      cat.textContent = '📋 카드 목록 (AI용)';
      box.insertBefore(cat, box.firstChild);
      // 오늘의 업데이트 — 이 화면에 새로 들어온 것이 있으면 앞에 한 줄 (data/updates.json)
      var PAGE_OF = { kr:'index.html', us:'us.html', unlisted:'unlisted.html', mcap:'mcap.html', screen:'screen.html' };
      fetch('./data/updates.json', { cache: 'no-cache' })
        .then(function (r) { if (!r.ok) throw 0; return r.json(); })
        .then(function (u) {
          var d = (u.days || [])[0]; if (!d) return;
          var age = (Date.now() - new Date(d.date + 'T00:00:00+09:00').getTime()) / 864e5;
          if (age > 1.5) return;                       // 하루 넘게 지난 기록이면 안 보인다
          var mine = d.sections.filter(function (s) {
            return PAGE_OF[s.key] === page || (s.key === 'mcap' && page === 'rank.html') || (s.key === 'prices' && (page === 'buy.html' || page === 'returns.html'));
          });
          var n = d.sections.length;
          var t = mine.length ? '오늘 ' + mine[0].summary.split(' · ')[0] : (n ? '오늘의 업데이트 ' + n + '건' : '');
          if (!t) return;
          var a = document.createElement('a');
          a.href = './status.html#updates'; a.title = '오늘 새로 들어온 데이터 보기';
          a.style.marginRight = '14px'; a.style.color = 'var(--accent-text,#1E4E8C)'; a.style.fontWeight = '600';
          a.textContent = '↻ ' + t;
          box.insertBefore(a, cat.nextSibling);
        }).catch(function () {});
    })
    .catch(function () {});
})();
