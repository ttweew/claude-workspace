// 用網站的程式數錄製檔：node site.mjs <專案> <資料夾> <哪一種 sets|rest|men> <第幾份> <共幾份> <輸出.json>
import { readFile, readdir, writeFile } from 'node:fs/promises'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [W, S, KIND, k, n, OUT] = process.argv.slice(2), REC = S + (KIND === 'men' ? '/datasets/mendeley/rec' : KIND === 'rest' ? '/datasets/mmfit_rest/rec' : '/datasets/mmfit/rec');
const { parseRecording, analyzeRecording, VIEW_CODES } = await import(pathToFileURL(join(W, 'js/data/replay-core.js')).href);
const re = KIND === 'sets' ? /^(w\d{2}_pushups_\d+)_([AB])\.json$/ : KIND === 'rest' ? /^(w\d{2}_pushups_(?:after|before|lead|tail|rest)[\w]*)_([AB])\.json$/ : /^(subject_\d{3}_push_up_(?:good|bad)_(?:front|side|diagonal))_([AB])\.json$/;
const files = (await readdir(REC)).filter(f => re.test(f)).sort().filter((_, i) => i % Number(n) === Number(k)), out = [];
for (const f of files) { const [, name, side] = re.exec(f); let p; try { p = parseRecording(await readFile(join(REC, f), 'utf8')); } catch { continue; }
    if (process.env.EVERY) p.frames = p.frames.filter((_, i) => i % Number(process.env.EVERY) === 0); const m = p.meta, r = await analyzeRecording(p, m.videoWidth, m.videoHeight, { workout: 'pushup' }), c = {}; for (const v of r.view) { const x = VIEW_CODES[v]; if (x) c[x] = (c[x] || 0) + 1; }
    out.push({ name, side, sec: (p.frames.at(-1).t - p.frames[0].t) / 1000, t0: p.frames[0].t / 1000, view: Object.entries(c).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null, seen: p.frames.filter(x => x.raw).length / p.frames.length,
        reps: r.reps.map(x => ({ s: x.start, e: x.end, min: x.min === null ? null : Math.round(x.min), d: x.depth, f: !!x.front, er: x.errors || [] })) }); }
await writeFile(OUT, JSON.stringify(out));
