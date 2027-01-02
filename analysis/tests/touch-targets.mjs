import assert from 'node:assert/strict';
import fs from 'node:fs';

const css = fs.readFileSync('web/style.css', 'utf8');
const mobile = css.slice(css.indexOf('@media (max-width: 760px)'));
assert.match(mobile, /#search,\s*#theme,\s*main button,\s*main select/);
assert.match(mobile, /#theme,\s*main \.icon\s*\{[\s\S]*?min-width:\s*44px;[\s\S]*?height:\s*44px;/);
assert.match(mobile, /main \.actions > \.icon\s*\{[\s\S]*?width:\s*44px;/);
console.log('모바일 터치 영역 규칙 통과');

const header = css.slice(css.lastIndexOf('@media (max-width: 560px)'));
assert.match(header,/\.head\s*\{[^}]*grid-template-columns:\s*minmax\(0,1fr\) auto 44px/);
assert.match(header,/\.head #theme\s*\{[^}]*grid-column:\s*3;\s*grid-row:\s*1;[^}]*justify-self:\s*end/);
assert.match(header,/\.head #search\s*\{[^}]*grid-column:\s*2;\s*grid-row:\s*1;/);
assert.match(fs.readFileSync('web/index.html','utf8'), /<div class="wrap head">[^]*?id="search"[^]*?id="theme"[^]*?<\/header>/);
console.log('560px 이하 검색과 테마의 제목 행 배치 규칙 통과');

// Only rows whose check mark replaces the star may extend selection across the whole row.
assert.doesNotMatch(css,/^\.choice\[aria-pressed\]::after\s*\{/m);
assert.match(css,/\.listing:has\(\.pickCheck\)\s*>\s*\.choice\[aria-pressed\]::after/);
for (const selector of ['.lookupMode', '.lookupTray .pickChip', '.pickTray .btn']) {
  const start = css.indexOf(selector+' {');
  assert.ok(start>=0 && /min-height:\s*44px/.test(css.slice(start, css.indexOf('}',start))),selector);
}
console.log('검색창 선택과 관심 기업 터치 영역 분리 통과');
