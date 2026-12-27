// AI 全自動（11/9）：不用選動作，AI 認出你在做什麼就自動換過去開始計次（js/analysis/auto-mode.js）
// 用合成受測者的組（tests/synthetic-sets.mjs）、示範動畫的火柴人照 main.js 的做法跑一次：每一格 pipeline → AI 自動辨識動作 → 要不要換 →
// 換過去時原本的動作拿掉新的動作會重算的那幾下，把最近幾秒的骨架交給新的動作重算
import test from 'node:test';
import assert from 'node:assert/strict';
import { AutoSwitch, AUTO_HOLD_MS, SWITCH_HOLD_MS, BACKFILL_MS, dropRecounted, StuckMeter, STUCK_MS, stuckHint } from '../js/analysis/auto-mode.js';
import { ActivityMeter, ActivityDisplay } from '../js/analysis/activity.js';
import { WorkoutTracker } from '../js/analysis/tracker.js';
import { PosePipeline } from '../js/skeleton/pipeline.js';
import { parseRecording } from '../js/data/replay-core.js';
import { syntheticSet } from './synthetic-sets.mjs';
import { demoLandmarks } from './helpers.mjs';
import * as person from './person.mjs';

const { film, ease, hump, FRAME, PHONES } = person;

// 幾組接在一起（時間接著上一組）
function framesOf(sets) {
    const out = [];
    let offset = 0;
    for (const set of sets) {
        const parsed = parseRecording(set.text);
        const t0 = parsed.frames[0].t;
        for (const f of parsed.frames) out.push({ t: offset + f.t - t0, raw: f.raw });
        offset = out[out.length - 1].t + 33;
    }
    return out;
}
// 示範動畫的火柴人（和 tests/browser/harness.mjs 的 script、rep 一樣排）：每秒 30 格；
// parts 每一段 [動作, 幾下]（一下：下去 1 秒、底部停 10 格、起來 1 秒、站 20 格）或 [動作, 0, 站幾格]
function demoFrames(parts) {
    const out = [];
    const add = (id, depth) => out.push({ t: Math.round(out.length * 1000 / 30), raw: demoLandmarks(id, depth) });
    for (const [id, reps, stand = 0] of parts) {
        for (let r = 0; r < reps; r++) {
            for (let i = 0; i <= 30; i++) add(id, i / 30);
            for (let i = 0; i < 10; i++) add(id, 1);
            for (let i = 0; i <= 30; i++) add(id, 1 - i / 30);
            for (let i = 0; i < 20; i++) add(id, 0);
        }
        for (let i = 0; i < stand; i++) add(id, 0);
    }
    return out;
}
// 和 main.js 一樣：每一格先給現在的動作算，再看要不要換；換的時候原本的動作拿掉新的動作會重算的那幾下（dropRecounted）、
// 棒式撐到現在的算一次（finishSession），新的動作重算最近幾秒；canSwitch(t)：這一格可不可以換（錄製中不行）
// frames：framesOf（合成受測者）或 demoFrames（示範動畫）
function run(frames, { canSwitch = () => true } = {}) {
    const pipeline = new PosePipeline(), meter = new ActivityMeter(), display = new ActivityDisplay(), auto = new AutoSwitch();
    let current = 'free', tracker = new WorkoutTracker('free');
    const switches = [], counts = [];
    const finish = () => {
        if (tracker.workout.kind === 'hold' && tracker.counter.current) tracker.interrupt();
        counts.push([current, tracker.items.length]);
    };
    for (const f of frames) {
        const p = pipeline.process(f.raw, f.t, 640, 480);
        tracker.update(p, f.t);
        const guess = meter.update(p, f.t);
        const shown = display.update(guess);
        const change = auto.update(p, f.t, shown, current, canSwitch(f.t));
        if (!change) continue;
        const dropped = dropRecounted(tracker, change);
        finish();
        current = change.workout;
        tracker = new WorkoutTracker(current);
        meter.reset();
        display.reset();
        auto.reset();
        for (const g of change.frames) tracker.update(g.processed, g.now);
        switches.push({ at: f.t, to: change.workout, from: change.from, backfilled: tracker.items.length, dropped });
    }
    finish();
    return { switches, counts: counts.filter(([id]) => id !== 'free') };
}
// 一開始就選對動作，全部的格子都給它算：每一下
function full(set, id) {
    const parsed = parseRecording(set.text);
    const pipeline = new PosePipeline(), tracker = new WorkoutTracker(id);
    for (const f of parsed.frames) tracker.update(pipeline.process(f.raw, f.t, 640, 480), f.t);
    return tracker.items;
}

test('自由模式開始（合成受測者 K、I、J）：認出深蹲、伏地挺身、弓箭步就換過去，每一下都數到（和一開始就選對的一樣多）', () => {
    for (const [subject, id] of [['K', 'squat'], ['K', 'pushup'], ['K', 'lunge'], ['I', 'squat'], ['J', 'lunge']]) {
        const set = syntheticSet(subject, id, 'good', 1);
        const r = run(framesOf([set]));
        assert.equal(r.switches[0].to, id, subject + ' ' + id);
        // 4～6 秒認出來；那時已經做完的（0 或 1 下）是重算出來的，正在做的那一下接著數（12/27 起快的 4.6 秒就認出來，第 1 下還沒做完）
        const items = full(set, id), at = r.switches[0].at;
        assert.ok(at < 7000, subject + ' ' + id + ' ' + at);
        assert.equal(r.switches[0].backfilled, items.filter(it => it.end * 1000 <= at).length, subject + ' ' + id);
        assert.deepEqual(r.counts, [[id, items.length]], subject + ' ' + id);
        assert.equal(items.length, 10);
    }
});

test('換動作：深蹲 10 下 → 伏地挺身 10 下，兩個都數到；重算不會把深蹲算進伏地挺身', () => {
    const r = run(framesOf([syntheticSet('K', 'squat', 'good', 1), syntheticSet('K', 'pushup', 'good', 1)]));
    assert.deepEqual(r.switches.map(s => s.to), ['squat', 'pushup']);
    assert.deepEqual(r.counts, [['squat', 10], ['pushup', 10]]);
    // 重算從 AI 認出伏地挺身之前 3.5 秒開始，深蹲那組（37 秒）已經做完：深蹲一下都沒拿掉
    assert.ok(r.switches[1].from > 36000, String(r.switches[1].from));
    assert.equal(r.switches[1].dropped, 0);
});

test('換動作的那幾秒同一下不能兩個動作都算（11/8 保養）：示範動畫深蹲、弓箭步互換，中間停 0～2 秒', () => {
    // AI 還沒認出換了動作的那幾秒，原本的動作照樣在數（都是彎膝蓋），新的動作又重算：以前前一個動作多 2 下（深蹲 6 下算成 8 下）
    // 弓箭步換深蹲時，深蹲的第 1 下常漏算（改之前就這樣）：AI 要看滿 3 秒深蹲才認得出來，重算的第一格在第 1 下開始之後一點點
    for (const [a, b, least] of [['squat', 'lunge', 6], ['lunge', 'squat', 5]]) for (const pause of [0, 30, 60]) {
        const what = a + ' → ' + b + '，停 ' + pause + ' 格';
        const r = run(demoFrames([[a, 0, 120], [a, 6, pause], [b, 6, 60]]));
        assert.deepEqual(r.counts.map(c => c[0]), [a, b], what);
        assert.equal(r.counts[0][1], 6, what);
        assert.ok(r.counts[1][1] >= least && r.counts[1][1] <= 6, what + '：' + r.counts[1][1]);
        // 12/23 起 AI 認得比較快：弓箭步換深蹲時，原本的動作有時只來得及多數 1 下
        assert.ok(r.switches[1].dropped === 1 || r.switches[1].dropped === 2, what + '：拿掉 ' + r.switches[1].dropped);
    }
});

test('dropRecounted：新的動作重算時數到東西，才拿掉原本的動作在重算的第一格之後才開始的那幾下；AI 認錯（新的動作數不到）、棒式、沒有格子都不拿', () => {
    // 深蹲 3 下接弓箭步 2 下，全部給深蹲算：弓箭步也被數成深蹲（5 下）
    const pipeline = new PosePipeline();
    const frames = demoFrames([['squat', 0, 60], ['squat', 3], ['lunge', 2, 30]]).map(f => ({ processed: pipeline.process(f.raw, f.t, 640, 480), now: f.t }));
    const lungeAt = (60 + 3 * 92) * 1000 / 30;   // 弓箭步的第一格（站 60 格、深蹲每下 92 格）
    const tail = frames.filter(f => f.now >= lungeAt - 200);
    const squatOf = () => {
        const t = new WorkoutTracker('squat');
        for (const f of frames) t.update(f.processed, f.now);
        return t;
    };
    const a = squatOf();
    assert.equal(a.items.length, 5);
    assert.equal(dropRecounted(a, { workout: 'lunge', frames: tail }), 2);
    assert.equal(a.items.length, 3);
    // AI 認錯成伏地挺身：伏地挺身數不到（站著），深蹲數到的都留著
    const b = squatOf();
    assert.equal(dropRecounted(b, { workout: 'pushup', frames: tail }), 0);
    assert.equal(b.items.length, 5);
    // 換成棒式、沒有格子：不拿
    assert.equal(dropRecounted(squatOf(), { workout: 'plank', frames: tail }), 0);
    assert.equal(dropRecounted(squatOf(), { workout: 'lunge', frames: [] }), 0);
    // 原本是棒式（一次是撐著的一段時間）：不拿
    const plank = new WorkoutTracker('plank');
    plank.counter.holds.push({ n: 1, start: 5, end: 9, seconds: 4 });
    assert.equal(dropRecounted(plank, { workout: 'lunge', frames: tail }), 0);
    assert.equal(plank.items.length, 1);
});

test('錄製中不換：可以換之後才換過去，之前做的照樣重算（最多 8 秒）', () => {
    const set = syntheticSet('K', 'squat', 'good', 1);
    const free = run(framesOf([set]));
    const locked = run(framesOf([set]), { canSwitch: t => t >= 9000 });
    assert.ok(locked.switches[0].at >= 9000 && locked.switches[0].at < 9100, String(locked.switches[0].at));
    assert.equal(locked.switches[0].to, 'squat');
    // 晚換了約 3.4 秒，重算的骨架還是從深蹲開始前（最多往回 8 秒）
    assert.ok(locked.switches[0].backfilled >= free.switches[0].backfilled);
    assert.deepEqual(locked.counts, free.counts);
});

// 模擬的人（tests/person.mjs）側面做一段動作，每秒 30 格，過一次 pipeline：[{ t, p }]；script：[幾秒, u => 姿勢]
function moves(script, at = { x: 0, z: 2.6, yaw: 180 }) {
    const rec = parseRecording(JSON.stringify(film(script.map(([sec, pose]) => [sec, u => ({ pose: pose(u), ...at })]), PHONES.椅子上, { workout: 'free' })));
    const pipeline = new PosePipeline();
    return rec.frames.map(f => ({ t: f.t, p: pipeline.process(f.raw, f.t, FRAME.w, FRAME.h) }));
}
const still = (pose, sec) => [sec, () => pose], STAND = person.squat({ knee: 176, hands: '垂著' });
const squats = (n, sec = 2) => Array.from({ length: n }, () => [sec, u => person.squat({ knee: 176 - 116 * hump(u) })]);
const LOW = person.lunge({ u: 0.8, step: 1 });
// 直接給「畫面上 AI 猜的」：guess(t) 回傳 '動作'（有把握）、['動作']（沒把握，最像它）、null（不確定、不像任何一個）、undefined（資料不夠）
// 回傳第一次換 { at, workout, from, frames }，沒換是 null
function watch(auto, frames, guess, { current = 'free', canSwitch = () => true } = {}) {
    for (const { t, p } of frames) {
        const g = guess(t), shown = g === undefined ? null : Array.isArray(g) ? { label: null, confidence: 0.5, like: g[0] } : { label: g, confidence: 0.9, like: g ?? 'stand' };
        const r = auto.update(p, t, shown, current, canSwitch(t));
        if (r) return { ...r, at: t };
    }
    return null;
}
const near = (r, ms, what) => assert.ok(r && Math.abs(r.at - ms) <= 40, `${what}：${r ? r.at : '沒換'}，應該在 ${ms} 左右`);
// 照這個動作從頭數，每一下在什麼時候做完（毫秒）
const ends = (frames, id) => {
    const t = new WorkoutTracker(id);
    for (const f of frames) t.update(f.p, f.t);
    return t.items.map(r => r.end * 1000);
};
const SQUATS = moves([still(STAND, 1), ...squats(9)]);      // 站 1 秒，深蹲 9 下，每下 2 秒

test('什麼時候換：站著、不確定、同一個動作都不換；AI 有把握 1.5 秒（在數別的動作 3 秒），而且真的做完一下；從哪一格開始重算', () => {
    for (const g of ['stand', null, undefined, 'free', 'constructor', '__proto__', ['stand'], ['constructor']]) assert.equal(watch(new AutoSwitch(), SQUATS, () => g), null, String(g));
    assert.equal(watch(new AutoSwitch(), SQUATS, () => 'squat', { current: 'squat' }), null);
    const done = ends(SQUATS, 'squat');
    assert.equal(done.length, 9);
    // 3 秒開始有把握：那時第 1 下做完了，1.5 秒後換；從 4 秒前開始重算（AI 看的是前 3 秒，再多留 1 秒，12/23）
    const a = new AutoSwitch(), r = watch(a, SQUATS, t => (t < 3000 ? 'stand' : 'squat'));
    near(r, 3000 + AUTO_HOLD_MS, '自由模式');
    assert.equal(r.workout, 'squat');
    assert.ok(Math.abs(r.from - (3000 - 4000)) <= 40, String(r.from));
    assert.equal(r.frames[0].now, 0);
    assert.equal(a.pending, null);
    // 在數弓箭步時猜成深蹲：3 秒才換；中間猜回原本的動作就重新等
    near(watch(new AutoSwitch(), SQUATS, t => (t < 5000 ? 'lunge' : 'squat'), { current: 'lunge' }), 5000 + SWITCH_HOLD_MS, '在數別的動作');
    near(watch(new AutoSwitch(), SQUATS, t => (t < 5000 || (t >= 7000 && t < 7500) ? 'lunge' : 'squat'), { current: 'lunge' }), 7500 + SWITCH_HOLD_MS, '中間猜回原本的動作');
    // 錄製中不換，可以換的那一格馬上換
    near(watch(new AutoSwitch(), SQUATS, () => 'squat', { canSwitch: t => t >= 8500 }), 8500, '錄製中');
});

test('AI 有把握，人卻沒有真的在做（12/27）：弓箭步拉筋停在下面、手撐著桌子休息，都不開始；真的做完一下、真的撐起來才開始', () => {
    // 拉筋停 12 秒，再真的做：做完第一下才換，卡片一直寫「你在做弓箭步，做完這一下就開始數」
    const lunge = u => person.lunge({ u: hump(u), step: 1 }), stretch = moves([still(STAND, 1), [1, u => person.between(STAND, LOW, ease(u))], still(LOW, 12)]);
    const a = new AutoSwitch();
    assert.equal(watch(a, stretch, t => (t < 2500 ? 'stand' : 'lunge')), null);
    assert.equal(a.pending, 'lunge');
    assert.ok(a.frames[0].now >= stretch.at(-1).t - 20000 && a.frames.length <= 602, '等的時候最多留 20 秒');
    const then = moves([still(STAND, 1), [1, u => person.between(STAND, LOW, ease(u))], still(LOW, 8), [1, u => person.between(LOW, person.lunge({ step: 1 }), ease(u))], ...Array.from({ length: 3 }, () => [2.6, lunge])]);
    const r = watch(new AutoSwitch(), then, t => (t < 2500 ? 'stand' : 'lunge'));
    assert.ok(r && r.at > 10000 && r.at < 14500, '真的做了：' + (r && r.at));
    // 棒式：手撐在桌子上休息不是；趴下去撐好就是
    const desk = person.pushup({ desk: 0.72 }), plank = person.plank();
    assert.equal(watch(new AutoSwitch(), moves([still(STAND, 1), [1, u => person.between(STAND, desk, ease(u))], still(desk, 10)]), t => (t < 2500 ? 'stand' : 'plank')), null);
    near(watch(new AutoSwitch(), moves([still(plank, 8)], person.lyingAt(2.6, 180)), t => (t < 2500 ? 'stand' : 'plank')), 2500 + AUTO_HOLD_MS, '真的棒式');
});

test('AI 沒把握（12/27）：照最像的那一個真的數得到 2 下就開始；只數到 1 下、已經在數別的動作、照它數不到，都不開始', () => {
    const done = ends(SQUATS, 'squat');
    near(watch(new AutoSwitch(), SQUATS, () => ['squat']), done[1], '第 2 下做完');
    // 有把握、沒把握輪流出現，還是同一個動作：不用重頭來
    near(watch(new AutoSwitch(), SQUATS, t => (Math.floor(t / 700) % 2 ? 'squat' : ['squat'])), done[1], '把握忽高忽低');
    assert.equal(watch(new AutoSwitch(), moves([still(STAND, 1), ...squats(1), still(STAND, 8)]), () => ['squat']), null, '彎一次腰撿東西');
    assert.equal(watch(new AutoSwitch(), SQUATS, () => ['squat'], { current: 'lunge' }), null, '在數弓箭步：兩個都是彎膝蓋，分不出來');
    // 最像的一直換：從最近 4 秒數起，照其中一個數得到 2 下才算；數不到的那一個（站著，伏地挺身數不到）不會開始
    assert.equal(watch(new AutoSwitch(), SQUATS, () => ['pushup']), null, '像伏地挺身，可是數不到');
    assert.equal(watch(new AutoSwitch(), moves([still(person.plank(), 10)], person.lyingAt(2.6, 180)), () => ['plank']), null, '棒式沒有次數可以對：要 AI 有把握');
    const a = new AutoSwitch();
    watch(a, SQUATS.filter(f => f.t < 2000), () => ['squat']);
    assert.equal(a.pending, null, '沒把握時，卡片還是寫「還在看你在做什麼」');
    // 平常只留最近 8 秒
    const g = new AutoSwitch();
    watch(g, SQUATS, () => 'stand');
    assert.ok(g.frames[0].now >= SQUATS.at(-1).t - BACKFILL_MS);
});

test('有把握、可是每一下都蹲太淺（12/27）：蹲了 2 下也開始數，才說得出「太淺，沒有算」；以前一直寫「做完這一下就開始數」', () => {
    const shy = n => moves([still(STAND, 1), ...Array.from({ length: n }, () => [2, u => person.squat({ knee: 176 - 36 * hump(u) })]), still(STAND, 6)]);
    const sure = t => (t < 2500 ? 'stand' : 'squat'), three = shy(3), t = new WorkoutTracker('squat');
    for (const f of three) t.update(f.p, f.t);
    assert.deepEqual([t.items.length, t.counter.misses.length], [0, 3]);
    near(watch(new AutoSwitch(), three, sure), t.counter.misses[1].end * 1000, '第 2 下站直');
    assert.equal(watch(new AutoSwitch(), shy(1), sure), null, '只彎一次：不開始');
    assert.equal(watch(new AutoSwitch(), three, () => ['squat']), null, 'AI 沒把握：不開始');
});

test('一直認不出來（12/27）：看得到全身、連續 8 秒都不確定才說；說得出名字或看不到人就重算；側過身再等 8 秒，只重算一次', () => {
    const unsure = { label: null, confidence: 0.4 };
    // 每 33 毫秒一格；see(t) 給 [畫面上的, 全身入鏡, 側面]；回傳第一次說的時間（毫秒），沒說是 null
    const first = (meter, to, see) => {
        for (let t = 0; t <= to; t += 33) if (meter.update(...(([shown, inFrame = true, side = false]) => [shown, t, inFrame, side])(see(t)))) return t;
        return null;
    };
    const about = (at, ms) => assert.ok(at !== null && at >= ms && at < ms + 100, `${at}，應該在 ${ms} 左右`);
    about(first(new StuckMeter(), 20000, () => [unsure]), STUCK_MS);
    assert.equal(first(new StuckMeter(), STUCK_MS - 33, () => [unsure]), null, '7.5 秒就認得出來的真人不會聽到');
    // 站著、在做動作、看不到人：都不是認不出來，而且重新算
    for (const other of [{ label: 'stand', confidence: 0.9 }, { label: 'squat', confidence: 0.9 }, null]) {
        assert.equal(first(new StuckMeter(), 30000, () => [other]), null);
        about(first(new StuckMeter(), 30000, t => [t > 5000 && t < 5100 ? other : unsure]), 5100 + STUCK_MS);
    }
    // 沒拍到全身的時間不算，也不用從頭算：站位提示閃一下，不會永遠不說
    assert.equal(first(new StuckMeter(), 30000, () => [unsure, false]), null);
    about(first(new StuckMeter(), 30000, t => [unsure, !(t > 3000 && t <= 5000)]), STUCK_MS + 2000);
    // 照著提示側身：再給 AI 8 秒；方向一直跳來跳去也只重算一次
    about(first(new StuckMeter(), 30000, t => [unsure, true, t > 6000]), 6000 + STUCK_MS);
    about(first(new StuckMeter(), 30000, t => [unsure, true, t > 6000 && Math.floor(t / 500) % 2 === 0]), 6000 + STUCK_MS);
    // 切到別的 App 20 秒再回來：中間的時間不算
    const away = new StuckMeter();
    for (let t = 0; t < 3000; t += 33) away.update(unsure, t, true);
    assert.equal(away.update(unsure, 23000, true), false);
    // 說了以後就一直寫著，認出來才收掉
    const m = new StuckMeter();
    first(m, 30000, () => [unsure]);
    assert.equal(m.update(unsure, 8100, true), true);
    assert.equal(m.update(unsure, 8133, false), true);
    assert.equal(m.update({ label: 'lunge', confidence: 0.8 }, 8166, true), false);
    assert.equal(m.update(unsure, 8200, true), false);
});

test('認不出來時說的話：先請他側身，已經側身的請他自己選動作；講的比寫的短、都說得出下一步', () => {
    const front = stuckHint(false), side = stuckHint(true);
    assert.match(front.text, /側身.*選擇動作/);
    assert.match(front.say, /側身/);
    assert.doesNotMatch(side.text + side.say, /側身/, '已經側身了，不能再叫他側身');
    assert.match(side.text, /右上角「選擇動作」/);
    for (const h of [front, side]) assert.ok(h.say.length <= 24, h.say);
});
