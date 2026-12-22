// 交叉驗證（11/3 保養）：每次留一位受測者當測試、其他人訓練（tools/train.mjs 的 crossValidate）
//   每一下剛好被猜過一次、每一次都沒混到、同樣的資料結果一樣、混到就停、受測者太少就停、命令列 --cv
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { crossValidate, foldTotals, cvLines } from '../tools/train.mjs';
import { buildDataset } from '../tools/dataset.mjs';
import { datasetRows } from '../js/data/dataset.js';
import { testInfo } from '../js/data/test-mode.js';
import { syntheticSubject } from './synthetic-sets.mjs';

const OPTIONS = { trees: 30 };
let rows;
test.before(async () => {
    ({ rows } = await buildDataset(['A', 'B', 'C'].flatMap(s => syntheticSubject(s, ['squat', 'plank']))));
});

test('每一位輪流當測試：每一下剛好被猜過一次，訓練裡沒有測試的那位', () => {
    const folds = crossValidate(rows, OPTIONS);
    assert.deepEqual(folds.map(f => f.subject), ['A', 'B', 'C']);
    for (const f of folds) {
        assert.deepEqual(f.problems, []);
        for (const r of f.results) {
            const all = rows.filter(x => x.workout === r.workout);
            const mine = all.filter(x => x.subject === f.subject);
            assert.equal(r.test, mine.length, f.subject + ' ' + r.workout);
            assert.equal(r.train, all.length - mine.length);
        }
    }
    const totals = foldTotals(folds);
    assert.deepEqual(totals.map(t => [t.workout, t.test, t.forest.n, t.rules.n]), [['squat', 60, 60, 60], ['plank', 9, 9, 9]]);
    // 規則不用訓練：加起來就是每一下的規則判斷各算一次
    assert.equal(totals[0].rules.wrong.n, rows.filter(r => r.workout === 'squat' && r.condition !== 'good').length);
    // 學到的門檻：每一次的最低、最高
    const lean = totals[0].limits.find(l => l.id === 'lean');
    assert.ok(lean.low <= lean.high && lean.rule === 50);
});

test('同樣的資料、同樣的 seed，交叉驗證的結果一模一樣（換 seed 長出的森林不一樣）', () => {
    const strip = folds => JSON.stringify(foldTotals(folds));
    assert.equal(strip(crossValidate(rows, OPTIONS)), strip(crossValidate(rows, OPTIONS)));
    const a = crossValidate(rows, OPTIONS)[0].results[0].model, b = crossValidate(rows, { ...OPTIONS, seed: 2 })[0].results[0].model;
    assert.notEqual(JSON.stringify(a.trees), JSON.stringify(b.trees));
});

test('混到就停：同一個檔案被當成兩位受測者；受測者只有一位', () => {
    const one = (subject, file) => datasetRows(testInfo({ workout: 'squat', test: { subject, condition: 'good' } }), [{ features: { lean: 30 } }], { file })[0];
    assert.throws(() => crossValidate([one('A', 'same.json'), one('B', 'same.json')]), /A 當測試時混到了：同一個檔案兩邊都有：same\.json/);
    assert.throws(() => crossValidate([one('A', 'a.json')]), /受測者要 2 位以上/);
    // 測試的標記訓練沒有（只有一位做了棒式）：照樣算，問題寫在那一次
    const lone = datasetRows(testInfo({ workout: 'plank', test: { subject: 'B', condition: 'sag' } }), [{ features: { sag: 20 } }], { file: 'p.json' });
    const folds = crossValidate([one('A', 'a.json'), one('B', 'b.json'), ...lone], OPTIONS);
    assert.deepEqual(folds.map(f => f.problems), [[], ['測試資料有、訓練資料沒有的標記：棒式 故意塌腰']]);
});

test('給人看的幾行：每一位的正確率、每個動作、全部', () => {
    const lines = cvLines(crossValidate(rows, OPTIONS));
    assert.equal(lines[0], '交叉驗證：每次留一位受測者當測試、其他人訓練，共 3 次');
    assert.match(lines[1], /^每一位當測試時猜對種類（AI 模型／規則）：A \d+%／\d+%、B \d+%／\d+%、C \d+%／\d+%$/);
    assert.equal(lines[2], '深蹲（每一下都被猜過一次，共 60 下）');
    assert.match(lines[4], /^ {2}AI 模型學到的門檻（每一次）：上身前傾 [\d.～]+°（規則 50°）、腳跟離地 [\d.～]+%（規則 14%）$/);
    assert.ok(lines.includes('全部的動作'));
});

test('命令列 --cv：交叉驗證，--out 存的是全部受測者訓練的模型', async () => {
    const run = promisify(execFile);
    const tool = fileURLToPath(new URL('../tools/train.mjs', import.meta.url));
    const dir = await mkdtemp(join(tmpdir(), 'cv-'));
    try {
        const out = join(dir, 'models.json');
        const { stdout } = await run(process.execPath, [tool, '--synthetic', 'A,B', '--cv', '--out', out], { maxBuffer: 1 << 24 });
        assert.match(stdout, /^其中 126 列是合成的.*\n交叉驗證：每次留一位受測者當測試、其他人訓練，共 2 次\n/);
        assert.match(stdout, /模型（全部受測者訓練）存到 /);
        const file = JSON.parse(await readFile(out, 'utf8'));
        assert.deepEqual(file.subjects, ['A', 'B']);
        assert.equal(file.models.length, 4);
    } finally {
        await rm(dir, { recursive: true, force: true });
    }
    await assert.rejects(run(process.execPath, [tool, '--synthetic', 'A', '--cv'], { maxBuffer: 1 << 24 }),
        e => e.code === 1 && /不訓練：受測者要 2 位以上/.test(e.stdout));
});

// 12/15：--real 讀公開資料的真人的資料表（tools/real-mix.mjs --rows 存的），接在後面訓練；模型檔的 real 記用了哪幾位，subjects 只有實測、合成的
test('命令列 --real（可以好幾份）：公開資料的真人接在後面訓練，模型檔記幾段、檔頭寫出來；--yolo 另外訓練一組不看腳的；資料表不對就不訓練', async () => {
    const run = promisify(execFile);
    const tool = fileURLToPath(new URL('../tools/train.mjs', import.meta.url));
    const dir = await mkdtemp(join(tmpdir(), 'cv-real-'));
    try {
        const row = (s, c, lean, heel) => ({ s, w: 'squat', c, f: 'subject_' + s.slice(1) + '_squat' + (c === 'good' ? '' : '+' + c), n: 1,
            x: { min: 85, seconds: 2, similarity: 90, sway: 2, stalls: 0, lean, heel }, e: c === 'good' ? [] : [c] });
        const table = { source: '測試', version: 1, rows: ['s001', 's002'].flatMap(s => [row(s, 'good', 30, 2), row(s, 'lean', 70, 2), row(s, 'heel', 30, 30)]) };
        const real = join(dir, 'rows.json'), more = join(dir, 'mmfit.json'), byYolo = join(dir, 'yolo.json'), mod = join(dir, 'model.js');
        await writeFile(real, JSON.stringify(table));
        const lunge = (c, lean, knee) => ({ s: 'm07', w: 'lunge', c, f: 'w07_lunges_1' + (c === 'good' ? '' : '+' + c), n: 1,
            x: { min: 80, seconds: 1.3, similarity: 88, sway: 12, lean, knee }, e: c === 'good' ? [] : [c] });
        await writeFile(more, JSON.stringify({ source: '測試', version: 1, rows: [lunge('good', 4, -8), lunge('lean', 40, -8), lunge('knee', 4, 25)] }));
        await writeFile(byYolo, JSON.stringify({ source: '測試', version: 1, rows: ['s001', 's002'].flatMap(s => [row(s, 'good', 30, null), row(s, 'lean', 70, null)]) }));
        const { stdout } = await run(process.execPath, [tool, '--synthetic', 'A,B', '--real', real + ',' + more, '--yolo', byYolo, '--cv', '--module', mod], { maxBuffer: 1 << 24 });
        assert.match(stdout, /公開資料的真人：深蹲 2 段、弓箭步 1 段，共 9 列（含做出來的錯誤）/);
        assert.match(stdout, /YOLO 量的真人：深蹲 2 段，共 4 列（含做出來的錯誤）/);
        assert.match(stdout, /共 5 次/, '交叉驗證：A、B、s001、s002、m07 各當一次測試');
        const second = stdout.slice(stdout.indexOf('選 YOLO 時用的模型'));
        assert.match(second, /共 4 次/, 'YOLO 的：A、B、s001、s002');
        assert.doesNotMatch(second, /弓箭步（|伏地挺身（|棒式（/, 'YOLO 沒有量的動作不另外訓練');
        const text = await readFile(mod, 'utf8');
        assert.match(text, /\n\/\/ 另外用公開資料（CC BY 4.0）的真人做對的例子，和用他們的動作做出來的錯誤（docs\/real-mix.md、docs\/score.md）：深蹲 2 段（Mendeley）、弓箭步 1 段（MM-Fit）\n/);
        assert.match(text, /\n\/\/ yolo：選 YOLO 時用的，同一批影片用 YOLO 量的數字訓練（docs\/score.md）：深蹲 2 段（Mendeley）\n/);
        const file = JSON.parse(text.slice(text.indexOf('export default ') + 15, text.lastIndexOf(';')));
        assert.deepEqual(file.subjects, ['A', 'B']);
        assert.deepEqual(file.real, { squat: { dataset: 'Mendeley', subjects: ['s001', 's002'] }, lunge: { dataset: 'MM-Fit', subjects: ['m07'] } });
        assert.deepEqual([file.yolo.models.map(m => m.workout), file.yolo.real], [['squat'], { squat: { dataset: 'Mendeley', subjects: ['s001', 's002'] } }]);
        // YOLO 的那一個：從來沒看過腳的數字，樹裡不會用腳跟來分
        const heel = file.yolo.models[0].features.indexOf('heel'), uses = n => !n.p && (n.f === heel || uses(n.l) || uses(n.r));
        assert.ok(!file.yolo.models[0].trees.some(uses));
        // 資料表不對：不訓練
        await writeFile(real, JSON.stringify({ ...table, rows: [{ ...table.rows[0], w: 'constructor' }] }));
        await assert.rejects(run(process.execPath, [tool, '--synthetic', 'A,B', '--real', real, '--cv'], { maxBuffer: 1 << 24 }),
            e => e.code === 1 && /不訓練：.*rows\.json 讀不到（第 1 筆的動作不認得）/.test(e.stdout));
        await assert.rejects(run(process.execPath, [tool, '--synthetic', 'A,B', '--yolo', real, '--cv'], { maxBuffer: 1 << 24 }),
            e => e.code === 1 && /不訓練：.*rows\.json 讀不到（第 1 筆的動作不認得）/.test(e.stdout));
        await assert.rejects(run(process.execPath, [tool, '--synthetic', 'A,B', '--test', 'B', '--yolo', byYolo], { maxBuffer: 1 << 24 }), e => e.code === 1 && /用法/.test(e.stderr), '--yolo 要一起用 --cv');
    } finally {
        await rm(dir, { recursive: true, force: true });
    }
});
