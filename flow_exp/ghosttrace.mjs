import fs from 'node:fs';
const W = process.argv[2], file = process.argv[3];
const { PoseSmoother } = await import(W + '/js/skeleton/smooth.js'), { GhostFilter } = await import(W + '/js/skeleton/ghost.js'), { P } = await import(W + '/js/skeleton/landmarks.js');
const seq = JSON.parse(fs.readFileSync(file)), sm = new PoseSmoother(), gf = new GhostFilter(); let last = -1;
for (const fr of seq.frames) {
    if (!fr.pts) { gf.reset(); if (fr.t - last >= 200) { last = fr.t; console.log((fr.t / 1000).toFixed(1), '沒人'); } continue; }
    const l = sm.smooth(fr.pts.map(([x, y, z, visibility]) => ({ x, y, z, visibility })), fr.t), ok = gf.update(l, fr.t, 480, 640);
    if (fr.t - last < 200) continue; last = fr.t;
    const [, size, torso, widths] = gf.sizes.at(-1), hip = (l[23].y + l[24].y) / 2, hx = (l[23].x + l[24].x) / 2, vis = [11, 12, 23, 24, 27, 28].map(i => l[i].visibility.toFixed(2)).join(' ');
    console.log((fr.t / 1000).toFixed(1), ok ? '顯示' : '藏起', 'size', size.toFixed(3), '軀幹', torso.toFixed(3), '寬', widths.toFixed(3), '屁股', hx.toFixed(2), hip.toFixed(2), '真人在畫面', fr.truth ? 'Y' : 'N', vis);
}
