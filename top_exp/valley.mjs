// 屁股在畫面上的高度，從 0.3 秒平均後的曲線找「往下再回來」的谷（和網站的計次無關，拿來對照）。node valley.mjs <專案> <錄製檔>…
import { pathToFileURL } from 'node:url'; import { join, basename } from 'node:path'; import { readFileSync } from 'node:fs';
const [, , W, ...files] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href), { parseRecording } = await imp('js/data/replay-core.js');
for (const F of files) { const r = parseRecording(readFileSync(F, 'utf8')), pts = []; for (const q of r.frames) { const h = [23, 24].map(i => q.raw && q.raw[i]).filter(p => p && (p.visibility ?? 1) > 0.3); if (h.length) pts.push([q.t / 1000, h.reduce((s, p) => s + p.y, 0) / h.length]); }
  const s = pts.map(([t]) => { const near = pts.filter(p => Math.abs(p[0] - t) <= 0.2).map(p => p[1]).sort((a, b) => a - b); return [t, near[near.length >> 1]]; }); const ys = s.map(p => p[1]).sort((a, b) => a - b), span = ys[Math.floor(ys.length * 0.95)] - ys[Math.floor(ys.length * 0.05)], need = span * 0.45; let dir = 1, ext = s[0], n = 0; const at = [];
  for (const p of s) { if (dir > 0) { if (p[1] > ext[1]) ext = p; else if (ext[1] - p[1] > need) { at.push(ext[0].toFixed(1)); n++; dir = -1; ext = p; } } else if (p[1] < ext[1]) ext = p; else if (p[1] - ext[1] > need) { dir = 1; ext = p; } }
  console.log(basename(F), '屁股往下再回來', n, '次：', at.join(' ')); }
