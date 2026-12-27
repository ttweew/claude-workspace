// 手撐在桌子、椅子上的伏地挺身（12/27，js/analysis/incline.js）：練習卡「手撐桌子」照著做，要數得到
//   用電腦做的 3D 人（tests/person.mjs），真人的成績在 docs/rehab24.md
import test from 'node:test';
import assert from 'node:assert/strict';
import { INCLINE, leaning } from '../js/analysis/incline.js';
import { PressCounter } from '../js/analysis/press-count.js';
import { PUSHUP_CONFIG } from '../js/analysis/workouts.js';
import { WorkoutTracker } from '../js/analysis/tracker.js';
import { judgeRep, repScore } from '../js/analysis/ai-judge.js';
import { PosePipeline } from '../js/skeleton/pipeline.js';
import { P } from '../js/skeleton/landmarks.js';
import { parseRecording } from '../js/data/replay-core.js';
import { between, crouch, ease, film, FRAME, hump, lunge, PHONES, pushup, shoot, squat, walk } from './person.mjs';

const CHAIR = 0.45, TABLE = 0.72, COUNTER = 0.9;      // 椅子、桌子、流理臺離地幾公尺
const ASPECT = FRAME.w / FRAME.h;
const spot = yaw => ({ x: -Math.cos(yaw * Math.PI / 180) * 0.5, z: 2.5 + Math.sin(yaw * Math.PI / 180) * 0.5, yaw });
const points = (pose, yaw = 0, phone = PHONES.桌上) => shoot(pose, spot(yaw), phone).map(([x, y, z, visibility]) => ({ x, y, z, visibility }));

// 走到桌子前面站好 → 手撐上去 → n 下 → 站起來
function scene(desk, { yaw = 0, n = 6, sec = 2, sag = 0 } = {}) {
    const at = spot(yaw), top = pushup({ desk, sag }), still = pose => () => ({ pose, ...at });
    const move = (a, b) => [0.8, u => ({ pose: between(a, b, ease(u)), ...at })];
    const reps = Array.from({ length: n }, () => [[sec, u => ({ pose: pushup({ desk, sag, bend: hump(u) }), ...at })], [0.3, still(top)]]).flat();
    return [[1, still(squat())], move(squat(), top), [1, still(top)], ...reps, move(top, squat()), [1, still(squat())]];
}
function count(script, phone, { change = f => f, workout = 'pushup' } = {}) {
    const p = parseRecording(JSON.stringify(film(script, phone, { workout, seed: 5 }))), pipeline = new PosePipeline(), tracker = new WorkoutTracker(workout), prompts = [];
    for (const f of p.frames) {
        const { count: out } = tracker.update(pipeline.process(change(f.raw, f.t / 1000), f.t, FRAME.w, FRAME.h), f.t);
        prompts.push({ t: f.t / 1000, off: out.off, prompt: out.prompt });
    }
    return { items: tracker.items, prompts };
}

test('身體斜著、一直線、手比腳高：撐在桌子、椅子上；趴在地上、站著、蹲著、跨步、走路、彎下去都不是', () => {
    for (const [name, desk] of [['椅子', CHAIR], ['桌子', TABLE]]) for (const yaw of [0, 30]) for (const bend of [0, 0.5, 1]) {
        assert.equal(leaning(points(pushup({ desk, bend }), yaw), ASPECT), true, `${name} ${yaw}° 往下 ${bend}`);
    }
    // 塌腰、翹屁股也還是撐著：由 form.js 去說
    assert.equal(leaning(points(pushup({ desk: TABLE, sag: 0.13 })), ASPECT), true, '塌腰');
    const not = {
        '趴在地上的伏地挺身（撐直）': pushup(), '趴在地上的伏地挺身（最低）': pushup({ bend: 1 }), 站著: squat(), 彎下去: crouch(),
        ...Object.fromEntries([150, 120, 90, 60].map(knee => ['蹲到 ' + knee + '°', squat({ knee })])),
        ...Object.fromEntries([0, 0.5, 1].flatMap(u => ['LEFT', 'RIGHT'].map(front => [`跨步 ${front} ${u}`, lunge({ u, front })]))),
        ...Object.fromEntries([0, 1, 2, 3, 4, 5].map(i => ['走路 ' + i, walk(i)]))
    };
    for (const [name, pose] of Object.entries(not)) for (const [where, phone] of Object.entries(PHONES)) for (const yaw of [0, 30, 45, 60, 90]) {
        assert.equal(leaning(points(pose, yaw, phone), ASPECT), false, `${name}、手機在${where}、${yaw}°`);
    }
});

test('站著把一隻腳抬到旁邊：看踩著的那隻腳，不會當成斜著撐', () => {
    const lm = points(squat(), 90), lift = lm.map(q => ({ ...q }));
    for (const part of ['KNEE', 'ANKLE', 'HEEL', 'FOOT_INDEX']) if (lift[P['LEFT_' + part]]) {
        const hip = lift[P.LEFT_HIP], q = lift[P['LEFT_' + part]], dy = q.y - hip.y;      // 以屁股為軸往旁邊抬 45°
        lift[P['LEFT_' + part]] = { ...q, x: hip.x + dy * 0.7 / ASPECT, y: hip.y + dy * 0.7 };
    }
    assert.equal(leaning(lift, ASPECT), false);
});

test('資料不完整：看不清楚、空的、亂填的都當作沒有撐著', () => {
    const lm = points(pushup({ desk: TABLE }));
    const hide = (...parts) => lm.map((q, i) => (parts.some(k => i === P['LEFT_' + k] || i === P['RIGHT_' + k]) ? { ...q, visibility: 0.2 } : q));
    assert.equal(leaning(lm, ASPECT), true);
    for (const part of ['SHOULDER', 'WRIST', 'HIP', 'KNEE', 'ANKLE']) assert.equal(leaning(hide(part), ASPECT), false, part);
    for (const bad of [null, undefined, [], {}, 'x', lm.map(() => null), lm.map(q => ({ ...q, x: NaN }))]) assert.equal(leaning(bad, ASPECT), false);
});

test('手撐在桌子、椅子上，側面和斜 30°：四種放手機的地方，每一下都數到，側面的有深度', () => {
    for (const [name, desk] of [['椅子', CHAIR], ['桌子', TABLE]]) for (const [where, phone] of Object.entries(PHONES)) for (const yaw of [0, 30]) {
        const { items } = count(scene(desk, { yaw }), phone);
        assert.equal(items.length, 6, `${name}、手機在${where}、${yaw}°`);
        if (yaw === 0) assert.ok(items.every(q => !q.front && q.depth !== 'shallow' || q.min > 105), `${name}、手機在${where}：${items.map(q => q.depth)}`);
        assert.deepEqual(items.flatMap(q => q.errors), [], '身體是直的，不說塌腰、屁股太高');
    }
    // 流理臺（90 公分）：人比較直，側面還數得到
    for (const [where, phone] of Object.entries(PHONES)) assert.equal(count(scene(COUNTER), phone).items.length, 6, '流理臺、手機在' + where);
});

test('手撐在桌子、椅子上也看姿勢：直的不說錯、有 AI 分數；塌腰、翹屁股抓得到（以前身體斜 45° 以上都不看，還寫「沒有偵測到錯誤」）', () => {
    const wrong = [];
    for (const [name, desk] of [['椅子', CHAIR], ['桌子', TABLE]]) for (const [where, phone] of Object.entries(PHONES)) for (const [sag, want] of [[0, ''], [0.24, 'sag'], [-0.24, 'pike']]) {
        // 屁股翹很高時手肘只彎一點點，手機放高就只數次數、看不到手肘，也就不看姿勢：只考放得低的兩種
        if (want === 'pike' && phone.h > 0.6) continue;
        const { items } = count(scene(desk, { sag }), phone), score = q => { const j = judgeRep('pushup', q); return j && repScore('pushup', q, j.ai); };
        // 第一下常常還在撐上去的路上，不一定看得完整
        const said = items.slice(1).filter(q => String(q.errors) === want && (want ? score(q) !== null && score(q) < 60 : score(q) >= 60)).length;
        if (items.length !== 6 || said !== 5) wrong.push(`${name}、手機在${where}、屁股往下 ${sag * 100} 公分：${items.map(q => (q.errors.join('＋') || '沒說') + score(q)).join('、')}`);
    }
    assert.deepEqual(wrong, []);
});

test('撐好了就不再叫人趴下', () => {
    const { prompts } = count(scene(TABLE), PHONES.椅子上);
    const during = prompts.filter(q => q.t > 2.6 && q.t < 15);
    assert.ok(during.length > 300 && during.every(q => !q.off && !/趴下/.test(q.prompt || '')), JSON.stringify(during.find(q => q.off || /趴下/.test(q.prompt || ''))));
    assert.match(prompts.find(q => q.t > 0.8).prompt, /趴下/, '還站著時要說怎麼開始');
    const position = PUSHUP_CONFIG.position, pose = desk => ({ landmarks: points(pushup({ desk })), width: FRAME.w, height: FRAME.h, angles: {}, view: { view: 'side' } });
    assert.equal(position(pose(TABLE)), null);
});

test('往下的路上手肘跳成直的（真人慢慢撐桌子常有）：肩膀還沒回來，一下不會算成兩下', () => {
    // 一下 4 秒；往下 1.5 秒時，手肘有 4 格跳到肩膀和手腕的連線上
    const jump = (raw, t) => {
        const at = (t - 2.8) % 4.3;
        if (t < 2.8 || t > 2.8 + 6 * 4.3 || at < 1.5 || at > 1.62) return raw;
        const lm = raw.map(q => ({ ...q }));
        for (const side of ['LEFT_', 'RIGHT_']) {
            const s = lm[P[side + 'SHOULDER']], w = lm[P[side + 'WRIST']];
            lm[P[side + 'ELBOW']] = { ...lm[P[side + 'ELBOW']], x: (s.x + w.x) / 2, y: (s.y + w.y) / 2 };
        }
        return lm;
    };
    const { items } = count(scene(TABLE, { sec: 4 }), PHONES.椅子上, { change: jump });
    assert.equal(items.length, 6, items.map(q => `${q.start}–${q.end}`).join(' '));
});

test('肩膀還沒回來（leaningLow）：只有撐在桌子、椅子上才用，趴在地上的照原本的', () => {
    const run = desk => {
        const c = new PressCounter();
        let low = false;
        for (let i = 0; i < 90; i++) {
            c.update(points(pushup({ desk, bend: i < 45 ? 0 : Math.min(1, (i - 45) / 25) }), 0, PHONES.椅子上), i * 1000 / 30, ASPECT);
            low = low || c.leaningLow();
        }
        return low;
    };
    assert.equal(run(TABLE), true);
    assert.equal(run(0), false);
    assert.equal(new PressCounter().leaningLow(), false, '還沒開始');
});

test('門檻：寫在程式裡的數字（改了要用 REHAB24-6 重算，docs/rehab24.md）', () => {
    assert.deepEqual(INCLINE, { TILT: 15, UP: 0.15, HIP: 0.2, KNEE: 0.12 });
});
