// 模擬的人：棒式 10 秒 → 趴平休息 10 秒 → 起身。網站算幾秒？
import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const W = process.argv[2], imp = p => import(pathToFileURL(join(W, p)).href), S = await imp('tests/person.mjs');
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js');
const sides = [['LEFT', 1], ['RIGHT', -1]], r = Math.PI / 180;
const arms = (o, dx, y, l, wx, wl) => { for (const [k, s] of sides) { const sh = o[k + '_SHOULDER']; o[k + '_ELBOW'] = [sh[0] + dx, y, s * l]; o[k + '_WRIST'] = [sh[0] + wx, 0.03, s * wl]; for (const n of ['_PINKY', '_INDEX', '_THUMB']) o[k + n] = [sh[0] + wx + 0.06, 0.03, s * wl]; } return o; };
export const flat = (kind = 0) => arms(S.pushup({ high: 0.16 }), ...[[0.08, 0.05, 0.36, 0.3, 0.22], [0.26, 0.06, 0.22, 0.5, 0.2], [-0.28, 0.06, 0.26, -0.5, 0.28]][kind]);
const mix = (a, b, u) => Object.fromEntries(Object.keys(a).map(k => [k, a[k].map((x, i) => x + (b[k][i] - x) * u)]));
let seed = 1;
for (const yaw of [0, 20, 45, 70, 90]) for (const [cn, cam] of Object.entries(S.PHONES)) {
    const row = [];
    for (const kind of [0, 1, 2]) {
        const y = yaw, back = 0.65, d = 2.5, pl = { x: -Math.cos(y * r) * back, z: d + Math.sin(y * r) * back, yaw: y };
        const script = [[1, () => ({ pose: flat(kind), ...pl })], [0.6, u => ({ pose: mix(flat(kind), S.plank(), u), ...pl })], [10, () => ({ pose: S.plank(), ...pl })], [0.6, u => ({ pose: mix(S.plank(), flat(kind), u), ...pl })], [10, () => ({ pose: flat(kind), ...pl })]];
        const rec = parseRecording(JSON.stringify(S.film(script, cam, { seed: seed++, workout: 'plank' }))), pipe = new PosePipeline(), t = new WorkoutTracker('plank'); let last = 0;
        for (const f of rec.frames) { const pose = pipe.process(f.raw, f.t, S.FRAME.w, S.FRAME.h); const o = t.update(pose, f.t); if (o.count) last = Math.max(last, o.count.seconds); }
        row.push(last.toFixed(1));
    }
    console.log('方向', String(yaw).padStart(2), cn, '（應該約 10 秒）手在頭旁／往前／身旁：', row.join('／'));
}
