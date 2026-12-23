// 找內容一樣的影片（剪過、重新壓過也算）：同一個動作、同一個角度，骨架對齊時間後的平均差。node dups.mjs <專案> <squat|push_up>
import { readFile, readdir } from 'node:fs/promises'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [, , W, EX] = process.argv; const { parseRecording } = await import(pathToFileURL(join(W, 'js/data/replay-core.js')).href);
const DIR = join(W, '../datasets/mendeley/rec'), files = (await readdir(DIR)).filter(f => new RegExp(`^subject_\\d+_${EX}_(good|bad)_(side|diagonal|front)_A\\.json$`).test(f)).sort();
const IDS = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28], HZ = 5, S = [];
for (const f of files) {
    const rec = parseRecording(await readFile(join(DIR, f), 'utf8')), w = rec.meta.videoWidth, h = rec.meta.videoHeight, t0 = rec.frames[0].t, out = [];
    let i = 0; const end = rec.frames[rec.frames.length - 1].t;
    for (let t = t0; t <= end; t += 1000 / HZ) { while (i + 1 < rec.frames.length && rec.frames[i + 1].t <= t) i++; const r = rec.frames[i].raw; out.push(r ? IDS.map(k => [r[k].x, r[k].y]) : null); }
    S.push({ f: f.replace(/^subject_(\d+)_.*_(good|bad)_(\w+)_A\.json$/, 's$1 $2 $3'), view: f.match(/_(side|diagonal|front)_A/)[1], out, size: w + 'x' + h });
}
const gap = (a, b, k) => { let s = 0, n = 0; for (let i = Math.max(0, -k); i < a.length && i + k < b.length; i++) { const p = a[i], q = b[i + k]; if (!p || !q) continue; for (let j = 0; j < p.length; j++) s += Math.hypot(p[j][0] - q[j][0], p[j][1] - q[j][1]); n++; } return n >= 15 ? [s / n / IDS.length, n] : [9, n]; };
const P = [];
for (let a = 0; a < S.length; a++) for (let b = a + 1; b < S.length; b++) { if (S[a].view !== S[b].view) continue; let best = [9, 0, 0]; for (let k = -S[a].out.length + 15; k < S[b].out.length - 15; k++) { const [d, n] = gap(S[a].out, S[b].out, k); if (d < best[0]) best = [d, n, k]; } P.push([best, S[a], S[b]]); }
P.sort((x, y) => x[0][0] - y[0][0]);
for (const [[d, n, k], a, b] of P.slice(0, 26)) console.log(d.toFixed(4), (n / HZ).toFixed(0) + '秒重疊', '差' + (k / HZ).toFixed(1) + '秒', a.f, (a.out.length / HZ).toFixed(0) + '秒', a.size, '=', b.f, (b.out.length / HZ).toFixed(0) + '秒', b.size);
