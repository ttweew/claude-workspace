// 每一下的下去、停、上來（12/24，js/analysis/phases.js）
//   模擬的人（tests/person.mjs）照固定的秒數做，走真的 AI 後處理和計次，量出來要差不多；慢的手機（每秒 7 格）也一樣
import test from 'node:test';
import assert from 'node:assert/strict';
import { splitRep, splitTenths, repPhases, averagePhases, phasesText, savedPhases, dropped, PhaseMeter } from '../js/analysis/phases.js';
import { bentSeconds, repSeconds } from '../js/analysis/reps.js';
import { itemFeatures } from '../js/analysis/features.js';
import { PosePipeline } from '../js/skeleton/pipeline.js';
import { WorkoutTracker } from '../js/analysis/tracker.js';
import { repSeries } from '../js/analysis/rep-series.js';
import { summarize, describe, validSession } from '../js/analysis/session.js';
import { coachFacts, topFix, fixedAdvice } from '../js/analysis/coach.js';
import { coachPrompt } from '../js/cloud/ai-coach.js';
import { film, lunge, PHONES, pushup, squat } from './person.mjs';

const ease = u => u * u * (3 - 2 * u);
// n 下，每一下：下去 down 秒、停 hold 秒、上來 up 秒、站 top 秒。pose(k)：k 是 0（起點）～1（最低）
function reps(workout, pose, [down, hold, up, top], { n = 4, fps = 30, stand = 2.5 } = {}) {
    const one = [[down, u => pose(ease(u))], [hold, () => pose(1)], [up, u => pose(1 - ease(u))], [top, () => pose(0)]].filter(([sec]) => sec > 0);
    const { frames } = film([[stand, () => pose(0)], ...Array(n).fill(one).flat(), [1, () => pose(0)]], PHONES.桌上, { workout });
    const pipeline = new PosePipeline(), tracker = new WorkoutTracker(workout);
    let next = 0;
    for (const f of frames) {
        if (f.t < next) continue;
        next += 1000 / fps;
        const pts = f.landmarks && f.landmarks.map(([x, y, z = 0, visibility = 0.99]) => ({ x, y, z, visibility }));
        tracker.update(pipeline.process(pts, f.t, 480, 640), f.t);
    }
    return tracker.items;
}
const place = { x: 0, z: 2.6, yaw: 0 };
const SQUAT = k => ({ pose: squat({ knee: 174 - 100 * k }), ...place });
const near = (got, want, off, what) => assert.ok(Math.abs(got - want) <= off, what + '：量到 ' + got.toFixed(2) + '、真的 ' + want);

test('深蹲照固定的秒數做：下去、停、上來都量得準（每秒 30、15、7 格）；計次的時間少算三成', () => {
    for (const fps of [30, 15, 7]) for (const beat of [[3, 1, 2, 1], [2, 0.5, 1.5, 1], [1, 0.2, 1, 0.5], [0.6, 0, 0.6, 0.3]]) {
        const items = reps('squat', SQUAT, beat, { fps }), at = fps + ' 格，' + beat.join('-');
        assert.equal(items.length, 4, at);
        const [down, hold, up] = beat, whole = down + hold + up;
        for (const it of items) {
            const p = it.phases;
            // 頭尾慢慢開始、慢慢停的那一點點不算在動，算進「停」：下去、上來會少一點，停會多一點
            near(p.down, down, 0.06 + down * 0.16, at + ' 下去');
            near(p.up, up, 0.08 + up * 0.16, at + ' 上來');
            near(p.hold, hold, 0.12 + whole * 0.06, at + ' 停');
            near(p.total, whole, 0.12 + whole * 0.08, at + ' 整下');
            assert.ok(Math.abs(p.down + p.hold + p.up - p.total) < 1e-9, '三段加起來就是整下');
            assert.ok(bentSeconds(it) < whole * 0.8, at + ' 計次的時間只有整下的八成不到：' + bentSeconds(it));
            assert.equal(repSeconds(it), Math.round(p.total * 1e5) / 1e5);
        }
    }
});

test('伏地挺身、弓箭步也分得出來；面對手機的不分，用計次的時間', () => {
    const push = reps('pushup', k => ({ pose: pushup({ bend: k }), x: -0.65, z: 2.6, yaw: 0 }), [1.2, 0.3, 1, 0.5]);
    assert.ok(push.length >= 4 && push.every(it => it.phases && it.phases.down > 0.8 && it.phases.down < 1.5 && it.phases.up > 0.6), JSON.stringify(push.map(it => it.phases)));
    const step = reps('lunge', k => ({ pose: lunge({ u: k }), ...place }), [1.2, 0.3, 1.2, 0.6]);
    assert.ok(step.length >= 4 && step.every(it => it.phases && it.phases.total > 1.8 && it.phases.total < 3.3), JSON.stringify(step.map(it => it.phases)));
    const facing = reps('squat', k => ({ pose: squat({ knee: 174 - 100 * k }), x: 0, z: 2.6, yaw: 90 }), [1.2, 0.3, 1.2, 0.8]);
    assert.ok(facing.length >= 3 && facing.every(it => it.front && it.phases === undefined));
    for (const it of facing) assert.equal(repSeconds(it), bentSeconds(it));
});

// 一條做出來的曲線：每 33 毫秒一點；shape 是 [幾毫秒, 角度] 的轉折點，中間慢慢開始、慢慢停
function curve(shape, wobble = 0) {
    const out = [];
    for (let i = 1, t0 = 0, v0 = shape[0][1]; i < shape.length; i++) {
        const [ms, v] = shape[i];
        for (let t = 0; t < ms; t += 100 / 3) out.push({ t: t0 + t, v: v0 + (v - v0) * ease(t / ms) + wobble * Math.sin((t0 + t) / 90) });
        t0 += ms;
        v0 = v;
    }
    return out;
}

test('蹲著停的時候膝蓋會晃、中途頓一下，都不會切錯；中間看不到時只寫整下', () => {
    // 站 1 秒 → 下去 1 秒 → 停 1 秒（晃 ±2°）→ 上來 1 秒 → 站 1 秒
    const track = curve([[0, 172], [1000, 172], [1000, 70], [1000, 70], [1000, 172], [1000, 172]], 2), rep = { start: 1330, bottom: 2400, end: 3700 };
    const s = splitRep(track, rep);
    near(s.down, 1, 0.15, '下去');
    near(s.hold, 1, 0.25, '停');
    near(s.up, 1, 0.15, '上來');
    // 下到一半頓 0.15 秒：還是同一次下去
    const stall = curve([[0, 172], [1000, 172], [500, 120], [150, 120], [500, 70], [700, 172], [1000, 172]]);
    near(splitRep(stall, { start: 1270, bottom: 2150, end: 2650 }).down, 1.15, 0.2, '中途頓一下');
    // 最低點附近 0.8 秒看不到：不知道停多久，三段是 null，整下還在
    const hidden = track.filter(p => p.t < 1900 || p.t > 2700), h = splitRep(hidden, rep);
    assert.deepEqual([h.down, h.hold, h.up], [null, null, null]);
    near(h.total, 3, 0.3, '整下');
    assert.equal(splitRep(track.slice(0, 5), rep), null, '點太少');
    assert.equal(splitRep(track, { start: 2000, bottom: 2000, end: 2000 }), null);
});

test('連續做：上一下的尾巴不會走進下一下；重開鏡頭後重新記', () => {
    const track = curve([[0, 172], [600, 172], [600, 80], [600, 170], [600, 82], [600, 171], [800, 171]]), meter = new PhaseMeter();
    const a = { start: 0.8, bottom: 1.2, end: 1.6 }, b = { start: 2, bottom: 2.4, end: 2.8 };
    for (const p of track) {
        meter.add(p.v, p.t);
        if (!a.phases && p.t >= 1600) meter.rep(a);
        if (!b.phases && p.t >= 2800) meter.rep(b);
    }
    assert.ok(a.phases.to <= b.phases.from + 1e-9, a.phases.to + ' ' + b.phases.from);
    for (const r of [a, b]) near(r.phases.total, 1.2, 0.15, '整下');
    meter.clear();
    const c = { start: 0.8, bottom: 1.2, end: 1.6 };
    meter.rep(c);
    assert.equal(c.phases, undefined, '沒有曲線就不分');
    meter.add(null, 100);
    meter.add(NaN, 133);
    assert.equal(meter.track.length, 0, '量不到的不記');
});

test('一位小數的三段加起來剛好是整下；差一點點小數誤差結果一樣', () => {
    assert.deepEqual(splitTenths(1.6, [0.78, 0.09, 0.73]), [0.8, 0.1, 0.7]);
    assert.deepEqual(splitTenths(2.7, [1.15, 0.45, 1.1]), splitTenths(2.7, [1.15 + 1e-12, 0.45 - 1e-12, 1.1]));
    for (let i = 1; i < 300; i++) {
        const parts = [Math.abs(Math.sin(i)) + 0.05, Math.abs(Math.cos(i * 3)) / 5, Math.abs(Math.sin(i * 7)) + 0.05], total = Math.round(parts.reduce((a, b) => a + b, 0) * 10) / 10;
        const out = splitTenths(total, parts);
        assert.equal(Math.round(out.reduce((a, b) => a + b, 0) * 10) / 10, total);
        out.forEach((v, k) => assert.ok(Math.abs(v - parts[k]) <= 0.15, v + ' ' + parts[k]));
    }
    assert.equal(splitTenths(1, [0, 0, 0]), null);
    assert.equal(repPhases({ phases: { total: 1.6, down: null, hold: null, up: null } }, 1.6), null);
    assert.equal(phasesText({ down: 0.8, hold: 0.1, up: 0.7 }), '下去 0.8、上來 0.7');
    assert.equal(phasesText({ down: 2, hold: 0.5, up: 1.5 }), '下去 2、停 0.5、上來 1.5');
});

// 做好的一下：秒數、下去幾秒
const item = (n, down, hold = 0.1, up = 0.8, extra = {}) => ({ n, start: n * 4, bottom: n * 4 + down, end: n * 4 + down + hold + up, min: 80, level: 0, depth: 'good', errors: [], samples: null, similarity: 90, stalls: 0, sway: 2,
    phases: { from: n * 4, to: n * 4 + down + hold + up, total: down + hold + up, down, hold, up }, ...extra });

test('總結、每一下的數字、教練建議、給 Gemini 的字：同一組數字', () => {
    const items = [item(1, 0.9), item(2, 0.7), item(3, 0.8)], s = summarize('squat', items, 0, 60000), series = repSeries('squat', items);
    assert.equal(s.tempo, 1.7);
    assert.deepEqual(s.phases, { down: 0.8, hold: 0.1, up: 0.8 });
    assert.deepEqual([series.tempo, series.phases], [s.tempo, s.phases]);
    assert.match(describe(s)[1], /每下約 1\.7 秒（下去 0\.8、上來 0\.8）/);
    assert.deepEqual(series.reps[0].phases, { down: 0.9, hold: 0.1, up: 0.8 });
    assert.ok(validSession(s));
    assert.match(coachPrompt(coachFacts(s, series)), /"其中下去、停、上來各幾秒":\[0\.8,0\.1,0\.8\]/);
    // 以前的紀錄沒有、被改過的不寫，不會整筆不見
    for (const phases of [undefined, null, 'x', { down: 1 }, { down: NaN, hold: 0, up: 1 }, { down: -1, hold: 0, up: 1 }]) {
        const old = { ...s, phases };
        assert.equal(savedPhases(old), null);
        assert.ok(validSession(old));
        assert.match(describe(old)[1], /每下約 1\.7 秒；/);
    }
    // 一半以上分不出來：不寫平均
    const none = { phases: { total: 1.7, down: null, hold: null, up: null } };
    assert.equal(averagePhases([items[0], none, none], 1.7), null);
    assert.ok(averagePhases([items[0], none], 1.7));
});

test('下去太快：像掉下去才算，不是錯誤；2 下以上、三成以上教練才說', () => {
    assert.equal(dropped('squat', item(1, 0.3)), true);
    assert.equal(dropped('squat', item(1, 0.4)), false);
    assert.equal(dropped('pushup', item(1, 0.3)), false, '伏地挺身肩膀降得少，0.25 秒以下才算');
    assert.equal(dropped('plank', item(1, 0.1)), false);
    assert.equal(dropped('constructor', item(1, 0.1)), false);
    assert.equal(dropped('squat', { phases: { down: null } }), false);
    const facts = downs => { const items = downs.map((d, i) => item(i + 1, d)); return [coachFacts(summarize('squat', items, 0, 60000), repSeries('squat', items)), items]; };
    const [two, items] = facts([0.3, 0.9, 0.3, 0.9]);
    assert.deepEqual(two.fast, [1, 3]);
    assert.deepEqual(two.errors, []);
    assert.equal(two.clean, 4, '不算錯誤');
    assert.deepEqual([topFix(two, items).title, topFix(two, items).why], ['下去慢一點', '第 1 下、第 3 下下去太快，像掉下去一樣。下去數 1、2，再起來。']);
    assert.match(fixedAdvice(two)[0], /下去太快/);
    assert.match(coachPrompt(two), /"下去太快、像掉下去的是第幾下":\[1,3\]/);
    assert.notEqual(topFix(...facts([0.3, 0.9, 0.9, 0.9])).title, '下去慢一點', '只有一下不說');
});

// 12/25：GitHub 的電腦慢的時候，0.2 秒掉下去那一下沒有認出來（tests/browser/pace.test.mjs）。慢的手機也一樣：每秒 10 格時，弓箭步以前只認得出兩成
test('下去太快：每秒 10 格的手機也認得出來；真的 0.4 秒以上的不管幾格都不算；每秒 30 格時和「下去幾秒」同一個數字', () => {
    // 從每一種時間差開始拍（0.2 秒只有兩三格，剛好拍到哪幾格差很多）
    const LUNGE = k => ({ pose: lunge({ u: k, front: 'LEFT', drop: 0.34 }), ...place });
    const share = (id, pose, down, fps) => {
        const all = [0, 0.02, 0.04, 0.06, 0.08].flatMap(late => reps(id, pose, [down, 0.3, 0.9, 0.9], { fps, n: 3, stand: 2.5 + late }));
        return all.filter(it => dropped(id, it)).length / all.length;
    };
    for (const [id, pose] of [['squat', SQUAT], ['lunge', LUNGE]]) {
        for (const fps of [30, 15, 10]) assert.ok(share(id, pose, 0.2, fps) >= 0.9, id + ' 0.2 秒，每秒 ' + fps + ' 格：認出 ' + share(id, pose, 0.2, fps));
        for (const fps of [30, 10, 6]) for (const down of [0.4, 0.7]) assert.equal(share(id, pose, down, fps), 0, id + ' ' + down + ' 秒，每秒 ' + fps + ' 格');
    }
    for (const it of reps('squat', SQUAT, [0.6, 0.2, 0.8, 0.5])) assert.equal(it.phases.drop, it.phases.down);
});

test('下去太快：骨架跳一格（膝蓋 100°、160°、92°）不是掉下去', () => {
    const v = [174, 174, 173, 165, 150, 135, 120, 108, 100, 160, 92, 85, 80, 80, 85, 110, 140, 165, 174, 174, 174, 174], track = v.map((x, i) => ({ t: i * 100, v: x }));
    const s = splitRep(track, { start: 400, bottom: 1200, end: 1700 });
    assert.ok(s && s.down > 0.7, JSON.stringify(s));
    assert.equal(dropped('squat', { phases: s }), false);
});

test('AI 模型看的秒數照舊：訓練時用的是計次的開始、結束', () => {
    const it = item(1, 0.9);
    it.start += 0.3;
    it.end -= 0.2;
    assert.equal(itemFeatures('squat', it).seconds, 1.3);
    assert.equal(repSeconds(it), 1.8);
});
