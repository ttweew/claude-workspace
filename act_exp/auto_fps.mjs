// 打開「AI 全自動」，真人錄影從頭跑一次：會不會自己開始數、多久、數到幾下；休息時會不會換錯
// node auto.mjs <專案> <輸出> <第幾份> <共幾份> [模型前面的檔名（m_ → m_0.json～m_3.json，沒看過的那一份）]
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad', D = S + '/datasets';
const [, , W, OUT, PART, PARTS, MODELS] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { AutoSegmenter } = await imp('js/analysis/auto-segments.js');
const { ActivityMeter } = await imp('js/analysis/activity.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js');
const MM = [['w00', 'w05', 'w12', 'w13', 'w20'], ['w01', 'w02', 'w03', 'w04'], ['w06', 'w07', 'w08', 'w09', 'w10', 'w11'], ['w14', 'w15', 'w16', 'w17', 'w18', 'w19']];
const models = MODELS ? [0, 1, 2, 3].map(k => JSON.parse(readFileSync(MODELS + k + '.json', 'utf8'))) : null, EX = { pushups: 'pushup', squats: 'squat', lunges: 'lunge', push_up: 'pushup', squat: 'squat' };
const truth = new Map(); for (const f of readdirSync(D + '/mmfit/labels')) for (const line of readFileSync(D + '/mmfit/labels/' + f, 'utf8').split('\n')) { const [a, b, n, e] = line.trim().split(','); if (e) truth.set(f.slice(0, 3) + '_' + e.trim() + '_' + a, +n); }
const jobs = [];
for (const dir of ['mmfit/rec', 'mmfit/rec2']) for (const f of readdirSync(join(D, dir)).sort()) { const m = /^((w\d\d)_(pushups|squats|lunges)_\d+)_([AB])\.json$/.exec(f); if (m) jobs.push({ src: 'mmfit', path: join(D, dir, f), fold: MM.findIndex(x => x.includes(m[2])), label: EX[m[3]], side: m[4], n: truth.get(m[1]), start: 2, name: f }); }
const clips = new Map(JSON.parse(readFileSync(S + '/rest_run/clips.json', 'utf8')).map(c => [c.name, c]));
for (const f of readdirSync(D + '/mmfit_rest/rec').sort()) { const m = /^((w\d\d)_(pushups|squats)_(\w+)_\d+)_([AB])\.json$/.exec(f), c = m && clips.get(m[1]); if (c) jobs.push({ src: 'rest', path: D + '/mmfit_rest/rec/' + f, fold: MM.findIndex(x => x.includes(m[2])), label: EX[m[3]], kind: c.kind, side: m[5], span: [c.rest[0] - c.a, c.rest[1] - c.a], name: f }); }
for (const f of readdirSync(D + '/mendeley/rec').sort()) { const m = /^subject_(\d+)_(push_up|squat)_(good|bad)_(front|side|diagonal)_([AB])\.json$/.exec(f); if (m) jobs.push({ src: 'mendeley', path: D + '/mendeley/rec/' + f, fold: +m[1] % 4, label: EX[m[2]], side: m[5], cam: m[4], start: 0, name: f }); }
let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const out = [];
for (const [i, j] of jobs.entries()) {
    if (i % PARTS !== +PART) continue;
    if (process.env.SIDE && j.side !== process.env.SIDE) continue; if (process.env.SRC && !process.env.SRC.split(',').includes(j.src)) continue;
    const p = parseRecording(readFileSync(j.path, 'utf8')), w = p.meta.videoWidth, h = p.meta.videoHeight, pipe = new PosePipeline(), seg = new AutoSegmenter(), hand = new WorkoutTracker(j.label);
    if (models) seg.meter = new ActivityMeter(models[j.fold]);
    if (j.src === 'rest') { seg.current = j.label; seg.tracker = new WorkoutTracker(j.label); }
    const switches = []; let cur = seg.current;
    if (process.env.FPS) { let next = -1; p.frames = p.frames.filter(f => { if (f.t < next) return false; next = f.t + 1000 / +process.env.FPS * (0.7 + 0.6 * rnd()) - 5; return true; }); }
    for (const f of p.frames) { const r = pipe.process(f.raw, f.t, w, h); hand.update(r, f.t); seg.update(r, f.t); if (seg.current !== cur) { cur = seg.current; switches.push([+(f.t / 1000).toFixed(1), cur]); } }
    const parts = seg.done().map(s => [s.workout, s.items.length]);
    out.push({ ...j, path: undefined, switches, parts, hand: hand.items.length });
}
writeFileSync(OUT, JSON.stringify(out)); console.log(PART, out.length);
