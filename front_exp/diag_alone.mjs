// 同一個錄製檔：只用 FrontCounter（第 1 步試算的做法） vs 放進 RepCounter（網站的做法）
import { readFile } from 'node:fs/promises';
const R = process.argv[3] || '/home/user/claude-workspace';
const { parseRecording } = await import(R + '/js/data/replay-core.js');
const { PosePipeline } = await import(R + '/js/skeleton/pipeline.js');
const { FrontCounter, HIP_RULES } = await import(R + '/js/analysis/front-count.js');
const { RepCounter } = await import(R + '/js/analysis/reps.js');
const { LUNGE_CONFIG } = await import(R + '/js/analysis/workouts.js');
const parsed = parseRecording(await readFile(process.argv[2], 'utf8'));
const W = parsed.meta.videoWidth, H = parsed.meta.videoHeight;
const p1 = new PosePipeline(), fc = new FrontCounter(HIP_RULES.lunge);
const p2 = new PosePipeline(), rc = new RepCounter(LUNGE_CONFIG);
let alone = 0, emitted = 0;
const origUpdate = rc.front.update.bind(rc.front);
rc.front.update = (lm, t) => { const r = origUpdate(lm, t); if (r && r.rep) emitted++; return r; };
for (const f of parsed.frames) {
    const a = p1.process(f.raw, f.t, W, H);
    if (fc.update(a ? a.landmarks : null, f.t).rep) alone++;
    const b = p2.process(f.raw, f.t, W, H);
    rc.update(b, f.t);
}
console.log('alone', alone, 'inside RepCounter emitted', emitted, 'counted', rc.reps.length, 'front reps', rc.reps.filter(r => r.front).length);
