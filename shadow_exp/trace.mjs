// 開頭幾秒的深度：node trace.mjs <專案> <動作> <資料夾> <檔名包含> [幾個檔] [幾秒]
import { readFileSync, readdirSync } from 'node:fs'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [, , W, WK, DIR, HAS, N = '4', SEC = '6'] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { ShadowCoach, depthOfAngle } = await imp('js/analysis/shadow.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js');
for (const f of readdirSync(DIR).filter(f => f.includes(HAS) && /_A\.json$/.test(f)).slice(0, +N)) {
    const r = parseRecording(readFileSync(join(DIR, f), 'utf8')), tr = new WorkoutTracker(WK), pipe = new PosePipeline(), c = new ShadowCoach(WK, 'normal'); let line = '', started = null, next = 0;
    for (const fr of r.frames) { const proc = pipe.process(fr.raw || null, fr.t, r.meta.videoWidth, r.meta.videoHeight), o = tr.update(proc, fr.t), v = o.count ? o.count.value : null, d = depthOfAngle(WK, v), g = c.update(fr.t, d); if (g && g.running && started === null) { started = fr.t / 1000; line += ' [影子' + started.toFixed(1) + ']'; } if (fr.t / 1000 >= next && fr.t < +SEC * 1000) { next += .25; line += ' ' + (d === null ? (proc ? String(proc.view && proc.view.view || '?')[0] : '-') : Math.round(d * 100)); } }
    const reps = tr.items.filter(x => Number.isFinite(x.start)); console.log(f.replace('_A.json', ''), '第1下', reps[0] ? reps[0].start.toFixed(1) + '～' + reps[0].end.toFixed(1) : '-', '第2下', reps[1] ? reps[1].start.toFixed(1) : '-', '共', reps.length, '每下秒', reps.length > 1 ? ((reps[reps.length - 1].end - reps[0].start) / reps.length).toFixed(1) : '-', '\n   ', line);
}
