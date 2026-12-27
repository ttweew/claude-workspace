// 每一格多花多少時間：AI 全自動（還沒開始數）、選深蹲時的計次。node cost.mjs <專案>
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readFileSync } from 'node:fs';
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad', W = process.argv[2], imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { AutoSwitch } = await imp('js/analysis/auto-mode.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js');
const r = parseRecording(readFileSync(S + '/datasets/mendeley/rec/subject_002_squat_good_front_A.json', 'utf8')), pipe = new PosePipeline(), P = []; for (let k = 0; k < 4; k++) for (const f of r.frames) P.push([k * 60000 + f.t, pipe.process(f.raw, k * 60000 + f.t, r.meta.videoWidth, r.meta.videoHeight)]);
const time = f => { const a = []; for (let i = 0; i < 5; i++) { const t = performance.now(); f(); a.push(performance.now() - t); } return (Math.min(...a) / P.length * 1000).toFixed(1); };
console.log(P.length, '格');
console.log('AI 全自動，最像棒式、一直數不到（最花時間的情況）', time(() => { const a = new AutoSwitch(); for (const [t, p] of P) a.update(p, t, { label: null, confidence: 0.5, like: 'pushup' }, 'free', true); }), '微秒／格');
console.log('選深蹲計次', time(() => { const t = new WorkoutTracker('squat'); for (const [ms, p] of P) t.update(p, ms); }), '微秒／格');
// 換過去那一刻要重算的格子（最多 20 秒 600 格）
const tail = P.slice(0, 600); console.log('換過去時重算 600 格兩次', (() => { const a = []; for (let i = 0; i < 5; i++) { const t0 = performance.now(); for (let k = 0; k < 2; k++) { const t = new WorkoutTracker('squat'); for (const [ms, p] of tail) t.update(p, ms); } a.push(performance.now() - t0); } return Math.min(...a).toFixed(1); })(), '毫秒');
