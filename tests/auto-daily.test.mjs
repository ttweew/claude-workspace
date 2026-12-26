// AI 全自動（不選動作）碰到真的會遇到的情況（12/27，docs/activity.md「分腿蹲、手撐桌子」）：模擬的人（tests/person.mjs），照首頁的做法一格一格跑
//   練過分腿蹲（兩腳一直前後分開的弓箭步）以後，做完伏地挺身單膝跪著站起來，那一刻看起來一模一樣：
//   第一版 96 種放法有 34 種自己換成弓箭步，補了「從地上站起來」的練習題以後是 0
import test from 'node:test';
import assert from 'node:assert/strict';
import { AutoSegmenter } from '../js/analysis/auto-segments.js';
import { PosePipeline } from '../js/skeleton/pipeline.js';
import { parseRecording } from '../js/data/replay-core.js';
import { film, between, ease, hump, kneel, lunge, lyingAt, pushup, raise, squat, walk, FRAME, PHONES } from './person.mjs';

const stand = squat({ knee: 176, hands: '垂著' });
const stay = (pose, sec) => [sec, () => pose], move = (a, b, sec) => [sec, u => between(a, b, ease(u))];
// 腳本（每一步 [幾秒, u => 姿勢]）→ { switches: 換成過哪些動作, parts: [[動作, 幾下]] }；從自由模式開始，和首頁打開 AI 全自動一樣
let seed = 300;
function play(script, phone, at) {
    const rec = parseRecording(JSON.stringify(film(script.map(([sec, pose]) => [sec, u => ({ pose: pose(u), ...at })]), phone, { seed: seed++, workout: 'free' })));
    const pipeline = new PosePipeline(), seg = new AutoSegmenter(), switches = [];
    for (const f of rec.frames) {
        const was = seg.current;
        seg.update(pipeline.process(f.raw, f.t, FRAME.w, FRAME.h), f.t);
        if (seg.current !== was) switches.push(seg.current);
    }
    return { switches, parts: seg.done().map(s => [s.workout, s.items.length]) };
}

test('做完伏地挺身，單膝跪著站起來、站著休息：還是伏地挺身，不會自己換成弓箭步', () => {
    for (const [name, phone] of Object.entries(PHONES)) for (const yaw of [0, 40, 180]) for (const front of ['LEFT', 'RIGHT']) {
        const low = kneel({}), half = kneel({ front, lean: 25, hand: true }), up = lunge({ u: 0, step: 0.7, split: 0.6, front });
        const { switches, parts } = play([stay(pushup({}), 1), ...Array.from({ length: 6 }, () => [2.2, u => pushup({ bend: hump(u) })]), move(pushup({}), low, 1.2), stay(low, 0.6),
            move(low, half, 0.8), stay(half, front === 'LEFT' ? 0.5 : 1.5), move(half, up, 0.9), move(up, stand, 0.5), stay(stand, 6)], phone, lyingAt(2.6, yaw));
        assert.deepEqual(switches, ['pushup'], `手機放${name}、${yaw}°、${front} 腳在前`);
        assert.ok(parts.length === 1 && parts[0][1] >= 5, `手機放${name}、${yaw}°：${JSON.stringify(parts)}`);
    }
});

test('走來走去、原地踏步、拉大腿前側：不會自己開始數', () => {
    const quiet = {
        走來走去: () => [stay(stand, 2), [10, u => walk(u * 60, 0.5)], stay(stand, 2)],
        原地踏步: () => [stay(stand, 2), ...Array.from({ length: 10 }, (_, i) => [0.9, u => raise({ u: hump(u), way: '踏', high: 75, side: i % 2 ? 'LEFT' : 'RIGHT' })]), stay(stand, 2)],
        拉大腿前側: () => { const up = raise({ u: 1, way: '拉' }); return [stay(stand, 2), move(stand, up, 1), stay(up, 6), move(up, stand, 1), stay(stand, 2)]; }
    };
    for (const [what, make] of Object.entries(quiet)) for (const [name, phone] of Object.entries(PHONES)) for (const yaw of [0, 45, 90, 200]) {
        const { switches } = play(make(), phone, { x: 0, z: 2.6, yaw });
        assert.deepEqual(switches, [], `${what}，手機放${name}、${yaw}°`);
    }
});

test('側面拍：兩腳一直前後分開的弓箭步、手撐在桌子或椅子上的伏地挺身，都會自己開始數', () => {
    for (const [name, phone] of Object.entries(PHONES)) for (const yaw of [0, 180]) {
        const split = play([stay(stand, 1.5), move(stand, lunge({ u: 0, step: 1 }), 1), ...Array.from({ length: 6 }, () => [3, u => lunge({ u: hump(u), step: 1 })]), stay(lunge({ u: 0, step: 1 }), 1)], phone, { x: 0, z: 2.6, yaw });
        assert.deepEqual(split.switches, ['lunge'], `分腿蹲，手機放${name}、${yaw}°`);
        assert.ok(split.parts[0][1] >= 5, `分腿蹲，手機放${name}、${yaw}°：${JSON.stringify(split.parts)}`);
        for (const desk of [0.45, 0.72]) {
            const up = pushup({ desk }), press = play([stay(stand, 1.5), move(stand, up, 1.2), ...Array.from({ length: 6 }, () => [2.6, u => pushup({ desk, bend: hump(u) })]), stay(up, 1)], phone, { x: yaw ? 0.4 : -0.4, z: 2.6, yaw });
            assert.deepEqual(press.switches.filter(w => w !== 'plank'), ['pushup'], `手撐 ${desk} 公尺，手機放${name}、${yaw}°`);
            assert.ok(press.parts.find(p => p[0] === 'pushup')[1] >= 5, `手撐 ${desk} 公尺，手機放${name}、${yaw}°：${JSON.stringify(press.parts)}`);
        }
    }
});
