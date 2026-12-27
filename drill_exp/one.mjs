import { pathToFileURL } from 'node:url';
import { film, PHONES, FRAME } from './person_x.mjs';
import { MOVES } from './moves.mjs';
const wt = process.argv[2], m = MOVES[process.argv[3]], yaw = Number(process.argv[4]), phone = PHONES[process.argv[5]];
const at = p => import(pathToFileURL(`${wt}/${p}`));
const { PosePipeline } = await at('js/skeleton/pipeline.js'), { WorkoutTracker } = await at('js/analysis/tracker.js'), { parseRecording } = await at('js/data/replay-core.js');
const rec = parseRecording(JSON.stringify(film(m.script(yaw), phone, { seed: 5, workout: m.workout }))), pipe = new PosePipeline(), tr = new WorkoutTracker(m.workout);
for (const f of rec.frames) tr.update(pipe.process(f.raw, f.t, FRAME.w, FRAME.h), f.t);
console.log(tr.items.length, JSON.stringify(tr.items[1] || tr.items[0], (k, v) => (k === 'samples' || k === 'curve' || Array.isArray(v) && v.length > 12 ? undefined : v)).slice(0, 900));
