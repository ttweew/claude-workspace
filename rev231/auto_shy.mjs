// 從「還沒開始數」放：什麼時候自己開始數、卡片寫「做完這一下就開始數」連續多久。node auto_shy.mjs <專案> <第幾份> <共幾份> [只看哪幾種，逗號分開]
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readFileSync, readdirSync, existsSync } from 'node:fs';
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad', D = S + '/datasets', [, , W, PART, PARTS, ONLY = ''] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { ActivityMeter, ActivityDisplay } = await imp('js/analysis/activity.js'), { AutoSwitch } = await imp('js/analysis/auto-mode.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js');
const MM = [['w00', 'w05', 'w12', 'w13', 'w20'], ['w01', 'w02', 'w03', 'w04'], ['w06', 'w07', 'w08', 'w09', 'w10', 'w11'], ['w14', 'w15', 'w16', 'w17', 'w18', 'w19']], models = [0, 1, 2, 3].map(k => JSON.parse(readFileSync(S + '/act_exp/fin3_s1_' + k + '.json', 'utf8')));
const jobs = [], file = (p, a, b) => () => { const r = parseRecording(readFileSync(p, 'utf8')); return { w: r.meta.videoWidth, h: r.meta.videoHeight, frames: a === undefined ? r.frames : r.frames.filter(f => f.t / 1000 >= a && f.t / 1000 <= b) }; };
for (const dir of ['mmfit/rec', 'mmfit/rec2']) for (const f of readdirSync(join(D, dir)).sort()) { const m = /^(w\d\d)_(pushups|squats|lunges)_\d+_[AB]\.json$/.exec(f); if (m) jobs.push(['mmfit', m[2], MM.findIndex(x => x.includes(m[1])), file(join(D, dir, f)), f]); }
const clips = new Map(JSON.parse(readFileSync(S + '/rest_run/clips.json', 'utf8')).map(c => [c.name, c]));
for (const f of readdirSync(D + '/mmfit_rest/rec').sort()) { const m = /^((w\d\d)_(pushups|squats)_(\w+)_\d+)_([AB])\.json$/.exec(f), c = m && clips.get(m[1]); if (c) jobs.push(['rest', '', MM.findIndex(x => x.includes(m[2])), file(D + '/mmfit_rest/rec/' + f, c.rest[0] - c.a, c.rest[1] - c.a), f]); }
for (const f of readdirSync(D + '/mendeley/rec').sort()) { const m = /^subject_(\d+)_(push_up|squat)_(good|bad)_(front|side|diagonal)_([AB])\.json$/.exec(f); if (m) jobs.push(['mendeley', m[2] + '_' + m[3], +m[1] % 4, file(D + '/mendeley/rec/' + f), f]); }
for (const s of JSON.parse(readFileSync(D + '/rehab24/sets.json', 'utf8'))) { const p = D + '/rehab24/rec/' + s.name + '.json'; if (existsSync(p)) jobs.push(['rehab24', { 1: '抬手', 2: '抬手', 3: '桌邊', 4: '抬腿', 5: '分腿蹲', 6: '深蹲' }[s.exercise], -1, file(p), s.name + '_' + s.view]); }
const only = ONLY ? ONLY.split(',') : null, out = [];
for (const [i, [src, ex, fold, load, name]] of jobs.entries()) {
    if (i % PARTS !== +PART || (only && !only.includes(src))) continue;
    const r = load(), pipe = new PosePipeline(), meter = fold >= 0 ? new ActivityMeter(models[fold]) : new ActivityMeter(), display = new ActivityDisplay(), auto = new AutoSwitch(); let started = null, wait = 0, longest = 0, last = null, squat = new WorkoutTracker('squat');
    for (const f of r.frames) {
        const p = pipe.process(f.raw, f.t, r.w, r.h); squat.update(p, f.t);
        if (started) continue;
        const shown = display.update(meter.update(p, f.t)), c = auto.update(p, f.t, shown, 'free', true);
        if (c) { started = [+(f.t / 1000).toFixed(1), c.workout]; continue; }
        if (auto.pending && last !== null) wait += f.t - last; else wait = 0;
        last = f.t; longest = Math.max(longest, wait);
    }
    out.push({ src, ex, name, started, pending: +(longest / 1000).toFixed(1), reps: squat.items.length, misses: squat.counter.misses ? squat.counter.misses.length : null });
}
console.log(JSON.stringify(out));
