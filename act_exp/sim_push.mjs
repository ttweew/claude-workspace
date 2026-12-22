import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const W = process.argv[2], imp = p => import(pathToFileURL(join(W, p)).href), P = await imp('tests/person.mjs');
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { AutoSegmenter } = await imp('js/analysis/auto-segments.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js');
let seed = 9128;
for (const [name, cam] of Object.entries(P.PHONES)) for (const d of [2.3, 3.2]) for (const yaw of [0, 15, 45, 75, 90, 180, 200, 315]) {
    const script = P.session('pushup', { d, yaw, n: 6 }), rec = parseRecording(JSON.stringify(P.film(script, cam, { seed: seed++, workout: 'free' }))), pipe = new PosePipeline(), seg = new AutoSegmenter(), hand = new WorkoutTracker('pushup'), sw = []; let cur = 'free';
    let t = 0; const ends = script.map(([s]) => (t += s)), a = ends[7], b = ends[ends.length - 7];
    for (const f of rec.frames) { const p = pipe.process(f.raw, f.t, P.FRAME.w, P.FRAME.h); hand.update(p, f.t); seg.update(p, f.t); if (seg.current !== cur) { cur = seg.current; sw.push((f.t / 1000).toFixed(1) + cur); } }
    const parts = seg.done().map(s => s.workout + s.items.length); if (parts.join() !== 'pushup6') console.log(name + d + '/' + yaw, '做', a.toFixed(1) + '～' + b.toFixed(1), '自己選', hand.items.length, '|', parts.join(' '), '|', sw.join(' '));
}
