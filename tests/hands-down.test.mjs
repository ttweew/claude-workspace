// 站著的動作（深蹲、弓箭步），手卻撐在地上（12/27，js/analysis/reps.js 的 grounded）：選了深蹲，接著去做伏地挺身的人，不能算成深蹲
//   趴著往下時屁股也會往下，看起來像蹲。真人（MM-Fit）的伏地挺身 130 段，以前選深蹲有 72 段會亂數、選弓箭步有 122 段
//   模擬的人（tests/person.mjs）：一開始就趴著、先站好再趴下去做很久，兩種都會（站直的樣子只記 20 秒）
import test from 'node:test';
import assert from 'node:assert/strict';
import { PosePipeline } from '../js/skeleton/pipeline.js';
import { WorkoutTracker } from '../js/analysis/tracker.js';
import { parseRecording } from '../js/data/replay-core.js';
import { film, hump, lunge, lyingAt, pushup, squat, FRAME, PHONES } from './person.mjs';

let seed = 40;
// script：[幾秒, u => { pose, x, z, yaw }]；回傳選 workout 時數到幾下
function count(workout, script, phone) {
    const rec = parseRecording(JSON.stringify(film(script, phone, { seed: seed++, workout }))), pipeline = new PosePipeline(), tracker = new WorkoutTracker(workout);
    for (const f of rec.frames) tracker.update(pipeline.process(f.raw, f.t, FRAME.w, FRAME.h), f.t);
    return tracker.items.length;
}
const press = (n, yaw, desk = 0) => Array.from({ length: n }, () => [2.2, u => ({ pose: pushup({ desk, bend: hump(u) }), ...(desk ? { x: 0, z: 2.6, yaw } : lyingAt(2.6, yaw)) })]);
const stand = yaw => [2, () => ({ pose: squat({ knee: 176, hands: '垂著' }), x: 0, z: 2.6, yaw })];

test('選深蹲、弓箭步，人卻在做伏地挺身：一下都不算', () => {
    // 捷徑：腳朝著手機趴（270°）、面對手機撐桌子時，手在畫面上比腳高、身體看起來是直的，還是會算錯；伏地挺身自己的計次也看不出來
    for (const workout of ['squat', 'lunge']) for (const [name, phone] of Object.entries(PHONES)) {
        for (const yaw of [0, 45, 90, 135, 180, 225]) {
            assert.equal(count(workout, press(8, yaw), phone), 0, `${workout}，一開始就趴著，手機放${name}、${yaw}°`);
            assert.equal(count(workout, [stand(yaw), ...press(16, yaw)], phone), 0, `${workout}，先站好再做 35 秒，手機放${name}、${yaw}°`);
        }
        for (const desk of [0.45, 0.72]) for (const yaw of [0, 45, 135, 180]) assert.equal(count(workout, press(8, yaw, desk), phone), 0, `${workout}，手撐 ${desk} 公尺，手機放${name}、${yaw}°`);
    }
});

test('真的蹲，手快碰到地上（手垂著蹲到底）、弓箭步手垂著：照樣每一下都算', () => {
    for (const [name, phone] of Object.entries(PHONES)) for (const yaw of [0, 90, 180]) {
        const at = pose => ({ pose, x: 0, z: 2.6, yaw });
        assert.equal(count('squat', [stand(yaw), ...Array.from({ length: 5 }, () => [2.6, u => at(squat({ knee: 176 - 121 * hump(u), hands: '垂著' }))])], phone), 5, `深蹲，手機放${name}、${yaw}°`);
        assert.equal(count('lunge', [stand(yaw), ...Array.from({ length: 5 }, () => [2.8, u => at(lunge({ u: hump(u), step: hump(u), hands: '垂著' }))])], phone), 5, `弓箭步，手機放${name}、${yaw}°`);
    }
});
