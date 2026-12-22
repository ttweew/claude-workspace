// 休息片段（MM-Fit）、Mendeley 伏地挺身的快取（格式和 cache.mjs 一樣，另外留網站數到的每一下）：node cache2.mjs <專案> <rest|mendeley> <錄製檔資料夾> <輸出> [第幾份 共幾份]
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const [W, KIND, REC, OUT, k = '0', n = '1'] = process.argv.slice(2);
const { parseRecording, analyzeRecording, VIEW_CODES } = await import(pathToFileURL(join(W, 'js/data/replay-core.js')).href);
const PTS = [0, 7, 8, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
const re = KIND === 'rest' ? /^(w\d{2}_pushups_(?:after|before|lead|tail|rest)[\w]*)_([AB])\.json$/ : /^(subject_\d{3}_push_up_(?:good|bad)_(?:front|side|diagonal))_([AB])\.json$/;
const files = (await readdir(REC)).filter(f => re.test(f)).sort().filter((_, i) => i % Number(n) === Number(k)), out = [];
for (const f of files) {
    const [, name, side] = re.exec(f); let p;
    try { p = parseRecording(await readFile(join(REC, f), 'utf8')); } catch { console.log('skip', f); continue; }
    const m = p.meta, r = await analyzeRecording(p, m.videoWidth, m.videoHeight, { workout: 'pushup' });
    out.push({ name, side, W: m.videoWidth, H: m.videoHeight, t: p.frames.map(x => Math.round(x.t * 1000) / 1000),
        pts: p.frames.map(x => (x.raw ? PTS.flatMap(i => [Math.round(x.raw[i].x * 1e4) / 1e4, Math.round(x.raw[i].y * 1e4) / 1e4, Math.round(x.raw[i].visibility * 100) / 100]) : null)),
        view: Array.from(r.view, v => VIEW_CODES[v] || null), reps: r.reps.map(x => [x.start, x.end]) });
}
await writeFile(OUT, JSON.stringify(out)); console.log(KIND, k, 'files', out.length);
