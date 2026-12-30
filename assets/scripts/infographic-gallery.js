// 전체 목록을 동시에 그리지 않고 현재 쪽의 기본 이미지 여섯 장만 순차 생성한다.
(function () {
  'use strict';
  function mount({ library, select, other, build, match }) {
    const $ = (id) => document.getElementById(id),
      panel = $('ig-gallery'),
      grid = $('ig-grid');
    const finance = window.FinanceCards.list.map((r) => ({
      ...r,
      id: 'finance',
      key: r.code,
      n: r.label,
      g: r.topic,
      t: r.terms + ' ' + r.keys.join(' '),
      group: r.group || (/라이벌|대결|비교|격차/.test(r.topic) ? '기업 라이벌' : '기업 실적'),
    }));
    let recent = [],
      current,
      offset = 0,
      run = 0;
    const storage = 'dg.infographic.browse.1';
    let stars = new Set();
    try {
      const state = JSON.parse(localStorage.getItem(storage));
      if (Array.isArray(state?.recent)) recent = state.recent;
      if (Array.isArray(state?.stars)) stars = new Set(state.stars);
    } catch (_) {}
    function save() {
      try {
        localStorage.setItem(storage, JSON.stringify({ recent, stars: [...stars] }));
      } catch (_) {}
    }
    function star(key) {
      return key.startsWith('card:') ? stars.has(key) : library.has(key);
    }
    function results() {
      const cat = $('ig-cat').value,
        mode = $('ig-mode').value,
        q = $('ig-filter').value;
      const rows = finance
        .filter((r) => r.series)
        .concat(
          finance.filter((r) => !r.series),
          other(),
        );
      const hits = rows.filter(
        (r) =>
          (!cat || r.group === cat) &&
          (!q || match(r, q)) &&
          (!mode || (mode === 'stars' ? star(r.key) : mode === 'new' ? r.series : recent.includes(r.key))),
      );
      if (mode === 'recent') hits.sort((a, b) => recent.indexOf(a.key) - recent.indexOf(b.key));
      return hits;
    }
    function open(row) {
      panel.hidden = true;
      $('ig-toggle').setAttribute('aria-expanded', 'false');
      run++;
      select(row);
      $('ig-toggle').focus({ preventScroll: true });
      $('ig-toggle').scrollIntoView({ block: 'nearest' });
    }
    function shuffle() {
      const rows = panel.hidden ? finance : results();
      const pool = rows.filter((r) => r.key !== current);
      if (pool.length) open(pool[Math.floor(Math.random() * pool.length)]);
      else if (rows.length) open(rows[0]);
    }
    function show(reset = true) {
      const token = ++run;
      if (panel.hidden) return;
      const rows = results();
      if (reset || offset >= rows.length) offset = 0;
      const batch = rows.slice(offset, offset + 6);
      grid.replaceChildren();
      $('ig-prev').disabled = !offset;
      $('ig-next').disabled = offset + 6 >= rows.length;
      $('ig-count').textContent = rows.length
        ? offset + 1 + '–' + (offset + batch.length) + ' / ' + rows.length
        : '결과 없음';
      $('ig-random').disabled = !rows.length;
      if (!rows.length) grid.textContent = '조건에 맞는 카드가 없어요. 전체 보기로 돌아가세요.';
      const queue = batch.map((r) => {
        const button = document.createElement('button'),
          caption = document.createElement('span'),
          thumb = document.createElement('div');
        button.type = 'button';
        button.onclick = () => open(r);
        button.setAttribute('aria-pressed', String(current === r.key));
        if (r.series) button.dataset.new = '';
        caption.textContent = (star(r.key) ? '★ ' : '') + (r.code ? r.title : r.n);
        button.title = r.n;
        button.setAttribute('aria-label', r.n);
        thumb.textContent = '준비 중';
        button.append(thumb, caption);
        grid.append(button);
        return async () => {
          const data = await build(r);
          if (token !== run) return;
          const canvas = document.createElement('canvas');
          canvas.width = 324;
          canvas.height = 405;
          const ctx = canvas.getContext('2d');
          ctx.scale(0.3, 0.3);
          window.__vc[data.fn](ctx, { ...data.o, src: data.src || '', paintBack: null });
          thumb.replaceChildren(canvas);
        };
      });
      (async () => {
        for (const [i, task] of queue.entries()) {
          if (token !== run) return;
          try {
            await task();
          } catch (_) {
            if (token === run) grid.children[i].firstChild.textContent = '열어서 확인';
          }
          await new Promise(requestAnimationFrame);
        }
      })();
    }
    $('ig-toggle').onclick = () => {
      panel.hidden = !panel.hidden;
      $('ig-toggle').setAttribute('aria-expanded', String(!panel.hidden));
      $('ig-random').disabled = false;
      show(false);
    };
    $('ig-random').onclick = shuffle;
    $('ig-mode').onchange = $('ig-cat').onchange = $('ig-filter').oninput = () => show();
    $('ig-prev').onclick = () => {
      offset -= 6;
      show(false);
    };
    $('ig-next').onclick = () => {
      offset += 6;
      show(false);
    };
    $('ig-reset').onclick = () => {
      $('ig-mode').value = $('ig-cat').value = $('ig-filter').value = '';
      show();
    };
    $('ig-other-star').onclick = () => {
      if (stars.has(current)) stars.delete(current);
      else stars.add(current);
      save();
      paintStar();
      show(false);
    };
    function paintStar() {
      const b = $('ig-other-star');
      b.hidden = !current.startsWith('card:');
      b.textContent = star(current) ? '★ 즐겨찾기' : '☆ 즐겨찾기';
      b.setAttribute('aria-pressed', String(star(current)));
    }
    $('lib-star').addEventListener('click', () => show(false));
    $('ig-actions').hidden = false;
    return (id, code) => {
      current = id === 'finance' ? code : 'card:' + id;
      recent = [current, ...recent.filter((k) => k !== current)].slice(0, 30);
      save();
      paintStar();
      if (!panel.hidden) show(false);
    };
  }
  window.InfographicGallery = { mount };
})();
