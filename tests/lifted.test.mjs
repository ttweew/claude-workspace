// 把腳往後拉、抬腿、踏步不是深蹲，也不是弓箭步（12/27，js/analysis/reps.js 的 lifted）：膝蓋在畫面上彎了，屁股沒有跟著往下
//   為什麼：REHAB24-6 側面拍抬腿 420 下，選深蹲會多數 12 下。組間休息拉大腿前側（站著把腳往後拉到屁股）也一樣
import test from 'node:test';
import assert from 'node:assert/strict';
import { WorkoutTracker } from '../js/analysis/tracker.js';
import { PosePipeline } from '../js/skeleton/pipeline.js';
import { parseRecording } from '../js/data/replay-core.js';
import { squat, film, hump, ease, PHONES, FRAME } from './person.mjs';

const SIDE = { x: 0, z: 2.6, yaw: 0 }, BACK = { ...SIDE, yaw: 180 };
function count(workout, script, phone, fps = 30) {
    const parsed = parseRecording(JSON.stringify(film(script, phone, { fps }))), pipe = new PosePipeline(), t = new WorkoutTracker(workout);
    let least = 180;
    for (const f of parsed.frames) {
        const p = pipe.process(f.raw, f.t, FRAME.w, FRAME.h);
        t.update(p, f.t);
        if (p) least = Math.min(least, ...['LEFT_KNEE', 'RIGHT_KNEE'].map(k => p.angles[k] ?? 180));
    }
    return { n: t.items.length, least };
}
const stand = (sec, at = SIDE) => [sec, () => ({ pose: squat(), ...at })];
// 一條腿彎起來 h（0～1）：後腳跟往屁股拉（大腿不動），或膝蓋往前抬高（踏步）
function leg(h, side, kind) {
    const pose = squat(), [hx, hy, hz] = pose[side + '_HIP'], [, ky, kz] = pose[side + '_KNEE'], long = hy - ky, shank = ky - pose[side + '_ANKLE'][1];
    const thigh = kind === 'back' ? 0 : h * 1.3, bend = kind === 'back' ? h * 2.3 : h * 1.5;      // 大腿往前抬幾弧度、小腿往後彎幾弧度
    const knee = [hx + Math.sin(thigh) * long, hy - Math.cos(thigh) * long, kz], ankle = [knee[0] + Math.sin(thigh - bend) * shank, knee[1] - Math.cos(thigh - bend) * shank, kz];
    const move = (k, d) => [ankle[0] + d, ankle[1] - 0.06, pose[k][2]];
    return { ...pose, [side + '_KNEE']: knee, [side + '_ANKLE']: ankle, [side + '_HEEL']: move(side + '_HEEL', -0.05), [side + '_FOOT_INDEX']: move(side + '_FOOT_INDEX', 0.14), [side + '_HIP']: [hx, hy, hz] };
}
const lift = (side, kind, sec, hold = 0) => [[sec / 2, u => ({ pose: leg(ease(u), side, kind), ...SIDE })], ...(hold ? [[hold, () => ({ pose: leg(1, side, kind), ...SIDE })]] : []),
    [sec / 2, u => ({ pose: leg(1 - ease(u), side, kind), ...SIDE })], stand(0.4)];
const times = (n, f) => Array.from({ length: n }, (_, i) => f(i)).flat();

test('側面拍，站著把腳往後拉、原地踏步：膝蓋彎到 90° 以下也不算；選深蹲、弓箭步都一樣', () => {
    const sides = i => (i % 2 ? 'LEFT' : 'RIGHT');
    const cases = { 把腳往後拉: [stand(1.5), ...times(4, i => lift(sides(i), 'back', 1.4, 2))], 踏步: [stand(1.5), ...times(10, i => lift(sides(i), 'front', 0.9))] };
    for (const [name, script] of Object.entries(cases)) for (const [where, phone] of Object.entries(PHONES)) for (const w of ['squat', 'lunge']) {
        const { n, least } = count(w, script, phone);
        assert.ok(least < 100, `${name}，手機在${where}：膝蓋最彎 ${least.toFixed(0)}°，這個測試才有意義`);
        assert.equal(n, 0, `${name}，手機在${where}，選${w}`);
    }
});

test('真的蹲都算：淺到膝蓋 125°、深到 60°，手機四種擺法、從左邊或右邊拍、每秒 30 或 10 格', () => {
    for (const [where, phone] of Object.entries(PHONES)) for (const at of [SIDE, BACK]) for (const fps of [30, 10]) for (const knee of [125, 100, 60]) {
        const down = [2, u => ({ pose: squat({ knee: 174 - (174 - knee) * hump(u) }), ...at })];
        assert.equal(count('squat', [stand(1.5, at), ...times(4, () => [down, stand(0.5, at)])], phone, fps).n, 4, `手機在${where}、yaw ${at.yaw}、每秒 ${fps} 格、膝蓋 ${knee}°`);
    }
});
