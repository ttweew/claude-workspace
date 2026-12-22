// 弓箭步：每一格「屁股離腳踝多高」（平均、低的那隻、只看看得到的）存成快取：node hipcurve.mjs <專案> <錄製檔資料夾> <規則> <輸出>
import { readFile, readdir, writeFile } from 'node:fs/promises'; import { pathToFileURL } from 'node:url'; import { join } from 'node:path';
const [W, REC, RE, OUT] = process.argv.slice(2), at = f => import(pathToFileURL(join(W, f)).href); const { parseRecording, analyzeRecording, VIEW_CODES } = await at('js/data/replay-core.js');
const P = [11, 12, 23, 24, 25, 26, 27, 28], out = []; const r4 = x => Math.round(x * 1e4) / 1e4;
for (const f of (await readdir(REC)).filter(f => new RegExp(RE).test(f)).sort()) { let p; try { p = parseRecording(await readFile(join(REC, f), 'utf8')); } catch { continue; } const m = p.meta; const r = await analyzeRecording(p, m.videoWidth, m.videoHeight, { workout: 'lunge' });
  out.push({ name: f.replace(/\.json$/, ''), W: m.videoWidth, H: m.videoHeight, t: p.frames.map(x => Math.round(x.t)), pts: p.frames.map(x => (x.raw ? P.flatMap(i => [r4(x.raw[i].x), r4(x.raw[i].y), Math.round(x.raw[i].visibility * 100) / 100]) : null)), view: Array.from(r.view, v => VIEW_CODES[v] || null), reps: r.reps.map(x => [x.start, x.end, !!x.front]) }); }
await writeFile(OUT, JSON.stringify(out)); console.log(out.length);
