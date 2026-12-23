// 模擬的人面對手機：手肘撐地的棒式、手撐直的棒式、趴平（手放頭旁邊、手往前伸、手放身體旁邊）、跪著四肢撐地：手肘、手腕、屁股比肩膀低幾個肩寬、onFloor
import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const W = process.argv[2], imp = p => import(pathToFileURL(join(W, p)).href), S = await imp('tests/person.mjs');
const { pressPoints, onFloor } = await imp('js/analysis/press-count.js'), { P, LANDMARK_NAMES } = await imp('js/skeleton/landmarks.js');
const sides = [['LEFT', 1], ['RIGHT', -1]];
const setArms = (o, dx, y, l, wx, wl) => { for (const [k, s] of sides) { const sh = o[k + '_SHOULDER']; o[k + '_ELBOW'] = [sh[0] + dx, y, s * l]; o[k + '_WRIST'] = [sh[0] + wx, 0.03, s * wl]; for (const n of ['_PINKY', '_INDEX', '_THUMB']) o[k + n] = [sh[0] + wx + 0.06, 0.03, s * wl]; } return o; };
const flat = () => { const o = S.pushup({ high: 0.16 }); return o; };
const fours = () => { const o = S.pushup({ high: 0.6 }); const hip = o.LEFT_HIP[0], sh = o.LEFT_SHOULDER; for (const [k, s] of sides) { o[k + '_HIP'] = [sh[0] - 0.47, 0.5, o[k + '_HIP'][2]]; o[k + '_KNEE'] = [sh[0] - 0.47, 0.06, s * 0.1]; o[k + '_ANKLE'] = [sh[0] - 0.88, 0.06, s * 0.1]; o[k + '_HEEL'] = [sh[0] - 0.9, 0.1, s * 0.1]; o[k + '_FOOT_INDEX'] = [sh[0] - 1.0, 0.02, s * 0.1]; o[k + '_WRIST'] = [sh[0] + 0.02, 0.05, s * 0.2]; o[k + '_ELBOW'] = [sh[0] + 0.01, 0.32, s * 0.2]; } return o; };
const POSES = { 棒式: S.plank(), 手撐直: S.pushup({ bend: 0 }), '趴平手在頭旁': setArms(flat(), 0.08, 0.05, 0.36, 0.3, 0.22), '趴平手往前': setArms(flat(), 0.26, 0.06, 0.22, 0.5, 0.2), '趴平手在身旁': setArms(flat(), -0.28, 0.06, 0.26, -0.5, 0.28), 跪撐: fours() };
const names = LANDMARK_NAMES || Object.keys(P);
for (const [pn, pose] of Object.entries(POSES)) {
    const es = [], ws = [], hs = [], fl = []; const by = {};
    for (const [cn, cam] of Object.entries(S.PHONES)) for (const d of [1.5, 2.3, 3.2]) for (const yaw of [0, 15, 30]) {
        const back = 0.65, r = Math.PI / 180, place = { x: -Math.cos(yaw * r) * back, z: d + Math.sin(yaw * r) * back, yaw: 90 - yaw };
        // yaw 90 - y：0 是頭朝手機
        const y2 = 90 - yaw, pl = { x: -Math.cos(y2 * r) * back, z: d + Math.sin(y2 * r) * back, yaw: y2 };
        const L = S.shoot(pose, pl, cam, { noise: 0 }).map(q => ({ x: q[0], y: q[1], visibility: q[3] }));
        const w = S.FRAME.w, h = S.FRAME.h, g = k => L[P[k]], sw = Math.abs(g('LEFT_SHOULDER').x - g('RIGHT_SHOULDER').x) * w, s = (g('LEFT_SHOULDER').y + g('RIGHT_SHOULDER').y) / 2 * h;
        const rel = k => ((g('LEFT_' + k).y + g('RIGHT_' + k).y) / 2 * h - s) / sw, now = pressPoints(L, w / h);
        es.push(rel('ELBOW')); ws.push(rel('WRIST')); hs.push(rel('HIP')); fl.push(now && now.height > 0 && onFloor([{ ...now, t: 0 }], now.height) ? 1 : 0); (by[cn] ||= []).push(rel('ELBOW'));
    }
    const rg = a => Math.min(...a).toFixed(2) + '～' + Math.max(...a).toFixed(2);
    console.log(pn.padEnd(8), '手肘', rg(es), '手腕', rg(ws), '屁股', rg(hs), '撐地', fl.reduce((a, b) => a + b, 0) + '／' + fl.length, '｜', Object.entries(by).map(([k, a]) => k + ' ' + rg(a)).join('  '));
}
