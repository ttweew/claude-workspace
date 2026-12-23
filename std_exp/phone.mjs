// 手機放哪裡、歪幾度，大腿和膝蓋各差幾度：模擬的人蹲到大腿剛好平行，四種高度 × 三種距離 × 斜幾度
const W = process.argv[2]; const { squat, shoot, PHONES, FRAME } = await import(W + '/tests/person.mjs');
const deg = r => r * 180 / Math.PI, H = 23, K = 25, A = 27;
const read = (pose, at, phone) => { const lm = shoot(pose, at, phone, { noise: 0 }); const p = i => [lm[i][0] * FRAME.w, lm[i][1] * FRAME.h];
    const [h, k, a] = [p(H), p(K), p(A)], v = [h[0] - k[0], h[1] - k[1]], w = [a[0] - k[0], a[1] - k[1]];
    return { level: deg(Math.atan2(-v[1], Math.abs(v[0]))), knee: deg(Math.acos((v[0] * w[0] + v[1] * w[1]) / Math.hypot(...v) / Math.hypot(...w))) }; };
for (const knee of [60, 80]) { const base = read(squat({ knee }), { x: 0, z: 200, yaw: 0 }, { h: 0.6, pitch: 0 });
    console.log('膝蓋', knee, '真的大腿', base.level.toFixed(1), '膝', base.knee.toFixed(1));
    for (const [name, ph] of Object.entries(PHONES)) for (const yaw of [0, 15, -15]) { const out = [];
        for (const z of [2, 2.5, 3, 4]) { const r = read(squat({ knee }), { x: 0, z, yaw }, ph); out.push('大腿' + (r.level - base.level >= 0 ? '+' : '') + (r.level - base.level).toFixed(1) + ' 膝' + (r.knee - base.knee >= 0 ? '+' : '') + (r.knee - base.knee).toFixed(1)); }
        console.log('  ', name, '斜', yaw, out.join(' | ')); }
    for (const pitch of [-20, -15, -10, 10, 15, 20]) { const r = read(squat({ knee }), { x: 0, z: 3, yaw: 0 }, { h: 1, pitch }); console.log('   高1公尺 仰', pitch, '大腿', (r.level - base.level).toFixed(1), '膝', (r.knee - base.knee).toFixed(1)); } }
