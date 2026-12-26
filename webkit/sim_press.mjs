// 伏地挺身那個測試的骨架，用不同的畫面間隔餵給網站的計次：數到幾下、肩膀掉多少（門檻 20%）
const R = process.argv[2];
const { script } = await import(R + '/tests/browser/harness.mjs');
const { PosePipeline } = await import(R + '/js/skeleton/pipeline.js');
const { WORKOUTS } = await import(R + '/js/analysis/workouts.js');
const wave = (i, n) => (1 - Math.cos(2 * Math.PI * i / n)) / 2;
const run = (from, n, dt, phase, jitter) => {
    const press = (f, frames) => ({ id: 'pushup', depth: i => f + (1 - f) * wave(i, frames), frames });
    const F = script([{ id: 'pushup', depth: 0, frames: 75, yaw: 1 }, ...Array.from({ length: 3 }, () => ({ ...press(0, 48), yaw: 1 })), { id: 'pushup', depth: 0, frames: 30, yaw: 1 },
        { id: 'pushup', depth: from, frames: 40 }, ...Array.from({ length: 3 }, () => press(from, n)), { id: 'pushup', depth: from, frames: 60 }]);
    const pipe = new PosePipeline(), c = WORKOUTS.pushup.create();
    let seed = 7 + phase; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let t = phase; ; t += dt + (rnd() - 0.5) * jitter) {
        const f = F[Math.floor(t / (1000 / 30))];
        if (!f) break;
        const lm = f.map(([x, y, z, visibility]) => ({ x, y, z, visibility }));
        c.update(pipe.process(lm, Math.round(1000 + t), 640, 480), Math.round(1000 + t));
    }
    return c.reps.length;
};
for (const from of [0.25, 0.2, 0.15]) for (const n of [48]) {
    const out = {};
    for (const dt of [33.4, 40, 50, 66, 100]) { const k = {}; for (let p = 0; p < 40; p++) { const r = run(from, n, dt, p * 1.7, dt * 0.3); k[r] = (k[r] || 0) + 1; } out[Math.round(1000 / dt) + '格'] = JSON.stringify(k); }
    console.log('開頭', from, '一下', n, '格：', out);
}
