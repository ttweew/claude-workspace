// 智慧課表換到下一項之後什麼時候開始數（12/23，js/analysis/plan-start.js）：模擬的人（tests/person.mjs）換好姿勢馬上做
//   從地上爬起來不能算一下、還沒聽到換動作多做的那一下深蹲不能算弓箭步、第一下就要數到
import test from 'node:test';
import assert from 'node:assert/strict';
import { StepStart, STAND_MS, isUpright } from '../js/analysis/plan-start.js';
import { PosePipeline } from '../js/skeleton/pipeline.js';
import { WorkoutTracker } from '../js/analysis/tracker.js';
import { squat, lunge, pushup, plank, crouch, kneel, between, lyingAt, ease, hump, shoot, PHONES, FRAME } from './person.mjs';

const FPS = 30, TOP = { squat, pushup, plank };
const REP = {
    squat: i => u => squat({ knee: 174 - 92 * hump(u) }),
    lunge: i => u => lunge({ u: hump(u), step: hump(u), front: i % 2 ? 'LEFT' : 'RIGHT' })
};
const stay = (pose, sec) => [sec, () => pose], move = (a, b, sec) => [sec, u => between(a, b, ease(u))];
const reps = (id, n) => Array.from({ length: n }, (_, i) => [[2.4, REP[id](i)], stay(squat(), 0.25)]).flat();

// 上一項 prev 做完的那一刻換到 next，照 script 做；回傳數到的每一下是什麼時候做完的（秒）、給計次看之前等了幾秒
function play(prev, next, script, { yaw = 0, phone = '椅子上', d = 3, blind = () => false } = {}) {
    const start = new StepStart(prev, next, 0), tracker = new WorkoutTracker(next), pipe = new PosePipeline(), at = [];
    const place = prev === 'squat' ? { x: 0, z: d, yaw } : lyingAt(d, yaw);
    let begin = 0, k = 0, open = null;
    const total = script.reduce((s, [sec]) => s + sec, 0);
    // 換過去之前先看 1 秒（平滑、拍攝方向不是從零開始）
    for (let i = -FPS; i / FPS < total; i++) {
        const t = i / FPS;
        while (k < script.length - 1 && t >= begin + script[k][0]) begin += script[k++][0];
        const pose = t < 0 ? TOP[prev]() : script[k][1]((t - begin) / script[k][0]);
        const seen = shoot(pose, place, PHONES[phone]).map(([x, y, z, visibility]) => ({ x, y, z, visibility }));
        const p = pipe.process(blind(t) ? null : seen, t * 1000, FRAME.w, FRAME.h);
        if (t < 0) continue;
        const ok = start.update(p, t * 1000);
        if (ok && open === null) open = t;
        const r = tracker.update(ok ? p : null, t * 1000);
        if (!r.done) continue;
        if (start.counts(r.done)) at.push(+t.toFixed(1));
        else tracker.undo(r);
    }
    assert.equal(tracker.items.length, at.length, '拿掉的那一下不留在紀錄裡');
    return { at, open };
}
const up = from => [move(TOP[from](), crouch(), 0.7), move(crouch(), squat(), 0.8)];
// 另一種爬起來：先跪著、一腳踩到前面，再站起來（12/27）
const HALF = kneel({ front: 'LEFT', lean: 20 }), STEP = lunge({ step: 0.7, split: 0.6 });
const upKnee = from => [move(TOP[from](), kneel({}), 0.7), move(kneel({}), HALF, 0.6), move(HALF, STEP, 0.7), move(STEP, squat(), 0.4)];

test('趴著做的：換過去馬上給計次看（人趴好了計次自己會知道），看不到人也一樣', () => {
    for (const next of ['pushup', 'plank']) {
        const start = new StepStart('squat', next, 1000);
        assert.equal(start.open, true, next);
        assert.equal(start.update(null, 1010), true);
        assert.equal(start.counts({ bottom: 2 }), true);
    }
});

test('從地上爬起來換弓箭步：爬起來不算一下，站直就開始看，第一下就數到', () => {
    for (const prev of ['plank', 'pushup']) for (const yaw of [0, 30, 90]) {
        const { at, open } = play(prev, 'lunge', [stay(TOP[prev](), 0.4), ...up(prev), stay(squat(), 0.5), ...reps('lunge', 3)], { yaw });
        assert.equal(at.length, 3, prev + ' ' + yaw + '°：' + at);
        // 爬起來到 1.9 秒，還沒站直以前不看（平滑會晚一點點）；第一下 2.4 秒開始
        assert.ok(open > 1.2 && open < 2.7, prev + ' ' + yaw + '°：' + open);
    }
    // 跪著、一腳踩到前面再站起來，也不會算
    for (const yaw of [0, 30, 90]) {
        const { at } = play('pushup', 'lunge', [stay(pushup(), 0.4), ...upKnee('pushup'), stay(squat(), 0.5), ...reps('lunge', 3)], { yaw });
        assert.equal(at.length, 3, '單膝跪著起來 ' + yaw + '°：' + at);
    }
    // 不擋的話：單膝跪著爬起來那一下會被算進去（這個檔案要防的事）
    //   蹲著爬起來的 12/27 起計次自己就不算（手撐在地上，reps.js 的 grounded）
    const alone = way => {
        const tracker = new WorkoutTracker('lunge'), pipe = new PosePipeline(), script = [stay(plank(), 1.4), ...way('plank'), stay(squat(), 1)];
        const total = script.reduce((s, [sec]) => s + sec, 0);
        let begin = 0, k = 0;
        for (let i = 0; i < total * FPS; i++) {
            const t = i / FPS;
            while (k < script.length - 1 && t >= begin + script[k][0]) begin += script[k++][0];
            const seen = shoot(script[k][1]((t - begin) / script[k][0]), lyingAt(3), PHONES.椅子上).map(([x, y, z, visibility]) => ({ x, y, z, visibility }));
            tracker.update(pipe.process(seen, t * 1000, FRAME.w, FRAME.h), t * 1000);
        }
        return tracker.items.length;
    };
    assert.deepEqual([alone(upKnee), alone(up)], [1, 0]);
});

test('在地上休息很久才站起來：一樣不會多數', () => {
    const { at } = play('pushup', 'lunge', [stay(pushup(), 1), move(pushup(), crouch(), 1.5), stay(crouch(), 8), move(crouch(), squat(), 1.5), stay(squat(), 2), ...reps('lunge', 2)]);
    assert.equal(at.length, 2, String(at));
});

test('深蹲換弓箭步：還沒聽到、多做的那一下深蹲不算；馬上做弓箭步第一下就算', () => {
    for (const yaw of [0, 30, 90]) for (const phone of ['椅子上', '桌上']) {
        const extra = play('squat', 'lunge', [stay(squat(), 0.3), ...reps('squat', 1), stay(squat(), 0.4), ...reps('lunge', 3)], { yaw, phone });
        assert.equal(extra.at.length, 3, '多做一下 ' + yaw + '° ' + phone + '：' + extra.at);
        assert.ok(extra.at[0] > 4, '第一下是弓箭步：' + extra.at);
        const quick = play('squat', 'lunge', [stay(squat(), 0.3), ...reps('lunge', 3)], { yaw, phone });
        assert.equal(quick.at.length, 3, '馬上做 ' + yaw + '° ' + phone + '：' + quick.at);
    }
});

test('只檢查換過去的第一下：之後的不再看腳；剛換過去看不到人時照算', () => {
    const twice = play('squat', 'lunge', [stay(squat(), 0.3), ...reps('squat', 3)]);
    assert.equal(twice.at.length, 2, '第一下不算，之後照算（不會一直少）');
    const blind = play('squat', 'lunge', [stay(squat(), 0.6), ...reps('squat', 1)], { blind: t => t >= 0 && t < 0.3 });
    assert.equal(blind.at.length, 1, '不知道腳本來在哪裡，照算');
    // 兩腳從頭到尾沒動：深蹲換過來的不算，其他換法不看腳
    const seen = shoot(squat(), { x: 0, z: 3, yaw: 0 }, PHONES.椅子上).map(([x, y, z, visibility]) => ({ x, y, z, visibility }));
    for (const [prev, kept] of [['squat', false], ['plank', true], ['pushup', true]]) {
        const start = new StepStart(prev, 'lunge', 0), pipe = new PosePipeline();
        for (let i = 0; i < 60; i++) start.update(pipe.process(seen, i * 33, FRAME.w, FRAME.h), i * 33);
        assert.equal(start.counts({ bottom: 1.2 }), kept, prev);
        assert.equal(start.counts({ bottom: 1.2 }), true, prev + '：第二下不檢查');
    }
});

test('站直才算：蹲到底、趴著（側面、面對手機）、看不到人都不是；站直要持續一下', () => {
    const see = (pose, place, phone = '椅子上') => {
        const pipe = new PosePipeline();
        let p = null;
        for (let i = 0; i < 15; i++) p = pipe.process(shoot(pose, place, PHONES[phone]).map(([x, y, z, visibility]) => ({ x, y, z, visibility })), i * 33, FRAME.w, FRAME.h);
        return isUpright(p);
    };
    for (const phone of ['地上', '椅子上', '桌上']) for (const yaw of [0, 30, 90, 180]) {
        assert.equal(see(squat(), { x: 0, z: 3, yaw }, phone), true, '站直 ' + phone + yaw);
        assert.equal(see(pushup(), lyingAt(3, yaw), phone), false, '伏地挺身 ' + phone + yaw);
        assert.equal(see(plank(), lyingAt(3, yaw), phone), false, '棒式 ' + phone + yaw);
    }
    assert.equal(see(squat({ knee: 82 }), { x: 0, z: 3, yaw: 0 }), false);
    assert.equal(isUpright(null), false);
    const start = new StepStart('plank', 'lunge', 0), pipe = new PosePipeline();
    const seen = shoot(squat(), { x: 0, z: 3, yaw: 0 }, PHONES.椅子上).map(([x, y, z, visibility]) => ({ x, y, z, visibility }));
    const opened = [];
    for (let i = 0; i < 30; i++) if (start.update(pipe.process(seen, i * 33, FRAME.w, FRAME.h), i * 33)) opened.push(i * 33);
    assert.ok(opened[0] >= STAND_MS && opened[0] < STAND_MS + 300, String(opened[0]));
});
