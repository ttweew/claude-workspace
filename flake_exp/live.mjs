// 照網站運動中的做法跑（鏡頭先開一下才開始錄、時間是 performance.now()），再把真的錄製檔拿去重播，比每一下的數字
// 用法：node live.mjs <專案資料夾> <跑幾次> [種子]
import { pathToFileURL } from 'node:url';
const [root, runs = '200', s0 = '7'] = process.argv.slice(2);
const at = p => import(pathToFileURL(root + '/' + p).href);
const { script, rep } = await at('tests/browser/harness.mjs');
const { parseRecording, analyzeRecording } = await at('js/data/replay-core.js');
const { aiJudge } = await at('js/analysis/ai-judge.js');
const { PosePipeline } = await at('js/skeleton/pipeline.js');
const { WorkoutTracker } = await at('js/analysis/tracker.js');
const { PoseRecorder, recordedTime = v => v, recordedPoints = v => v } = await at('js/data/recorder.js');
const stand = (id, frames) => ({ id, depth: 0, frames });
const rock = px => (p, k, n) => (k < 25 ? { ...p, x: p.x + px / 640 * Math.sin(n / 30 * 2 * Math.PI) } : p);
const shallow = (depth, move) => [
    { id: 'squat', depth: i => depth * i / 30, frames: 31, move }, { id: 'squat', depth, frames: 15, move },
    { id: 'squat', depth: i => depth * (1 - i / 30), frames: 31, move }, stand('squat', 40)];
const SQUAT = script([stand('squat', 75), ...[1, 2, 3, 4, 5].flatMap(() => rep('squat', { hold: 15, rest: 40 })),
    ...[0.62, 0.6, 0.58].flatMap(d => shallow(d, rock(10))), stand('squat', 60)]);
let seed = Number(s0); const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const pick = it => { const j = aiJudge('squat', it); return { ai: j.label + ' ' + Math.round(j.confidence * 100), score: j.score, min: Math.round(it.min), sec: Math.round((it.end - it.start) * 10) / 10, sim: it.similarity, sway: it.sway, stalls: it.stalls, ...it.features }; };
let sets = 0, reps = 0; const fields = {}, seen = [];
for (let k = 0; k < Number(runs); k++) {
    const pipeline = new PosePipeline(), tracker = new WorkoutTracker('squat'), recorder = new PoseRecorder();
    const zero = 1500 + rnd() * 4000, from = 300 + rnd() * 1500;   // 開網頁多久後開鏡頭、開鏡頭多久後開始錄
    let t = rnd() * 33;
    while (t / (1000 / 30) < SQUAT.length - 1) {
        const now = recordedTime(Math.round((zero + t) * 10) / 10);    // performance.now()：0.1 毫秒一格
        if (t >= from && !recorder.recording) recorder.start({ workout: 'squat', videoWidth: 640, videoHeight: 480, calibration: tracker.baseline });
        const f = SQUAT[Math.floor(t / (1000 / 30))];
        // 真的模型給的是 32 位元的小數，不會剛好只有 5 位
        const f32 = v => Math.fround(v + (rnd() - 0.5) * 2e-4);
        const raw = recordedPoints(f && f.map(([x, y, z = 0, visibility = 0.99]) => ({ x: f32(x), y: f32(y), z: f32(z), visibility: Math.fround(visibility - rnd() * 1e-2) })));
        const p = pipeline.process(raw, now, 640, 480);
        const tracked = tracker.update(p, now);
        if (tracked.calibrated) recorder.calibrated(tracked.calibrated, now);
        recorder.add(now, raw, null, p ? p.landmarks : null, null);
        t += 1000 / 30 + (rnd() - 0.5) * 12 + (rnd() < 0.03 ? 33 : 0);
    }
    const text = JSON.stringify({ format: 'ai-sport-pose', version: 1, meta: recorder.meta, frames: recorder.exportFrames() });
    const again = await analyzeRecording(parseRecording(text), 640, 480, { workout: 'squat' });
    const a = tracker.items.map(pick), b = again.reps.map(pick);
    reps += a.length; let bad = a.length !== b.length;
    a.forEach((x, i) => { for (const f in x) if (b[i] && x[f] !== b[i][f]) { fields[f] = (fields[f] || 0) + 1; if (f === 'ai') { bad = true; if (seen.length < 5) seen.push(`第 ${i + 1} 下 運動中 ${JSON.stringify(x)}\n        重播   ${JSON.stringify(b[i])}`); } } });
    if (bad) sets++;
}
console.log(`${runs} 組、${reps} 下：AI 判斷那一句不一樣的 ${sets} 組；哪些數字不一樣（下）：${JSON.stringify(fields)}`); seen.forEach(s => console.log('  ', s));
