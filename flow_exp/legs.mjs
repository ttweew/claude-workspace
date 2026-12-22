// 伏地挺身撐著時：手腕比腳踝低多少、比屁股低多少（撐直高度的倍數）、腿在畫面上多平（左右差 ÷ 上下差）
import * as M from './sim.mjs';
const m = (l, a, b, k) => (l[a][k] + l[b][k]) / 2;
const put = (pn, P, off, cams = M.PHONES, yaws = [0, 30, 60, 90, 345, 330, 315, 300, 285, 270], ds = [2, 3]) => { for (const [n, cam0] of Object.entries(cams)) for (const d of ds) { const cam = { w: 480, hpx: 640, F: 0.8, ...cam0 }, row = [];
    for (const yaw of yaws) { const st = { n: Array.from({ length: 33 }, () => [0, 0]) }, y = yaw * Math.PI / 180, l = M.shoot(P, { x: off * -0.65 * Math.cos(y), z: d + off * 0.65 * Math.sin(y), yaw }, cam, () => 0, { noise: 0 }, st).map(([x, y, z, v]) => ({ x, y, v }));
        const w = m(l, 15, 16, 'y'), s = m(l, 11, 12, 'y'), h = w - s, hy = m(l, 23, 24, 'y'), ay = m(l, 27, 28, 'y'), dx = Math.abs(m(l, 23, 24, 'x') - m(l, 27, 28, 'x')) * 0.75, dy = Math.abs(hy - ay);
        row.push(`${yaw}°${((w - ay) / h).toFixed(1)}/${((w - hy) / h).toFixed(1)}/${(dx / dy).toFixed(1)}`); }
    console.log((pn + ' ' + n + ' ' + d + 'm').padEnd(18), row.join('  ')); } };
put('伏地挺身', M.pushup({ bend: 0 }), 1); put('伏地挺身到底', M.pushup({ bend: 1 }), 1, { 椅子上: M.PHONES.椅子上, 桌上: M.PHONES.桌上 });
put('站著', M.squat({ knee: 176 }), 0, { 桌上: M.PHONES.桌上 }); put('手撐膝蓋', (() => { const P = M.squat({ knee: 165, lean: 50 }); for (const [k, s] of [['LEFT', 1], ['RIGHT', -1]]) P[k + '_WRIST'] = [0.1, 0.52, s * 0.15]; return P; })(), 0, { 桌上: M.PHONES.桌上 }); put('蹲撐', M.crouch(), 0, { 桌上: M.PHONES.桌上 }); put('弓箭步底', M.lunge({ u: 1 }), 0, { 桌上: M.PHONES.桌上 });
