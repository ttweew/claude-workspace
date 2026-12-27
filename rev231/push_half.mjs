const root = process.argv[2];
const { film, hump, lyingAt, PHONES, pushup, squat } = await import(root + '/tests/person.mjs');
const { PosePipeline } = await import(root + '/js/skeleton/pipeline.js');
const { WorkoutTracker } = await import(root + '/js/analysis/tracker.js');
for (const b of [0.2, 0.3, 0.4, 0.5, 0.6, 0.8, 1]) {
    const at = lyingAt(2.4), still = sec => [sec, () => ({ pose: pushup(), ...at })];
    const shot = film([still(2.5), ...[1, 2].flatMap(() => [[1.8, u => ({ pose: pushup({ bend: b * hump(u) }), ...at })], still(0.6)]), still(1)], PHONES.地上, { workout: 'pushup' });
    const pipe = new PosePipeline(), t = new WorkoutTracker('pushup'); let min = 999;
    for (const f of shot.frames) { const lm = f.landmarks.map(p => ({ x: p[0], y: p[1], z: p[2], visibility: p[3] })); const p = pipe.process(lm, f.t, 480, 640); const { count } = t.update(p, f.t); if (count.value !== null && f.t > 2000) min = Math.min(min, count.value); }
    console.log('bend', b, '手肘最低', Math.round(min), '數到', t.items.length, t.items.map(r => (r.front ? '肩膀' : '手肘')).join(','), '說沒算', t.counter.misses);
}
