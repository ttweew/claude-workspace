// AI 模型的資料（11/2，瀏覽器端到端）：實測報表選很多個合成的實測檔（不是真人）→「AI 模型的資料」寫幾列、每種標記幾下 →
// 下載的 CSV 和 node 用同一套程式算的一模一樣（網頁是在背景執行緒算的）；重錄的組不放進去；320 寬不左右超出、axe-core 0 個問題
// 只有一位受測者時提醒：訓練和測試要用不同的人（11/2 保養）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { launch, serve, open, violations } from './harness.mjs';
import { syntheticSubject, syntheticSet } from '../synthetic-sets.mjs';
import { buildDataset } from '../../tools/dataset.mjs';
import { datasetCsv } from '../../js/data/dataset.js';
import { analyzeOne } from '../../js/data/report-core.js';
import { setResult, markRedos, ruleTables, labelCounts, FAMILY_NAME } from '../../js/data/test-report.js';
import { percentText, scores as scoresOf } from '../../js/data/metrics.js';
import { hasAiModel, aiJudgeFeatures, ruleJudge, seenInTraining } from '../../js/analysis/ai-judge.js';

let browser, site;
test.before(async () => {
    site = await serve();
    browser = await launch();
});
test.after(async () => {
    await browser.close();
    await site.close();
});

// 受測者 A 四個動作、B 的深蹲，加上 B 深蹲做對「重錄前」的那一次（比較早錄，不算），和一個不是實測檔的
const SETS = [...syntheticSubject('A'), ...syntheticSubject('B', ['squat']), syntheticSet('B', 'squat', 'good', 2)];
const plain = JSON.parse(SETS[0].text);
delete plain.meta.test;
const FILES = [...SETS, { name: 'pose_20261102_090000.json', text: JSON.stringify(plain) }];

test('實測報表：AI 模型的資料（摘要、下載的 CSV 和 node 算的一樣）', async () => {
    const { context, page } = await open(browser, [], { width: 320, height: 640, mobile: true });
    await page.goto(site.base + 'report.html');
    assert.equal(await page.isVisible('#aiDataCard'), false);
    await page.setInputFiles('#fileInput', FILES.map(f => ({ name: f.name, mimeType: 'application/json', buffer: Buffer.from(f.text) })));
    await page.waitForFunction(() => /^(已分析|沒有可以分析)/.test(document.getElementById('loadStatus').textContent), null, { timeout: 120000 });
    assert.equal(await page.textContent('#loadStatus'), '已分析 16 組，1 個檔案沒有讀到（見最下面）');

    // 最上面三個大數字（12/23）和下面的清單、四個指標的「合計」同一個數字
    const stats = await page.$$eval('#reportStats .stat', els => els.map(el => [...el.children].map(c => c.textContent)));
    assert.deepEqual(stats.map(s => s[1]), ['次數剛好', '做錯的，有抓到', '做對的，沒被說錯']);
    const total = await page.$$eval('#metricsTables tr.total td', els => els.map(el => el.textContent));
    assert.equal(stats[1][0], total[1], '做錯的有抓到＝召回率');
    assert.deepEqual([stats[1][2], stats[2][2]], [total[4] + '／' + (+total[4] + +total[5]) + ' 下', total[7] + '／' + (+total[6] + +total[7]) + ' 下']);
    assert.equal(await page.textContent('#reportSummary li'), '受測者：A、B（共 15 組；重錄的 1 組不算）');
    // 還沒錄到的（12/24）：合成的檔案沒有「故意膝蓋內夾」，B 只有深蹲
    assert.deepEqual(await page.$$eval('#missingBox:not([hidden]) li', els => els.map(el => el.textContent)),
        ['受測者 A：深蹲「故意膝蓋內夾」', '受測者 B：深蹲「故意膝蓋內夾」；弓箭步、伏地挺身、棒式整個沒錄']);
    // 三個一排，數字、單位都在自己的格子裡（320 寬）
    assert.deepEqual(await page.$$eval('#reportStats .stat', els => els.map(el => el.scrollWidth <= el.clientWidth && Math.round(el.getBoundingClientRect().top)))
        .then(tops => new Set(tops).size), 1);

    // 摘要：A 63 列（三個計次的動作各 20 下、棒式 3 次）＋ B 深蹲 20 下；條件照代號排（和報表一樣）
    const lines = await page.$$eval('#aiDataSummary li', els => els.map(el => el.textContent));
    assert.deepEqual(lines, [
        '共 83 列（每一下一列，棒式每一次一列；受測者：A、B）',
        '深蹲：做對 20 下、故意腳跟離地 10 下、故意上身前傾 10 下',
        '弓箭步：做對 10 下、故意前膝超過腳尖 5 下、故意上身前傾 5 下',
        '伏地挺身：做對 10 下、故意屁股太高 5 下、故意塌腰 5 下',
        '棒式：做對 1 次、故意屁股太高 1 次、故意塌腰 1 次',
        // 11/4：A、B 是訓練 AI 模型的合成受測者，不算 AI 模型猜對幾列（tests/browser/ai.test.mjs 用沒看過的 K）
        '受測者 A、B 的資料訓練 AI 模型時看過，不算進 AI 模型猜對幾列',
        '重錄的 1 組沒有放進來（以最後一次為準）',
        '其中 83 列是合成的實測檔（示範動畫的火柴人，不是真人）：只能拿來試流程，不能當成研究結果'
    ]);

    // 下載：和 node 用同一套程式（tools/dataset.mjs 的 buildDataset）算的一模一樣
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#aiDataBtn')]);
    assert.match(download.suggestedFilename(), /^ai_dataset_\d{8}_\d{4}\.csv$/);
    const csv = readFileSync(await download.path(), 'utf8');
    const expected = await buildDataset(FILES);
    assert.equal(expected.rows.length, 83);
    assert.equal(csv, datasetCsv(expected.rows));

    // 手機寬度不左右超出；載入後的整頁 axe-core 0 個問題
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    assert.deepEqual(await violations(page), []);
    assert.deepEqual(page.errors, []);
    await context.close();
});

test('實測報表：只有一位受測者時提醒訓練和測試要用不同的人', async () => {
    const { context, page } = await open(browser, []);
    await page.goto(site.base + 'report.html');
    const files = syntheticSubject('C', ['squat']);
    await page.setInputFiles('#fileInput', files.map(f => ({ name: f.name, mimeType: 'application/json', buffer: Buffer.from(f.text) })));
    await page.waitForFunction(() => /^(已分析|沒有可以分析)/.test(document.getElementById('loadStatus').textContent), null, { timeout: 120000 });
    const lines = await page.$$eval('#aiDataSummary li', els => els.map(el => el.textContent));
    assert.deepEqual(lines.slice(0, 3), [
        '共 20 列（每一下一列，棒式每一次一列；受測者：C）',
        '只有 1 位受測者：AI 模型要拿一些人來學、另外的人來考（同一個人不能兩邊都有，不然等於先看過考題），至少要 2 位',
        '深蹲：做對 10 下、故意腳跟離地 5 下、故意上身前傾 5 下'
    ]);
    assert.deepEqual(page.errors, []);
    await context.close();
});

// 老師的四個指標（11/25）：一張表的每一列（名字、四個指標、四格），和畫面上的表格比
const metricRows = lines => lines.map(l => [l.label, ...[l.precision, l.recall, l.accuracy, l.f1].map(percentText),
    ...[l.counts.tp, l.counts.fn, l.counts.fp, l.counts.tn].map(String)]);
const readTables = (page, selector) => page.$$eval(selector + ' table', tables => tables.map(t =>
    [...t.querySelectorAll('tbody tr')].map(tr => [...tr.children].map(c => c.textContent))));

test('實測報表：老師的四個指標（MediaPipe、YOLO 錄的分開算；YOLO 判斷不了的組另外寫；AI 模型和規則並排；和 node 算的一樣）', async () => {
    // K：訓練 AI 模型時沒看過的合成受測者；Y 的深蹲改成「用 YOLO 錄的」（meta.model 換成 YOLO26n 的檔名）
    const yolo = syntheticSubject('Y', ['squat']).map(f => {
        const j = JSON.parse(f.text);
        j.meta.model = 'yolo26n-pose';
        return { name: f.name, text: JSON.stringify(j) };
    });
    const files = [...syntheticSubject('K', ['squat', 'lunge', 'plank']), ...yolo];
    const { context, page } = await open(browser, [], { width: 320, height: 640, mobile: true });
    await page.goto(site.base + 'report.html');
    assert.equal(await page.isVisible('#metricsCard'), false);
    await page.setInputFiles('#fileInput', files.map(f => ({ name: f.name, mimeType: 'application/json', buffer: Buffer.from(f.text) })));
    await page.waitForFunction(() => /^(已分析|沒有可以分析)/.test(document.getElementById('loadStatus').textContent), null, { timeout: 120000 });
    assert.equal(await page.textContent('#loadStatus'), '已分析 ' + files.length + ' 組');

    // node 用同一套程式（重播分析的算法＋test-report.js）算一次
    const sets = [];
    for (const f of files) {
        const r = await analyzeOne(f.text);
        sets.push(setResult(r.info, r.items, r.kind, r.startedAt, f.name, r.model));
    }
    const groups = ruleTables(markRedos(sets));
    assert.deepEqual(groups.map(g => g.family), ['mediapipe', 'yolo']);
    assert.deepEqual(await page.$$eval('#metricsTables h3', els => els.map(el => el.textContent)), ['MediaPipe 錄的', 'YOLO 錄的']);
    assert.deepEqual(await readTables(page, '#metricsTables'), groups.map(g => metricRows(g.lines)));
    // MediaPipe：深蹲、弓箭步、合計、棒式；YOLO：只有深蹲（故意腳跟離地那組判斷不了，寫出來、不算漏掉）
    assert.deepEqual(groups[0].lines.map(l => l.label), ['深蹲', '弓箭步', '合計', '棒式（以組計）']);
    assert.deepEqual(groups[1].lines.map(l => l.label), ['深蹲']);
    assert.deepEqual(await page.$$eval('#metricsTables .note', els => els.map(el => el.textContent)),
        ['YOLO 沒有腳跟、腳尖的點，判斷不了：深蹲「故意腳跟離地」1 組，沒有算進來（沒有判斷，不是漏掉）']);
    // 「整體」的清單、「每一組」的表格也一樣寫判斷不了，不寫成沒抓到（12/23）
    assert.ok((await page.$$eval('#reportSummary li', els => els.map(el => el.textContent)))
        .includes('故意腳跟離地（深蹲）：YOLO 沒有腳跟、腳尖的點，判斷不了（1 組，沒有算進來）'));
    const verdicts = await page.$$eval('#reportTable tbody tr', trs => trs.map(tr => [tr.children[0].textContent, tr.children[2].firstChild.textContent, tr.children[5].textContent, tr.children[5].className]));
    assert.deepEqual(verdicts.filter(v => /判斷不了/.test(v[2])).map(v => [v[0], v[1], v[3]]), [['Y', '故意腳跟離地', '']]);
    // 每一組的表格：檔名後面寫用哪個模型（看得出算在哪一張）
    const smalls = await page.$$eval('#reportTable small', els => els.map(el => el.textContent));
    assert.equal(smalls.filter(t => t.endsWith(' · YOLO26n')).length, yolo.length);

    // AI 模型和規則：同一批每一下（訓練時沒看過的 K、Y；YOLO 判斷不了的那組不算）
    const data = (await buildDataset(files)).rows.filter(r => hasAiModel(r.workout) && !seenInTraining(r.subject, r.synthetic) && !r.blind);
    assert.ok(data.length > 0 && data.some(r => r.subject === 'Y') && !data.some(r => r.subject === 'Y' && r.condition === 'heel'));
    const count = guess => labelCounts(data.map(r => ({ truth: r.condition, guess: guess(r) })));
    const line = (label, c) => ({ label, counts: c, ...scoresOf(c) });
    const expectedAi = metricRows([
        line('AI 模型', count(r => aiJudgeFeatures(r.workout, r.features, r.family).label)),
        line('規則', count(r => ruleJudge(r.workout, r.ruleErrors, r.features)))
    ]);
    assert.deepEqual(await readTables(page, '#aiMetrics'), [expectedAi]);

    // 「這四個指標怎麼算」打開；手機寬度不左右超出（表格在自己的框裡捲動）；整頁 axe-core 0 個問題
    await page.click('#metricsCard .metrics-help summary');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    assert.deepEqual(await violations(page), []);
    assert.deepEqual(page.errors, []);
    await context.close();
});
