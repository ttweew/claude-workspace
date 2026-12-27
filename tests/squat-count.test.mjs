// 側面深蹲：兩下之間不會完全站直的人（12/27，js/analysis/reps.js 的 split）
//   用電腦做的 3D 人（tests/person.mjs），從側面拍，照網站的流程（平滑、擋鬼點、拍攝方向）走一遍
//   為什麼：Mendeley 有一位側面做了 14 下，膝蓋起來只到 143～150°（要 150° 才算站直），好幾下併成一下，只數到 8 下
//   面對手機看屁股、弓箭步、伏地挺身早就不會這樣，只剩側面的深蹲
import test from 'node:test';
import assert from 'node:assert/strict';
import { WorkoutTracker } from '../js/analysis/tracker.js';
import { PosePipeline } from '../js/skeleton/pipeline.js';
import { parseRecording } from '../js/data/replay-core.js';
import { SQUAT } from '../js/analysis/squat.js';
import { squat, film, hump, ease, PHONES, FRAME } from './person.mjs';

const SIDE = { x: 0, z: 2.6, yaw: 180 };
// 站好 → 蹲到 low(第幾下)，起來只到 UP → … → 站好；rest：起來以後停幾秒
const set = (n, low, rest = 0, UP = 144) => [[1.5, () => ({ pose: squat({ knee: 176 }), ...SIDE })], [0.8, v => ({ pose: squat({ knee: 176 - (176 - UP) * ease(v) }), ...SIDE })],
    ...Array.from({ length: n }, (_, i) => [[1.8, v => ({ pose: squat({ knee: UP - (UP - low(i)) * hump(v) }), ...SIDE })], ...(rest ? [[rest, () => ({ pose: squat({ knee: UP }), ...SIDE })]] : [])]).flat(),
    [0.8, v => ({ pose: squat({ knee: UP + (176 - UP) * ease(v) }), ...SIDE })], [1, () => ({ pose: squat({ knee: 176 }), ...SIDE })]];
function run(script, phone, fps = 30) {
    const parsed = parseRecording(JSON.stringify(film(script, phone, { fps }))), pipe = new PosePipeline(), t = new WorkoutTracker('squat'), knees = [], at = [];
    for (const f of parsed.frames) {
        const p = pipe.process(f.raw, f.t, FRAME.w, FRAME.h), n = t.items.length;
        t.update(p, f.t);
        if (p) knees.push([f.t, Math.max(p.angles.LEFT_KNEE ?? 0, p.angles.RIGHT_KNEE ?? 0)]);
        if (t.items.length > n) at.push(f.t);
    }
    return { reps: t.items, misses: t.counter.misses, knees, at };
}

test('起來只到 144° 就再蹲的人：每一下都算，看得到蹲多深，不是只數次數；時間不重疊，站起來就數，不用等下一下', () => {
    for (const [where, phone] of Object.entries(PHONES)) for (const fps of [30, 12]) for (const rest of [0, 1]) {
        const { reps, misses, knees, at } = run(set(6, () => 55, rest), phone, fps), name = `手機在${where}、每秒 ${fps} 格、起來停 ${rest} 秒`;
        const between = knees.filter(([t]) => t > 3500 && t < (2.3 + 6 * (1.8 + rest)) * 1000 - 900).map(([, v]) => v);
        assert.ok(Math.max(...between) < SQUAT.STAND, `${name}：中間最直 ${Math.max(...between).toFixed(0)}°，這個測試才有意義`);
        assert.equal(reps.length, 6, name);
        assert.deepEqual(reps.map(r => [r.front, r.depth]), reps.map(() => [undefined, 'good']), name);
        assert.deepEqual(misses, [], name);
        for (let i = 1; i < reps.length; i++) assert.ok(reps[i].start >= reps[i - 1].end - 1e-9, `${name}：重疊`);
        for (let i = 0; i < reps.length; i++) assert.ok(at[i] / 1000 - reps[i].end < 0.8, `${name}：第 ${i + 1} 下晚了 ${(at[i] / 1000 - reps[i].end).toFixed(2)} 秒`);
    }
});

test('蹲多深和有站直的人量到的一樣；一深一淺輪流，淺的不會借到前後那一下的深度', () => {
    for (const [where, phone] of Object.entries(PHONES)) {
        const [half, full] = [144, 176].map(up => run(set(6, () => 60, 0, up), phone).reps.map(r => r.level));
        half.forEach((v, i) => assert.ok(Math.abs(v - full[i]) < 1, `手機在${where}，第 ${i + 1} 下大腿 ${v.toFixed(1)}°，有站直的是 ${full[i].toFixed(1)}°`));
    }
    const { reps } = run(set(6, i => (i % 2 ? 105 : 55)), PHONES.椅子上);
    assert.deepEqual(reps.map(r => r.depth === 'good'), [true, false, true, false, true, false]);
    for (const [i, r] of reps.entries()) assert.ok(i % 2 ? r.level > 15 && r.min > 90 : r.level < 5 && r.min < 75, `第 ${i + 1} 下 大腿 ${r.level.toFixed(0)}°、膝蓋 ${r.min.toFixed(0)}°`);
});

test('平常的深蹲、蹲到底停很久、慢慢站起來：照舊只算一下', () => {
    const go = script => run([[1.5, () => ({ pose: squat({ knee: 176 }), ...SIDE })], ...script.map(([sec, f]) => [sec, v => ({ pose: squat({ knee: f(v) }), ...SIDE })]), [1, () => ({ pose: squat({ knee: 176 }), ...SIDE })]], PHONES.椅子上).reps.length;
    assert.equal(go(Array.from({ length: 5 }, () => [2, v => 176 - 116 * hump(v)])), 5);
    assert.equal(go([[1, v => 176 - 116 * ease(v)], [5, () => 60], [1, v => 60 + 116 * ease(v)]]), 1, '停 5 秒');
    assert.equal(go([[1, v => 176 - 116 * ease(v)], [5, v => 60 + 116 * v]]), 1, '5 秒才站起來');
    // 站到一半又蹲回去一點、再站起來（沒有回到上面）：還是同一下
    assert.equal(go([[1, v => 176 - 116 * ease(v)], [0.7, v => 60 + 35 * ease(v)], [0.7, v => 95 - 30 * ease(v)], [1, v => 65 + 111 * ease(v)]]), 1, '底部彈一下');
});
