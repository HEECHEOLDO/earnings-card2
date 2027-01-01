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
