// 網站的 AI 加真人資料會不會變好（12/15，tools/real-mix.mjs）：只用火柴人（tests/synthetic-sets.mjs）當「真人」的錄製檔
//   做出來的錯誤量起來是那一種錯、大小對；站直的格子不改；檔名、格式不對的不讀；比的結果和報告的樣子
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseRecording, analyzeRecording } from '../js/data/replay-core.js';
import { bendDegrees } from '../js/analysis/form.js';
import { syntheticSet } from './synthetic-sets.mjs';
import {
    leanRecording, facingOf, squatAmount, MADE, realRows, VARIANTS, compareReal, reportLines, addPerClass, main, rowsTable, readRowsTable, ROWS_SOURCE
} from '../tools/real-mix.mjs';

const recordingOf = (workout, subject = 'A') => parseRecording(syntheticSet(subject, workout, 'good').text);
// 工具實際用的做法（MADE：做多大也一起測）
const made = (workout, condition) => MADE[workout].find(m => m.condition === condition).make;
const repsOf = async (parsed, workout) => (await analyzeRecording(parsed, parsed.meta.videoWidth, parsed.meta.videoHeight, { workout })).reps;
const median = list => { const s = [...list].sort((a, b) => a - b); return s[s.length >> 1]; };
// 每一下的特徵（持續 0.4 秒的最大值，features.js）：做出來的減掉原本的
const featureGain = async (workout, make, key) => {
    const parsed = recordingOf(workout);
    const before = await repsOf(parsed, workout), after = await repsOf(make(parsed), workout);
    assert.equal(after.length, before.length, '做出來的錯不影響數次數');
    return before.map((r, i) => after[i].features[key] - r.features[key]);
};

test('做出來的上身前傾：蹲下去時上身多轉 35°，每一下量到的前傾多 30～40°；站直的格子不改', async () => {
    const gains = await featureGain('squat', made('squat', 'lean'), 'lean');
    assert.ok(gains.every(g => g > 30 && g < 40), gains.join(', '));
    // 面向左邊（左右翻過來）也是往前倒
    const flip = p => ({ ...p, frames: p.frames.map(f => (f.raw ? { ...f, raw: f.raw.map(q => ({ ...q, x: 1 - q.x })) } : f)) });
    const flipped = await featureGain('squat', p => leanRecording(flip(p), 35), 'lean');
    assert.ok(flipped.every(g => g > 30 && g < 40), '面向左邊：' + flipped.join(', '));
    const parsed = recordingOf('squat'), leaned = leanRecording(parsed, 35);
    const W = parsed.meta.videoWidth, H = parsed.meta.videoHeight;
    const standing = parsed.frames.filter(f => f.raw && squatAmount(f.raw, W, H) === 0);
    assert.ok(standing.length > 50);
    for (const f of standing) assert.deepEqual(leaned.frames[parsed.frames.indexOf(f)].raw, f.raw);
});

test('做出來的腳跟離地：每一下量到的腳跟多 25～35%（小腿長）', async () => {
    const gains = await featureGain('squat', made('squat', 'heel'), 'heel');
    assert.ok(gains.every(g => g > 25 && g < 35), gains.join(', '));
});

test('做出來的塌腰、屁股太高：髖往下、往上 12%，每一下量到身體彎約 27°', async () => {
    const want = bendDegrees(0.12);
    const parsed = recordingOf('pushup');
    for (const key of ['sag', 'pike']) {
        const reps = await repsOf(made('pushup', key)(parsed), 'pushup');
        assert.ok(reps.length >= 9, key + ' 數到 ' + reps.length + ' 下');
        const v = median(reps.map(r => r.features[key]));
        assert.ok(Math.abs(v - want) < 4, key + ' ' + v + '（' + want + '）');
    }
});

test('面向：腳尖在腳跟的右邊是 1，左右翻過來是 -1', () => {
    const parsed = recordingOf('squat');
    const flip = { ...parsed, frames: parsed.frames.map(f => (f.raw ? { ...f, raw: f.raw.map(p => ({ ...p, x: 1 - p.x })) } : f)) };
    assert.deepEqual([facingOf(parsed), facingOf(flip)].sort(), [-1, 1]);
});

test('每個動作做哪幾種錯：深蹲上身前傾、腳跟離地；伏地挺身塌腰、屁股太高', () => {
    assert.deepEqual(Object.fromEntries(Object.entries(MADE).map(([w, list]) => [w, list.map(m => m.condition)])),
        { squat: ['lean', 'heel'], pushup: ['sag', 'pike'] });
});

test('真人的資料：只讀做對、側面、模型 A 的錄製檔（檔名照資料集的格式），每一段算原本的和做出來的錯；格式不對的寫原因', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'real-mix-'));
    try {
        const files = {
            'subject_001_squat_good_side_A.json': syntheticSet('A', 'squat', 'good').text,
            'subject_002_squat_good_side_A.json': syntheticSet('B', 'squat', 'good').text,
            'subject_001_push_up_good_side_A.json': syntheticSet('A', 'pushup', 'good').text,
            // 不要的：做錯、正面、模型 B、自動跑時另外存的、不認得的檔名
            'subject_001_squat_bad_side_A.json': syntheticSet('A', 'squat', 'heel').text,
            'subject_001_squat_good_front_A.json': syntheticSet('A', 'squat', 'good').text,
            'subject_001_squat_good_side_B.json': syntheticSet('A', 'squat', 'good').text,
            'subject_001_squat_good_side_run.json': '{}',
            'constructor.json': '{}',
            // 檔名對、內容不對
            'subject_003_squat_good_side_A.json': '{"not": "a recording"}',
            'subject_004_push_up_good_side_A.json': syntheticSet('C', 'squat', 'good').text
        };
        for (const [name, text] of Object.entries(files)) await writeFile(join(dir, name), text);
        const { rows, skipped } = await realRows(dir);
        assert.deepEqual(skipped.map(s => s.file), ['subject_003_squat_good_side_A.json', 'subject_004_push_up_good_side_A.json']);
        assert.deepEqual(skipped.map(s => s.why), ['不是網站的錄製檔', '動作不對或沒有記錄畫面大小']);
        const count = (w, s, c) => rows.filter(r => r.workout === w && r.subject === s && r.condition === c).length;
        for (const c of ['good', 'lean', 'heel']) {
            assert.equal(count('squat', 's001', c), 10, 'A 的深蹲 ' + c);
            assert.equal(count('squat', 's002', c), 10, 'B 的深蹲 ' + c);
        }
        for (const c of ['good', 'sag', 'pike']) assert.equal(count('pushup', 's001', c), 10, '伏地挺身 ' + c);
        assert.equal(rows.length, 90);
        assert.ok(rows.some(r => r.file === 'subject_001_squat_good_side_A.json+lean'));
    } finally {
        await rm(dir, { recursive: true, force: true });
    }
});

// 手寫的資料表：每一下只有一個數字，做對 0～10、錯的 30～40（每一位都一樣分得開）
const fakeRows = (workout, subjects, error, synthetic = false) => subjects.flatMap(s => [0, 1, 2, 3, 4].flatMap(i => [
    { subject: s, workout, condition: 'good', features: { [error]: i * 2 }, ruleErrors: [], synthetic },
    { subject: s, workout, condition: error, features: { [error]: 30 + i * 2 }, ruleErrors: [error], synthetic }
]));

test('比：每次留一位、每種訓練法、規則；另外的資料只在深蹲比', () => {
    const real = fakeRows('squat', ['s001', 's002', 's003'], 'lean').concat(fakeRows('pushup', ['s001', 's002'], 'sag'));
    const syn = fakeRows('squat', ['A', 'B'], 'heel', true).concat(fakeRows('pushup', ['A', 'B'], 'pike', true));
    const externals = { alex: [{ subject: 'alex', workout: 'squat', condition: 'heel', features: { heel: 50 }, ruleErrors: ['heel'] }], zenodo: [], ec3d: [] };
    const c = compareReal({ real, synTrain: syn, synTest: syn, externals });
    assert.deepEqual(Object.keys(c), ['squat', 'pushup']);
    assert.equal(c.squat.subjects, 3);
    assert.deepEqual(c.squat.counts, { good: 15, lean: 15 });
    assert.deepEqual(c.squat.results.map(r => r.variant.id), VARIANTS.map(v => v.id));
    // 真人的錯（前傾）只有「做出來的錯」的訓練法看過：只有火柴人、只加做對的，前傾一下都猜不對
    const lean = id => c.squat.results.find(r => r.variant.id === id).perClass.lean;
    assert.deepEqual([lean('synthetic').hit, lean('good').hit, lean('made').hit, lean('realOnly').hit], [0, 0, 15, 15]);
    assert.equal(c.squat.rules.real.kind, 30, '規則看的是每一下報的錯');
    assert.deepEqual(Object.keys(c.squat.rules.external), ['alex'], '沒有資料的不比');
    assert.deepEqual(c.squat.rules.external.alex.heel, { hit: 1, n: 1 });
    assert.deepEqual(c.pushup.results[0].external, {}, '伏地挺身沒有另外的資料');
    const lines = reportLines(c, { skipped: [{ file: 'x.json', why: '壞掉' }] });
    assert.ok(lines.includes('## 深蹲') && lines.includes('## 伏地挺身'));
    assert.ok(lines.includes('3 位、做對 15 下、做出來的上身前傾 15 下。'), lines.join('\n'));
    assert.ok(lines.some(l => l.startsWith('| 訓練法 | Mendeley 沒看過的人：全部 | 做對 | 上身前傾（做出來的） | 火柴人 I、J、K | ALEX：腳跟離地抓到 | ALEX：腳掌貼地被說腳跟離地 |')));
    assert.ok(lines.some(l => l.startsWith('| 只有火柴人（網站現在的） | ')));
    assert.ok(lines.some(l => l.startsWith('| 規則（不用訓練） | 30／30（100%） | ')));
    assert.ok(lines.includes('沒算的檔案：x.json（壞掉）。'));
});

test('每一種標記加起來', () => {
    assert.deepEqual(addPerClass([{ perClass: { good: { hit: 1, n: 2 } } }, { perClass: { good: { hit: 2, n: 2 }, lean: { hit: 0, n: 1 } } }, {}]),
        { good: { hit: 3, n: 4 }, lean: { hit: 0, n: 1 } });
});

test('命令列：參數不對、資料夾裡沒有能用的錄製檔，結束代碼是 1', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'real-mix-cli-'));
    const errors = [];
    const err = console.error;
    console.error = (...a) => errors.push(a.join(' '));
    try {
        for (const args of [[], [dir, '--nope', 'x'], [dir, '--out'], [dir, dir]]) {
            process.exitCode = 0;
            await main(args);
            assert.equal(process.exitCode, 1, JSON.stringify(args));
        }
        process.exitCode = 0;
        await main([dir]);
        assert.equal(process.exitCode, 1, '空的資料夾');
        assert.ok(errors.some(e => e.includes('沒有可以用的錄製檔')));
    } finally {
        console.error = err;
        process.exitCode = 0;
        await rm(dir, { recursive: true, force: true });
    }
});

test('資料表（12/15 第 2 步，tools/train.mjs --real 讀）：存了再讀回來一模一樣；每一筆都比對清單、數字的樣子，不對就整份不用', () => {
    const rows = [
        { file: 'subject_001_squat_good_side_A.json', subject: 's001', workout: 'squat', condition: 'good', conditionName: '', n: 1,
            features: { min: 85, seconds: 2.1, similarity: 93, sway: 2.4, stalls: 0, lean: 31.2, heel: null }, ruleErrors: [], synthetic: false },
        { file: 'subject_001_squat_good_side_A.json+heel', subject: 's001', workout: 'squat', condition: 'heel', conditionName: '', n: 1,
            features: { min: 85, seconds: 2.1, similarity: 93, sway: 2.4, stalls: 0, lean: 31.2, heel: 29.5 }, ruleErrors: ['heel'], synthetic: false },
        { file: 'subject_002_push_up_good_side_A.json+pike', subject: 's002', workout: 'pushup', condition: 'pike', conditionName: '', n: 3,
            features: { min: 80, seconds: 1.5, similarity: 88, stalls: 1, sag: -27, pike: 27 }, ruleErrors: ['pike'], synthetic: false }
    ];
    const table = rowsTable(rows);
    assert.equal(table.source, ROWS_SOURCE);
    assert.match(ROWS_SOURCE, /CC BY 4\.0/);
    assert.deepEqual(table.rows.map(r => r.f), ['subject_001_squat', 'subject_001_squat+heel', 'subject_002_push_up+pike']);
    const back = readRowsTable(JSON.stringify(table));
    assert.deepEqual(back.map(r => ({ ...r, file: '' })), rows.map(r => ({ ...r, file: '' })));
    const bad = (edit, why) => {
        const t = JSON.parse(JSON.stringify(table));
        edit(t);
        assert.throws(() => readRowsTable(JSON.stringify(t)), e => e.message.includes(why), why);
    };
    assert.throws(() => readRowsTable('not json'), /不是 JSON/);
    bad(t => { t.version = 2; }, '不是 tools/real-mix.mjs --rows 存的資料表');
    bad(t => { t.rows = []; }, '不是 tools/real-mix.mjs --rows 存的資料表');
    bad(t => { t.rows[0].w = 'constructor'; }, '第 1 筆的動作不認得');
    bad(t => { t.rows[0].w = 'lunge'; }, '第 1 筆的動作不認得');
    bad(t => { t.rows[1].c = 'knee'; }, '第 2 筆的標記不認得');
    bad(t => { t.rows[1].c = '__proto__'; }, '第 2 筆的標記不認得');
    bad(t => { t.rows[0].s = 'Alice'; }, '第 1 筆的代號、來源不對');
    bad(t => { t.rows[0].f = '../secret'; }, '第 1 筆的代號、來源不對');
    bad(t => { t.rows[2].n = 0; }, '第 3 筆的第幾下不對');
    bad(t => { t.rows[2].x = null; }, '第 3 筆沒有特徵');
    bad(t => { t.rows[2].x.sag = 'NaN'; }, '第 3 筆的「sag」不是數字');
    bad(t => { t.rows[2].x.sag = 1e9; }, '第 3 筆的「sag」不是數字');
    bad(t => { t.rows[2].e = ['constructor']; }, '第 3 筆的規則報的錯不認得');
    bad(t => { t.rows[2].e = ['heel']; }, '第 3 筆的規則報的錯不認得');
    // 多出來的特徵不讀，少的當作量不到
    const t = JSON.parse(JSON.stringify(table));
    t.rows[0].x = { lean: 31.2, extra: 5 };
    assert.deepEqual(readRowsTable(JSON.stringify(t))[0].features, { min: null, seconds: null, similarity: null, sway: null, stalls: null, lean: 31.2, heel: null });
});
