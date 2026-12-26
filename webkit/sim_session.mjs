// 「手機在桌上、側身 3 公尺」深蹲那個測試，用不同的畫面間隔重算：有沒有報上身太前傾、在哪一下、多少度
const R = process.argv[2];
const { film, PHONES, session } = await import(R + '/tests/person.mjs');
const { analyzeRecording } = await import(R + '/js/data/replay-core.js');
const shot = film(session('squat', { d: 3, n: 3 }), PHONES['桌上'], { workout: 'squat', fps: 30 });
const F = shot.frames;
const meta = shot.meta || { videoWidth: 480, videoHeight: 640, workout: 'squat' };
console.log('共', F.length, '格', JSON.stringify(Object.keys(shot)), JSON.stringify(meta).slice(0, 200));
let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
for (const dt of [33.4, 50, 66, 100, 150, 200]) {
    const out = {};
    for (let p = 0; p < 20; p++) {
        const frames = [];
        for (let t = p * 1.7; ; t += dt + (rnd() - 0.5) * dt * 0.6) { const f = F[Math.floor(t / (1000 / 30))]; if (!f) break; frames.push({ ...f, t: Math.round(t) }); }
        const res = analyzeRecording({ ...shot, meta, frames });
        const reps = res.analysis ? res.analysis.reps : res.reps || res.items || [];
        const key = reps.map(r => (r.errors || []).join('+') || '-').join(' ');
        out[key] = (out[key] || 0) + 1;
    }
    console.log(Math.round(1000 / dt) + ' 格：', JSON.stringify(out));
}
