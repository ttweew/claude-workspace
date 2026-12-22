// 站好時的拍攝方向：手機高度 × 距離 × 真正的方向 → 網站判的方向和比值；ratio 兩種算法
import * as M from './sim.mjs';
const W = process.argv[2], { viewRatio } = await import(W + '/js/analysis/view.js');
const D = (a, b) => [b.x - a.x, b.y - a.y];
// 新的：肩膀、屁股左右差，只看和軀幹垂直的那一份
const perp = (l, w, h) => { const [ls, rs, lh, rh] = [11, 12, 23, 24].map(i => ({ x: l[i].x * w, y: l[i].y * h })), t = [(lh.x + rh.x - ls.x - rs.x) / 2, (lh.y + rh.y - ls.y - rs.y) / 2], L = Math.hypot(...t), n = [-t[1] / L, t[0] / L], d = (a, b) => Math.abs((a.x - b.x) * n[0] + (a.y - b.y) * n[1]); return (d(ls, rs) + d(lh, rh)) / (2 * L); };
const name = r => r < 0.2 ? '側' : r < 0.3 ? '斜' : '正';
const poses = { 站: M.squat({ knee: 176 }), 蹲到底: M.squat({ knee: 80 }), 弓箭步底: M.lunge({ u: 1 }), 伏地挺身: M.pushup({ bend: 0 }) };
for (const [pn, P] of Object.entries(poses)) for (const [n, cam0] of Object.entries(M.PHONES)) for (const d of [2, 3]) {
    const cam = { w: 480, hpx: 640, F: 0.8, ...cam0 }, row = [];
    for (const yaw of pn === '伏地挺身' ? [0, 15, 30, 45, 60, 90, 330, 300, 270] : [0, 15, 30, 45, 60, 90]) {
        const st = { n: Array.from({ length: 33 }, () => [0, 0]) }, l = M.shoot(P, { x: pn === '伏地挺身' ? -0.65 * Math.cos(yaw * Math.PI / 180) : 0, z: d + (pn === '伏地挺身' ? 0.65 * Math.sin(yaw * Math.PI / 180) : 0), yaw }, cam, () => 0, { noise: 0 }, st).map(([x, y, z, visibility]) => ({ x, y, z, visibility }));
        const a = viewRatio(l, 480, 640), b = perp(l, 480, 640); row.push(`${yaw}° ${a.toFixed(2)}${name(a)}→${b.toFixed(2)}${name(b)}`);
    }
    console.log((pn + ' ' + n + ' ' + d + 'm').padEnd(16), row.join('  '));
}
