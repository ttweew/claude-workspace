// MM-Fit 的工具（12/9，tools/mmfit.mjs）：只用合成的實測檔（tests/synthetic-sets.mjs 的火柴人）和手寫的標註，不用 MM-Fit 的真資料
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
    EXERCISES, KNEELING_BELOW, UP_TRIALS, parseLabels, kneeMedian, postureOf, mainView, unseenShare, analyzeFile, withUp, collect, sideModels, countRows,
    trialRows, repRows, reportLines, main
} from '../tools/mmfit.mjs';
import { ANGLE_KEYS, VIEW_CODES } from '../js/data/replay-core.js';
import { PUSHUP_CONFIG } from '../js/analysis/workouts.js';
import { syntheticSet } from './synthetic-sets.mjs';

test('MM-Fit 標註：每一行「開始,結束,下數,動作」，數字和動作都比對過；被改過的整份不讀', () => {
    assert.deepEqual(parseLabels('1014,1510,10,squats\r\n5420,6088,10,pushups\n\n'), {
        rows: [{ start: 1014, end: 1510, reps: 10, exercise: 'squats' }, { start: 5420, end: 6088, reps: 10, exercise: 'pushups' }]
    });
    assert.equal(parseLabels('﻿1,2,3,situps').rows.length, 1);
    assert.equal(EXERCISES.length, 10);
    for (const bad of ['', '   \n', '1,2,3', '1,2,3,pushups,x', '1,2,x,pushups', '-1,2,3,pushups', '1.5,2,3,pushups', '1,2,3,constructor', '1,2,3,__proto__',
        '5,5,3,pushups', '9,2,3,pushups', '1,2,101,pushups', '1,2,3,Pushups', null, 42]) {
        assert.ok(parseLabels(bad).why, JSON.stringify(bad) + ' 應該不讀');
    }
    assert.ok(parseLabels(Array.from({ length: 501 }, (_, i) => i + ',' + (i + 1) + ',1,pushups').join('\n')).why, '超過 500 行');
});

test('MM-Fit：跪姿還是標準看膝蓋角度的中位數（每一格取比較直的那一腳）', () => {
    const A = ANGLE_KEYS.length, L = ANGLE_KEYS.indexOf('LEFT_KNEE'), R = ANGLE_KEYS.indexOf('RIGHT_KNEE');
    const fake = pairs => {
        const angles = new Float32Array(pairs.length * A).fill(NaN);
        pairs.forEach(([l, r], i) => { angles[i * A + L] = l; angles[i * A + R] = r; });
        return { n: pairs.length, angles };
    };
    // 一腳 80° 另一腳看不到（NaN）、或比較彎：取比較直的
    assert.equal(kneeMedian(fake([[80, NaN], [70, 85], [NaN, 90]])), 85);
    assert.equal(kneeMedian(fake([[NaN, NaN]])), null);
    assert.equal(postureOf(KNEELING_BELOW - 1), 'kneel');
    assert.equal(postureOf(KNEELING_BELOW), 'full');
    assert.equal(postureOf(null), null);
});

test('MM-Fit：拍攝角度取看得到人的格子裡最多的那種；看不到手肘是兩邊都算不出來的比例', () => {
    const A = ANGLE_KEYS.length, L = ANGLE_KEYS.indexOf('LEFT_ELBOW'), R = ANGLE_KEYS.indexOf('RIGHT_ELBOW');
    // 每一格：[看得到人, 拍攝角度, 左手肘, 右手肘]
    const fake = frames => {
        const angles = new Float32Array(frames.length * A).fill(NaN);
        frames.forEach(([, , l, r], i) => { angles[i * A + L] = l; angles[i * A + R] = r; });
        return { n: frames.length, present: Uint8Array.from(frames.map(f => f[0])), view: Uint8Array.from(frames.map(f => VIEW_CODES.indexOf(f[1]))), angles };
    };
    const r = fake([[1, 'front', NaN, NaN], [1, 'front', 90, NaN], [1, 'side', NaN, 150], [1, 'oblique', NaN, NaN], [0, 'side', NaN, NaN], [0, 'side', NaN, NaN]]);
    assert.equal(mainView(r), 'front', '沒看到人的格子不算');
    assert.equal(unseenShare(r), 0.5, '看得到人的 4 格裡 2 格兩邊手肘都算不出來');
    assert.equal(mainView(fake([[1, 'oblique', 1, 1], [1, 'side', 1, 1]])), 'side', '一樣多時照側面、斜側面、正面的順序');
    assert.equal(mainView(fake([[1, null, 1, 1]])), null);
    assert.equal(unseenShare(fake([[0, 'side', NaN, NaN]])), null);
});

test('MM-Fit：錄製檔用網站的算法算（和重播分析同一套）；不是伏地挺身、壞掉的、沒記畫面大小的不算', async () => {
    const good = await analyzeFile(syntheticSet('P', 'pushup', 'good').text);
    assert.equal(good.items.length, 10);
    assert.ok(good.items.every(it => !it.errors.length));
    assert.equal(postureOf(good.knee), 'full');
    assert.equal(good.model, '');
    assert.equal(good.view, 'side');
    assert.ok(good.unseen < 0.01);
    assert.equal((await analyzeFile(syntheticSet('P', 'squat', 'good').text)).why, '不是伏地挺身的錄製檔');
    assert.equal((await analyzeFile('{"meta":')).why, '不是網站的錄製檔');
    assert.equal((await analyzeFile('not a recording')).why, '不是網站的錄製檔');
    const noSize = JSON.parse(syntheticSet('P', 'pushup', 'good').text);
    delete noSize.meta.videoWidth;
    assert.equal((await analyzeFile(JSON.stringify(noSize))).why, '檔案沒有記錄畫面大小');
});

// 暫時的資料夾：標註、錄製檔照 MM-Fit 和模型對照頁的樣子放
async function folders(labels, recs) {
    const dir = await mkdtemp(join(tmpdir(), 'mmfit-'));
    await mkdir(join(dir, 'labels'));
    await mkdir(join(dir, 'rec'));
    for (const [name, text] of Object.entries(labels)) await writeFile(join(dir, 'labels', name), text);
    for (const [name, text] of Object.entries(recs)) await writeFile(join(dir, 'rec', name), text);
    return dir;
}

test('MM-Fit：試算伸直的門檻，算完一定改回網站的數字（出錯也一樣）；門檻要在往下的門檻和 180° 之間', async () => {
    const before = PUSHUP_CONFIG.up;
    assert.equal(UP_TRIALS[0], before, '第一個是網站現在的門檻');
    assert.equal(await withUp(135, () => PUSHUP_CONFIG.up), 135);
    assert.equal(PUSHUP_CONFIG.up, before);
    await assert.rejects(withUp(140, async () => { throw new Error('算到一半壞掉'); }), /算到一半壞掉/);
    assert.equal(PUSHUP_CONFIG.up, before);
    for (const bad of [PUSHUP_CONFIG.down, 181, NaN, '140']) await assert.rejects(withUp(bad, () => 0), /伸直的門檻/, String(bad));
    // 合成的火柴人伸直到 180°：門檻放低也還是 10 下
    for (const up of UP_TRIALS) assert.equal((await withUp(up, () => analyzeFile(syntheticSet('P', 'pushup', 'good').text))).items.length, 10, up + '°');
});

test('MM-Fit：每一組伏地挺身對到模型 A、B 的錄製檔；對不到、檔名不對、壞掉的跳過、寫原因', async () => {
    const pushup = syntheticSet('P', 'pushup', 'good').text;
    const dir = await folders({
        'w01_labels.csv': '10,90,10,squats\n100,700,10,pushups\n800,1400,9,pushups\n',
        'w02_labels.csv': '1,2,3,constructor\n',
        'notes.csv': 'x'
    }, {
        'w01_pushups_100_A.json': pushup,
        'w01_pushups_100_B.json': pushup,
        'w01_pushups_800_B.json': syntheticSet('P', 'squat', 'good').text,
        'w01_pushups_999_A.json': pushup,
        'w01_squats_10_A.json': pushup
    });
    try {
        const { sets, skipped } = await collect(join(dir, 'labels'), join(dir, 'rec'));
        assert.equal(sets.length, 1);
        assert.deepEqual([sets[0].session, sets[0].start, sets[0].end, sets[0].truth, sets[0].posture], ['w01', 100, 700, 10, 'full']);
        assert.deepEqual(Object.keys(sets[0].sides), ['A', 'B']);
        const why = Object.fromEntries(skipped.map(s => [s.file, s.why]));
        assert.equal(why['w02_labels.csv'], '每一行要是「開始的格數,結束的格數,下數,動作」');
        assert.equal(why['w01_pushups_800_B.json'], '不是伏地挺身的錄製檔');
        assert.equal(why['w01_pushups_999_A.json'], '對不到標註裡的伏地挺身');
        assert.equal(why['w01_squats_10_A.json'], '檔名不對');
        assert.ok(!('notes.csv' in why), '不是標註檔名的直接不看');
    } finally {
        await rm(dir, { recursive: true, force: true });
    }
});

// 手寫的結果（網站算到的每一下）：不用跑算法，檢查報告怎麼數
const item = (errors = [], min = 80, depth = 'good') => ({ errors, min, depth, features: null });
const many = (n, ...a) => Array.from({ length: n }, () => item(...a));
// a、b：[每一下, 拍攝角度]
const one = (truth, posture, a, b) => ({ session: 'w01', start: truth * 100, end: truth * 100 + 50, truth, posture, knee: posture === 'kneel' ? 80 : 170,
    sides: { ...(a && { A: { model: 'lite', items: a[0], knee: 0, view: a[1], unseen: 0.25 } }), ...(b && { B: { model: 'yolo-n', items: b[0], knee: 0, view: b[1], unseen: 0 } }) } });

test('MM-Fit：報告的每一段（照拍攝角度數次數剛好／差 1／差 2 以上、試算門檻、報的錯、深度四捨五入）', () => {
    const sets = [
        one(10, 'kneel', [many(10, ['sag'], 71.5), 'side'], [many(9), 'side']),
        one(10, 'full', [many(10), 'oblique'], [many(12, ['pike'], 100, 'close'), 'side']),
        one(8, 'full', [many(7), 'side'], null),
        one(10, 'full', [[], 'front'], [many(3), 'oblique'])
    ];
    assert.deepEqual(sideModels(sets), { A: 'lite', B: 'yolo-n' });
    const counts = countRows(sets);
    const find = (side, view) => counts.find(r => r.side === side && r.view === view);
    assert.deepEqual(find('A', null), { side: 'A', view: null, n: 4, exact: 2, off1: 1, off2: 1, truth: 38, counted: 27 });
    assert.deepEqual(find('A', 'side'), { side: 'A', view: 'side', n: 2, exact: 1, off1: 1, off2: 0, truth: 18, counted: 17 });
    assert.deepEqual(find('A', 'front'), { side: 'A', view: 'front', n: 1, exact: 0, off1: 0, off2: 1, truth: 10, counted: 0 });
    assert.deepEqual(find('B', 'side'), { side: 'B', view: 'side', n: 2, exact: 0, off1: 1, off2: 1, truth: 20, counted: 21 });
    assert.equal(find('B', 'front'), undefined, '沒有的組合不列');

    // 試算：只看側面、斜側面的組（正面那組 A 不算進去）
    const lower = [
        one(10, 'kneel', [many(10), 'side'], [many(10), 'side']),
        one(10, 'full', [many(11), 'oblique'], [many(10), 'side']),
        one(8, 'full', [many(8), 'side'], null),
        one(10, 'full', [many(4), 'front'], [many(10), 'oblique'])
    ];
    const trials = [{ up: 150, sets }, { up: 140, sets: lower }];
    const rows = trialRows(trials);
    assert.deepEqual(rows.find(r => r.up === 150 && r.side === 'A'), { up: 150, side: 'A', n: 3, exact: 2, under: 1, over: 0, truth: 28, counted: 27 });
    assert.deepEqual(rows.find(r => r.up === 140 && r.side === 'A'), { up: 140, side: 'A', n: 3, exact: 2, under: 0, over: 1, truth: 28, counted: 29 });
    assert.deepEqual(rows.find(r => r.up === 140 && r.side === 'B'), { up: 140, side: 'B', n: 3, exact: 3, under: 0, over: 0, truth: 30, counted: 30 });
    const reps = repRows(sets);
    const kneelA = reps.find(r => r.side === 'A' && r.posture === 'kneel');
    assert.equal(kneelA.n, 10);
    assert.equal(kneelA.clean, 0);
    assert.equal(kneelA.errors.get('sag'), 10);
    assert.equal(kneelA.median, 72);
    assert.deepEqual(reps.find(r => r.side === 'B' && r.posture === 'full').depth, { good: 3, close: 12, shallow: 0 });

    const text = reportLines({ sets, skipped: [{ file: 'x', why: '檔名不對' }], trials }).join('\n');
    for (const s of ['伏地挺身 4 組（1 段錄影；跪姿 1 組、標準 3 組）、標註共 38 下', '跳過 1 個（檔名不對）', 'A MediaPipe lite、B YOLO26n',
        '| A MediaPipe lite | 全部 | 4 | 2／4（50%） | 1 | 1 | 38 | 27 |', '| A MediaPipe lite | 正面（網站請人側身，照設計不數） | 1 | 0／1（0%） | 0 | 1 | 10 | 0 |',
        '| 150°（現在） | A MediaPipe lite | 3 | 2／3（66.7%） | 1 | 0 | 28 | 27 |', '| 140° | B YOLO26n | 3 | 3／3（100%） | 0 | 0 | 30 | 30 |',
        '| A MediaPipe lite | 跪姿 | 10 | 0／10（0%） | 塌腰 10 |', '| B YOLO26n | 標準 | 3 | 12 | 0 | 100° |',
        '| w01 | 1000 | 跪姿 | 10 | 10（塌腰 10） | 側面 | 25% | 9 | 側面 | 0% |', '| w01 | 800 | 標準 | 8 | 7 | 側面 | 25% | — | — | — |']) {
        assert.ok(text.includes(s), '報告裡要有：' + s);
    }
    assert.ok(!reportLines({ sets, skipped: [] }).join('\n').includes('## 2. 伸直的門檻'), '沒有試算就不列那一段');
});

// 手臂伸不直的人：每一格的手肘最多彎到 maxDeg（把手腕繞著手肘轉回來；角度和網站一樣用畫面上的像素算）
// MM-Fit 側面拍的組很多人伸直時只有 135～148°（12/9），合成的火柴人會伸到 180°，用這個做出「門檻放低才數得到」的錄製檔
function capElbows(text, maxDeg) {
    const rec = JSON.parse(text);
    const W = rec.meta.videoWidth, H = rec.meta.videoHeight;
    for (const f of rec.frames) {
        if (!f.landmarks) continue;
        for (const [s, e, w] of [[11, 13, 15], [12, 14, 16]]) {
            const S = f.landmarks[s], E = f.landmarks[e], Wr = f.landmarks[w];
            const ux = (S[0] - E[0]) * W, uy = (S[1] - E[1]) * H, vx = (Wr[0] - E[0]) * W, vy = (Wr[1] - E[1]) * H;
            const angle = Math.acos(Math.max(-1, Math.min(1, (ux * vx + uy * vy) / Math.hypot(ux, uy) / Math.hypot(vx, vy)))) * 180 / Math.PI;
            if (angle <= maxDeg) continue;
            // 往肩膀那邊轉（angle − maxDeg）度
            const turn = (angle - maxDeg) * Math.PI / 180 * (ux * vy - uy * vx > 0 ? -1 : 1);
            const c = Math.cos(turn), n = Math.sin(turn);
            Wr[0] = E[0] + (vx * c - vy * n) / W;
            Wr[1] = E[1] + (vx * n + vy * c) / H;
        }
    }
    return JSON.stringify(rec);
}

test('MM-Fit：手臂伸不直（最多 142°）的人，網站現在一下都不數；試算門檻放到 140° 以下就數得到（每個門檻真的重算）', async () => {
    const stiff = capElbows(syntheticSet('P', 'pushup', 'good').text, 142);
    const dir = await folders({ 'w04_labels.csv': '100,700,10,pushups\n' }, { 'w04_pushups_100_A.json': stiff });
    const log = console.log;
    console.log = () => {};
    try {
        assert.equal((await analyzeFile(stiff)).items.length, 0, '現在要 150° 才算伸直');
        const out = join(dir, 'report.md');
        await main([join(dir, 'labels'), join(dir, 'rec'), '--out', out]);
        const text = await readFile(out, 'utf8');
        for (const [up, got] of [[150, '0／1（0%） | 1 | 0 | 10 | 0'], [145, '0／1（0%） | 1 | 0 | 10 | 0'], [140, '1／1（100%） | 0 | 0 | 10 | 10'],
            [135, '1／1（100%） | 0 | 0 | 10 | 10'], [130, '1／1（100%） | 0 | 0 | 10 | 10']]) {
            assert.ok(text.includes('| ' + up + '°' + (up === 150 ? '（現在）' : '') + ' | A MediaPipe（檔案沒寫模型） | 1 | ' + got + ' |'), up + '°');
        }
        assert.equal(PUSHUP_CONFIG.up, UP_TRIALS[0]);
    } finally {
        console.log = log;
        await rm(dir, { recursive: true, force: true });
    }
});

test('MM-Fit：命令列（存報告、參數不對、對不到任何一組）', async () => {
    const dir = await folders({ 'w03_labels.csv': '100,700,10,pushups\n' }, { 'w03_pushups_100_A.json': syntheticSet('P', 'pushup', 'good').text });
    const out = join(dir, 'report.md');
    const log = console.log, error = console.error;
    const said = [];
    console.log = console.error = (...a) => said.push(a.join(' '));
    try {
        process.exitCode = 0;
        await main([join(dir, 'labels'), join(dir, 'rec'), '--out', out]);
        assert.equal(process.exitCode, 0);
        const text = await readFile(out, 'utf8');
        assert.match(text, /伏地挺身 1 組/);
        assert.match(text, /\| w03 \| 100 \| 標準 \| 10 \| 10 \| 側面 \| 0% \|/);
        for (const up of UP_TRIALS) assert.match(text, new RegExp('\\| ' + up + '°(（現在）)? \\| A MediaPipe（檔案沒寫模型） \\| 1 \\| 1／1（100%） \\|'), up + '°');
        assert.equal(PUSHUP_CONFIG.up, UP_TRIALS[0], '算完門檻改回來');
        for (const args of [[], [join(dir, 'labels')], [join(dir, 'labels'), join(dir, 'rec'), '--out'], [join(dir, 'labels'), join(dir, 'nope')]]) {
            process.exitCode = 0;
            await main(args);
            assert.equal(process.exitCode, 1, JSON.stringify(args));
        }
        process.exitCode = 0;
        await main([join(dir, 'rec'), join(dir, 'rec')]);
        assert.equal(process.exitCode, 1);
        assert.match(said.at(-1), /對不到任何一組伏地挺身/);
    } finally {
        console.log = log;
        console.error = error;
        process.exitCode = 0;
        await rm(dir, { recursive: true, force: true });
    }
});
