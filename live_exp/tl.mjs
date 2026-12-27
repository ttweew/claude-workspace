// 一段影片的時間線：每 0.5 秒一格的清楚程度（腿、手）、髖在畫面哪裡、膝蓋角度。node tl.mjs <專案> <檔案…>
import { readFileSync } from 'node:fs'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [W, ...files] = process.argv.slice(2), { clearness } = await import(pathToFileURL(join(W, 'js/ai/refind.js')).href), { computeAngles } = await import(pathToFileURL(join(W, 'js/analysis/angles.js')).href);
const med = a => a.sort((x, y) => x - y)[a.length >> 1];
for (const f of files) { const j = JSON.parse(readFileSync(f, 'utf8')); console.log(f.split('/').slice(-2).join('/'), JSON.stringify(j.again || '')); const rows = {};
  for (const fr of j.frames) { const k = Math.floor(fr.t / 1000); const r = rows[k] ||= { c: [], x: [], y: [], kn: [], h: [] }; if (!fr.landmarks) continue; const l = fr.landmarks.map(([x, y, z, visibility]) => ({ x, y, z, visibility })); r.c.push(clearness(l, j.meta.workout)); r.x.push(l[23].x); r.y.push(l[23].y); r.h.push(Math.abs(l[27].y - l[11].y)); }
  console.log(' 秒  ' + Object.keys(rows).map(k => k.padStart(4)).join('')); const show = (n, g) => console.log(n + Object.values(rows).map(r => (g(r).length ? String(Math.round(100 * med([...g(r)]))) : '·').padStart(4)).join(''));
  show('清楚 ', r => r.c); show('髖 x ', r => r.x); show('髖 y ', r => r.y); show('身高 ', r => r.h); }
