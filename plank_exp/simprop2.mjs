// 模擬的人：撐著（手肘、手撐直、手肘往前 25°）和趴平（手放三種位置）、趴著用手肘撐起上身（看書）：肩膀比手肘高幾個「身長」（身長或 1.25 倍肩寬取大的）
import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const W = process.argv[2], imp = p => import(pathToFileURL(join(W, p)).href), S = await imp('tests/person.mjs'), { P } = await imp('js/skeleton/landmarks.js');
const { viewRatio } = await imp('js/analysis/view.js');
const sides = [['LEFT', 1], ['RIGHT', -1]], r = Math.PI / 180;
export const arms = (o, dx, y, l, wx, wl, wy = 0.03) => { for (const [k, s] of sides) { const sh = o[k + '_SHOULDER']; o[k + '_ELBOW'] = [sh[0] + dx, y, s * l]; o[k + '_WRIST'] = [sh[0] + wx, wy, s * wl]; for (const n of ['_PINKY', '_INDEX', '_THUMB']) o[k + n] = [sh[0] + wx + 0.06, wy, s * wl]; } return o; };
const fl = () => S.pushup({ high: 0.16 });
const POSES = { 手肘撐: S.plank(), 手肘撐往前: arms(S.plank(), 0.12, 0.03, 0.18, 0.37, 0.12), 手撐直: S.pushup({ bend: 0 }), 屁股翹: S.plank({ sag: -0.2 }), 塌腰: S.plank({ sag: 0.13 }),
    '趴平頭旁': arms(fl(), 0.08, 0.05, 0.36, 0.3, 0.22), '趴平往前': arms(fl(), 0.26, 0.06, 0.22, 0.5, 0.2), '趴平身旁': arms(fl(), -0.28, 0.06, 0.26, -0.5, 0.28) };
for (const [a, b, name] of [[0, 25, '側面'], [30, 50, '斜的'], [60, 90, '面對手機'], [120, 180, '另一側']]) {
    console.log('—— ' + name);
    for (const [pn, pose] of Object.entries(POSES)) {
        const by = {}, all = [];
        for (const [cn, cam] of Object.entries(S.PHONES)) for (const d of [1.8, 2.3, 3.2]) for (let yaw = a; yaw <= b; yaw += 10) {
            const pl = { x: -Math.cos(yaw * r) * 0.65, z: d + Math.sin(yaw * r) * 0.65, yaw };
            const L = S.shoot(pose, pl, cam, { noise: 0 }).map(q => ({ x: q[0], y: q[1], visibility: 1 })), w = S.FRAME.w, h = S.FRAME.h, g = k => L[P[k]];
            const m = k => [(g('LEFT_' + k).x + g('RIGHT_' + k).x) / 2 * w, (g('LEFT_' + k).y + g('RIGHT_' + k).y) / 2 * h], s = m('SHOULDER'), hip = m('HIP');
            const body = Math.max(Math.hypot(s[0] - hip[0], s[1] - hip[1]), 1.25 * Math.abs(g('LEFT_SHOULDER').x - g('RIGHT_SHOULDER').x) * w), e = (m('ELBOW')[1] - s[1]) / body;
            all.push(e); (by[cn] ||= []).push(e);
        }
        const rg = x => Math.min(...x).toFixed(2) + '～' + Math.max(...x).toFixed(2);
        console.log(pn.padEnd(7), rg(all), '｜', Object.entries(by).map(([k, x]) => k + ' ' + rg(x)).join('  '));
    }
}
