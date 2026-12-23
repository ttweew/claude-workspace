// AI 自動辨識動作的練習題（12/23）：tools/real-activity.mjs。只用火柴人和模擬的人，不用真人的錄影
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { holdFrames, readRowsTable, realRows, restSpans, rowsTable, simRows, within, windowsOfFrames, countRows } from '../tools/real-activity.mjs';
import { ACTIVITY_FEATURES, ACTIVITIES, guessActivity } from '../js/analysis/activity.js';
import { film, session, hump, squat, pushup, PHONES, FRAME } from './person.mjs';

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
        assert.deepEqual(kinds, ['m03 0 hold stand', 'm03 0 rest stand', 'm03 0 set squat', 's007 1 hold plank', 's007 1 set pushup']);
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
