// 棒式的計時（12/23）：撐起來了才算（趴平在地上休息不算）、跪著做也計時、面對手機只計時。用模擬的人（person.mjs）經過網站完整的處理
//   以前：撐了 10 秒、累了趴下來休息 10 秒，算成 22 秒；跪姿一直是 0:00；面對手機一直是「請側身」
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRecording } from '../js/data/replay-core.js';
import { PropMeter, propHeight, propLimit } from '../js/analysis/prop.js';
import { HoldTimer } from '../js/analysis/reps.js';
import { PLANK_CONFIG, WORKOUTS } from '../js/analysis/workouts.js';
import { WorkoutTracker } from '../js/analysis/tracker.js';
import { summarize, describe, validSession } from '../js/analysis/session.js';
import { marksOf, ringPlan, legend } from '../js/analysis/score-card.js';
import { coachFacts, topFix } from '../js/analysis/coach.js';
import { reportReply } from '../js/analysis/voice-reply.js';
import { judgeRep } from '../js/analysis/ai-judge.js';
import { cloudSession } from '../js/cloud/sync.js';
import { historyRow, HISTORY_HEAD } from '../js/data/history-csv.js';
import { SetWatch, whyEmpty } from '../js/analysis/empty-set.js';
import { suggestStep } from '../js/analysis/plan.js';
import { growthSeries } from '../js/analysis/growth.js';
import { repSeries } from '../js/analysis/rep-series.js';
import { PosePipeline } from '../js/skeleton/pipeline.js';
import { P } from '../js/skeleton/landmarks.js';
import { between, film, flat, FLAT_ARMS, FRAME, kneelPlank, lyingAt, PHONES, plank, pushup, sitBent } from './person.mjs';

const PHONE = Object.entries(PHONES);
// 每一格經過網站的處理：回傳 WorkoutTracker 和每一格的結果（counts）；fps 15 就夠，測試快一倍
function run(script, phone, { workout = 'plank', fps = 15, seed = 1 } = {}) {
    const { frames } = parseRecording(JSON.stringify(film(script, phone, { workout, fps, seed }))), pipe = new PosePipeline(), tracker = new WorkoutTracker(workout), counts = [];
    for (const f of frames) counts.push({ t: f.t / 1000, ...tracker.update(pipe.process(f.raw, f.t, FRAME.w, FRAME.h), f.t).count });
    return { tracker, items: tracker.items, counts };
}
const still = (sec, pose, at) => [sec, () => ({ pose, ...at })];
const move = (sec, a, b, at) => [sec, u => ({ pose: between(a, b, u), ...at })];

test('撐起來了嗎：手肘撐、手撐直、屁股翹、塌腰都算撐著；趴平（手放三種地方）不算', () => {
    const wrong = [], up = { 手肘撐: plank(), 手撐直: pushup(), 屁股翹: plank({ sag: -0.2 }), 塌腰: plank({ sag: 0.13 }) };
    const down = Object.fromEntries(Object.keys(FLAT_ARMS).map(k => ['趴平 ' + k, flat(k)]));
    for (const [name, phone] of PHONE) for (const yaw of [0, 20, 45, 160, 180, 200, 340]) for (const [group, want] of [[up, true], [down, false]]) for (const [what, pose] of Object.entries(group)) {
        const { frames } = parseRecording(JSON.stringify(film([still(1, pose, lyingAt(2.5, yaw))], phone, { fps: 10 }))), pipe = new PosePipeline(), meter = new PropMeter();
        let got = null;
        for (const f of frames) got = meter.update(pipe.process(f.raw, f.t, FRAME.w, FRAME.h), f.t);
        if (got !== want) wrong.push(`${what} ${name} ${yaw}°：${got}`);
    }
    assert.deepEqual(wrong, []);
});

test('撐起來了嗎：看不到手肘時不知道（null），偵測跳一格不會變', () => {
    const raw = parseRecording(JSON.stringify(film([still(0.4, plank(), lyingAt(2.5))], PHONES.地上, { fps: 10 }))).frames[1].raw;
    const pose = landmarks => ({ landmarks, width: FRAME.w, height: FRAME.h, view: { ratio: 0 } }), hide = keys => raw.map((q, i) => (keys.includes(i) ? { ...q, visibility: 0.1 } : q));
    assert.ok(propHeight(pose(raw)) > 0.45);
    assert.equal(propHeight(pose(hide([P.LEFT_ELBOW, P.RIGHT_ELBOW]))), null);
    const meter = new PropMeter(), low = raw.map((q, i) => ([P.LEFT_ELBOW, P.RIGHT_ELBOW].includes(i) ? { ...q, y: raw[P.LEFT_SHOULDER].y } : q));
    for (let t = 0; t <= 1000; t += 33) assert.equal(meter.update(pose(raw), t), true);
    assert.equal(meter.update(pose(low), 1033), true, '跳一格還是撐著');
    assert.equal(meter.update(pose(hide([P.LEFT_ELBOW, P.RIGHT_ELBOW])), 1066), null);
    for (let t = 1100; t <= 2000; t += 33) meter.update(pose(low), t);
    assert.equal(meter.update(pose(low), 2033), false, '真的趴下來就不是了');
    // 越偏正面門檻越高，不知道方向當側面
    assert.ok(propLimit(0) === propLimit(null) && propLimit(0.35) > propLimit(0.1) && propLimit(9) === propLimit(0.5));
});

test('棒式：撐完趴平在地上休息，時間要停、這一次要結束；撐起來之前趴著也不算', () => {
    const wrong = [], short = [];
    for (const [name, phone] of PHONE) for (const yaw of [0, 45, 180, 340]) for (const where of ['頭旁', '往前']) {
        const at = lyingAt(2.5, yaw), low = flat(where), high = plank();
        const { items, counts } = run([still(1.5, low, at), move(0.6, low, high, at), still(10, high, at), move(0.6, high, low, at), still(6, low, at)], phone);
        if (items.length !== 1 || items[0].seconds < 9.5 || items[0].seconds > 12) wrong.push(`${name} ${yaw}° ${where}：${items.map(h => h.seconds.toFixed(1)).join('、') || '沒有'}`);
        const end = counts.at(-1);
        if (!end.flat || end.prompt !== '撐起來就開始計時') short.push(`${name} ${yaw}° ${where}：${end.prompt}`);
    }
    assert.deepEqual(wrong, []);
    assert.deepEqual(short, [], '趴著的時候要說怎麼開始');
    // 沒有這一條的話：趴著的時間全部算進去
    const { createProp, ...before } = PLANK_CONFIG, timer = new HoldTimer(before), pipe = new PosePipeline(), at = lyingAt(2.5);
    const { frames } = parseRecording(JSON.stringify(film([still(10, plank(), at), move(0.6, plank(), flat(), at), still(6, flat(), at)], PHONES.地上, { fps: 15 })));
    for (const f of frames) timer.update(pipe.process(f.raw, f.t, FRAME.w, FRAME.h), f.t);
    assert.ok(timer.best > 16, '以前算到 ' + timer.best.toFixed(1) + ' 秒');
    assert.equal(typeof createProp, 'function');
});

test('跪姿棒式也計時，提示寫（跪姿）；塌腰照樣抓得到', () => {
    const wrong = [];
    for (const name of ['地上', '椅子上', '桌上']) for (const yaw of [0, 180, 20]) {
        const { tracker, items } = run([still(12, kneelPlank(), lyingAt(2.5, yaw))], PHONES[name]);
        tracker.interrupt();
        if (items.length !== 1 || !items[0].kneel || items[0].errors.length || items[0].seconds < 10) wrong.push(`${name} ${yaw}°：${JSON.stringify(items.map(h => [h.seconds, h.kneel, h.errors]))}`);
    }
    assert.deepEqual(wrong, []);
    assert.equal(WORKOUTS.plank.toast({ n: 1, seconds: 12.6, kneel: true }), '第 1 次 · 撐了 0:12（跪姿）');
    const sag = run([still(8, kneelPlank({ sag: 0.13 }), lyingAt(2.5))], PHONES.地上);
    sag.tracker.interrupt();
    assert.deepEqual([sag.items[0].errors, sag.items[0].seconds], [['sag'], 0]);
});

test('面對手機撐棒式：只計時、不判斷姿勢；坐著往前彎、手碰到腳邊不算', () => {
    const wrong = [];
    for (const [name, phone] of PHONE) for (const yaw of [60, 90, 120]) {
        const at = lyingAt(3.2, yaw), { items, counts } = run([still(1.5, flat(), at), move(0.6, flat(), plank(), at), still(10, plank(), at), move(0.6, plank(), flat(), at), still(6, flat(), at)], phone);
        const mid = counts.find(c => c.t > 7);
        if (items.length !== 1 || !items[0].front || items[0].errors.length || items[0].seconds < 9 || items[0].seconds > 12.5 || !mid.front || mid.prompt !== PLANK_CONFIG.frontInfo) {
            wrong.push(`${name} ${yaw}°：${items.map(h => h.seconds.toFixed(1) + (h.front ? '' : ' 沒寫只計時')).join('、') || '沒有'}｜${mid.prompt}`);
        }
    }
    assert.deepEqual(wrong, []);
    for (const name of ['椅子上', '桌上']) {
        const { tracker, items, counts } = run([still(10, sitBent(), { x: 0, z: 3, yaw: 90 })], PHONES[name]);
        tracker.interrupt();
        assert.deepEqual([items.length, Math.max(...counts.map(c => c.seconds))], [0, 0], name + '：坐著彎腰');
    }
});

test('面對手機的那一次：成績單、總結、建議、語音、雲端、CSV 都寫「只計時」，不算做對也不算做錯', () => {
    const front = { n: 1, start: 0, end: 30, seconds: 28.4, front: true, errors: [], features: { sag: null, pike: null } }, side = { n: 2, start: 40, end: 60, seconds: 15.9, errors: [] };
    const all = summarize('plank', [front], 1.7e12, 1.7e12 + 60000), mixed = summarize('plank', [front, side], 1.7e12, 1.7e12 + 60000), old = summarize('plank', [side], 1.7e12, 1.7e12 + 60000);
    assert.deepEqual([all.front, all.clean, mixed.front, mixed.clean, 'front' in old], [1, 0, 1, 1, false]);
    assert.deepEqual(describe(all), ['棒式 1 次，最久 0:28，總共 0:28', '看不到姿勢，沒有判斷錯誤']);
    assert.deepEqual(describe(mixed), ['棒式 2 次，最久 0:28，總共 0:43；面對手機只計時的 1 次', '看得到姿勢的每一次都沒有偵測到錯誤']);
    assert.ok(validSession(all) && validSession(mixed) && !validSession({ ...all, clean: 1 }) && !validSession({ ...all, front: 2 }));
    assert.equal(marksOf('plank', [front, side]), 'fg');
    assert.deepEqual(legend('fg', '次').map(x => x.text), ['做對 1 次', '只計時 1 次']);
    assert.equal(ringPlan({ ...all, goal: 30 }, 'f').mark, 'f');
    assert.equal(topFix(coachFacts(all, null)).title, '側身對著手機');
    assert.equal(topFix(coachFacts(old, null)).title, '撐到 20 秒');
    assert.equal(judgeRep('plank', front), null, '看不到姿勢，AI 不判');
    assert.equal(reportReply(WORKOUTS.plank, [front], id => id), '棒式撐了 1 次，只計時，側身才看得到姿勢');
    assert.equal(reportReply(WORKOUTS.plank, [front, side], id => id), '棒式撐了 2 次，1 次只計時，沒有動作錯誤');
    assert.deepEqual([cloudSession(all).v, cloudSession(all).front, cloudSession(old).v, 'front' in cloudSession(old)], [2, 1, 1, false]);
    const col = HISTORY_HEAD.indexOf('只數次數的');
    assert.deepEqual([historyRow(all)[col], historyRow(old)[col]], [1, '']);
    assert.equal(WORKOUTS.plank.toast(front), '第 1 次 · 撐了 0:28 · 只計時');
    // 智慧課表：不知道撐得穩不穩，撐一樣久（不能說「姿勢有跑掉」）；成長曲線：沒有判斷姿勢的那天，「沒有錯誤的比例」沒有點
    assert.deepEqual([suggestStep('plank', [all]).goal, suggestStep('plank', [all]).why], [25, '上次最久 28 秒，只計時、看不到姿勢；這次側身做，網站才能判斷']);
    assert.equal(suggestStep('plank', [mixed]).goal, 30);
    assert.deepEqual([growthSeries([all], 'plank', 'clean'), growthSeries([mixed], 'plank', 'clean')?.days[0].value], [null, 100]);
    assert.deepEqual(repSeries('plank', [front, side]).holds.map(h => h.front), [true, undefined]);
});

test('整場都趴平在地上：結束時說沒有看到你撐起來', () => {
    const watch = new SetWatch(), ok = { kind: 'ok', text: '' };
    for (let t = 0; t <= 12000; t += 200) watch.add({ person: true, hint: ok, view: 'side', posed: true, flat: true }, t);
    assert.equal(whyEmpty(watch, 'plank', PLANK_CONFIG).id, 'flat');
    const bent = new SetWatch();
    for (let t = 0; t <= 12000; t += 200) bent.add({ person: true, hint: ok, view: 'side', posed: true }, t);
    assert.equal(whyEmpty(bent, 'plank', PLANK_CONFIG).id, 'bent');
});
