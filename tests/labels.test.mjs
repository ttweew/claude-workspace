// 標好答案的錄製檔（12/5，js/data/labels.js、tools/dataset.mjs）：模型對照頁一下一下標好答案 → AI 模型的資料表
//   檢查標記（外面來的檔案可能被改過：動作、代號、每一下的標記和時間、太多下）、照時間配對、模型對照頁的標記 → meta.labels、
//   合成的錄製檔整個流程（和實測檔放一起、重標的以最後下載的為準、YOLO 判斷不了的、沒數到的、被改壞的說原因）、訓練的命令列
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { LABEL_MAX, hasLabels, labelInfo, labeledItems, labelReps } from '../js/data/labels.js';
import { parseRecording, analyzeRecording } from '../js/data/replay-core.js';
import { buildDataset, summaryLines } from '../tools/dataset.mjs';
import { syntheticSet } from './synthetic-sets.mjs';

const meta = (labels, workout = 'squat') => ({ workout, labels });
const rep = (start, end, condition = 'good') => ({ start, end, condition });
const one = [rep(1, 2)];

test('標記：動作、代號、每一下的標記和時間都對才算；任何一處被改過整份不算', () => {
    assert.deepEqual(labelInfo(meta({ subject: 'C1', reps: [rep(1, 2.5), rep(3, 4.2, 'heel')] })), {
        subject: 'C1', workout: 'squat',
        reps: [{ start: 1, end: 2.5, condition: 'good', name: '做對' }, { start: 3, end: 4.2, condition: 'heel', name: '故意腳跟離地' }]
    });
    assert.equal(labelInfo(meta({ subject: 'K9', reps: [rep(0, 10, 'sag')] }, 'plank')).reps[0].name, '故意塌腰');
    // 剛好 LABEL_MAX 下可以
    assert.equal(labelInfo(meta({ subject: 'C1', reps: Array.from({ length: LABEL_MAX }, (_, i) => rep(i, i + 0.5)) })).reps.length, LABEL_MAX);
    const bad = [
        null, 'x', {}, { workout: 'squat' }, meta(null), meta([]), meta('C1'),
        // 動作：不在清單、自由模式（沒有標記可以選）、查得到東西的名字
        meta({ subject: 'C1', reps: one }, 'constructor'), meta({ subject: 'C1', reps: one }, 'free'), meta({ subject: 'C1', reps: one }, '__proto__'),
        // 代號：要是整理過的（只有英文字母和數字、大寫、最多 8 個字）；名字、物件不行
        ...['c1', '', '王小明', 'ABCDEFGHI', 'C 1', { toString: () => 'C1' }, ['C1'], 1].map(subject => meta({ subject, reps: one })),
        // 每一下：沒有、不是陣列、太多下
        meta({ subject: 'C1' }), meta({ subject: 'C1', reps: [] }), meta({ subject: 'C1', reps: 'x' }),
        meta({ subject: 'C1', reps: Array.from({ length: LABEL_MAX + 1 }, (_, i) => rep(i, i + 0.5)) }),
        // 標記不在這個動作的清單（棒式的塌腰、查得到東西的名字）；時間不是數字、倒過來、負的、無限大；壞掉的一下
        ...[rep(3, 4, 'sag'), rep(1, 2, 'constructor'), rep(1, 2, 'toString'), rep(1, 2, ''), rep('1', 2), rep(1, null), rep(2, 1), rep(-1, 1),
            rep(1, Infinity), rep(NaN, 1), null, 'good'].map(r => meta({ subject: 'C1', reps: [rep(0, 0.5), r] }))
    ];
    for (const m of bad) assert.equal(labelInfo(m), null, JSON.stringify(m));
    // 有沒有標：自己的欄位才算（原型上的不算）；內容對不對是 labelInfo 的事
    assert.equal(hasLabels({ labels: null }), true);
    assert.equal(hasLabels({}), false);
    assert.equal(hasLabels(Object.create({ labels: {} })), false);
    assert.equal(hasLabels(null), false);
});

test('照時間配對：重疊超過短的那一下的一半才算同一下；標了沒數到、數到沒標的都不算', () => {
    const info = labelInfo(meta({ subject: 'C1', reps: [rep(1, 3), rep(4, 6, 'heel'), rep(10, 12, 'lean')] }));
    const items = [{ start: 1.2, end: 3.1, id: 'a' }, { start: 4.5, end: 6.4, id: 'b' }, { start: 7, end: 9, id: 'c' }];
    assert.deepEqual(labeledItems(info, items).map(x => [x.item.id, x.condition, x.name]), [['a', 'good', '做對'], ['b', 'heel', '故意腳跟離地']]);
    // 兩下都只碰到一點點（不到短的那一下的一半）
    assert.deepEqual(labeledItems(info, [{ start: 2.8, end: 4.4 }]), []);
    assert.deepEqual(labeledItems(info, null), []);
});

test('模型對照頁的標記 → meta.labels：時間用模型 A 的那一下，A 沒數到用 B 的；「—（不算）」、時間壞掉、兩邊都沒有的不放', () => {
    const reps = { a: [{ start: 1, end: 2 }, { start: 5, end: 6 }], b: [{ start: 1.1, end: 2.1 }, { start: 3, end: 4 }, { start: NaN, end: 7 }] };
    const pairs = [{ a: 0, b: 0 }, { a: null, b: 1 }, { a: 1, b: null }, { a: null, b: 2 }, { a: null, b: null }];
    assert.deepEqual(labelReps(pairs, ['good', 'heel', '', 'lean', 'good'], reps), [rep(1, 2), rep(3, 4, 'heel')]);
    assert.deepEqual(labelReps(pairs, ['good', 'heel', 'lean', '', ''], reps, 'b'), [rep(1.1, 2.1), rep(3, 4, 'heel'), rep(5, 6, 'lean')]);
    assert.deepEqual(labelReps(null, null, reps), []);
});

// 合成的錄製檔（tests/synthetic-sets.mjs，火柴人，不是真人）改成標好答案的：拿掉實測資訊，每一下照網站算到的時間標
// conditions 照順序輪流標；extra：另外改的 meta（例如錄的模型）
async function labeled(set, subject, conditions, extra = {}) {
    const rec = JSON.parse(set.text);
    delete rec.meta.test;
    Object.assign(rec.meta, extra);
    const parsed = parseRecording(JSON.stringify(rec));
    const r = await analyzeRecording(parsed, parsed.meta.videoWidth, parsed.meta.videoHeight, { workout: parsed.meta.workout });
    rec.meta.labels = { subject, reps: r.reps.map((x, i) => rep(x.start, x.end, conditions[i % conditions.length])) };
    return rec;
}

test('標好答案的錄製檔 → 資料表：和實測檔放一起；每一下的標記是標的答案；重標的以最後下載的為準；YOLO 判斷不了的、沒數到的、被改壞的', async () => {
    const first = await labeled(syntheticSet('E', 'squat', 'heel', 1), 'C1', ['good', 'heel']);
    // 同一段影片重標一次、後下載：第 1 下改成上身前傾，另外在影片一開始（還站著、網站沒數到的地方）多標一下
    const again = structuredClone(first);
    again.meta.startedAt = '2026-12-05T09:00:00.000Z';
    again.meta.labels.reps[0].condition = 'lean';
    again.meta.labels.reps.unshift(rep(0, 0.5));
    // YOLO 錄的弓箭步：前膝超過腳尖要看腳尖，YOLO 沒有腳，判斷不了（和實測檔一樣標 blind）
    const lunge = await labeled(syntheticSet('E', 'lunge', 'knee', 1), 'C2', ['knee', 'good'], { model: 'yolo26n-pose' });
    // 被改過：代號換成名字
    const tampered = structuredClone(first);
    tampered.meta.labels.subject = '王小明';
    const r = await buildDataset([
        { name: 'labeled_C1_A.json', text: JSON.stringify(first) },
        syntheticSet('E', 'squat', 'good', 1),
        { name: 'labeled_C1_A (1).json', text: JSON.stringify(again) },
        { name: 'labeled_C2_A.json', text: JSON.stringify(lunge) },
        { name: 'labeled_X.json', text: JSON.stringify(tampered) }
    ]);
    assert.deepEqual(r.failed, [{ name: 'labeled_X.json', why: '標好的答案對不上（動作、代號、每一下的標記或時間不對），檔案可能被修改或損壞' }]);
    assert.equal(r.redos, 0);
    // 實測檔在前面；標好的照檔名的順序，重標的只留後下載的那一份
    assert.deepEqual([...new Set(r.rows.map(x => x.file))], ['synthetic_E_squat_good_1.json', 'labeled_C1_A (1).json', 'labeled_C2_A.json']);
    const c1 = r.rows.filter(x => x.subject === 'C1');
    assert.deepEqual(c1.map(x => x.condition), ['lean', 'heel', 'good', 'heel', 'good']);
    assert.deepEqual(c1.map(x => x.conditionName), ['故意上身前傾', '故意腳跟離地', '做對', '故意腳跟離地', '做對']);
    assert.deepEqual(c1.map(x => x.n), [1, 2, 3, 4, 5]);
    assert.ok(c1.every(x => x.workout === 'squat' && x.synthetic && !x.blind));
    for (const x of c1) for (const k of ['min', 'seconds', 'similarity', 'sway', 'stalls', 'lean', 'heel']) assert.equal(typeof x.features[k], 'number', x.n + ' ' + k);
    // 規則的判斷另外一欄（故意腳跟離地的那一組，網站每一下都報腳跟離地，標的答案不一樣也照實記）
    assert.ok(c1.filter(x => x.condition === 'good').some(x => x.ruleErrors.includes('heel')));
    const c2 = r.rows.filter(x => x.subject === 'C2');
    assert.ok(c2.length >= 4, '弓箭步 ' + c2.length + ' 下');
    assert.ok(c2.every(x => x.workout === 'lunge' && x.blind === (x.condition === 'knee')));
    assert.deepEqual(r.labels, { files: 2, rows: c1.length + c2.length, missed: 1, relabeled: 1 });
    const lines = summaryLines(r);
    assert.equal(lines[0], 'AI 模型的資料：' + r.rows.length + ' 列（受測者：C1、C2、E）');
    assert.ok(lines.includes('標好答案的錄製檔 2 份：' + (c1.length + c2.length) + ' 列（模型對照頁一下一下標的）'), lines.join('\n'));
    assert.ok(lines.includes('  標了但重算時沒數到的 1 個沒有放進來'), lines.join('\n'));
    assert.ok(lines.includes('  同一段影片標了好幾次：1 份沒有放進來（以最後下載的為準）'), lines.join('\n'));
    assert.ok(lines.includes('沒有讀到 labeled_X.json：標好的答案對不上（動作、代號、每一下的標記或時間不對），檔案可能被修改或損壞'));
    // 沒有標好的檔案：不多印
    assert.ok(!summaryLines(await buildDataset([syntheticSet('E', 'plank', 'good', 1)])).some(l => /標好答案/.test(l)));
});

test('訓練的命令列：資料夾裡放標好答案的錄製檔，讀得到、印出幾份，照代號分訓練和測試', async () => {
    const run = promisify(execFile);
    const tool = fileURLToPath(new URL('../tools/train.mjs', import.meta.url));
    const dir = await mkdtemp(join(tmpdir(), 'labels-'));
    try {
        // 兩段深蹲：兩個人都有做對、腳跟離地（測試的標記訓練時要看過，不然不訓練）
        await writeFile(join(dir, 'labeled_C1_A.json'), JSON.stringify(await labeled(syntheticSet('E', 'squat', 'heel', 1), 'C1', ['good', 'heel'])));
        await writeFile(join(dir, 'labeled_C2_A.json'), JSON.stringify(await labeled(syntheticSet('F', 'squat', 'good', 1), 'C2', ['heel', 'good'])));
        const { stdout } = await run(process.execPath, [tool, dir, '--test', 'C2'], { maxBuffer: 1 << 24 });
        assert.match(stdout, /^標好答案的錄製檔 2 份：15 列（模型對照頁一下一下標的）\n訓練：C1（5 列）；測試：C2（10 列）\n/);
        assert.match(stdout, /\n {2}AI 模型：猜對種類 \d+／10/);
    } finally {
        await rm(dir, { recursive: true, force: true });
    }
});
