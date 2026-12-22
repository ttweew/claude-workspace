// 把幾段錄影的「肩膀離手高度」畫成曲線，標上網站數到的每一下：node curve.mjs <專案> <輸出.html> <檔案…>
import { readFile, writeFile } from 'node:fs/promises'; import { pathToFileURL } from 'node:url'; import { join } from 'node:path';
const [W, OUT, ...FILES] = process.argv.slice(2), at = f => import(pathToFileURL(join(W, f)).href);
const { parseRecording, analyzeRecording } = await at('js/data/replay-core.js'); const { PressCounter } = await at('js/analysis/press-count.js'); let html = '<meta charset=utf8><body style="font:13px sans-serif;margin:8px;background:#fff">';
for (const FILE of FILES) { const p = parseRecording(await readFile(FILE, 'utf8')), m = p.meta, pts = []; const orig = PressCounter.prototype.update;
  PressCounter.prototype.update = function (lm, t) { const o = orig.call(this, lm, t); pts.push([t / 1000, o.ratio, o.posed]); return o; };
  const r = await analyzeRecording(p, m.videoWidth, m.videoHeight, { workout: 'pushup' }); PressCounter.prototype.update = orig;
  const t0 = pts[0][0], T = pts.at(-1)[0] - t0, X = t => 10 + (t - t0) / T * 1360, Y = v => 130 - Math.max(-.2, Math.min(1.3, v)) * 90; let d = '', pen = false; for (const [t, v] of pts) { if (v === null) { pen = false; continue; } d += (pen ? 'L' : 'M') + X(t).toFixed(1) + ' ' + Y(v).toFixed(1); pen = true; }
  html += `<div>${FILE.split('/').at(-1)}：數到 ${r.reps.length}（${T.toFixed(0)} 秒）</div><svg width=1380 height=150 style="border:1px solid #ccc">` + r.reps.map(x => `<rect x="${X(x.start)}" y="10" width="${X(x.end) - X(x.start)}" height="130" fill="${x.front ? '#9cf' : '#ad9'}" opacity=".45"/>`).join('') + `<path d="${d}" fill="none" stroke="#111" stroke-width="1.3"/></svg>`; }
await writeFile(OUT, html);
