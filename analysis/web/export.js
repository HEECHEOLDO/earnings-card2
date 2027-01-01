import { valid, consecutive, unit, money, scale, digits } from './model.js';
import { pt, pngColor } from './charts.js';
// 화면의 선택 범위와 시리즈를 사용해 모바일 공유용 4:5 그림을 다시 그린다.
export async function download(company, graph, freq) {
  const { times, kind, line } = graph;
  const series = graph.series.map(s => ({ ...s, color: pngColor(s.color) }));
  const vals = series.flatMap((s) => s.vals).filter(valid);
  if (!vals.length) throw Error('no values');
  const [u, f] = unit(company, vals, kind);
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const g = canvas.getContext('2d');
  g.fillStyle = '#0c1016';
  g.fillRect(0, 0, 1080, 1350);
  function text(s, x, y, size, w, color = '#f1f5f9', bold = 600, align = 'left') {
    g.font = bold + ' ' + size + 'px "DongulSans","Noto Sans KR","Apple SD Gothic Neo",sans-serif';
    g.fillStyle = color;
    g.textAlign = align;
    g.fillText(s, x, y, w);
  }
  text(company.n, 86, 166, 76, 905);
  text(
    (freq === 'a' ? '연간' : '분기') + ' 실적 추이  ·  ' + pt(times[0]) + ' – ' + pt(times.at(-1)),
    88,
    235,
    37,
    898,
    '#a8b3c5',
  );
  const bw = 905 / series.length;
  series.forEach((s, j) => {
    text(s.name, 88 + bw * j, 351, 34, bw - 16, s.color);
    text(money(company, s.vals.at(-1), kind), 88 + bw * j, 418, 49, bw - 18);
  });
  text('단위 · ' + u, 987, 509, 25, 580, '#a8b3c5', 500, 'right');
  const ticks = scale(vals.map((v) => v / f)),
    l = 181,
    step = (986 - l) / times.length;
  const y = (v) => 550 + ((ticks[0] - v) / (ticks[0] - ticks.at(-1))) * 507;
  function stroke(x1, y1, x2, y2, col, w) {
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x2, y2);
    g.strokeStyle = col;
    g.lineWidth = w;
    g.stroke();
  }
  for (const t of ticks) {
    text(digits(t, 4), l - 16, y(t) + 9, 25, l - 84, '#adbbcc', 500, 'right');
    stroke(l, y(t), 986, y(t), t ? '#212c38' : '#576576', 2);
  }
  const b = Math.min((step * 0.71) / series.length, 130);
  times.forEach((t, i) => {
    const x = l + (i + 0.5) * step;
    const stride = Math.ceil((t.includes('Q') ? 104 : 75) / step);
    if ((times.length - 1 - i) % stride === 0)
      text(
        t.includes('Q') ? t.slice(2, 4) + '.' + t.at(-1) + 'Q' : t,
        x,
        1111,
        24,
        step * stride - 5,
        '#a8b3c5',
        500,
        'center',
      );
    series.forEach((s, j) => {
      if (!valid(s.vals[i])) return;
      const cy = y(s.vals[i] / f);
      g.fillStyle = s.color;
      if (line) {
        if (valid(s.vals[i - 1]) && consecutive(times[i - 1], t))
          stroke(x - step, y(s.vals[i - 1] / f), x, cy, s.color, 5);
        g.beginPath();
        g.arc(x, cy, 7, 0, 2 * Math.PI);
        g.fill();
      } else g.fillRect(x + (j - series.length / 2) * b + 2, y(0), b - 4, cy - y(0));
    });
  });
  stroke(86, 1173, 992, 1173, '#3c4554', 2);
  text(
    (company.market === 'US' ? 'SEC' : 'DART') + ' · ' + pt(times.at(-1)) + ' 기준',
    86,
    1227,
    29,
    655,
    '#a8b3c5',
  );
  const mark = document.querySelector('.brandmark img');
  if (mark?.naturalWidth) g.drawImage(mark, 788, 1180, 72, 72);
  text('@돈굴돈굴', 992, 1227, 29, 230, '#a8b3c5', 600, 'right');
  const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
  if (!blob) throw Error('image');
  const a = document.createElement('a');
  a.download = company.n + '_' + times.at(-1) + '.png';
  a.href = URL.createObjectURL(blob);
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
