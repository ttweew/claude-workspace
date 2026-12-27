import { pathToFileURL } from 'node:url';
import { film, PHONES, FRAME } from './person_x.mjs';
import { HOLDS } from './moves.mjs';
const wt = process.argv[2], m = HOLDS[process.argv[3]];
const at = p => import(pathToFileURL(`${wt}/${p}`));
const { PosePipeline } = await at('js/skeleton/pipeline.js'), { WorkoutTracker } = await at('js/analysis/tracker.js'), { parseRecording } = await at('js/data/replay-core.js');
const { propHeight, propLimit } = await at('js/analysis/prop.js'), { bodyTilt } = await at('js/analysis/reps.js');
for (const yaw of (process.argv[4] || '0').split(',').map(Number)) for (const [pn, phone] of Object.entries(PHONES)) {
    const rec = parseRecording(JSON.stringify(film(m.script(yaw), phone, { seed: 5, workout: 'plank' }))), pipe = new PosePipeline(), tr = new WorkoutTracker('plank');
    const said = {}; let mid = null;
    rec.frames.forEach((f, i) => {
        const p = pipe.process(f.raw, f.t, FRAME.w, FRAME.h), q = tr.update(p, f.t);
        const k = (q && (q.prompt || (q.off ? 'off' : 'ok'))) || 'null'; said[k] = (said[k] || 0) + 1;
        if (i === 150) mid = { hip: [p.angles.LEFT_HIP, p.angles.RIGHT_HIP].map(v => v && Math.round(v)), knee: [p.angles.LEFT_KNEE, p.angles.RIGHT_KNEE].map(v => v && Math.round(v)), ratio: p.view && p.view.ratio, view: p.view && p.view.view, prop: propHeight(p) && +propHeight(p).toFixed(2), limit: +propLimit(p.view ? p.view.ratio : 0).toFixed(2), tilt: bodyTilt ? Math.round(bodyTilt(p.landmarks, p.width, p.height, 'LEFT')) : null, keys: Object.keys(q || {}).join(',') };
    });
    console.log(yaw, pn, JSON.stringify(said), JSON.stringify(mid));
}
