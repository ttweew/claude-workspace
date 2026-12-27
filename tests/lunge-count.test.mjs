// 弓箭步：不會完全站直的人、遠的那隻腳讀不準的時候也要數得到（12/27，js/analysis/reps.js 的 anyView）
//   用電腦做的 3D 人（tests/person.mjs），從側面拍，照網站的流程（平滑、擋鬼點、拍攝方向）走一遍
//   為什麼：REHAB24-6 側面 88 下只數到 67 下。兩個人兩下之間膝蓋最直只到 136～148°（要 150° 才算站直），好幾下併成一下；
//   另外兩個人遠的那隻腳被擋住，讀得太直，看起來一直沒有彎下去
import test from 'node:test';
import assert from 'node:assert/strict';
import { WorkoutTracker } from '../js/analysis/tracker.js';
import { PosePipeline } from '../js/skeleton/pipeline.js';
import { parseRecording } from '../js/data/replay-core.js';
import { LUNGE_CONFIG } from '../js/analysis/workouts.js';
import { lunge, squat, film, session, hump, ease, PHONES, FRAME } from './person.mjs';

const SIDE = { x: 0, z: 2.6, yaw: 0 };
// change：改掉一格的原始點（例如把遠的那隻膝蓋拉直）
function run(script, phone, { fps = 30, change = null } = {}) {
    const rec = film(script, phone, { fps });
    if (change) for (const f of rec.frames) change(f.landmarks);
    const parsed = parseRecording(JSON.stringify(rec)), pipe = new PosePipeline(), t = new WorkoutTracker('lunge'), knees = [], at = [];
    for (const f of parsed.frames) {
        const p = pipe.process(f.raw, f.t, FRAME.w, FRAME.h), n = t.items.length;
        t.update(p, f.t);
        if (p) knees.push([f.t, Math.max(p.angles.LEFT_KNEE ?? 0, p.angles.RIGHT_KNEE ?? 0)]);
        if (t.items.length > n) at.push(f.t);
    }
    return { reps: t.items, misses: t.counter.misses, knees, at };
}
const TOP = 0.15;                                 // 起來時停在這裡：兩腳前後分開，膝蓋還彎著，約 143°
const pose = u => lunge({ u, step: 1 });
// 站好 → 踩開、蹲到底，n 下，中間只起來到 TOP → 站好
const half = (n, rest = 0.2) => [[1.5, () => ({ pose: squat(), ...SIDE })], [0.8, v => ({ pose: lunge({ u: TOP * ease(v), step: ease(v) }), ...SIDE })],
    ...Array.from({ length: n }, () => [[1.8, v => ({ pose: pose(TOP + (1 - TOP) * hump(v)), ...SIDE })], [rest, () => ({ pose: pose(TOP), ...SIDE })]]).flat(),
    [0.8, v => ({ pose: lunge({ u: TOP * (1 - ease(v)), step: 1 - ease(v) }), ...SIDE })], [1, () => ({ pose: squat(), ...SIDE })]];

test('兩下之間膝蓋沒有伸直到 150° 的人：每一下都算，看得到深度，不是只數次數', () => {
    for (const [where, phone] of Object.entries(PHONES)) for (const fps of [30, 15]) for (const rest of [0.05, 0.9]) {
        const { reps, misses, knees, at } = run(half(6, rest), phone, { fps }), name = `手機在${where}、每秒 ${fps} 格、起來停 ${rest} 秒`;
        const between = knees.filter(([t]) => t > 4200 && t < 2300 + 6 * (1.8 + rest) * 1000 - 1200).map(([, v]) => v);
        assert.ok(Math.max(...between) < LUNGE_CONFIG.up, `${name}：中間最直 ${Math.max(...between).toFixed(0)}°，這個測試才有意義`);
        assert.equal(reps.length, 6, name);
        assert.deepEqual(reps.map(r => [r.front, r.depth]), reps.map(() => [undefined, 'good']), name);
        assert.deepEqual(misses, [], name + '：做完站直，不是又蹲了一下太淺的');
        // 一下接一下，時間不重疊；數到的時候人剛起來，不用等下一下蹲到底
        //   第一下例外：是從兩腳併攏開始的，起來時屁股比開始低，要等他又往下才知道這一下做完了
        for (let i = 1; i < reps.length; i++) assert.ok(reps[i].start >= reps[i - 1].end - 1e-9, `${name}：重疊 ${(reps[i - 1].end - reps[i].start).toFixed(2)} 秒`);
        for (let i = 0; i < reps.length; i++) assert.ok(at[i] / 1000 - reps[i].end < 0.8 + (i ? 0 : rest), `${name}：第 ${i + 1} 下晚了 ${(at[i] / 1000 - reps[i].end).toFixed(2)} 秒`);
    }
});

test('遠的那隻膝蓋一直讀成直的（被近的那隻腳擋住）：看屁股往下，只數次數', () => {
    const LEFT = [23, 25, 27], RIGHT = [24, 26, 28];
    for (const far of [LEFT, RIGHT]) {
        const straight = lm => { const [h, k, a] = far; lm[k] = [(lm[h][0] + lm[a][0]) / 2, (lm[h][1] + lm[a][1]) / 2, 0, lm[k][3]]; };
        const { reps } = run(session('lunge', { n: 5 }), PHONES.桌上, { change: straight });
        assert.deepEqual(reps.map(r => [r.front, r.depth]), Array(5).fill([true, null]));
    }
});

test('平常的弓箭步：照舊看膝蓋的角度，每一下都有深度；慢慢站起來也只算一下', () => {
    for (const [where, phone] of Object.entries(PHONES)) {
        const { reps } = run(session('lunge', { n: 6 }), phone);
        assert.equal(reps.length, 6, where);
        assert.ok(reps.every(r => !r.front && r.depth === 'good'), where);
    }
    const slow = [[1.5, () => ({ pose: squat(), ...SIDE })], ...Array.from({ length: 3 }, () => [[1.2, v => ({ pose: lunge({ u: ease(v), step: ease(v) }), ...SIDE })],
        [3, v => ({ pose: lunge({ u: 1 - ease(v), step: 1 - ease(v) }), ...SIDE })], [0.6, () => ({ pose: squat(), ...SIDE })]]).flat()];
    const { reps } = run(slow, PHONES.桌上);
    assert.equal(reps.length, 3);
    assert.ok(reps.every(r => !r.front));
});
