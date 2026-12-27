// 練習卡教的每一種做法，網站自己都要數得到、不能說錯（12/27，docs/drills-check.md）
//   模擬的人照著卡片做（tests/drill-moves.mjs）：側面、手機放地上到櫃子上
import test from 'node:test';
import assert from 'node:assert/strict';
import { PosePipeline } from '../js/skeleton/pipeline.js';
import { WorkoutTracker } from '../js/analysis/tracker.js';
import { parseRecording } from '../js/data/replay-core.js';
import { DRILLS } from '../js/analysis/drills.js';
import { film, FRAME, kneelPlank, lyingAt } from './person.mjs';
import { DRILL_MOVES, PHONE, kneePushup } from './drill-moves.mjs';

let seed = 60;
// 照錄製檔的樣子跑一遍：{ items（每一下、每一次）, red（畫面上出現過的錯誤） }
function run(workout, script, phone) {
    const { frames } = parseRecording(JSON.stringify(film(script, phone, { fps: 15, seed: seed++, workout }))), pipe = new PosePipeline(), tracker = new WorkoutTracker(workout), red = new Set();
    for (const f of frames) for (const e of tracker.update(pipe.process(f.raw, f.t, FRAME.w, FRAME.h), f.t).form.errors) red.add(e.id);
    if (tracker.workout.kind === 'hold') tracker.interrupt();
    return { items: tracker.items, red: [...red].sort() };
}

test('每一張練習卡都有模擬的做法；寫「網站會幫你數、計時」的一定要有', () => {
    assert.deepEqual(Object.keys(DRILL_MOVES).sort(), Object.keys(DRILLS).sort());
    for (const [id, moves] of Object.entries(DRILL_MOVES)) assert.ok(moves.length && moves.every(m => (m.reps > 0) !== (m.sec > 0)), id);
});

for (const [id, moves] of Object.entries(DRILL_MOVES)) test('照著練習卡「' + DRILLS[id].name + '」做：每一下都數到（計時不能少），不會被說錯', () => {
    const wrong = [];
    for (const m of moves) for (const [name, phone] of PHONE) for (const yaw of m.views || [0, 180]) {
        const { items, red } = run(m.workout, m.script(yaw), phone), sec = items.reduce((a, h) => a + (h.seconds || 0), 0);
        const counted = m.reps ? items.length === m.reps : sec >= m.sec - 1 && sec <= m.sec + 0.5;
        if (!counted || String(red) !== String(m.wrong || [])) wrong.push(`${m.name}，手機放${name}、${yaw}°：${m.reps ? items.length + ' 下' : sec.toFixed(1) + ' 秒'}，紅字 ${red.join('、') || '沒有'}`);
    }
    assert.deepEqual(wrong, []);
});

test('跪著、腰真的塌下去：腳放低、翹高都抓得到', () => {
    const missed = [];
    for (const shin of [4, 10, 20, 30, 45, 60, 90]) for (const [name, phone] of PHONE.slice(0, 3)) {
        const place = pose => ({ pose, x: -0.35, z: 2.6, yaw: 0 }), rep = [2.4, u => place(kneePushup({ shin, sag: 0.14, bend: (1 - Math.cos(2 * Math.PI * u)) / 2 }))];
        if (!run('pushup', [[1.5, () => place(kneePushup({ shin, sag: 0.14 }))], rep, rep, rep], phone).red.includes('sag')) missed.push(`伏地挺身，小腿 ${shin}°，手機放${name}`);
        if (!run('plank', [[8, () => ({ pose: kneelPlank({ shin, sag: 0.14 }), ...lyingAt(2.6) })]], phone).red.includes('sag')) missed.push(`棒式，小腿 ${shin}°，手機放${name}`);
    }
    assert.deepEqual(missed, []);
});
