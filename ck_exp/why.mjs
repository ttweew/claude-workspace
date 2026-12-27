import { pathToFileURL } from 'node:url'; import { join } from 'node:path';
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const W = process.argv[2], imp = p => import(pathToFileURL(join(W, p)).href);
const { checkScript } = await imp('tests/checkup.mjs'), { film, PHONES, FRAME } = await imp('tests/person.mjs'), { CheckRun } = await imp('js/analysis/checkup.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js');
for (const phone of ['椅子上', '桌上']) for (const deep of [96, 98, 100, 102, 104, 106, 108, 110, 112]) {
    const pipe = new PosePipeline(), run = new CheckRun(); run.introduced = true; let t = new WorkoutTracker('squat'); const seen = [];
    for (const f of film(checkScript({ deep }), PHONES[phone]).frames) { if (run.index > 1) break;
        const tr = t.update(pipe.process(f.landmarks.map(([x, y, z, visibility]) => ({ x, y, z, visibility })), f.t, FRAME.w, FRAME.h), f.t), c = tr.count;
        if (run.index === 1 && tr.done) seen.push((1 - tr.done.minRatio).toFixed(3) + (tr.done.front ? '正' : '側') + (tr.done.knees ?? '－'));
        if (tr.done && !run.counts(tr.done)) { run.refuse(); t.undo(tr); }
        if (c.missed) run.miss(c.missed);
        if ((tr.done || c.missed) && run.reached('squat', c.reps, t.items)) { run.record(t.items); run.advance(f.t); t = new WorkoutTracker('squat'); }
    }
    console.log(phone, deep, seen.join(' '));
}
