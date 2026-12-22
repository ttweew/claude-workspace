// 真的用法：在手機旁邊按開始 → 走到定位 → 做 n 下 → 走回來按結束
import * as M from './sim.mjs';
const { ease, hump } = M, lerp = (a, b, u) => a + (b - a) * u;
export const TAP = 0.5;   // 按開始時人離手機幾公尺
const stand = place => ({ P: M.squat({ knee: 176 }), ...place });
// 走路：從 a 走到 b（{x, z}），朝走的方向；步頻每秒約 1.9 步
const go = (a, b, sec) => [sec, u => ({ P: M.walk({ phase: u * sec * 6 }), x: lerp(a.x, b.x, u), z: lerp(a.z, b.z, u), yaw: Math.atan2(-(b.z - a.z), b.x - a.x) * 180 / Math.PI })];
// 轉身：yaw 走短的那一邊
const turn = (p, from, to, sec = 0.8) => { const d = ((to - from + 540) % 360) - 180; return [sec, u => ({ P: M.walk({ phase: u * 6, amp: 0.4 }), ...p, yaw: from + d * u })]; };
// 每一下的變化（真人不會每下一樣）：可重現
const vary = i => Math.sin(i * 2.4 + 1);
export const REPS = {
    // o：good（標準）、lean（上身太前傾）、heel（腳跟離地）、shallow（蹲不夠）
    squat: (p, i, kind = 'good', sec = 2.6) => [sec, u => { const h = hump(u), deep = (kind === 'shallow' ? 118 : 82) + 6 * vary(i), flex = (180 - deep) * h, top = 172 + 4 * vary(i + 5);
        return { P: M.squat({ knee: lerp(top, deep, h), lean: kind === 'lean' ? flex * 0.72 : null, heel: kind === 'heel' ? 0.08 * h : 0 }), ...p, truth: lerp(top, deep, h) }; }],
    lunge: (p, i, kind = 'good', sec = 2.8) => [sec, u => { const h = hump(u); return { P: M.lunge({ u: h, step: h, front: i % 2 ? 'LEFT' : 'RIGHT', drop: 0.3 + 0.03 * vary(i), lean: kind === 'lean' ? 45 * h : 4, shift: kind === 'knee' ? 0.2 : 0, split: kind === 'knee' ? 0.5 : 0.75 }), ...p }; }],
    split: (p, i, kind = 'good', sec = 2.4) => [sec, u => ({ P: M.lunge({ u: hump(u), front: 'LEFT', drop: 0.28 + 0.03 * vary(i) }), ...p })],
    pushup: (p, i, kind = 'good', sec = 2) => [sec, u => ({ P: M.pushup({ bend: hump(u) * (kind === 'shallow' ? 0.35 : 1 + 0.1 * vary(i)), sag: kind === 'sag' ? 0.13 : kind === 'pike' ? -0.2 : 0, kneel: kind === 'kneel' }), ...p })],
    plank: (p, i, kind = 'good', sec = 20) => [sec, u => ({ P: M.plank({ sag: (kind === 'sag' ? 0.13 : kind === 'pike' ? -0.2 : 0) + 0.004 * Math.sin(u * sec * 2) }), ...p })]
};
const down = (p, target, sec = 1.6) => [[sec / 2, u => ({ P: M.blend(M.squat({ knee: 176 }), M.crouch(), ease(u)), ...p })], [sec / 2, u => ({ P: M.blend(M.crouch(), target, ease(u)), ...p })]];
const upAgain = (p, target, sec = 1.6) => [[sec / 2, u => ({ P: M.blend(target, M.crouch(), ease(u)), ...p })], [sec / 2, u => ({ P: M.blend(M.crouch(), M.squat({ knee: 176 }), ease(u)), ...p })]];
// w：動作；d：離手機幾公尺；yaw：拍攝方向；n：幾下；kind：標準或哪一種錯；back：做完走回來
export function flow(w, { d = 2.5, yaw = 0, n = 10, kind = 'good', back = true, settle = 1.2, sec, start = true } = {}) {
    const lying = w === 'pushup' || w === 'plank', body = 0.65;
    // 站著的人站在畫面中間；趴著的人身體中間在畫面中間（往前的反方向移半個身體）
    const f = [Math.cos(yaw * Math.PI / 180), -Math.sin(yaw * Math.PI / 180)];
    const place = { x: lying ? -f[0] * body : 0, z: d - (lying ? f[1] * body : 0), yaw }, near = { x: 0, z: TAP, yaw: 90 };
    const away = Math.atan2(-(place.z - near.z), place.x - near.x) * 180 / Math.PI, home = away + 180, s = [];
    if (start) s.push([1.5, () => stand(near)], turn(near, 90, away), go(near, place, (d - TAP) / 1.1), turn(place, away, yaw));
    s.push([settle, () => stand(place)]);
    const rep = REPS[w], top = w === 'pushup' ? M.pushup({ kneel: kind === 'kneel', sag: kind === 'sag' ? 0.13 : kind === 'pike' ? -0.2 : 0 }) : w === 'plank' ? M.plank({}) : null;
    if (lying) s.push(...down(place, top), [0.8, () => ({ P: top, ...place })]);
    for (let i = 0; i < n; i++) s.push(rep(place, i, kind, sec), [0.25, w === 'pushup' ? () => ({ P: M.pushup({ kneel: kind === 'kneel', sag: kind === 'sag' ? 0.13 : kind === 'pike' ? -0.2 : 0 }), ...place }) : w === 'plank' ? () => ({ P: M.plank({}), ...place }) : w === 'split' ? () => ({ P: M.lunge({ u: 0, front: 'LEFT' }), ...place }) : () => stand(place)]);
    if (lying) s.push(...upAgain(place, top));
    s.push([1, () => stand(place)]);
    if (back) s.push(turn(place, yaw, home), go(place, near, (d - TAP) / 1.1), [1, () => stand(near)]);
    return s;
}
