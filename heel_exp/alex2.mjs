// 考沒看過的資料：ALEX-GYM-1 有影格的 175 下，看畫面之前、之後。node alex_site.mjs <專案> <alexgym 資料夾> <影格資料夾> <輸出> <第幾份> <幾份>
import { readFile, writeFile, access } from 'node:fs/promises'; import { spawnSync } from 'node:child_process'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { sightOf } from './sight.mjs';
const [, , W, DIR, FR, OUT, part, parts] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href);
const T = await imp('tools/alexgym.mjs'), { analyzeRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { makeWatch } = await import('./watch2.mjs'), LM = await imp('js/skeleton/landmarks.js'), FM = await imp('js/analysis/form.js'), { judgeRep } = await imp('js/analysis/ai-judge.js');
const labels = JSON.parse(await readFile(join(DIR, 'squat_labels.json'), 'utf8')).slice(1), pose = T.parsePose(await readFile(join(DIR, 'lat_pose_squat.json'), 'utf8')), FPS = 30, SEC = 2, PRE = 2.5, BACK = 0.6, w = 1080, h = 1920, iw = 540, ih = 960;
const out = [];
for (let k = 0; k < labels.length; k++) {
    if (k % +parts !== +part) continue; const [, video, idx, , , , flatLabel] = labels[k], sample = pose.samples[k]; if (!sample) continue;
    const first = `${FR}/${video}_idx_${idx}_1.jpg`; try { await access(first); } catch { continue; }
    const rec = T.toRecording(sample, { workout: 'squat', seconds: SEC, width: w, height: h }); if (!rec) continue;
    const seen = sample.map((fr, i) => (fr ? i : -1)).filter(i => i >= 0), src = []; for (let i = 0; i < PRE * FPS; i++) src.push(seen[0]);
    for (let n = 0; n + 1 < seen.length; n++) { const a = seen[n], b = seen[n + 1], m = Math.max(1, Math.round((b - a) * SEC / 15 * FPS)); for (let f = 0; f < m; f++) src.push(f / m < 0.5 ? a : b); } while (src.length < rec.frames.length) src.push(-1);
    const buf = spawnSync('ffmpeg', ['-loglevel', 'error', '-start_number', '1', '-i', `${FR}/${video}_idx_${idx}_%d.jpg`, '-vf', `scale=${iw}:${ih}`, '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], { maxBuffer: 1 << 28 }).stdout, img = j => buf.subarray(j * iw * ih, (j + 1) * iw * ih);
    const before = await analyzeRecording(rec, w, h, { workout: 'squat' }), pipe = new PosePipeline(), watch = makeWatch({ ...LM, ...FM }); let last = null, looked = 0; const seenA = [];
    rec.frames.forEach((f, i) => { const p = pipe.process(f.raw, f.t, w, h), j = src[i];
        if (j >= 0) { const a = watch.update(p, { img: img(j), w: iw, h: ih }, f.t); if (a) { looked++; seenA.push([j, a.A, a.s, a.s0]); } last = a ? a.flat : null; }   // 影格縮成一半：位置除以 2、比例乘 2
        f.flat = last ?? undefined; });   // 最後補回站直的那一段沒有影格：沿用最後一次的答案
    const after = await analyzeRecording(rec, w, h, { workout: 'squat' }), row = r => { const l = r.reps.filter(x => !x.front); return { judged: l.length > 0, heel: l.some(x => (x.errors || []).includes('heel')), ai: l.map(x => judgeRep('squat', x)?.ai.label ?? null) }; };
    out.push({ k, video, idx, label: flatLabel, before: row(before), after: row(after), looked, seenA });
}
await writeFile(OUT, JSON.stringify(out)); console.log(part, out.length);
