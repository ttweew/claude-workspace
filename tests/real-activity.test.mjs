// AI 自動辨識動作的練習題（12/23）：tools/real-activity.mjs。只用火柴人和模擬的人，不用真人的錄影
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ARMS, holdFrames, messy, plantedFrames, readRowsTable, rearm, realRows, restSpans, rowsTable, simRows, within, windowsOfFrames, countRows } from '../tools/real-activity.mjs';
import { ACTIVITY_FEATURES, ACTIVITIES, guessActivity } from '../js/analysis/activity.js';
import { film, session, hump, squat, pushup, lunge, PHONES, FRAME } from './person.mjs';
import { P } from '../js/skeleton/landmarks.js';

const recording = (workout, options = {}, seed = 5) => film(session(workout, { d: 2.5, n: 5, ...options }), PHONES.桌上, { workout, seed });
const framesOf = rec => rec.frames.map(f => ({ t: f.t, raw: f.landmarks.map(([x, y, z, visibility]) => ({ x, y, z, visibility })) }));

test('一段 3 秒整段都在範圍裡才算、每幾段取一段', () => {
    const windows = Array.from({ length: 21 }, (_, i) => ({ t: 3 + i * 0.5, x: i }));   // 3～13 秒
    assert.deepEqual(within(windows, 0, 13, 6), [0, 6, 12, 18]);
    assert.deepEqual(within(windows, 2, 8, 1), [4, 5, 6, 7, 8, 9, 10], '2～8 秒：最後一格在 5～8 秒的');
    assert.deepEqual(within(windows, 5, 7, 1), [], '不到 3 秒');
});

test('定住：深蹲挑站直的那一刻（猜成休息）、伏地挺身挑撐直的那一刻（猜成棒式）；太短、看不到人不做', () => {
    // 站在定位一直做 8 下（公開資料的一組也是這樣剪的，沒有走路的畫面）
    const doing = { squat: h => squat({ knee: 174 - 90 * h }), pushup: h => pushup({ bend: h }) };
    for (const [workout, label] of [['squat', 'stand'], ['pushup', 'plank']]) {
        const script = Array.from({ length: 8 }, () => [2.4, u => ({ pose: doing[workout](hump(u)), x: workout === 'pushup' ? -0.65 : 0, z: 2.5, yaw: 0 })]);
        const still = holdFrames(framesOf(film(script, PHONES.桌上, { workout, seed: 5 })), workout === 'pushup');
        assert.equal(still.length, 150);
        assert.ok(still.every((f, i) => f.t === i * 33 && f.raw));
        const guesses = windowsOfFrames(still, FRAME.w, FRAME.h).map(w => guessActivity(w.x).label);
        assert.ok(guesses.length >= 3 && guesses.every(g => g === label), workout + '：' + guesses);
    }
    assert.equal(holdFrames(framesOf(recording('squat')).slice(0, 100), false), null);
    assert.equal(holdFrames(framesOf(recording('squat')).map(f => ({ t: f.t, raw: null })), false), null);
});

test('資料夾 → 列：照檔名認動作和人、頭尾 2 秒不用、休息照清單切；不是錄製檔的跳過', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'activity-'));
    try {
        const put = (name, rec) => writeFile(join(dir, name), typeof rec === 'string' ? rec : JSON.stringify(rec));
        await put('w03_squats_120_A.json', recording('squat'));
        await put('w03_squats_120_run.json', '{}');
        await put('w04_pushups_90_B.json', '{"meta":');
        await put('subject_007_push_up_good_side_B.json', recording('pushup'));
        await put('subject_013_push_up_good_side_B.json', recording('pushup'));   // 資料集放錯的（和 s010 同一支）：不用
        await put('w03_squats_rest_300_A.json', recording('lunge'));   // 這段的動作是什麼不重要：休息的一律當休息
        await put('constructor.json', recording('squat'));
        const clips = join(dir, 'clips.json');
        await writeFile(clips, JSON.stringify([{ name: 'w03_squats_rest_300', a: 10, rest: [11, 25] }]));
        const { rows, skipped } = await realRows({ sets: [dir], rests: dir, clips, mendeley: dir }, { every: 2 });
        assert.deepEqual(skipped.map(s => s.file), ['subject_013_push_up_good_side_B.json', 'w04_pushups_90_B.json']);
        const kinds = [...new Set(rows.map(r => [r.s, r.y, r.k, r.l].join(' ')))].sort();
        // arms：手換位置再練一次的（12/27），只有深蹲、弓箭步，而且只取一半
        assert.deepEqual(kinds, ['m03 0 arms squat', 'm03 0 hold stand', 'm03 0 rest stand', 'm03 0 set squat', 's007 1 hold plank', 's007 1 set pushup']);
        const many = k => rows.filter(r => r.k === k && r.l === 'squat').length;
        assert.equal(many('arms'), Math.ceil(many('set') / 2));
        assert.ok(rows.every(r => Object.keys(r.x).join() === ACTIVITY_FEATURES.join()));
    } finally {
        await rm(dir, { recursive: true, force: true });
    }
});

test('剪片清單：檔名 → 休息在那一片的第幾秒；格式不對就整份不用', () => {
    assert.deepEqual([...restSpans('[{"name":"x","a":100.5,"rest":[103.5,120]}]')], [['x', [3, 19.5]]]);
    for (const bad of ['{}', '[{}]', '[{"name":"x","a":"1","rest":[1,2]}]', '[{"name":"x","a":1,"rest":[1]}]', '[{"name":"x","a":1,"rest":[1,-2]}]', '[null]']) assert.throws(() => restSpans(bad), /剪片清單/, bad);
});

test('資料表：存了再讀一樣；特徵的順序不一樣、每一筆被改壞都不用', () => {
    const x = Object.fromEntries(ACTIVITY_FEATURES.map((f, i) => [f, i === 3 ? null : i / 4]));
    const rows = [{ s: 'm03', y: 0, k: 'set', l: 'squat', x }, { s: 's007', y: 1, k: 'hold', l: 'plank', x }, { s: 'z', y: 0, k: 'sim', l: 'lunge', x }];
    const good = rowsTable(rows);
    assert.deepEqual(readRowsTable(JSON.stringify(good)), rows);
    assert.deepEqual(countRows(rows), { set: { squat: 1 }, hold: { plank: 1 }, sim: { lunge: 1 } });
    assert.match(good.source, /CC BY 4\.0/);
    const broken = change => { const t = JSON.parse(JSON.stringify(good)); change(t); return JSON.stringify(t); };
    for (const change of [t => { t.version = 2; }, t => { t.features.reverse(); }, t => { t.rows = []; }, t => { t.rows[0][0] = '__proto__'; }, t => { t.rows[0][1] = 2; },
        t => { t.rows[0][2] = 9; }, t => { t.rows[0][3] = ACTIVITIES.length; }, t => { t.rows[1].pop(); }, t => { t.rows[1][6] = '5'; }, t => { t.rows[2] = {}; }]) {
        assert.throws(() => readRowsTable(broken(change)), Error, String(change));
    }
    assert.throws(() => readRowsTable('x'), /JSON/);
});

test('模擬的人：每一種答案都有、每次跑都一樣；正在趴下去、爬起來的算休息', async () => {
    const few = { every: 6, varied: [['lunge', 2], ['plank', 2], ['hands', 1], ['walk', 1]], distances: [2.5], turn: 180 };
    const a = await simRows(few), b = await simRows(few);
    assert.deepEqual(a, b);
    assert.deepEqual(Object.keys(countRows(a).sim).sort(), [...ACTIVITIES].sort());
    assert.ok(a.some(r => r.l === 'stand' && r.x.tiltRange > 50), '趴下去、爬起來時身體斜的角度變很多');
});

test('弓箭步踩定的那一段來回播（12/27）：兩隻腳不再動，屁股一上一下；下去一半、一下幾秒照給的；沒有人、太短不做', () => {
    // 真的弓箭步：先踩出去，踩定了才往下，起來以後再收腳
    const at = { x: 0, z: 2.5, yaw: 0 }, pose = (u, step) => ({ pose: lunge({ u, step }), ...at });
    const reps = Array.from({ length: 6 }, () => [[0.5, q => pose(0.1 * q, q)], [0.9, q => pose(0.1 + 0.9 * q, 1)], [0.9, q => pose(1 - 0.9 * q, 1)], [0.5, q => pose(0.1 - 0.1 * q, 1 - q)], [0.4, () => pose(0, 0)]]).flat();
    const frames = framesOf(film(reps, PHONES.桌上, { workout: 'lunge', seed: 5 })), y = (f, part) => (f.raw[P['LEFT_' + part]].y + f.raw[P['RIGHT_' + part]].y) / 2;
    const range = list => Math.max(...list) - Math.min(...list), move = loop => range(loop.map(f => y(f, 'HIP')));
    const loop = plantedFrames(frames, { pick: 0.5, part: 1, seconds: 3 });
    assert.equal(loop.length, 270);
    assert.ok(loop.every((f, i) => Math.abs(f.t - i * 1000 / 30) < 1e-6 && f.raw.length === 33));
    for (const side of ['LEFT_ANKLE', 'RIGHT_ANKLE']) assert.ok(range(loop.map(f => f.raw[P[side]].x)) < 0.03, side + ' 踩定了');
    assert.ok(move(loop) > 0.03, '屁股有上下 ' + move(loop));
    assert.deepEqual(loop[0].raw, loop[90].raw, '3 秒一下');
    const half = move(plantedFrames(frames, { pick: 0.5, part: 0.5, seconds: 3 }));
    assert.ok(half > move(loop) * 0.35 && half < move(loop) * 0.75, `下去一半 ${half} ${move(loop)}`);
    assert.equal(plantedFrames(frames.slice(0, 60)), null);
    assert.equal(plantedFrames(frames.map(f => ({ t: f.t, raw: null }))), null);
    assert.equal(plantedFrames(framesOf(film([[8, () => ({ pose: squat(), x: 0, z: 2.5, yaw: 0 })]], PHONES.桌上, { workout: 'lunge' }))), null, '站著沒有踩出去');
});

test('練習題也會左右腳認反、手臂亂跳（12/27）：只有側面拍才認反，整條腿一起；一樣的種子一樣的結果，原本的不動', () => {
    const film3 = yaw => framesOf(film([[12, () => ({ pose: lunge({ u: 0.5 }), x: 0, z: 2.5, yaw })]], PHONES.桌上, { workout: 'lunge' }));
    const random = seed => { let r = seed; return () => (r = (r * 16807) % 2147483647) / 2147483647; }, aspect = FRAME.w / FRAME.h;
    const LEGS = ['KNEE', 'ANKLE', 'HEEL', 'FOOT_INDEX'], swapped = (a, b) => LEGS.filter(k => a.raw[P['LEFT_' + k]].x === b.raw[P['RIGHT_' + k]].x && a.raw[P['RIGHT_' + k]].y === b.raw[P['LEFT_' + k]].y).length;
    let side = 0, front = 0, still = 0, shaken = 0;
    for (let seed = 1; seed <= 30; seed++) for (const yaw of [0, 90]) {
        const before = film3(yaw), copy = structuredClone(before), after = messy(before, aspect, random(seed * 7919));
        assert.deepEqual(before, copy, '不改到原本的');
        if (seed === 1) assert.deepEqual(after, messy(before, aspect, random(seed * 7919)));
        const n = after.map((f, i) => swapped(f, before[i]));
        assert.ok(n.every(v => v === 0 || v === 4), '整條腿一起反');
        if (yaw) front += n.filter(Boolean).length; else { side += n.filter(Boolean).length; still += n.every(v => !v); }
        const moved = part => after.some((f, i) => f.raw[P[part]].x !== before[i].raw[P[part]].x), arms = ['LEFT_WRIST', 'RIGHT_WRIST'].filter(moved).length;
        assert.ok(arms <= 1 && !moved('LEFT_SHOULDER') && !moved('RIGHT_HIP'), '只有一隻手臂');
        shaken += arms;
    }
    assert.equal(front, 0, '面對手機不會認反');
    assert.ok(side > 200 && still >= 3 && still <= 18, `側面會認反 ${side} 格，也有完全不反的 ${still}／30 份`);
    assert.ok(shaken > 25 && shaken < 58, '手臂有時候跳、有時候不跳 ' + shaken);
    assert.deepEqual(messy([{ t: 0, raw: null }], aspect, random(5)), [{ t: 0, raw: null }], '看不到人的格子照舊');
});

test('真人的深蹲，手換個位置再練一次（12/27）：只動手肘、手腕；垂著、叉腰、抱胸擺在對的地方；換了還是認得出深蹲', () => {
    const aspect = FRAME.w / FRAME.h, random = seed => { let r = seed; return () => (r = (r * 16807) % 2147483647) / 2147483647; }, middle = list => list.sort((a, b) => a - b)[list.length >> 1];
    const moving = new Set(['LEFT_ELBOW', 'RIGHT_ELBOW', 'LEFT_WRIST', 'RIGHT_WRIST'].map(k => P[k]));
    // yaw 0 是側面、90 面對手機
    for (const yaw of [0, 45, 90]) for (const how of ARMS) {
        const script = Array.from({ length: 5 }, () => [2.4, u => ({ pose: squat({ knee: 174 - 90 * hump(u) }), x: 0, z: 2.5, yaw })]);
        const before = framesOf(film(script, PHONES.桌上, { workout: 'squat', seed: 5 })), copy = structuredClone(before), after = rearm(before, how, aspect, random(77)), name = how + ' ' + yaw + '°';
        assert.deepEqual(before, copy, '不改到原本的');
        assert.deepEqual(after, rearm(before, how, aspect, random(77)), '一樣的種子一樣的結果');
        assert.ok(after.every((f, i) => f.t === before[i].t && f.raw.every((q, k) => moving.has(k) || JSON.stringify(q) === JSON.stringify(before[i].raw[k]))), name + '：身體和腿不動');
        const at = (f, k) => ({ x: f.raw[P[k]].x * aspect, y: f.raw[P[k]].y }), T = Math.max(...after.map(f => Math.hypot(at(f, 'LEFT_SHOULDER').x - at(f, 'LEFT_HIP').x, at(f, 'LEFT_SHOULDER').y - at(f, 'LEFT_HIP').y)));
        const typical = measure => middle(after.flatMap(f => ['LEFT', 'RIGHT'].map(side => measure(side, k => at(f, side + '_' + k), (at(f, 'LEFT_SHOULDER').x + at(f, 'RIGHT_SHOULDER').x) / 2) / T)));
        const below = typical((_, p) => p('WRIST').y - p('SHOULDER').y), fromHip = typical((_, p) => Math.hypot(p('WRIST').x - p('HIP').x, p('WRIST').y - p('HIP').y));
        if (how === '垂著') assert.ok(below > 0.95 && below < 1.15 && typical((_, p) => Math.abs(p('WRIST').x - p('SHOULDER').x)) < 0.3, name + '：手在肩膀正下方 ' + below);
        if (how === '叉腰') assert.ok(fromHip < 0.25, name + '：手在屁股旁邊 ' + fromHip);
        if (how === '抱胸') assert.ok(below > 0.15 && below < 0.5, name + '：手在胸前 ' + below);
        if (how === '叉腰' && yaw === 90) assert.ok(typical((_, p, mid) => Math.abs(p('ELBOW').x - mid) - Math.abs(p('SHOULDER').x - mid)) > 0.15, '面對手機叉腰，手肘在肩膀外面');
        const guesses = windowsOfFrames(after, FRAME.w, FRAME.h).map(w => guessActivity(w.x));
        assert.ok(guesses.filter(g => g.label === 'squat').length >= guesses.length * 0.8, name + '：' + guesses.map(g => g.label));
    }
    assert.equal(rearm([{ t: 0, raw: null }], '垂著', aspect, random(5)), null, '整份都看不到人');
});

test('模擬的分腿蹲、手撐桌子、抬腿、從地上站起來（12/27）：答案分別是弓箭步、伏地挺身、休息、休息；分腿蹲、手撐桌子不練面對手機的', async () => {
    const one = async kind => simRows({ every: 6, varied: [[kind, 12]], distances: [], turn: 360 });
    const lunges = await one('split'), desk = await one('desk'), raises = await one('raise'), getups = await one('getup'), middle = (rows, f) => rows.map(r => r.x[f]).sort((a, b) => a - b)[rows.length >> 1];
    for (const [rows, label] of [[lunges, 'lunge'], [desk, 'pushup'], [raises, 'stand'], [getups, 'stand']]) {
        assert.ok(rows.length >= 12 && rows.every(r => r.l === label && r.k === 'sim' && r.s === 'z'), label + ' ' + rows.length);
        assert.ok(rows.every(r => Object.keys(r.x).join() === ACTIVITY_FEATURES.join()));
    }
    assert.deepEqual(raises, await one('raise'), '每次跑都一樣');
    // 分腿蹲、手撐桌子：身體不是站直的；抬腿：屁股幾乎不動，腳在動
    assert.ok(middle(lunges, 'spread') > 0.6, '兩腳分得開 ' + middle(lunges, 'spread'));
    assert.ok(middle(desk, 'tilt') > 15 && middle(desk, 'tilt') < 70, '身體是斜的 ' + middle(desk, 'tilt'));
    assert.ok(middle(raises, 'hipMove') < 0.12 && middle(raises, 'ankleTurn') > 0.1, `屁股 ${middle(raises, 'hipMove')}、腳 ${middle(raises, 'ankleTurn')}`);
    // 從地上站起來：屁股從跪著的高度上來，有好幾段看得到
    assert.ok(getups.filter(r => r.x.hipMove > 0.6 && r.x.legsMin < 0.8 && r.x.legsEnd > 1.2).length >= 5, '站起來的那一段 ' + getups.map(r => r.x.hipMove));
});
