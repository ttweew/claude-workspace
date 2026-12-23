// 同 simprop2，但手肘往前伸的部分照身體的方向扣掉（手肘離「屁股→肩膀延長線」多低）；每個方向分開看
import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const W = process.argv[2], K = +(process.argv[3] ?? 0.5), imp = p => import(pathToFileURL(join(W, p)).href), S = await imp('tests/person.mjs'), { P } = await imp('js/skeleton/landmarks.js'), { viewRatio } = await imp('js/analysis/view.js'), { propHeight } = await imp('js/analysis/prop.js');
const sides = [['LEFT', 1], ['RIGHT', -1]], r = Math.PI / 180;
const arms = (o, dx, y, l, wx, wl, wy = 0.03) => { for (const [k, s] of sides) { const sh = o[k + '_SHOULDER']; o[k + '_ELBOW'] = [sh[0] + dx, y, s * l]; o[k + '_WRIST'] = [sh[0] + wx, wy, s * wl]; for (const n of ['_PINKY', '_INDEX', '_THUMB']) o[k + n] = [sh[0] + wx + 0.06, wy, s * wl]; } return o; };
const fl = () => S.pushup({ high: 0.16 });
const UP = { 手肘撐: S.plank(), 手肘撐往前: arms(S.plank(), 0.12, 0.03, 0.18, 0.37, 0.12), 手撐直: S.pushup({ bend: 0 }), 屁股翹: S.plank({ sag: -0.2 }), 塌腰: S.plank({ sag: 0.13 }) },
    FLAT = { 頭旁: arms(fl(), 0.08, 0.05, 0.36, 0.3, 0.22), 往前: arms(fl(), 0.26, 0.06, 0.22, 0.5, 0.2), 身旁: arms(fl(), -0.28, 0.06, 0.26, -0.5, 0.28) };
export function height(L, w, h, k = K) {
    const g = i => L[P[i]], m = q => [(g('LEFT_' + q).x + g('RIGHT_' + q).x) / 2 * w, (g('LEFT_' + q).y + g('RIGHT_' + q).y) / 2 * h], s = m('SHOULDER'), hip = m('HIP'), el = m('ELBOW');
    const F = [s[0] - hip[0], s[1] - hip[1]], len = Math.hypot(...F), body = Math.max(len, 1.25 * Math.abs(g('LEFT_SHOULDER').x - g('RIGHT_SHOULDER').x) * w);
    const dy = el[1] - s[1], dx = el[0] - s[0], fix = Math.abs(F[0]) >= k * len ? dx * F[1] / F[0] : 0;
    return (dy - fix) / body;
}
for (let yaw = 0; yaw <= 180; yaw += 15) {
    const row = {};
    for (const [group, poses] of [['up', UP], ['flat', FLAT]]) for (const [pn, pose] of Object.entries(poses)) for (const [cn, cam] of Object.entries(S.PHONES)) for (const d of [1.8, 2.3, 3.2]) {
        const pl = { x: -Math.cos(yaw * r) * 0.65, z: d + Math.sin(yaw * r) * 0.65, yaw }, L = S.shoot(pose, pl, cam, { noise: 0 }).map(q => ({ x: q[0], y: q[1], visibility: q[3] }));
        const hi = cn === '桌上' || cn === '櫃子上' ? '高' : '低', key = group === 'up' ? 'up' + hi : pn + hi; { const v = propHeight({ landmarks: L, width: S.FRAME.w, height: S.FRAME.h, view: { ratio: viewRatio(L, S.FRAME.w, S.FRAME.h) } }); if (v !== null) (row[key] ||= []).push(v); else row.miss = (row.miss || 0) + 1; } (row.ratio ||= []).push(viewRatio(L, S.FRAME.w, S.FRAME.h));
    }
    const rg = a => Math.min(...a).toFixed(2) + '～' + Math.max(...a).toFixed(2);
    console.log(String(yaw).padStart(3), '比值', rg(row.ratio), '｜放低 撐著 ≥', Math.min(...row['up低']).toFixed(2), '趴平 頭旁', rg(row['頭旁低']), '往前', rg(row['往前低']), '身旁', rg(row['身旁低']), '｜放高 撐著 ≥', Math.min(...row['up高']).toFixed(2), '頭旁', rg(row['頭旁高']), '往前', rg(row['往前高']), '身旁', rg(row['身旁高']));
}
