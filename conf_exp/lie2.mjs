// 站著的動作數到的每一下，做的時候身體和腿離垂直幾度：真的深蹲、弓箭步 vs 伏地挺身被亂數的。node lie.mjs <專案> <第幾份> <共幾份>
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readFileSync, readdirSync, existsSync } from 'node:fs';
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad', D = S + '/datasets', [, , W, PART, PARTS] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js');
const { pressPoints, onFloor } = await imp('js/analysis/press-count.js');
const jobs = [];
for (const dir of ['mmfit/rec', 'mmfit/rec2']) for (const f of readdirSync(join(D, dir)).sort()) { const m = /^(w\d\d)_(pushups|squats|lunges)_\d+_([AB])\.json$/.exec(f); if (m) jobs.push(['mmfit', { pushups: 'pushup', squats: 'squat', lunges: 'lunge' }[m[2]], join(D, dir, f), f]); }
for (const f of readdirSync(D + '/mendeley/rec').sort()) { const m = /^subject_\d+_(push_up|squat)_(good|bad)_(front|side|diagonal)_([AB])\.json$/.exec(f); if (m) jobs.push(['mendeley', m[1] === 'squat' ? 'squat' : 'pushup', D + '/mendeley/rec/' + f, f]); }
for (const s of JSON.parse(readFileSync(D + '/rehab24/sets.json', 'utf8'))) if ([3, 5, 6].includes(s.exercise) && existsSync(D + '/rehab24/rec/' + s.name + '.json')) jobs.push(['rehab24', { 3: 'pushup', 5: 'lunge', 6: 'squat' }[s.exercise], D + '/rehab24/rec/' + s.name + '.json', s.name + '_' + s.view]);
const deg = (a, b, k) => Math.abs(Math.atan2((b.x - a.x) * k, b.y - a.y)) * 180 / Math.PI;   // a 在上、b 在下：0° 垂直
const out = [];
for (const [i, [src, ex, path, name]] of jobs.entries()) {
    if (i % PARTS !== +PART) continue;
    const p = parseRecording(readFileSync(path, 'utf8')), w = p.meta.videoWidth, h = p.meta.videoHeight, k = w / h, pipe = new PosePipeline();
    const modes = ex === 'pushup' ? ['squat', 'lunge'] : [ex], T = Object.fromEntries(modes.map(m => [m, new WorkoutTracker(m)])), rows = [];
    for (const f of p.frames) {
        const r = pipe.process(f.raw, f.t, w, h); for (const m of modes) T[m].update(r, f.t);
        if (!r) continue; const q = r.landmarks, ok = j => q[j] && (q[j].visibility ?? 1) >= 0.5, mid = (a, b) => ({ x: (q[a].x + q[b].x) / 2, y: (q[a].y + q[b].y) / 2 });
        const legs = [[23, 27], [24, 28]].filter(([a, b]) => ok(a) && ok(b)).map(([a, b]) => deg(q[a], q[b], k)), torso = deg(mid(11, 12), mid(23, 24), k);
        const pp = pressPoints(q, k), leg = legs.length ? Math.min(...legs) : null;
        rows.push([f.t / 1000, leg !== null && leg >= 50 && torso >= 50, !!pp && pp.height > 0 && onFloor([pp], pp.height), !!pp]);
    }
    for (const m of modes) for (const it of T[m].items) { const x = rows.filter(r => r[0] >= it.start && r[0] <= it.end), n = x.length || 1; out.push({ src, ex, m, name, front: !!it.front, lie: +(x.filter(r => r[1]).length / n).toFixed(2), floor: +(x.filter(r => r[2]).length / n).toFixed(2), both: +(x.filter(r => r[1] || r[2]).length / n).toFixed(2), n }); }
}
console.log(JSON.stringify(out));
