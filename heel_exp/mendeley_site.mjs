// 用網站的程式（HeelWatch）重算 Mendeley 深蹲：看畫面之前、之後，腳跟離地報了幾下。node mendeley_site.mjs <專案> <錄製檔> <影片> <輸出> <第幾份> <幾份>
import { readFile, readdir, writeFile } from 'node:fs/promises'; import { spawnSync } from 'node:child_process'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { sightOf } from './sight.mjs';
const [, , W, DIR, V, OUT, part, parts] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording, analyzeRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { HeelWatch } = await imp('js/analysis/heel-watch.js'), { judgeRep } = await imp('js/analysis/ai-judge.js');
const out = []; const files = (await readdir(DIR)).filter(n => /_squat_(good|bad)_(side|diagonal)_A\.json$/.test(n)).sort().filter((_, i) => i % +parts === +part);
for (const name of files) {
    const clip = name.replace('_A.json', ''), text = await readFile(join(DIR, name), 'utf8'), rec = parseRecording(text), w = rec.meta.videoWidth, h = rec.meta.videoHeight;
    const before = await analyzeRecording(rec, w, h, { workout: 'squat' });
    const vid = spawnSync('ffmpeg', ['-loglevel', 'error', '-i', `${V}/${clip}.mp4`, '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], { maxBuffer: 1 << 30 }).stdout, N = Math.floor(vid.length / (w * h));
    const pipe = new PosePipeline(), watch = new HeelWatch(); let looked = 0, flat = 0, ms = 0;
    for (const f of rec.frames) { const n = Math.min(N - 1, Math.max(0, Math.round(f.t / 1000 * 15))), p = pipe.process(f.raw, f.t, w, h), t0 = performance.now(), a = watch.update(p, sightOf(vid.subarray(n * w * h, (n + 1) * w * h), w, h), f.t); if (a !== null) { looked++; ms += performance.now() - t0; } if (a) flat++; f.flat = a ?? undefined; }
    const after = await analyzeRecording(rec, w, h, { workout: 'squat' });
    const row = r => r.reps.map(x => ({ n: x.n, front: !!x.front, errors: x.errors || [], heel: x.features ? x.features.heel : null, ai: x.front ? null : judgeRep('squat', x)?.ai.label ?? null }));
    out.push({ clip, before: row(before), after: row(after), looked, flat, ms });
}
await writeFile(OUT, JSON.stringify(out)); console.log(part, files.length);
