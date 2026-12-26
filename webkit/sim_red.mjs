// 首頁紅字：同一段深蹲（手機在桌上、側身 3 公尺，走過來、走回去），用不同的畫面間隔餵：紅字在什麼時候亮
const R = process.argv[2], rates = (process.argv[3] || '33.4,50,66,100,150,200').split(',').map(Number);
const { film, PHONES, session } = await import(R + '/tests/person.mjs');
const { PosePipeline } = await import(R + '/js/skeleton/pipeline.js');
const { WorkoutTracker } = await import(R + '/js/analysis/tracker.js');
const shot = film(session('squat', { d: 3, n: 3 }), PHONES['桌上'], { workout: 'squat', fps: 30 });
const F = shot.frames, end = F.length / 30;
let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
console.log('共', end.toFixed(1), '秒');
for (const dt of rates) {
    const out = {}; let runs = 0;
    for (let p = 0; p < 24; p++) {
        const pipe = new PosePipeline(), tr = new WorkoutTracker('squat'); let reps = 0; const red = [];
        for (let t = p * 1.7; ; t += dt + (rnd() - 0.5) * dt * 0.8) {
            const f = F[Math.floor(t / (1000 / 30))]; if (!f) break;
            const raw = f.landmarks ? f.landmarks.map(q => (Array.isArray(q) ? { x: q[0], y: q[1], z: q[2], visibility: q[3] } : q)) : null;
            const r = tr.update(pipe.process(raw, Math.round(t), 480, 640), Math.round(t));
            if (r.count && r.count.rep) reps++;
            const on = (r.form.active || r.form.errors || r.form || []);
            for (const e of Array.isArray(on) ? on : []) red.push((e.id || e) + '@' + (t / 1000).toFixed(1));
        }
        runs++;
        const key = reps + ' 下，紅字 ' + (red.length ? red[0] + '～' + red.at(-1) + '（' + red.length + ' 格）' : '沒有');
        out[key] = (out[key] || 0) + 1;
    }
    console.log(Math.round(1000 / dt) + ' 格：', JSON.stringify(out));
}
