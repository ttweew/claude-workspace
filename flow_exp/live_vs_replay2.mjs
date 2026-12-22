// 首頁（當下的小數）和重播（錄製檔的小數位數）每一下的分數差多少次：node live_vs_replay.mjs <專案> [次數] [四捨五入的位數，空的是現在的做法]
import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const W = process.argv[2], N = +(process.argv[3] || 200), imp = p => import(pathToFileURL(join(W, p)).href);
const { script, rep } = await imp('tests/browser/harness.mjs'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js'), { judgeReps, repScore } = await imp('js/analysis/ai-judge.js'), { PoseRecorder } = await imp('js/data/recorder.js').then(m => ({ PoseRecorder: m.PoseRecorder || m.Recorder || Object.values(m).find(v => typeof v === 'function' && v.prototype && v.prototype.add) }));
const { parseRecording, analyzeRecording } = await imp('js/data/replay-core.js');
const sc = repScore.length === 3 ? (r, a) => repScore('squat', r, a) : repScore;
const stand = (id, frames) => ({ id, depth: 0, frames }), rock = px => (p, k, n) => (k < 25 ? { ...p, x: p.x + px / 640 * Math.sin(n / 30 * 2 * Math.PI) } : p);
const shallow = (depth, move) => [{ id: 'squat', depth: i => depth * i / 30, frames: 31, move }, { id: 'squat', depth, frames: 15, move }, { id: 'squat', depth: i => depth * (1 - i / 30), frames: 31, move }, stand('squat', 40)];
const FR = script([stand('squat', 75), ...[1, 2, 3, 4, 5].flatMap(() => rep('squat', { hold: 15, rest: 40 })), ...[0.62, 0.6, 0.58].flatMap(d => shallow(d, rock(10))), stand('squat', 60)]);
let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
let bad = 0, sway = 0, reps = 0; const ex = [];
for (let k = 0; k < N; k++) { const fps = 9 + 14 * rnd(), base = 3000 + 5000 * rnd(), recAt = 0.3 + 0.9 * rnd();   // 每秒 9～23 格、每一格的時間亂跳；開鏡頭 0.3～1.2 秒後才按錄製
    const live = new PosePipeline(), tr = new WorkoutTracker('squat'), rec = new PoseRecorder(); let started = false, startBase = null;
    for (let t = 0; t < FR.length / 30; t += (0.6 + 0.8 * rnd()) / fps) { const raw = FR[Math.min(FR.length - 1, Math.floor(t * 30))], now = base + t * 1000 + rnd(), pts = raw && raw.map(p => (Array.isArray(p) ? { x: p[0], y: p[1], z: p[2], visibility: p[3] } : p));
        if (!started && t > recAt) { started = true; startBase = tr.baseline; rec.start({ workout: 'squat', videoWidth: 640, videoHeight: 480, calibration: tr.baseline }); }
        const o = live.process(pts, now, 640, 480); const u = tr.update(o, now); if (u.calibrated && rec.calibrated) rec.calibrated(u.calibrated, now); if (started) rec.add(now, pts, null, o ? o.landmarks : null, null); }
   
    const json = rec.toJSON ? rec.toJSON() : rec.build ? rec.build() : null; const parsed = parseRecording(typeof json === 'string' ? json : JSON.stringify(json)); const r = await analyzeRecording(parsed, 640, 480, { workout: 'squat' });
    const A = tr.items, B = r.reps; if (A.length !== B.length) { ex.push('下數 ' + A.length + '/' + B.length); continue; } const ja = judgeReps('squat', A), jb = judgeReps('squat', B);
    let miss = false; A.forEach((x, i) => { reps++; const a = sc(x, ja[i].ai), b = sc(B[i], jb[i].ai), fa = JSON.stringify([x.features, x.similarity, x.sway, x.stalls, Math.round(x.min)]), fb = JSON.stringify([B[i].features, B[i].similarity, B[i].sway, B[i].stalls, Math.round(B[i].min)]); if (fa !== fb) sway++; if (a !== b) { miss = true; if (ex.length < 6) ex.push(`第 ${i + 1} 下 ${a}→${b} ${fa} ${fb}`); } }); if (miss) bad++; }
console.log(W.split('/').pop(), N, '次裡', bad, '次有一下分數不一樣；', reps, '下裡', sway, '下的數字不一樣'); console.log(ex.join('\n'));
