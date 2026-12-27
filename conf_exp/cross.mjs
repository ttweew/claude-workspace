// 做 X 的時候選 Y：會數到幾下（應該是 0；深蹲、弓箭步都是彎膝蓋，本來就分不開）。node cross.mjs <專案> <第幾份> <共幾份>
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readFileSync, readdirSync } from 'node:fs';
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad', D = S + '/datasets', [, , W, PART, PARTS] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js');
const jobs = [];
for (const dir of ['mmfit/rec', 'mmfit/rec2']) for (const f of readdirSync(join(D, dir)).sort()) { const m = /^(w\d\d)_(pushups|squats|lunges)_\d+_([AB])\.json$/.exec(f); if (m) jobs.push(['mmfit', { pushups: 'pushup', squats: 'squat', lunges: 'lunge' }[m[2]], join(D, dir, f), f]); }
for (const f of readdirSync(D + '/mendeley/rec').sort()) { const m = /^subject_\d+_(push_up|squat)_(good|bad)_(front|side|diagonal)_([AB])\.json$/.exec(f); if (m) jobs.push(['mendeley', m[1] === 'squat' ? 'squat' : 'pushup', D + '/mendeley/rec/' + f, f]); }
const g = {};
for (const [i, [src, ex, path, name]] of jobs.entries()) {
    if (i % PARTS !== +PART) continue;
    const p = parseRecording(readFileSync(path, 'utf8')), pipe = new PosePipeline(), t = Object.fromEntries(['squat', 'pushup', 'lunge', 'plank'].filter(w => w !== ex).map(w => [w, new WorkoutTracker(w)]));
    for (const f of p.frames) { const r = pipe.process(f.raw, f.t, p.meta.videoWidth, p.meta.videoHeight); for (const w in t) t[w].update(r, f.t); }
    for (const w in t) { const e = g[`${src} 做${ex} 選${w}`] ??= { n: 0, clips: 0, reps: 0, list: [] }; e.n++; const k = t[w].items.length; if (k) { e.clips++; e.reps += k; e.list.push(name.replace('.json', '') + ':' + k); } }
}
console.log(JSON.stringify(g));
