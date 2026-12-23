// 同一個模擬的人，手機擺四種高度、偏 0～20°，量到的大腿角度差多少
import { pathToFileURL } from 'node:url';
const root = process.argv[2], at = p => import(pathToFileURL(root + '/' + p).href);
const { film, FRAME, PHONES, session } = await at('tests/person.mjs');
const { WorkoutTracker } = await at('js/analysis/tracker.js');
const { PosePipeline } = await at('js/skeleton/pipeline.js');
const out = {};
for (const [name, phone] of Object.entries(PHONES)) for (const yaw of [340, 0, 20]) {
    const { frames } = film(session('squat', { d: 2.8, n: 5, yaw, settle: 3 }), phone), pipe = new PosePipeline(), tr = new WorkoutTracker('squat');
    for (const f of frames) tr.update(pipe.process(f.landmarks.map(([x, y, z, visibility]) => ({ x, y, z, visibility })), f.t, FRAME.w, FRAME.h), f.t);
    const v = tr.items.filter(r => Number.isFinite(r.level)).map(r => r.level);
    out[name + ' ' + yaw] = v.length + ' 下 ' + (v.length ? (v.reduce((a, b) => a + b, 0) / v.length).toFixed(1) : '-');
}
console.log(out);
