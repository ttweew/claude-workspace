// 不開瀏覽器，照 main.js 的做法跑一次體檢
import { pathToFileURL } from 'node:url';
const root = process.argv[2], at = p => import(pathToFileURL(root + '/' + p).href);
const { film, FRAME, PHONES } = await at('tests/person.mjs');
const { checkScript } = await at('tests/checkup.mjs');
const { CheckRun, CHECK, verdict, firstFix } = await at('js/analysis/checkup.js');
const { WorkoutTracker } = await at('js/analysis/tracker.js');
const { PosePipeline } = await at('js/skeleton/pipeline.js');
const opts = JSON.parse(process.argv[3] || '{}');
for (const phone of ['地上', '椅子上', '桌上']) {
    const { frames } = film(checkScript(opts), PHONES[phone]), pipe = new PosePipeline(), run = new CheckRun();
    let tr = new WorkoutTracker(run.step.workout), said = [], off = 0;
    for (const f of frames) {
        if (run.finished) break;
        const p = pipe.process(f.landmarks.map(([x, y, z, visibility]) => ({ x, y, z, visibility })), f.t, FRAME.w, FRAME.h);
        const t = tr.update(run.counting(p, f.t) ? p : null, f.t);
        if (t.done && !run.counts(t.done)) { said.push(run.wrongView(t.done)); tr.undo(t); off++; }
        const hold = run.step.workout === 'plank', c = t.count, value = hold ? c.seconds : c.reps;
        if ((t.done && !hold && run.reached(run.step.workout, value, tr.items)) || (hold && (c.seconds >= 30 || (c.hold && run.stopped(c.hold))))) {
            if (hold && tr.counter.current) tr.interrupt();
            run.record(tr.items); said.push(run.step.id + '@' + (f.t / 1000).toFixed(1)); run.advance(f.t);
            if (run.step) tr = new WorkoutTracker(run.step.workout);
        }
    }
    console.log(phone, JSON.stringify(said)); for (const c of CHECK) console.log('   ', c.id, JSON.stringify(run.rows[c.id]), '→', verdict(c.id, run.rows[c.id]).level, verdict(c.id, run.rows[c.id]).value, '｜', verdict(c.id, run.rows[c.id]).note);
    const f = firstFix(run.rows); console.log('    先練：', f ? f.name + ' ' + (f.drill && f.drill.name) : '都好');
}
