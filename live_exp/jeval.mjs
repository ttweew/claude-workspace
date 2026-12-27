// MediaPipe（A）數到的每一下，和同一段影片 YOLO（B，每一格都重新找人）的比：對到、多的、漏的。
// node jeval.mjs <B 用的專案> <資料夾> <名字裡有> <專案…>；只列有差的
import { readFileSync, readdirSync } from 'node:fs'; import { join, basename } from 'node:path'; import { pathToFileURL } from 'node:url';
const [WB, D, WANT, ...WS] = process.argv.slice(2), load = w => import(pathToFileURL(join(w, 'js/data/replay-core.js')).href);
const run = async (m, f) => { const p = m.parseRecording(readFileSync(f, 'utf8')), r = await m.analyzeRecording(p, p.meta.videoWidth, p.meta.videoHeight, { workout: p.meta.workout }); return r.reps; };
const mids = reps => reps.map(r => (r.start + r.end) / 2 && [r.start, r.bottom ?? (r.start + r.end) / 2, r.end]);
// 一下對一下：兩邊的時間重疊一半以上（比較短的那一下）
const match = (a, b) => { const used = new Set(); let hit = 0; for (const x of a) { const j = b.findIndex((y, i) => !used.has(i) && Math.min(x[2], y[2]) - Math.max(x[0], y[0]) >= 0.5 * Math.min(x[2] - x[0], y[2] - y[0]) && x[2] - x[0] < 2.5 * (y[2] - y[0]) + 1); if (j >= 0) { used.add(j); hit++; } } return { hit, extra: a.length - hit, miss: b.length - hit }; };
const mods = await Promise.all(WS.map(load)), mb = await load(WB), tot = WS.map(() => ({ reps: 0, hit: 0, extra: 0, miss: 0 })); let clips = 0, nb = 0;
for (const f of readdirSync(D).filter(f => f.endsWith('_A.json') && new RegExp(WANT).test(f))) { const b = mids(await run(mb, join(process.env.BD || D, f.replace('_A.', '_B.')))); clips++; nb += b.length; const rows = [];
  for (let i = 0; i < WS.length; i++) { const a = mids(await run(mods[i], join(D, f))), m = match(a, b); rows.push({ n: a.length, ...m }); tot[i].reps += a.length; tot[i].hit += m.hit; tot[i].extra += m.extra; tot[i].miss += m.miss; }
  if (new Set(rows.map(r => JSON.stringify(r))).size > 1) console.log(f.replace('_A.json', '').replace('subject_', 's').padEnd(28), 'YOLO', b.length, '｜', rows.map((r, i) => `${basename(WS[i])} ${r.n}（對到 ${r.hit} 多 ${r.extra} 漏 ${r.miss}）`).join(' ｜ ')); }
console.log(clips, '段，YOLO', nb, '下'); WS.forEach((w, i) => console.log(basename(w).padEnd(12), JSON.stringify(tot[i])));
