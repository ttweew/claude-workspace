// 太淺、沒有算的那一下（12/27，js/analysis/reps.js 的 tried）：次數不動，但是要說得出來；換腳、抬腿、走動、有算到的都不說
// 真人的數字寫在 tried 上面；這裡用模擬的人（person.mjs）
import test from 'node:test';
import assert from 'node:assert/strict';
import { film, hump, lunge, lyingAt, PHONES, pushup, raise, squat, walk } from './person.mjs';
import { PosePipeline } from '../js/skeleton/pipeline.js';
import { WorkoutTracker } from '../js/analysis/tracker.js';
import { NOT_COUNTED, missLine } from '../js/ui/speech-plan.js';

// 做幾下 [秒數, (0～1) → 姿勢]，中間站直 0.6 秒；回傳 { reps, misses, missed（哪幾次說了，第幾秒） }
function run(workout, reps, { at = { x: 0, z: 2.6, yaw: 0 }, rest = () => squat(), phone = PHONES.桌上, gap = 0.6 } = {}) {
    const still = sec => [sec, () => ({ pose: rest(), ...at })];
    const shot = film([still(2.5), ...reps.flatMap(([sec, pose]) => [[sec, u => ({ pose: pose(u), ...at })], still(gap)]), still(1)], phone, { workout });
    const pipe = new PosePipeline(), tracker = new WorkoutTracker(workout), missed = [];
    for (const f of shot.frames) {
        const lm = f.landmarks && f.landmarks.map(p => (Array.isArray(p) ? { x: p[0], y: p[1], z: p[2], visibility: p[3] } : p));
        const { count } = tracker.update(pipe.process(lm, f.t, shot.frame ? shot.frame.w : 480, shot.frame ? shot.frame.h : 640), f.t);
        if (count.missed) missed.push(count.missed);
    }
    return { reps: tracker.items.length, misses: tracker.counter.misses.length, missed, tracker };
}
const down = (knee, sec = 2) => [sec, u => squat({ knee: 176 - (176 - knee) * hump(u) })];

test('深蹲只蹲到 140°：不算一下，每一次都說；蹲夠低的照樣算、不說', () => {
    const r = run('squat', [down(139), down(139), down(60), down(139)]);
    assert.deepEqual([r.reps, r.misses, r.missed.length], [1, 3, 3]);
    assert.ok(r.missed.every(m => m.end > m.start && m.end - m.start < 2), JSON.stringify(r.missed));
    // 又淺又快（以前當成換姿勢，也是什麼都不說）
    const quick = run('squat', [down(125, 1), down(125, 1)]);
    assert.deepEqual([quick.reps, quick.misses], [0, 2]);
    // 測驗倒數完、實測的一組開始：從 0 算起
    quick.tracker.restart();
    assert.equal(quick.tracker.counter.misses.length, 0);
    r.tracker.reset();
    assert.equal(r.tracker.counter.misses.length, 0);
});

test('面對手機：看屁股往下多少，要更低才算一下；淺的也說', () => {
    const at = { x: 0, z: 2.6, yaw: 90 }, r = run('squat', [down(125), down(125), down(70), down(125)], { at });
    assert.deepEqual([r.reps, r.misses, r.missed.length], [1, 3, 3]);
    assert.equal(r.tracker.items[0].front, true);
    assert.equal(run('squat', [down(150), down(155), down(150)], { at }).misses, 0, '動一動');
    assert.equal(run('squat', [down(70), down(70), down(70)], { at }).misses, 0);
    // 原地走路、換腳：不說
    const go = () => [2, u => walk(u * 12)];
    assert.equal(run('squat', [go(), go()], { at }).misses, 0, '原地走路');
});

test('不是在做的不說：膝蓋彎一點點、把腿抬起來、做得夠低的一整組', () => {
    assert.equal(run('squat', [down(156), down(150), down(160, 0.8)]).misses, 0, '站著動一動');
    for (const way of ['旁', '前', '後']) assert.equal(run('squat', [1, 2].map(() => [2, u => raise({ u: hump(u), way })])).misses, 0, '把腿往' + way + '抬');
    assert.equal(run('squat', [down(70), down(70), down(70)]).misses, 0);
    const step = run('lunge', [1, 2, 3].map(() => [2.6, u => lunge({ u: hump(u) })]));
    assert.deepEqual([step.reps, step.misses], [3, 0]);
});

test('伏地挺身不說（捷徑）：只彎一半的那幾下，不會說「沒有算」，也不會多算', () => {
    const opts = { at: lyingAt(2.4), rest: () => pushup(), phone: PHONES.地上 }, bend = b => [1.8, u => pushup({ bend: b * hump(u) })];
    assert.equal(run('pushup', [bend(0.4), bend(0.6), bend(0.8)], opts).misses, 0);
    const full = run('pushup', [bend(1), bend(1), bend(1)], opts);
    assert.deepEqual([full.reps, full.misses], [3, 0]);
});

test('要說的那一句：完整語音才說；連續好幾下換一種說法', () => {
    assert.deepEqual(missLine('full'), { kind: 'count', text: NOT_COUNTED });
    assert.equal(NOT_COUNTED, '太淺，沒有算');
    assert.deepEqual(missLine('full', '往後坐，像坐椅子'), { kind: 'count', text: '往後坐，像坐椅子' });
    assert.equal(missLine('errors'), null);
    assert.equal(missLine('off'), null);
});
