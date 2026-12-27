// 跪姿伏地挺身的分數：真人（MM-Fit w19 跪姿、標準的）和模擬的人（小腿翹幾度）。node score_knee.mjs <專案>
import { readFile, readdir } from 'node:fs/promises'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
import { film, PHONES, FRAME, pushup, lyingAt, ease } from './person_x.mjs'; import { kneePushup } from './moves.mjs';
const W = process.argv[2], imp = p => import(pathToFileURL(join(W, p)).href), S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad';
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js'), J = await imp('js/analysis/ai-judge.js');
const q = (a, p) => (a.length ? [...a].sort((x, y) => x - y)[Math.round((a.length - 1) * p)] : NaN);
function reps(rec, w, h, near) { const pipe = new PosePipeline(), tr = new WorkoutTracker('pushup'); pipe.nearByFacing = near; for (const f of rec.frames) tr.update(pipe.process(f.raw, f.t, w, h), f.t); return tr.items; }
const show = (name, items) => { const js = items.map(r => J.judgeRep('pushup', r)), sc = items.map((r, i) => J.repScore('pushup', r, js[i] && js[i].ai)).filter(Number.isFinite), lab = {}; for (const x of js) if (x) lab[x.ai.label] = (lab[x.ai.label] || 0) + 1; const ff = k => q(items.map(r => r.features && r.features[k]).filter(Number.isFinite), .5); console.log(name, items.length, '下，分數 一成/中位/九成', [.1, .5, .9].map(p => q(sc, p)).join(' / '), '｜AI 說', JSON.stringify(lab), '｜腰往下', ff('sag'), '往上', ff('pike'), '｜相似度', q(items.map(r => r.similarity).filter(Number.isFinite), .5)); };
const D = S + '/datasets/mmfit/rec', all = (await readdir(D)).filter(n => n.endsWith('_A.json') && /pushups/.test(n)).sort();
const kn = [], st = []; for (const n of all) { const p = parseRecording(await readFile(join(D, n), 'utf8')); (/^w19/.test(n) ? kn : st).push(...reps(p, p.meta.videoWidth, p.meta.videoHeight, false).filter(r => !r.front)); }

show('真人 標準', st); show('真人 跪姿（w19）', kn);
const rad = d => d * Math.PI / 180, D2 = 2.6, f = u => (u < 0.5 ? ease(u * 2) : 1 - ease(u * 2 - 1));
const sim = (pose, back, yaw = 0) => { const at = b => ({ pose: pose(b), x: -Math.cos(rad(yaw)) * back, z: D2 + Math.sin(rad(yaw)) * back, yaw }), out = []; for (const ph of Object.values(PHONES)) out.push(...reps(parseRecording(JSON.stringify(film([[1.5, () => at(0)], ...Array.from({ length: 4 }, () => [[2.2, u => at(f(u))], [0.4, () => at(0)]]).flat()], ph, { seed: 21, workout: 'pushup' }))), FRAME.w, FRAME.h, false)); return out; };
show('模擬 標準', sim(b => pushup({ bend: b }), 0.65)); for (const shin of [4, 15, 30, 60, 90]) show(`模擬 跪姿 ${shin}°`, sim(b => kneePushup({ bend: b, shin }), 0.35)); for (const desk of [0.45, 0.72]) show(`模擬 手撐 ${desk}`, sim(b => pushup({ desk, bend: b }), 0.5));
