// Mendeley 有報過腳跟離地的那幾段，用第三版重算；先把影像量到的數字存起來，換門檻不用重解影片。node mend3.mjs <專案> <錄製檔> <影片> <第幾份> <幾份>
import { readFile, writeFile } from 'node:fs/promises'; import { spawnSync } from 'node:child_process'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [, , W, DIR, V, part, parts] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href), { makeWatch } = await import(process.env.WATCH || './watch3.mjs');
const { parseRecording, analyzeRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), LM = await imp('js/skeleton/landmarks.js'), FM = await imp('js/analysis/form.js');
const clips = [...new Set(JSON.parse(await readFile('flagged_clips.json', 'utf8')).map(r => r.clip))].filter((_, i) => i % +parts === +part), out = [];
for (const clip of clips) { const rec = parseRecording(await readFile(join(DIR, clip + '_A.json'), 'utf8')), w = rec.meta.videoWidth, h = rec.meta.videoHeight, vid = spawnSync('ffmpeg', ['-loglevel', 'error', '-i', `${V}/${clip}.mp4`, '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], { maxBuffer: 1 << 30 }).stdout, N = Math.floor(vid.length / (w * h)), pipe = new PosePipeline(), watch = makeWatch({ ...LM, ...FM });
    for (const f of rec.frames) { const n = Math.min(N - 1, Math.max(0, Math.round(f.t / 1000 * 15))), a = watch.update(pipe.process(f.raw, f.t, w, h), { img: vid.subarray(n * w * h, (n + 1) * w * h), w, h }, f.t); f.flat = a ? a.flat : undefined; }
    const r = await analyzeRecording(rec, w, h, { workout: 'squat' }); out.push({ clip, reps: r.reps.map(x => ({ n: x.n, front: !!x.front, heel: (x.errors || []).includes('heel') })) }); }
await writeFile(`mend3_${part}.json`, JSON.stringify(out));
