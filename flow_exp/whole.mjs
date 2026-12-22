// 真的假骨架（panout 等 12 段 MediaPipe 序列）：每一格「全身都在畫面裡」嗎
import fs from 'node:fs';
const W = process.argv[2], { PoseSmoother } = await import(W + '/js/skeleton/smooth.js'), { GhostFilter } = await import(W + '/js/skeleton/ghost.js');
for (const f of fs.readdirSync(process.argv[3]).filter(x => /^seq_.*json$/.test(x))) {
    const seq = JSON.parse(fs.readFileSync(process.argv[3] + '/' + f)), sm = new PoseSmoother(), gf = new GhostFilter();
    let hid = 0, hidWhole = 0, small = 0, smallWhole = 0, smallNoTruth = 0; const ex = [];
    for (const fr of seq.frames) {
        if (!fr.pts) { gf.reset(); continue; }
        const l = sm.smooth(fr.pts.map(([x, y, z, visibility]) => ({ x, y, z, visibility })), fr.t), ok = gf.update(l, fr.t, 480, 640), [, size, torso] = gf.sizes.at(-1);
        const inn = p => p.visibility >= 0.65 && p.x >= 0.02 && p.x <= 0.98 && p.y >= 0 && p.y <= 1, whole = [[11, 23, 25, 27], [12, 24, 26, 28]].some(ids => ids.every(i => inn(l[i])));
        if (!ok) { hid++; if (whole) { hidWhole++; ex.push((fr.t / 1000).toFixed(1) + ':' + torso.toFixed(2)); } }
        if (size < 0.3) { small++; if (whole) smallWhole++; }
    }
    console.log(f.padEnd(38), '格數', seq.frames.length, '藏起', hid, '其中全身都在', hidWhole, '｜ 很小的', small, '全身都在', smallWhole, ex.slice(0, 6).join(' '));
}
