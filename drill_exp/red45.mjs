import { pathToFileURL } from 'node:url';
import { film, PHONES, FRAME, kneelPlank } from './person_x.mjs';
const [wt, SHIN, YAWS] = process.argv.slice(2), at = p => import(pathToFileURL(`${wt}/${p}`)), rad = d => d * Math.PI / 180, D = 2.6;
const { PosePipeline } = await at('js/skeleton/pipeline.js'), { WorkoutTracker } = await at('js/analysis/tracker.js'), { parseRecording } = await at('js/data/replay-core.js'), { bendDegrees } = await at('js/analysis/form.js');
for (const yaw of YAWS.split(',').map(Number)) for (const [pn, phone] of Object.entries(PHONES)) {
    const pose = kneelPlank({ shin: +SHIN }), rec = parseRecording(JSON.stringify(film([[6, () => ({ pose, x: -Math.cos(rad(yaw)) * 0.65, z: D + Math.sin(rad(yaw)) * 0.65, yaw })]], phone, { seed: 3, workout: 'plank' }))), pipe = new PosePipeline(), tr = new WorkoutTracker('plank'); let red = {}, ex = null;
    for (const f of rec.frames) { const p = pipe.process(f.raw, f.t, FRAME.w, FRAME.h), q = tr.update(p, f.t); for (const e of (q.form && q.form.errors) || []) red[e.id] = (red[e.id] || 0) + 1; if (p && q.form && q.form.m) ex = { ratio: p.view.ratio && +p.view.ratio.toFixed(2), knee: [p.angles.LEFT_KNEE, p.angles.RIGHT_KNEE].map(v => v && Math.round(v)), hip: [p.angles.LEFT_HIP, p.angles.RIGHT_HIP].map(v => v && Math.round(v)), sag: q.form.m.sag === null ? null : Math.round(bendDegrees(q.form.m.sag)), sagKnee: q.form.m.sagKnee === null ? null : Math.round(bendDegrees(q.form.m.sagKnee)) }; }
    console.log(yaw, pn, JSON.stringify(red), JSON.stringify(ex));
}
