// 診斷：正面數完一下的那一格，計次那邊在做什麼（量不到角度、看不出拍攝角度、斜側面、角度那邊有一下在進行）
import { readFile } from 'node:fs/promises';
import { parseRecording } from '/home/user/claude-workspace/js/data/replay-core.js';
import { PosePipeline } from '/home/user/claude-workspace/js/skeleton/pipeline.js';
import { RepCounter } from '/home/user/claude-workspace/js/analysis/reps.js';
import { LUNGE_CONFIG } from '/home/user/claude-workspace/js/analysis/workouts.js';
import { SQUAT_CONFIG } from '/home/user/claude-workspace/js/analysis/squat.js';
const [file, workout = 'lunge'] = process.argv.slice(2);
const parsed = parseRecording(await readFile(file, 'utf8'));
const W = parsed.meta.videoWidth, H = parsed.meta.videoHeight;
const pipeline = new PosePipeline();
const counter = new RepCounter(workout === 'lunge' ? LUNGE_CONFIG : SQUAT_CONFIG);
const views = {}; const lost = { valueNull: 0, viewNull: 0, notFront: 0, blocked: 0, counted: 0 };
let frontReps = 0;
for (const f of parsed.frames) {
    const p = pipeline.process(f.raw, f.t, W, H);
    const v = p ? p.view.view : 'none';
    views[v] = (views[v] || 0) + 1;
    // 先偷看正面那邊這一格會不會數到一下（不改狀態：複製一份）
    const before = counter.reps.length;
    const fc = counter.front;
    const snap = JSON.stringify({ low: fc.low, lastUp: fc.lastUp, waitUp: fc.waitUp });
    const cur = counter.current;
    const r = counter.update(p, f.t);
    // 這一格正面那邊有沒有完成一下：比較 lastUp 變了而且之前在 low
    const was = JSON.parse(snap);
    if (was.low && !fc.low && !fc.waitUp && fc.lastUp === f.t) {
        frontReps++;
        const value = p ? LUNGE_CONFIG.metric && (workout === 'lunge' ? LUNGE_CONFIG : SQUAT_CONFIG).metric(p, counter) : null;
        const why = r.rep ? 'counted' : !p ? 'viewNull' : value === null ? 'valueNull' : p.view.view === null ? 'viewNull' : p.view.view !== 'front' ? 'notFront' : 'blocked';
        lost[why]++;
        console.log((f.t / 1000).toFixed(2), 'front rep done; view', p ? p.view.view : null, 'value', value === null ? null : Math.round(value), 'cur', cur ? JSON.stringify({ down: cur.reachedDown }) : null, '->', why);
    }
}
console.log('views', JSON.stringify(views), 'reps', counter.reps.length, 'front-reps-emitted', frontReps, JSON.stringify(lost));
