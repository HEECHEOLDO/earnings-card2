// 이 브라우저의 기업 재무 카드 보관함. 서버에 이용 기록을 보내지 않는다.
(function () {
  'use strict';
  const storageKey = 'dg.finance.library.1';
  const limit = 10;
  const encode = (s) => new TextEncoder().encode(s);
  // PNG는 이미 압축되어 있으므로 ZIP의 저장 방식(0)으로 한 장씩 묶는다.
  const table = Uint32Array.from({ length: 256 }, (_, n) => {
    for (let i = 0; i < 8; i++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
    return n;
  });
  function archive(files) {
    let pos = 0, dirSize = 0;
    const data = [], directory = [];
    for (const {name, bytes} of files) {
      const path = encode(name);
      let crc = -1;
      for (const value of bytes) crc = table[(crc ^ value) & 255] ^ (crc >>> 8);
      const local = new DataView(new ArrayBuffer(30));
      local.setUint32(0, 0x04034b50, true);
      local.setUint16(4, 20, true);
      local.setUint16(6, 0x800, true);
      local.setUint16(12, 0x21, true);
      local.setUint32(14, ~crc, true);
      local.setUint32(18, bytes.length, true);
      local.setUint32(22, bytes.length, true);
      local.setUint16(26, path.length, true);
      const entry = new DataView(new ArrayBuffer(46));
      entry.setUint32(0, 0x02014b50, true);
      entry.setUint16(4, 20, true);
      new Uint8Array(entry.buffer, 6, 26).set(new Uint8Array(local.buffer, 4));
      entry.setUint32(42, pos, true);
      directory.push(entry, path);
      dirSize += 46 + path.length;
      data.push(local, path, bytes);
      pos += 30 + path.length + bytes.length;
    }
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, files.length, true);
    end.setUint16(10, files.length, true);
    end.setUint32(12, dirSize, true);
    end.setUint32(16, pos, true);
    return new Blob([...data, ...directory, end], {type:'application/zip'});
  }

  async function original(result, ratio) {
    const canvas = document.createElement('canvas');
    canvas.width = 3240;
    canvas.height = 4050;
    const keys = ['CARD_RATIO_CAP','CARD_RATIO_FLEX','CARD_RATIO_TB'];
    const prior = keys.map(k => window[k]), previous = window.CardRatio.get();
    try {
      window.CardRatio.set(ratio);
      window.CARD_RATIO_CAP = 1;
      window.CARD_RATIO_FLEX = true;
      window.CARD_RATIO_TB = 314;
      const ctx = canvas.getContext('2d');
      ctx.scale(3,3);
      window.__vc.finance(ctx, {...result.o, src:result.src, paintBack:null});
    } finally {
      window.CardRatio.set(previous);
      keys.forEach((k,i) => {window[k]=prior[i];});
    }
    const blob = await new Promise(resolve => canvas.toBlob(resolve,'image/png'));
    canvas.width = 0;
    if (!blob) throw Error('이미지 저장 실패');
    return new Uint8Array(await blob.arrayBuffer());
  }
  function mount({build, pick, getQuote}) {
    const $ = id => document.getElementById(id);
    const panel = $('finance-library');
    const cards = new Map(window.FinanceCards.list.map(row => [row.code,row]));
    let prefs = {}, current, busy = false;
    const selected = new Set();
    try { prefs = JSON.parse(localStorage.getItem(storageKey)) || {}; } catch (_) {}
    const favorites = new Set(Array.isArray(prefs.favorites) ? prefs.favorites.filter(x=>cards.has(x)) : []);
    const counts = new Map([...cards.keys()].map(id => [id, Number.isSafeInteger(prefs.counts?.[id]) ? prefs.counts[id] : 0]));
    function save() {
      try { localStorage.setItem(storageKey,JSON.stringify({favorites:[...favorites], counts:Object.fromEntries(counts)})); }
      catch (_) { $('lib-storage').textContent = '브라우저 저장 공간이 없어 현재 화면에서만 유지됩니다.'; }
    }
    function record(code) {
      if (!cards.has(code)) return;
      counts.set(code, counts.get(code)+1);
      save();
      if (panel.open) render();
    }
    function render() {
      if (!cards.has(current)) return;
      const on = favorites.has(current);
      $('lib-star').textContent = on ? '★ 즐겨찾기' : '☆ 즐겨찾기';
      $('lib-star').setAttribute('aria-pressed',String(on));
      $('lib-add').textContent = selected.has(current) ? '선택 해제' : '＋ 담기';
      $('lib-add').disabled = busy || (!selected.has(current) && selected.size >= limit);
      $('lib-number').textContent = selected.size ? ' · ' + selected.size + '장' : '';
      $('lib-zip').disabled = busy || !selected.size;
      $('lib-clear').disabled = busy || !selected.size;
      $('lib-zip').textContent = selected.size + '장 ZIP 저장';
      const mode = $('lib-mode').value;
      const ids = mode==='chosen' ? [...selected] : mode==='stars' ? [...favorites] :
        [...counts.keys()].filter(k=>counts.get(k)>0).sort((a,b)=>counts.get(b)-counts.get(a)).slice(0,10);
      const list = $('lib-list');
      list.replaceChildren();
      if (!ids.length) list.textContent = mode==='chosen' ? '카드를 보면서 ＋ 담기를 눌러 주세요.' :
        mode==='stars' ? '즐겨찾기한 카드가 여기에 표시돼요.' : '이 기기에서 저장한 카드가 많은 순으로 표시돼요.';
      ids.forEach(id => {
        const row = document.createElement('div');
        const check = document.createElement('input');
        check.type = 'checkbox';
        check.checked = selected.has(id);
        check.disabled = busy || (!check.checked && selected.size >= limit);
        check.setAttribute('aria-label',cards.get(id).label + ' 묶음 선택');
        check.onchange = () => toggle(id);
        const link = document.createElement('button');
        link.type = 'button';
        link.textContent = cards.get(id).label + (mode==='saved' ? ' · '+counts.get(id)+'회' : '');
        link.onclick = () => pick(id);
        row.append(check, link);
        list.append(row);
      });
    }
    function toggle(id) {
      if (busy) return;
      if (selected.has(id)) selected.delete(id);
      else if (selected.size<limit) selected.add(id);
      $('lib-progress').textContent = '';
      render();
    }
    $('lib-star').onclick = () => {
      if (favorites.has(current)) favorites.delete(current);
      else favorites.add(current);
      save(); render();
    };
    $('lib-add').onclick = () => { $('lib-mode').value='chosen'; toggle(current); };
    $('lib-clear').onclick = () => { selected.clear(); $('lib-progress').textContent=''; render(); };
    $('lib-mode').onchange = render;
    panel.ontoggle = render;
    $('lib-zip').onclick = async () => {
      if (busy || !selected.size) return;
      const codes = [...selected], ratio = window.CardRatio.get();
      const progress = $('lib-progress');
      busy = true;
      render();
      let active;
      try {
        const files = [], notes = [];
        const fx = codes.some(id => window.FinanceCards.needsRate(+id)) ? await getQuote() : null;
        await document.fonts.ready;
        const dark = window.CardTheme.isDark();
        for (const code of codes) {
          active = code;
          progress.textContent = code + '번 준비 중 · ' + (files.length + 1) + ' / ' + codes.length;
          const result = await build(code,fx);
          if (window.CardTheme.isDark()!==dark) throw Error('테마가 변경됐습니다.');
          const bytes = await original(result,ratio);
          files.push({name:code+'_'+cards.get(code).title+'.png',bytes});
          notes.push(code+' · '+cards.get(code).label+' · '+result.src);
        }
        notes.push('사진 출처와 이용 조건 https://heecheoldo.github.io/earnings-card2/docs/finance-sources.html');
        files.push({name:'자료와 출처.txt',bytes:encode(notes.join('\n'))});
        const a = document.createElement('a');
        a.href = URL.createObjectURL(archive(files));
        a.download = '돈굴돈굴_기업재무_'+codes.length+'장.zip';
        document.body.append(a); a.click(); a.remove();
        setTimeout(()=>URL.revokeObjectURL(a.href),60000);
        codes.forEach(record);
        progress.textContent = codes.length+'장 다운로드 요청 완료';
      } catch (_) {
        progress.textContent = (active ? active+'번 자료' : '환율')+' 확인 필요 · 일부만 저장하지 않았습니다.';
      } finally { busy=false;render(); }
    };
    return {record, has:code=>favorites.has(code), show(code) {
      current = code;
      $('lib-tools').hidden = !cards.has(code);
      render();
    }};
  }
  window.FinanceLibrary = {mount};
})();
