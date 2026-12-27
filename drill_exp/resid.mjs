// 跪著（腳放低到翹高）、身體打直：伏地挺身、棒式被冤枉的。各種方向 × 手機高度 × 小腿角度。node resid.mjs <專案> <門檻>
import { pathToFileURL } from 'node:url';
import { film, PHONES, FRAME, kneelPlank, ease } from './person_x.mjs';
import { kneePushup } from './moves.mjs';
const [wt, LOW = ''] = process.argv.slice(2), at = p => import(pathToFileURL(`${wt}/${p}`)), rad = d => d * Math.PI / 180, D = 2.6;
const { PosePipeline } = await at('js/skeleton/pipeline.js'), { WorkoutTracker } = await at('js/analysis/tracker.js'), { parseRecording } = await at('js/data/replay-core.js'), { KNEEL } = await at('js/analysis/form.js');
if (LOW) KNEEL.low = +LOW;
let seed = 70; const T = { rep: 0, bad: 0, n: 0, miss: 0, red: 0, sec: 0, runs: 0 }, worst = {};
for (const yaw of [0, 15, 30, 40, 45, 140, 165, 180]) for (const [pn, phone] of Object.entries(PHONES)) for (const shin of [4, 8, 12, 16, 20, 28, 36, 45]) {
    const x = b => ({ x: -Math.cos(rad(yaw)) * b, z: D + Math.sin(rad(yaw)) * b, yaw }), top = () => ({ pose: kneePushup({ shin }), ...x(0.35) }), f = u => (u < 0.5 ? ease(u * 2) : 1 - ease(u * 2 - 1));
    const go = (workout, script) => { const rec = parseRecording(JSON.stringify(film(script, phone, { seed: seed++, workout, fps: 15 }))), pipe = new PosePipeline(), tr = new WorkoutTracker(workout); let red = 0; for (const fr of rec.frames) { const q = tr.update(pipe.process(fr.raw, fr.t, FRAME.w, FRAME.h), fr.t); if (q.form && q.form.errors && q.form.errors.length) red++; } return { tr, red }; };
    const a = go('pushup', [[1.5, top], ...Array.from({ length: 3 }, () => [[2.4, u => ({ pose: kneePushup({ shin, bend: f(u) }), ...x(0.35) })], [0.6, top]]).flat()]).tr.items, wrong = a.filter(r => (r.errors || []).length).length;
    T.rep += a.length; T.n += 3; T.bad += wrong;
    const p = go('plank', [[6, () => ({ pose: kneelPlank({ shin }), ...x(0.65) })]]), sec = p.tr.counter.current ? p.tr.counter.current.ms / 1000 : 0; T.runs++; T.sec += sec; if (sec < 5) T.miss++; if (p.red) T.red++;
    if (wrong || sec < 5 || p.red) worst[`${yaw}°`] = (worst[`${yaw}°`] || 0) + 1;
}
console.log(`門檻 ${LOW || KNEEL.low || '舊'}：伏地挺身 ${T.rep}/${T.n} 下，被說錯 ${T.bad}｜棒式 ${T.runs} 種，計不到的 ${T.miss}、有紅字的 ${T.red}｜`, JSON.stringify(worst));
