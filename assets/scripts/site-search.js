// 검색어는 기기 안에서만 처리한다. 목록 파일은 사용자가 통합 검색을 처음 열 때만 읽는다.
(function () {
  'use strict';
  const nav = document.querySelector('nav.nav');
  if (!nav || window.DGSearch) return;
  const consonants = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
  const clean = (s) =>
    String(s ?? '')
      .normalize('NFC')
      .toLowerCase()
      .replace(/[^가-힣ㄱ-ㅎㅏ-ㅣa-z0-9]/g, '');
  const initials = (s) => s.replace(/[가-힣]/g, (c) => consonants[Math.floor((c.charCodeAt(0) - 44032) / 588)]);
  const aliases = new Map(
    Object.entries({
      삼전: '삼성전자',
      하닉: '하이닉스',
      sk하닉: '하이닉스',
      네이버: 'naver',
      엘지전자: 'lg전자',
      현대차: '현대자동차',
      구글: '알파벳',
      google: '알파벳',
      페북: '메타',
      맥날: '맥도날드',
      스벅: '스타벅스',
      메가커피: '메가mgc커피',
      엽떡: '엽기떡볶이',
      다이소: '아성다이소',
      버핏: '버핏',
      나스닥종합: '나스닥',
    }),
  );
  function query(q) {
    const key = clean(q);
    if (!key) return () => false;
    const alias = aliases.get(key),
      initial = /^[ㄱ-ㅎ]{2,}$/.test(key);
    return (text) => {
      const full = clean(text);
      return full.includes(key) || !!(alias && full.includes(alias)) || (initial && initials(full).includes(key));
    };
  }
  // 수치가 들어오기 전에는 법인별로 확인한 감사보고서 링크만 제공한다.
  const education = new Map();
  let loading;
  function loadEducation() {
    if (!loading) loading = fetch('./config/education.json', { cache: 'no-cache' })
      .then((r) => r.ok ? r.json() : {})
      .then((items) => {
        for (const [code, item] of Object.entries(items)) {
          if (!/^\d{8}$/.test(code) || typeof item?.terms !== 'string') continue;
          const terms = '교육 교육기업 ' + item.terms;
          const to = /^\d{14}$/.test(item.receipt) && typeof item.name === 'string'
            ? 'https://dart.fss.or.kr/dsaf001/main.do?rcpNo=' + item.receipt : '';
          education.set(code, { code, terms, name: item.name, to });
        }
      }).catch(() => {});
    return loading;
  }
  function reports(codes) {
    return [...education.values()].filter((e) => e.to && !codes.has(e.code));
  }
  const termsFor = (code) => education.get(code)?.terms || '';
  window.DGSearch = { clean, query, termsFor, reports, loadEducation };
  const page = (location.pathname.split('/').pop() || 'index.html').replace(/\.html$/, '');
  const trigger = document.createElement('button');
  trigger.id = 'dg-find';
  trigger.type = 'button';
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.innerHTML =
    '<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>통합 검색';
  trigger.title = '기업·카드·메뉴 찾기 (Ctrl 또는 ⌘ + K)';
  const line = document.getElementById('health-line');
  if (line) line.prepend(trigger);
  else nav.after(trigger);
  const dlg = document.createElement('dialog');
  dlg.id = 'dg-finder';
  dlg.setAttribute('aria-label', '돈굴돈굴 통합 검색');
  dlg.innerHTML =
    '<div class="dg-row"><input id="dg-query" type="search" placeholder="기업·티커·카드·메뉴 찾기" aria-label="통합 검색" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search"><button type="button" id="dg-close">닫기</button></div>' +
    '<div class="dg-row" id="dg-scopes"></div><div id="dg-note" role="status"></div><div id="dg-hits"></div>';
  document.body.append(dlg);
  const el = (id) => dlg.querySelector('#dg-' + id),
    input = el('query'),
    hits = el('hits'),
    note = el('note');
  const storage = 'dg.quick.v1',
    groups = ['전체', '기업', '카드', '투자자', '메뉴'];
  let history = [],
    all = [],
    pending,
    loaded = false,
    missing = 0,
    scope = '전체',
    active = -1,
    max = 30;
  try {
    const values = JSON.parse(localStorage.getItem(storage));
    if (Array.isArray(values)) history = values.filter((s) => typeof s === 'string').slice(0, 8);
  } catch (_) {}
  function remember(key) {
    history = [key, ...history.filter((x) => x !== key)].slice(0, 8);
    try {
      localStorage.setItem(storage, JSON.stringify(history));
    } catch (_) {}
  }
  const button = (label, action) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.onclick = action;
    return b;
  };
  for (const name of groups)
    el('scopes').append(
      button(name, () => {
        scope = name;
        render();
      }),
    );
  const row = (group, name, sub, to, code = '', terms = '') => ({
    group,
    name,
    sub,
    to,
    code: clean(code),
    primary: clean(name),
    text: [name, sub, code, terms].join(' '),
  });
  if (['index', 'unlisted', 'us', 'flow', 'infographic'].includes(page)) {
    loadEducation().then(() => {
      const q = document.activeElement;
      if (q?.value && (q.id === 'q' || q.classList.contains('co-q')))
        q.dispatchEvent(new Event('input'));
    });
  }
  const dest = (tab, fields = {}) =>
    './' + tab + '.html' + (Object.keys(fields).length ? '?' + new URLSearchParams(fields) : '');
  const tabs = {
    index: '국내 실적',
    us: '해외 실적',
    unlisted: '비상장 실적',
    flow: '돈의 흐름',
    price: '주가 추이',
    buy: '그때 샀다면',
    returns: '연간 수익률',
    moves: '등락 순위',
    rank: '시총 순위',
    mcap: '시가총액',
    vs: '비교',
    guru: '포트폴리오',
    holders: '주주 현황',
    screen: '스크리닝',
    infographic: '인포그래픽',
    status: '데이터 상태',
    catalog: '카드 목록 (AI용)',
  };
  const menus = Object.entries(tabs).map(([id, s]) => row('메뉴', s, '화면 열기', dest(id), id));
  menus.unshift(
    row(
      '카드',
      '5대 시장지수 비교',
      '주가 추이',
      dest('price', { indices: 5 }),
      '',
      '코스피 코스닥 나스닥 다우 S&P500',
    ),
  );
  async function load() {
    if (loaded || pending) return;
    missing = 0;
    note.textContent = '목록 불러오는 중…';
    const files = ['kr', 'us', 'unlisted', 'flow', 'guru'];
    pending = Promise.all(
      ['./catalog.json', ...files.map((s) => './catalog/' + s + '.txt')].map(async (url, i) => {
        try {
          const res = await fetch(url, { cache: 'no-cache' });
          if (!res.ok) throw Error();
          if (!i) return (await res.json()).tabs;
          return (await res.text())
            .split(/\r?\n/)
            .slice(1)
            .filter(Boolean)
            .map((x) => x.split('\t'));
        } catch (_) {
          missing++;
          return [];
        }
      }),
    );
    await Promise.race([loadEducation(), new Promise((resolve) => setTimeout(resolve, 1300))]);
    const [catalog, ...lists] = await pending,
      rows = [],
      byCode = new Map();
    files.forEach((type, i) => {
      for (const [code, name, desc] of lists[i]) {
        if (!name || !code) continue;
        if (type === 'guru') {
          rows.push(row('투자자', name, '포트폴리오', dest('guru', { f: code }), code));
          continue;
        }
        if (type === 'flow') {
          rows.push(
            row(
              '카드',
              name,
              '돈의 흐름',
              dest('flow', { k: 'sankey', o: code }),
              code.slice(3),
              byCode.get(code.slice(3)) || '',
            ),
          );
          continue;
        }
        const id = type === 'kr' ? 'index' : type;
        const parts = (desc || '').split(/,\s*/);
        const detail = parts
          .filter(
            (s, i) =>
              s !== name &&
              parts.indexOf(s) === i &&
              !parts.some((other) => other.startsWith(s + ' ') || other.startsWith(s + '의 ')),
          )
          .join(', ');
        const terms = type === 'unlisted' ? desc + ' ' + termsFor(code) : desc;
        byCode.set(code, name + ' ' + terms);
        rows.push(
          row(
            '기업',
            name,
            tabs[id] + ' · ' + code + (type === 'unlisted' && detail ? ' · ' + detail : ''),
            dest(id, { code }),
            code,
            terms,
          ),
        );
      }
    });
    for (const card of catalog.find((t) => t.id === 'infographic')?.cards || []) {
      if (card.id !== 'finance')
        rows.push(row('카드', card.name, card.group + ' · 인포그래픽', dest('infographic', { k: card.id }), card.id));
      else
        for (const opt of card.options || []) {
          const meta = window.FinanceCards?.list.find((r) => r.code === opt.o);
          rows.push(
            row(
              '카드',
              opt.name.replace(/^\d+ · /, ''),
              '인포그래픽 · ' + opt.o,
              dest('infographic', { k: 'finance', o: opt.o }),
              opt.o,
              meta?.terms || opt.terms || '',
            ),
          );
        }
    }
    if (lists[2].length) {
      for (const r of reports(new Set(lists[2].map(([code]) => code))))
        rows.push(row('기업', r.name, '비상장 · 실적 대기 · DART 감사보고서 ↗', r.to, r.code, r.terms));
    }
    all = rows;
    loaded = !missing;
    pending = null;
    if (dlg.open) render();
  }
  // 탭 자체의 설정은 실제 선택 가능한 항목만 노출하고 기존 change 동작에 맡긴다.
  function controls() {
    const local = [];
    if (['rank', 'mcap', 'screen', 'vs', 'moves', 'returns', 'buy', 'price'].includes(page)) {
      for (const s of document.querySelectorAll('select[id]')) {
        if (!s.offsetWidth || s.disabled || s.options.length > 300) continue;
        const label = s.labels?.[0]?.textContent.trim() || s.getAttribute('aria-label') || tabs[page];
        for (const o of s.options)
          if (o.value && !o.disabled && o.textContent.trim()) {
            local.push({
              ...row('메뉴', o.textContent.trim(), tabs[page] + ' · ' + label, '#' + s.id + ':' + o.value),
              run() {
                s.value = o.value;
                s.dispatchEvent(new Event('change', { bubbles: true }));
                s.focus();
              },
            });
          }
      }
    }
    if (page === 'screen')
      document.querySelectorAll('.f .nm').forEach((n) => {
        const field = n.parentElement.querySelector('input');
        if (field)
          local.push({
            ...row('메뉴', n.textContent, '스크리닝 · 필터', '#' + field.dataset.k),
            run() {
              field.closest('details')?.setAttribute('open', '');
              field.focus();
            },
          });
      });
    return local;
  }
  let local = [];
  function render(more = false) {
    if (!more) {
      max = 30;
      hits.scrollTop = 0;
    }
    active = -1;
    hits.replaceChildren();
    for (const b of el('scopes').children) b.setAttribute('aria-pressed', String(scope === b.textContent));
    const collection = [...local, ...menus, ...all].filter((r) => scope === '전체' || r.group === scope);
    const q = clean(input.value),
      test = query(q),
      words = input.value.trim().split(/\s+/).filter(Boolean).map(query);
    let result;
    if (!q) {
      const recent = history.map((key) => collection.find((r) => r.to === key)).filter(Boolean);
      result = recent.concat(collection.filter((r) => !recent.includes(r) && (scope !== '전체' || menus.includes(r))));
      if (recent.length)
        hits.append(
          button('최근 기록 지우기', () => {
            history = [];
            try {
              localStorage.removeItem(storage);
            } catch (_) {}
            render();
          }),
        );
    } else {
      result = [];
      for (const r of collection) {
        if (!test(r.text) && !(words.length > 1 && words.every((fn) => fn(r.text)))) continue;
        const exact = r.code === q || r.primary === q || r.primary === aliases.get(q) || initials(r.primary) === q,
          here = r.run || r.to.startsWith('./' + page + '.html');
        const rank =
          (exact ? 0 : r.primary.startsWith(q) ? 5 : r.primary.includes(q) ? 8 : 12) +
          (here ? 0 : 2) + (!exact && r.to.startsWith('https://dart.fss.or.kr/') ? 20 : 0) +
          (r.group === '기업' ? 0 : 1);
        result.push({ r, rank });
      }
      result = result.sort((a, b) => a.rank - b.rank).map((x) => x.r);
    }
    note.textContent = pending
      ? '목록 불러오는 중…'
      : missing
        ? '일부 목록을 못 불러왔어요. 다시 열면 재시도합니다.'
        : !result.length
          ? '일치하는 결과가 없습니다'
          : q
            ? result.length.toLocaleString() + '개 검색 결과'
            : scope === '전체'
              ? '최근 사용 · 바로가기'
              : scope + ' ' + result.length.toLocaleString() + '개';
    for (const r of result.slice(0, max)) {
      const a = document.createElement(r.run ? 'button' : 'a');
      if (!r.run) a.href = r.to;
      else a.type = 'button';
      a.className = 'dg-hit';
      const label = document.createElement('strong'),
        sub = document.createElement('span');
      label.textContent = r.name;
      sub.textContent = r.sub;
      a.append(label, sub);
      a.onclick = () => {
        remember(r.to);
        dlg.close();
        r.run?.();
      };
      hits.append(a);
    }
    if (max < result.length)
      hits.append(
        button('결과 더 보기', () => {
          max += 30;
          render(true);
        }),
      );
  }
  function open() {
    if (dlg.open) return;
    local = controls();
    input.value = '';
    scope = '전체';
    dlg.showModal();
    input.focus();
    load();
    render();
  }
  trigger.onclick = open;
  el('close').onclick = () => dlg.close();
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg && e.clientY < dlg.getBoundingClientRect().top) dlg.close();
  });
  input.oninput = () => render();
  input.onkeydown = (e) => {
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      dlg.close();
      return;
    }
    const opts = hits.querySelectorAll('.dg-hit');
    if (e.key === 'Enter') {
      e.preventDefault();
      if (!pending) opts[Math.max(0, active)]?.click();
    }
    if (!opts.length || !['ArrowDown', 'ArrowUp'].includes(e.key)) return;
    e.preventDefault();
    opts[active]?.classList.remove('dg-on');
    active = (active + (e.key === 'ArrowDown' ? 1 : active === -1 ? 0 : -1) + opts.length) % opts.length;
    opts[active].classList.add('dg-on');
    opts[active].scrollIntoView({ block: 'nearest' });
  };
  document.addEventListener('keydown', (e) => {
    if (e.isComposing || e.keyCode === 229) return;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      open();
    }
  });
  // 조합을 확정하는 엔터가 검색 결과 선택으로 이어지지 않게 한다.
  document.addEventListener(
    'keydown',
    (e) => {
      if ((e.isComposing || e.keyCode === 229) && e.key === 'Enter' && e.target.matches('input:not([type=number])'))
        e.stopPropagation();
    },
    true,
  );
})();
