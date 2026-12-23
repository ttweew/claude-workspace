// 深度計（12/22，js/analysis/depth-gauge.js）：次數外面那一圈填多少、什麼顏色、下面寫什麼
//   用真的計次程式（reps.js、squat.js）跑一串角度，圈和計次的結果要說同一件事：圈滿＝這一下會被判到位
//   深蹲的圈看大腿離水平幾度（12/23）：squatPose 的膝蓋 60°＝大腿差 1°、65.5°＝差 5.3°、85°＝差 20°、118°＝差 44°
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { repGauge, holdGauge } from '../js/analysis/depth-gauge.js';
import { SquatCounter, SQUAT_CONFIG, depthOf } from '../js/analysis/squat.js';
import { RepCounter, HoldTimer } from '../js/analysis/reps.js';
import { WORKOUTS, PUSHUP_CONFIG, PLANK_CONFIG, LUNGE_CONFIG } from '../js/analysis/workouts.js';
import { P } from '../js/skeleton/landmarks.js';
import { random, squatPose } from './helpers.mjs';

const SQUAT = WORKOUTS.squat.gauge;
const LM = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0.99 }));
const pose = squatPose;
// 一串角度（每格 33 毫秒）→ 每一格的深度計
function play(counter, angles, words = SQUAT, done = false) {
    return angles.map((a, i) => {
        const out = counter.update(a === null ? null : pose(a), i * 33);
        return { a, rep: out.rep, reps: out.reps, g: repGauge(out, counter.config, words, done) };
    });
}
const ramp = (from, to, n) => Array.from({ length: n }, (_, i) => from + (to - from) * (i + 1) / n);
const words = list => list.map(x => x.g && x.g.word).filter((w, i, all) => w !== all[i - 1]);

test('一下深蹲：往下蹲 → 再低幾度（一路變小）→ 到位 → 站直 → 數一下、圈歸零', () => {
    const run = play(new SquatCounter(), [...Array(10).fill(170), ...ramp(170, 60, 40), ...Array(10).fill(60), ...ramp(60, 170, 40), ...Array(10).fill(170)]);
    const seen = words(run), low = seen.filter(w => w.startsWith('再低 ')).map(w => Number(w.match(/\d+/)[0]));
    assert.equal(seen[0], '往下蹲');
    assert.deepEqual(low, [...low].sort((x, y) => y - x), '再低幾度只會變小');
    // 寫的是離平行幾度，差 5° 以內就是到位，所以最後寫的大約是 6、7°
    assert.ok(low[0] <= 57 && low[low.length - 1] >= 5 && low[low.length - 1] <= 8, low.join(' '));
    assert.deepEqual(seen.slice(-3), ['到位', '站直', '往下蹲']);
    // 往下時圈一路變滿，到位時剛好滿、變綠；起身時退回去但是還是綠的
    const down = run.slice(10, 50).map(x => x.g.fill);
    assert.deepEqual(down, [...down].sort((x, y) => x - y));
    assert.deepEqual([run[55].g.fill, run[55].g.tone], [1, 'good']);
    const up = run.slice(62, 85);
    assert.ok(up.every(x => x.g.tone === 'good'), '綠色留到站起來');
    assert.ok(up[up.length - 1].g.fill < up[0].g.fill);
    // 數到的那一格圈就是空的
    const done = run.find(x => x.rep);
    assert.deepEqual(done.g, { fill: 0, tone: '', word: '往下蹲' });
    assert.equal(run.filter(x => x.rep).length, 1);
});

test('圈滿、綠色＝這一下會被判到位；黃色＝再低一點（隨機 300 下，三種深度都有）', () => {
    const next = random(1222), seen = { good: 0, close: 0, shallow: 0 };
    for (let k = 0; k < 300; k++) {
        const bottom = 45 + next() * 85;
        const run = play(new SquatCounter(), [...Array(5).fill(170), ...ramp(170, bottom, 20 + Math.floor(next() * 20)), ...Array(8).fill(bottom), ...ramp(bottom, 170, 25), 170]);
        const rep = run.find(x => x.rep).rep, at = run.filter(x => x.a !== null && x.reps === 0 && x.g).reduce((m, x) => (x.g.fill >= m.g.fill ? x : m));
        const tones = new Set(run.map(x => x.g && x.g.tone));
        seen[rep.depth]++;
        assert.equal(tones.has('good'), rep.depth === 'good', bottom.toFixed(1) + '°');
        assert.equal(at.g.fill === 1, rep.depth === 'good', bottom.toFixed(1) + '° 圈 ' + at.g.fill);
        assert.equal(tones.has('close'), rep.depth !== 'shallow', '到位之前會先經過黃色');
        assert.equal(run.some(x => x.g && x.g.word === '到位'), rep.depth === 'good');
    }
    assert.ok(Math.min(...Object.values(seen)) > 40, JSON.stringify(seen));
});

test('差幾度照「這一下最低的時候」：起身時不會倒著跳回去；差 5.3° 還沒到位（要 5° 以內），寫再低 5°', () => {
    const run = play(new SquatCounter(), [...Array(5).fill(170), ...ramp(170, 118, 25), ...ramp(118, 128, 8), 65.5]);
    const near = run.slice(29, 38).map(x => x.g.word);
    assert.ok(near.every(w => w === '再低 44°'), near.join('／'));
    assert.equal(run[run.length - 1].g.word, '再低 5°');
    assert.equal(depthOf(5.3), 'close');
});

test('沒有完全站直就再蹲（真人常常這樣，網站不算那一下）：起身過一半寫「站直」，一直寫到真的站直', () => {
    const run = play(new SquatCounter(), [...Array(5).fill(170), ...ramp(170, 60, 25), ...ramp(60, 140, 20), ...Array(15).fill(140)]);
    assert.ok(run.slice(-15).every(x => x.g.word === '站直' && x.reps === 0));
});

test('站著時膝蓋小晃動、剛開始彎：圈不冒出一小點、不閃「再低 60°」', () => {
    const run = play(new SquatCounter(), [...Array(5).fill(152), 149, 151, 148.5, 150.5, 149.2, 152]);
    assert.ok(run.every(x => x.g.fill === 0 && x.g.word === '往下蹲'), JSON.stringify(run.map(x => x.g)));
});

test('還沒站直過寫「先站直」；看不到膝蓋時維持上一格；正面數的動作看屁股的高度、藍色、不說到位', () => {
    assert.equal(repGauge(new SquatCounter().update(pose(120), 0), SQUAT_CONFIG, SQUAT).word, '先站直');
    const run = play(new SquatCounter(), [...Array(5).fill(170), ...ramp(170, 100, 20), null, null]);
    assert.equal(run[run.length - 1].g, null);
    // 正面：站著量站直的高度（15 格以上），蹲下去、站起來
    const counter = new SquatCounter(), seen = [];
    const front = drop => { const p = pose(120, 'front'); p.landmarks = LM.map((q, k) => ({ ...q, y: k === P.LEFT_HIP || k === P.RIGHT_HIP ? 0.5 + drop : k === P.LEFT_ANKLE || k === P.RIGHT_ANKLE ? 0.9 : 0.4 })); return p; };
    const drops = [...Array(40).fill(0), ...ramp(0, 0.16, 20), ...Array(6).fill(0.16), ...ramp(0.16, 0, 20), ...Array(12).fill(0)];
    drops.forEach((d, i) => { const out = counter.update(front(d), i * 33); seen.push({ g: repGauge(out, counter.config, SQUAT), rep: out.rep }); });
    const tail = seen.slice(25).map(x => x.g);
    assert.deepEqual([...new Set(tail.map(g => g.word))], ['往下蹲', '站直']);
    assert.ok(tail.some(g => g.tone === 'front' && g.fill === 1));
    assert.ok(!tail.some(g => g.tone === 'good' || g.tone === 'close'));
    assert.equal(seen.filter(x => x.rep).length, 1);
});

test('伏地挺身：還沒趴下、趴好還沒撐直、正面拍（正面不數）各寫各的', () => {
    const w = WORKOUTS.pushup.gauge, base = { reps: 0, state: 'wait', value: 120, level: 120, low: null, hip: null, promptKind: '' };
    assert.deepEqual(repGauge({ ...base, off: true }, PUSHUP_CONFIG, w), { fill: 0, tone: '', word: '先趴下' });
    assert.equal(repGauge(base, PUSHUP_CONFIG, w).word, '先撐直');
    assert.deepEqual(repGauge({ ...base, promptKind: 'warn' }, PUSHUP_CONFIG, w), { fill: 0, tone: 'close', word: '請側身' });
    // 真的跑：站著（沒有趴下）超過 0.7 秒 → 先趴下
    const counter = new RepCounter(PUSHUP_CONFIG);
    const standing = { angles: { LEFT_ELBOW: 170, RIGHT_ELBOW: 170 }, view: { view: 'side' }, width: 640, height: 480,
        landmarks: LM.map((q, k) => ({ ...q, y: k === P.LEFT_SHOULDER || k === P.RIGHT_SHOULDER ? 0.2 : k === P.LEFT_HIP || k === P.RIGHT_HIP ? 0.55 : 0.8 })) };
    let out;
    for (let i = 0; i < 40; i++) out = counter.update(standing, i * 33);
    assert.equal(repGauge(out, counter.config, w).word, '先趴下');
});

test('個人校正改了門檻，圈跟著改（和計次同一份門檻；弓箭步看膝蓋角度，深蹲看大腿，和站直的門檻沒有關係）', () => {
    const config = { ...LUNGE_CONFIG, up: 140, down: 125 };
    const at = (level, c = config, state = 'squat') => repGauge({ state, value: level, level, low: level, hip: null, promptKind: '' }, c, SQUAT);
    assert.equal(at(120).fill, 0.5);
    assert.equal(at(100).fill, 1);
    assert.equal(at(139.5, config, 'down').fill, 0);
    const squat = { ...SQUAT_CONFIG, up: 140, down: 125 }, { top, good } = SQUAT_CONFIG.level;
    assert.deepEqual([at((top + good) / 2, squat).fill, at(good, squat).fill, at(-20, squat).fill, at(top, squat, 'down').fill], [0.5, 1, 1, 0]);
});

test('做到目標：站著時整圈綠色、「完成目標」；繼續做就照常量', () => {
    const run = play(new SquatCounter(), [...Array(5).fill(170), ...ramp(170, 60, 25)], SQUAT, true);
    assert.deepEqual(run[2].g, { fill: 1, tone: 'good', word: '完成目標' });
    assert.ok(run.some(x => /^再低 \d+°$/.test(x.g.word)));
    assert.equal(run[run.length - 1].g.word, '到位');
});

test('棒式：設了目標寫還剩幾秒，和中間的秒數加起來剛好是目標；沒設目標一分鐘轉一圈', () => {
    const w = WORKOUTS.plank.gauge, hold = seconds => ({ seconds, holding: true, lying: true, promptKind: '' });
    for (let s = 0; s < 30; s += 0.37) {
        const g = holdGauge(hold(s), 30, w);
        assert.equal(Number(g.word.match(/^剩 (\d+) 秒$/)[1]) + Math.floor(s), 30);
        assert.equal(g.tone, 'good');
    }
    assert.deepEqual(holdGauge(hold(30.2), 30, w), { fill: 1, tone: 'good', word: '完成目標' });
    assert.deepEqual([holdGauge(hold(15), null, w).fill, holdGauge(hold(75), null, w).fill, holdGauge(hold(75), null, w).word], [0.25, 0.25, '撐住']);
    assert.deepEqual(holdGauge({ ...hold(8), holding: false }, 30, w), { fill: 8 / 30, tone: 'close', word: '身體打直' });
    assert.equal(holdGauge({ ...hold(0), holding: false }, 30, w).tone, '', '剛趴好、還沒開始：不是警告');
    assert.equal(holdGauge({ ...hold(0), holding: false, lying: false }, 30, w).word, '先趴下');
    assert.equal(holdGauge({ ...hold(0), promptKind: 'warn' }, 30, w).word, '請側身');
    // 趴平在地上：時間停了，馬上換成黃色的「撐起來」（holding 會多留 1 秒）；還沒開始撐的時候是白色
    assert.deepEqual(holdGauge({ ...hold(8), flat: true }, null, w), { fill: 8 / 60, tone: 'close', word: '撐起來' });
    assert.deepEqual(holdGauge({ ...hold(0), holding: false, lying: false, flat: true }, 30, w), { fill: 0, tone: '', word: '撐起來' });
    assert.deepEqual(holdGauge({ ...hold(8), front: true }, null, w), { fill: 8 / 60, tone: 'front', word: '撐住' }, '面對手機：藍色');
    assert.equal(new HoldTimer(PLANK_CONFIG).update(null, 0).lying, false);
});

test('每個會計次、計時的動作都有自己的說法，圈裡放得下（5 個字以內）', () => {
    for (const w of Object.values(WORKOUTS).filter(x => x.kind)) {
        for (const key of w.kind === 'hold' ? ['off', 'up', 'down'] : ['ready', 'down', 'up']) assert.ok(w.gauge[key] && w.gauge[key].length <= 5, w.id + '.' + key);
    }
    assert.equal(WORKOUTS.free.gauge, undefined);
});
