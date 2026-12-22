// 動作錯誤判斷（js/analysis/form.js）：示範動畫的標準姿勢不誤報；改成常見的錯誤姿勢要抓得到
import test from 'node:test';
import assert from 'node:assert/strict';
import { P } from '../js/skeleton/landmarks.js';
import { PosePipeline } from '../js/skeleton/pipeline.js';
import { FormChecker, measure, unjudgedRules, FORM_RULES, bendDegrees, KNEEL, HEEL_MAX, HOLD_WAIT_MS } from '../js/analysis/form.js';
import { demoLandmarks } from './helpers.mjs';
import { WorkoutTracker } from '../js/analysis/tracker.js';
import { WORKOUTS } from '../js/analysis/workouts.js';

const W = 640, H = 480;
// 把幾個點移動（比例座標）
const move = (lm, ids, dx, dy) => lm.map((p, i) => (ids.includes(i) ? { ...p, x: p.x + dx, y: p.y + dy } : p));
const both = name => [P['LEFT_' + name], P['RIGHT_' + name]];

// 做一下（往下 → 停 → 往上），每一格可以改骨架；回傳出現過的錯誤和標紅的連線
function run(id, edit = lm => lm, { depth = 1 } = {}) {
    const pipeline = new PosePipeline();
    const checker = new FormChecker(id);
    let t = 0;
    const seen = new Set(), started = [], red = new Set();
    const step = d => {
        const pose = pipeline.process(edit(demoLandmarks(id, d), d), t += 33, W, H);
        const out = checker.update(pose, t);
        out.errors.forEach(e => seen.add(e.id));
        out.started.forEach(e => started.push(e.id));
        out.red.forEach(([a, b]) => red.add(a + '-' + b));
    };
    for (let i = 0; i < 20; i++) step(0);
    for (let i = 0; i <= 30; i++) step(depth * i / 30);
    for (let i = 0; i < 20; i++) step(depth);
    for (let i = 30; i >= 0; i--) step(depth * i / 30);
    for (let i = 0; i < 30; i++) step(0);
    return { seen: [...seen].sort(), started, red };
}

test('標準姿勢（示範動畫）：四個動作都不誤報', () => {
    for (const id of ['squat', 'pushup', 'plank', 'lunge']) assert.deepEqual(run(id).seen, [], id);
});

test('深蹲：上身前傾 60° 抓得到、標紅軀幹；站直時不看；只唸一次', () => {
    // 蹲下去時肩膀往前倒：越蹲越前傾（最低點約 65°）
    const lean = (lm, d) => {
        const hip = lm[P.LEFT_HIP];
        return lm.map((p, i) => {
            if (![...both('SHOULDER'), P.NOSE, ...both('EAR'), ...both('EYE'), ...both('ELBOW'), ...both('WRIST')].includes(i)) return p;
            const dx = (p.x - hip.x) * W, dy = (p.y - hip.y) * H;
            const a = d * 40 * Math.PI / 180;   // 再往前倒 40°（示範動畫本身最低點 30°）
            return { ...p, x: hip.x + (dx * Math.cos(a) - dy * Math.sin(a)) / W, y: hip.y + (dx * Math.sin(a) + dy * Math.cos(a)) / H };
        });
    };
    const r = run('squat', lean);
    assert.deepEqual(r.seen, ['lean']);
    assert.deepEqual(r.started, ['lean'], '出現一次就唸一次');
    assert.ok(r.red.has(P.LEFT_SHOULDER + '-' + P.LEFT_HIP), '軀幹標紅');
});

test('深蹲：腳跟比站直時往上移超過 14%（小腿長）算腳跟離地；腳跟沒動、移一點點、腳尖動都不算（10/24 改量法）', () => {
    // 示範動畫的小腿長（站直時，像素）：往上移多少用小腿長的幾分之幾表示
    const lm0 = demoLandmarks('squat', 0);
    const shank = Math.hypot((lm0[P.LEFT_KNEE].x - lm0[P.LEFT_ANKLE].x) * W, (lm0[P.LEFT_KNEE].y - lm0[P.LEFT_ANKLE].y) * H);
    const up = frac => -frac * shank / H;   // 往上移小腿長的 frac 倍（畫面座標往上是負的）
    assert.deepEqual(run('squat').seen, [], '腳跟一直貼地');
    assert.deepEqual(run('squat', (lm, d) => move(lm, both('HEEL'), 0, up(0.25) * d)).seen, ['heel'], '往上移 25%');
    assert.deepEqual(run('squat', (lm, d) => move(lm, both('HEEL'), 0, up(0.10) * d)).seen, [], '往上移 10%：不算');
    // 往上移超過小腿長的 60%（12/14）：人不可能這樣墊腳，是點跳掉或追到別人，不判斷；剛好在下面的照樣抓
    assert.deepEqual(run('squat', (lm, d) => move(lm, both('HEEL'), 0, up(0.9) * Math.min(1, 2 * d))).seen, [], '往上移 90%：不算');
    // ALEX-GYM-1 教練評「腳掌沒貼地」的，網站量到的有到 54～58%：這些要照樣抓
    assert.deepEqual(run('squat', (lm, d) => move(lm, both('HEEL'), 0, up(0.55) * d)).seen, ['heel'], '往上移 55%：照樣抓');
    assert.ok(HEEL_MAX > 0.55);
    // 持續超過 60%：這一下剩下的時間都不判斷（12/23）。人在畫面上往後移，站直時記的位置不能用了；下一下重新量，照樣抓得到
    const two = (first, second) => {
        const pipeline = new PosePipeline(), checker = new FormChecker('squat'), out = [];
        let t = 0;
        for (const lift of [first, second]) {
            const seen = new Set(), step = (d, k) => checker.update(pipeline.process(move(demoLandmarks('squat', d), both('HEEL'), 0, up(lift(k, d))), t += 33, W, H), t).errors.forEach(e => seen.add(e.id));
            for (let i = 0; i < 40; i++) step(0, 0);
            for (let i = 0; i <= 60; i++) step(Math.sin(Math.PI * i / 60), i / 60);
            out.push([...seen].join());
        }
        return out;
    };
    assert.deepEqual(two((k, d) => (k < 0.2 ? 0.9 : 0.3) * Math.min(1, 6 * d), (k, d) => 0.3 * d), ['', 'heel']);
    // 只跳一格是點跳掉：那一格不看，其他照樣判斷
    assert.equal(two((k, d) => (Math.abs(k - 0.3) < 0.01 ? 0.9 : 0.3 * d), () => 0)[0], 'heel');
    // 以前的量法（腳跟比腳尖高）：腳尖往下移，看起來就像腳跟比較高；現在不看腳尖
    assert.deepEqual(run('squat', (lm, d) => move(lm, both('FOOT_INDEX'), 0, -up(0.4) * d)).seen, [], '腳尖往下移不算');
});

test('紅字什麼時候可以跳出來由外面決定（12/23）：沒有在做的時候不跳新的，但照樣記著錯多久；已經跳出來的等改好才收', () => {
    const pipeline = new PosePipeline(), checker = new FormChecker('pushup'), sag = lm => move(lm, both('HIP'), 0, 0.05);
    let t = 0;
    const step = (wait, edit = sag) => checker.update(pipeline.process(edit(demoLandmarks('pushup', 0)), t += 33, W, H), t, wait), ids = list => list.map(e => e.id);
    let out = null;
    for (let i = 0; i < 40; i++) {
        out = step(Infinity);
        assert.deepEqual([ids(out.errors), out.red], [[], []], '準備的時候不跳');
    }
    assert.deepEqual(ids(out.bad), ['sag'], '錯多久照樣記著');
    assert.ok(out.values.sag > 16);
    out = step(0);
    assert.deepEqual([ids(out.started), ids(out.errors)], [['sag'], ['sag']], '開始做：馬上跳出來，不用再等 0.4 秒');
    assert.ok(out.red.length > 0);
    assert.deepEqual(ids(step(Infinity).errors), ['sag'], '還沒改好：不會因為回到上面就收起來');
    for (let i = 0; i < 40; i++) out = step(Infinity, lm => lm);
    assert.deepEqual([ids(out.errors), ids(out.bad)], [[], []], '改好就收');
    // 等固定的時間（棒式沒有在計時的時候等 HOLD_WAIT_MS）
    const from = t;
    while (!step(HOLD_WAIT_MS).started.length) assert.ok(t - from < HOLD_WAIT_MS + 300, '等太久');
    assert.ok(t - from >= HOLD_WAIT_MS);
});

test('腳跟的基準：每一下用開始前站直的那 1 秒；人換了位置（整個人往上、往下）下一下重新量；一開始就蹲著不判斷', () => {
    const lm0 = demoLandmarks('squat', 0);
    const shank = Math.hypot((lm0[P.LEFT_KNEE].x - lm0[P.LEFT_ANKLE].x) * W, (lm0[P.LEFT_KNEE].y - lm0[P.LEFT_ANKLE].y) * H);
    const all = lm0.map((_, i) => i);
    const pipeline = new PosePipeline(), checker = new FormChecker('squat');
    let t = 0;
    const seen = new Set();
    const step = (d, dy = 0) => {
        const out = checker.update(pipeline.process(move(demoLandmarks('squat', d), all, 0, dy), t += 33, W, H), t);
        out.errors.forEach(e => seen.add(e.id));
        return out;
    };
    let at = 0;
    // 站直時慢慢移到 dy（1 秒，一下子跳太多會被當成鬼骨架），再站 1 秒以上，蹲一下
    const rep = dy => {
        for (let i = 1; i <= 30; i++) step(0, at + (dy - at) * i / 30);
        at = dy;
        for (let i = 0; i < 40; i++) step(0, dy);
        for (let i = 0; i <= 30; i++) step(i / 30, dy);
        for (let i = 0; i < 20; i++) step(1, dy);
        for (let i = 30; i >= 0; i--) step(i / 30, dy);
    };
    rep(0);
    // 整個人往上移小腿長的 40%（手機被碰到、人往後站）：站直 1 秒以上再蹲，基準跟著換，不算腳跟離地
    rep(-0.4 * shank / H);
    rep(0.3 * shank / H);
    assert.deepEqual([...seen], [], '換位置不算');
    // 站起來膝蓋最多約 155° 的人（12/22 起 150° 就算站直）：也有基準，故意墊腳抓得到（以前要 160°，這種人整組都不判斷）
    const lowPipe = new PosePipeline(), low = new FormChecker('squat');
    const lowSeen = new Set();
    let u = 0;
    for (const d of [...Array(40).fill(0.16), ...Array.from({ length: 31 }, (_, i) => 0.16 + 0.84 * i / 30), ...Array(20).fill(1)]) {
        const lm = move(demoLandmarks('squat', d), both('HEEL'), 0, -0.25 * shank / H * (d - 0.16) / 0.84);
        low.update(lowPipe.process(lm, u += 33, W, H), u).errors.forEach(e => lowSeen.add(e.id));
    }
    assert.deepEqual([...lowSeen], ['heel'], '站直只到 155°，墊腳照樣抓');
    // 一開始就蹲著（前面沒有站直）：沒有基準，不判斷
    const fresh = new FormChecker('squat');
    const out = fresh.update(new PosePipeline().process(demoLandmarks('squat', 1), 33, W, H), 33);
    assert.equal(out.m.heel, null);
});

test('伏地挺身、棒式：腰塌下去、屁股太高都抓得到；站著時不看', () => {
    for (const id of ['pushup', 'plank']) {
        assert.deepEqual(run(id, lm => move(lm, both('HIP'), 0, 0.05)).seen, ['sag'], id + ' 塌腰');
        assert.deepEqual(run(id, lm => move(lm, both('HIP'), 0, -0.07)).seen, ['pike'], id + ' 屁股翹');
    }
    // 站著（轉 90°）髖部往前推：不是趴著，不判斷
    const up = lm => move(lm, both('HIP'), 0, 0.05).map(p => ({ ...p, x: 0.5 + (p.y - 0.5) * 0.75, y: 0.5 - (p.x - 0.5) * 1.333 }));
    assert.deepEqual(run('plank', up).seen, []);
});

test('弓箭步：前膝超過腳尖、上身前傾抓得到；前腳是面向那邊的腳', () => {
    // 最低點時前腳膝蓋往前推 0.06（超過腳尖）
    const knee = (lm, d) => move(lm, [P.LEFT_KNEE], 0.07 * d, 0);
    const r = run('lunge', knee);
    assert.deepEqual(r.seen, ['knee']);
    assert.ok(r.red.has(P.LEFT_KNEE + '-' + P.LEFT_ANKLE), '前腳小腿標紅');
    const m = measure(new PosePipeline().process(demoLandmarks('lunge', 1), 33, W, H));
    assert.equal(m.front, null, '第一格還看不出面向');
    const leanForward = (lm, d) => move(lm, [...both('SHOULDER'), P.NOSE, ...both('EAR'), ...both('EYE'), ...both('ELBOW'), ...both('WRIST')], 0.09 * d, 0.02 * d);
    assert.deepEqual(run('lunge', leanForward).seen, ['lean']);
});

test('一閃而過（0.2 秒）的錯誤不顯示', () => {
    const pipeline = new PosePipeline();
    const checker = new FormChecker('pushup');
    let t = 0, shown = false;
    for (let i = 0; i < 60; i++) {
        const lm = demoLandmarks('pushup', 0.5);
        const bad = i >= 30 && i < 36 ? move(lm, both('HIP'), 0, 0.05) : lm;
        if (checker.update(pipeline.process(bad, t += 33, W, H), t).errors.length) shown = true;
    }
    assert.equal(shown, false);
});

test('沒有腳跟、腳尖的模型（11/21 YOLO）：腳跟離地、前膝超過腳尖判斷不了，列出來；其他錯誤照樣抓', () => {
    assert.deepEqual(unjudgedRules('squat', false), ['腳跟離地']);
    assert.deepEqual(unjudgedRules('lunge', false), ['膝超過腳尖']);
    assert.deepEqual(unjudgedRules('pushup', false), []);
    assert.deepEqual(unjudgedRules('plank', false), []);
    assert.deepEqual(unjudgedRules('free', false), []);
    for (const id of Object.keys(FORM_RULES)) assert.deepEqual(unjudgedRules(id, true), [], id + '：有腳的模型全部判斷');
    for (const bad of ['constructor', '__proto__', '', null]) assert.deepEqual(unjudgedRules(bad, false), [], String(bad));
    // YOLO 換成 33 點時，腳跟、腳尖放在腳踝、看不到（js/ai/keypoints.js）：故意墊腳也不會報（不會亂報），前傾照樣抓
    const noFeet = lm => lm.map((p, i) => ([...both('HEEL'), ...both('FOOT_INDEX')].includes(i) ? { ...lm[i === P.LEFT_HEEL || i === P.LEFT_FOOT_INDEX ? P.LEFT_ANKLE : P.RIGHT_ANKLE], visibility: 0 } : p));
    const lm0 = demoLandmarks('squat', 0);
    const shank = Math.hypot((lm0[P.LEFT_KNEE].x - lm0[P.LEFT_ANKLE].x) * W, (lm0[P.LEFT_KNEE].y - lm0[P.LEFT_ANKLE].y) * H);
    const heelUp = (lm, d) => move(lm, both('HEEL'), 0, -0.25 * shank / H * d);
    assert.deepEqual(run('squat', heelUp).seen, ['heel'], 'MediaPipe：抓得到');
    assert.deepEqual(run('squat', (lm, d) => noFeet(heelUp(lm, d))).seen, [], 'YOLO：不判斷');
    const knee = (lm, d) => move(lm, [P.LEFT_KNEE], 0.07 * d, 0);
    assert.deepEqual(run('lunge', (lm, d) => noFeet(knee(lm, d))).seen, [], 'YOLO：前膝超過腳尖不判斷');
    const leanForward = (lm, d) => move(lm, [...both('SHOULDER'), P.NOSE, ...both('EAR'), ...both('EYE'), ...both('ELBOW'), ...both('WRIST')], 0.09 * d, 0.02 * d);
    assert.deepEqual(run('lunge', (lm, d) => noFeet(leanForward(lm, d))).seen, ['lean'], 'YOLO：上身前傾照樣抓');
});

// 跪姿（12/14，MM-Fit w19）：膝蓋著地、小腿翹起來（膝蓋約 90°）；肩、髖、膝一直線
const kneel = lm => {
    let out = lm;
    for (const s of ['LEFT', 'RIGHT']) {
        const knee = lm[P[s + '_KNEE']];
        // 腳踝、腳跟、腳尖移到膝蓋正上方（小腿往上翹）
        for (const [name, up] of [['ANKLE', 0.15], ['HEEL', 0.16], ['FOOT_INDEX', 0.17]]) {
            const i = P[s + '_' + name];
            out = out.map((p, k) => (k === i ? { ...p, x: knee.x, y: knee.y - up } : p));
        }
    }
    return out;
};

// 同一個姿勢餵 30 格（畫骨架的擋鬼點要連續看到幾格才算看得到）再量
const steadyPose = lm => {
    const pipeline = new PosePipeline();
    let pose = null;
    for (let i = 1; i <= 30; i++) pose = pipeline.process(lm, i * 33, W, H);
    return pose;
};
const steady = lm => measure(steadyPose(lm));

// 一連串的姿勢餵給 FormChecker（每格 ms 毫秒），回傳每一格量到的數字和顯示中的錯誤
function check(id, poses, ms = 33) {
    const pipeline = new PosePipeline(), checker = new FormChecker(id);
    return poses.map((lm, i) => {
        const out = checker.update(pipeline.process(lm, (i + 1) * ms, W, H), (i + 1) * ms);
        return { m: out.m, errors: out.errors.map(e => e.id) };
    });
}
const times = (n, lm) => Array(n).fill(lm);
const shown = frames => [...new Set(frames.flatMap(f => f.errors))].sort();

test('跪姿（每一格）：趴著、看得到的膝蓋都彎到 120° 以下；肩到腳踝、肩到膝蓋兩條直線都量', () => {
    const m = steady(kneel(demoLandmarks('pushup', 0)));
    assert.deepEqual([m.lying, m.kneelNow, m.kneel], [true, true, false], '跪不跪由 FormChecker 看前面的格子決定');
    assert.ok(Math.abs(m.sagKnee) < 0.01, '肩、髖、膝一直線：' + m.sagKnee);
    assert.ok(bendDegrees(m.sag) > 40, '看肩到腳踝會說塌腰（以前 MM-Fit 的誤報）：' + bendDegrees(m.sag));
    assert.equal(steady(demoLandmarks('pushup', 0)).kneelNow, false, '標準的腳伸直');
    // YOLO 趴著時常把一個膝蓋的點放到地板上（MM-Fit 看截圖確認過）：另一腳伸直就不算跪
    const oneDown = steadyPose(move(demoLandmarks('pushup', 0), [P.LEFT_KNEE], 0, 0.12));
    assert.ok(oneDown.angles.LEFT_KNEE < KNEEL.below && oneDown.angles.RIGHT_KNEE > 170);
    assert.equal(measure(oneDown).kneelNow, false);
    // 站著的動作膝蓋彎著不是跪姿（深蹲蹲下去）
    const squat = steady(demoLandmarks('squat', 1));
    assert.ok(squat.knee < KNEEL.below && !squat.lying);
    assert.deepEqual([squat.kneelNow, squat.sagKnee, squat.kneel], [null, null, false]);
});

test('跪姿要持續（最近 1.5 秒 8 成的格子膝蓋彎著）才看肩到膝蓋；剛跪下去不判斷；腳一伸直馬上看回腳踝', () => {
    const k = kneel(demoLandmarks('pushup', 0)), full = demoLandmarks('pushup', 0);
    const f = check('pushup', [...times(60, k), ...times(40, full)]);
    const kneeling = f.slice(0, 60).filter(x => x.m && x.m.kneelNow);
    assert.ok(kneeling.length >= 20, '看得到膝蓋的格子：' + kneeling.length);
    assert.deepEqual(kneeling.slice(0, KNEEL.minFrames - 1).map(x => [x.m.kneel, x.m.sag]), times(KNEEL.minFrames - 1, [null, null]), '前 4 格還不確定');
    assert.ok(kneeling.slice(KNEEL.minFrames - 1).every(x => x.m.kneel === true && x.m.sag === x.m.sagKnee));
    const straight = f.slice(60).filter(x => x.m && x.m.kneelNow === false);
    assert.ok(straight.length >= 20 && straight.every(x => x.m.kneel === false), '膝蓋伸直的第一格就不是跪姿');
    assert.ok(Math.abs(straight[straight.length - 1].m.sag) < 0.01, '標準的看肩到腳踝');
    assert.deepEqual(shown(f), [], '跪著、伸直都不誤報');
    // 先做標準的再改跪著做：只看最近 1.5 秒，不會被前面的格子拖住（加上骨架平滑，2 秒內換成跪姿）
    const g = check('pushup', [...times(90, full), ...times(90, k)]);
    const first = g.findIndex((x, i) => i >= 90 && x.m && x.m.kneel === true);
    assert.ok(first > 90 && first < 90 + 60, '跪下去第 ' + (first - 90) + ' 格才認出來');
    for (const id of ['pushup', 'plank']) assert.deepEqual(run(id, kneel).seen, [], id + '：跪姿不誤報塌腰');
    // 跪姿時腰真的塌下去（髖往下 0.06）照樣抓得到
    assert.ok(run('pushup', lm => move(kneel(lm), both('HIP'), 0, 0.06)).seen.includes('sag'), '跪姿塌腰');
});

test('膝蓋一下彎一下直（YOLO 把膝蓋放到地板上又拿回來）：彎著的格子不確定、不判斷，不會變成跪姿', () => {
    const k = kneel(demoLandmarks('pushup', 0)), full = demoLandmarks('pushup', 0);
    const poses = times(30, full);
    for (let i = 0; i < 12; i++) poses.push(...times(8, i % 2 ? full : k));
    const f = check('pushup', poses);
    assert.ok(f.every(x => !x.m || x.m.kneel !== true), '不會變成跪姿');
    assert.ok(f.some(x => x.m && x.m.kneelNow && x.m.kneel === null && x.m.sag === null), '彎著的格子不判斷');
    assert.deepEqual(shown(f), []);
});

test('跪姿屁股太高（彎 30°）抓得到；彎超過 50°（手、膝著地準備、起身）不判斷', () => {
    const base = kneel(demoLandmarks('pushup', 0));
    const len = Math.hypot((base[P.LEFT_SHOULDER].x - base[P.LEFT_KNEE].x) * W, (base[P.LEFT_SHOULDER].y - base[P.LEFT_KNEE].y) * H);
    // 髖往上移，讓肩、髖、膝彎 deg 度（hipSag 的 2·atan(2·偏離)，反過來算）
    const hipUp = deg => move(base, both('HIP'), 0, -Math.tan(deg / 2 * Math.PI / 180) / 2 * len / H);
    const f30 = check('pushup', times(60, hipUp(30)));
    const m30 = f30[59].m;
    assert.equal(m30.kneel, true);
    assert.ok(Math.abs(bendDegrees(-m30.sag) - 30) < 3, '彎 ' + bendDegrees(-m30.sag));
    assert.deepEqual(shown(f30), ['pike']);
    const f60 = check('pushup', times(60, hipUp(60)));
    const m60 = f60[59].m;
    assert.deepEqual([m60.lying, m60.kneel, m60.sag], [true, true, null]);
    assert.ok(Math.abs(bendDegrees(m60.sagKnee)) > KNEEL.maxBend);
    assert.deepEqual(shown(f60), []);
});

test('慢的手機（每秒 5 格）也認得出跪姿', () => {
    const f = check('pushup', times(45, kneel(demoLandmarks('pushup', 0))), 200);
    assert.equal(f[44].m.kneel, true);
    assert.deepEqual(shown(f), []);
});

test('跪姿：計次的每一下記上 kneel（一半以上的格子跪著），提示寫「（跪姿）」；標準的沒有', () => {
    const pushups = edit => {
        const pipeline = new PosePipeline(), tracker = new WorkoutTracker('pushup');
        let t = 0;
        const step = d => tracker.update(pipeline.process(edit(demoLandmarks('pushup', d)), t += 33, W, H), t);
        for (let i = 0; i < 30; i++) step(0);
        for (let k = 0; k < 2; k++) {
            for (let i = 0; i <= 30; i++) step(i / 30);
            for (let i = 30; i >= 0; i--) step(i / 30);
            for (let i = 0; i < 20; i++) step(0);
        }
        return tracker.items;
    };
    const kneeling = pushups(kneel);
    assert.equal(kneeling.length, 2);
    assert.ok(kneeling.every(r => r.kneel === true && !r.errors.includes('sag')), JSON.stringify(kneeling.map(r => [r.kneel, r.errors])));
    assert.match(WORKOUTS.pushup.toast(kneeling[0]), /（跪姿）$/);
    const full = pushups(lm => lm);
    assert.equal(full.length, 2);
    assert.ok(full.every(r => r.kneel === undefined));
    assert.ok(!WORKOUTS.pushup.toast(full[0]).includes('跪姿'));
    assert.equal(WORKOUTS.plank.toast({ n: 1, seconds: 30.4, kneel: true }), '第 1 次 · 撐了 0:30（跪姿）');
});
