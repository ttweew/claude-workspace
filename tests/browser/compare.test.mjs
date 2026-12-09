// 模型對照頁（compare.html，11/21）：瀏覽器端到端，假的 MediaPipe 和假的 YOLO 播同一串骨架（harness.mjs），合成的測試影片
//   選影片（tests/browser/fixtures/clip.webm：ffmpeg 的測試畫面 8 秒，不是真人）→ 深蹲、lite 對 YOLO26n → 兩邊數到一樣的次數、
//   角度差 0（同一串骨架）；YOLO 那張卡片寫「判斷不了：腳跟離地」；下載兩份錄製檔（重播分析讀得懂）和 CSV；320 寬、axe-core
//   12/5：每一下照時間配對：YOLO 播的那一串中間少一下 → 第 2 下寫 B 沒數到，第 3 下照樣對到同一下
//   12/5：下載標好的錄製檔（js/data/labels.js）：還沒標、沒填代號的說清楚；「—（不算）」的不放；訓練工具（tools/dataset.mjs）讀得懂
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { launch, serve, open, script, rep, violations, seenFrames } from './harness.mjs';
import { parseRecording, analyzeRecording } from '../../js/data/replay-core.js';
import { buildDataset } from '../../tools/dataset.mjs';

const CLIP = fileURLToPath(new URL('./fixtures/clip.webm', import.meta.url));
// 12/9：2 秒、每秒 30 格、96×32，每一格用 6 條黑白條紋寫自己是第幾格（左邊是最低位）；無損的 VP9，條紋讀得準
//   ffmpeg -f lavfi -i "nullsrc=s=96x32:r=30:d=2" -vf "format=yuv420p,geq=lum='16+219*mod(floor(N/pow(2,floor(X*6/W))),2)':cb=128:cr=128" -c:v libvpx-vp9 -lossless 1 frames.webm
const FRAMES = fileURLToPath(new URL('./fixtures/frames.webm', import.meta.url));
const stand = (id, frames) => ({ id, depth: 0, frames });
// 8 秒（240 格）裡排 2 下深蹲
const SQUAT = script([stand('squat', 20), ...[1, 2].flatMap(() => rep('squat', { rest: 30 })), stand('squat', 40)]);
// 8 秒裡排 3 下快一點的深蹲（一下 62 格，約 2 秒）；給 YOLO 的那一串把第 2 下換成站著不動 62 格（YOLO 漏數第 2 下），其他格子一樣
const quick = () => rep('squat', { half: 20, rest: 20 });
const THREE = script([stand('squat', 20), ...quick(), ...quick(), ...quick(), stand('squat', 30)]);
const MISS_SECOND = script([stand('squat', 20), ...quick(), stand('squat', 62), ...quick(), stand('squat', 30)]);

let browser, site;
test.before(async () => {
    site = await serve();
    browser = await launch();
});
test.after(async () => {
    await browser.close();
    await site.close();
});

test('模型對照：lite 對 YOLO26n、同一串骨架 → 次數一樣、角度差 0；YOLO 寫出判斷不了的；下載兩份錄製檔和 CSV；320 寬、axe-core', async () => {
    const { context, page } = await open(browser, SQUAT, { width: 320, height: 720, mobile: true });
    await page.goto(site.base + 'compare.html');
    await page.setInputFiles('#videoInput', CLIP);
    await page.waitForFunction(() => /選好動作/.test(document.getElementById('loadStatus').textContent), null, { timeout: 20000 });
    await page.selectOption('#workoutPick', 'squat');
    await page.selectOption('#modelA', 'lite');
    await page.selectOption('#modelB', 'yolo-n');
    await page.click('#runBtn');
    await page.waitForFunction(() => /完成/.test(document.getElementById('runStatus').textContent), null, { timeout: 240000 });
    // 跑完就畫第一格（不用先拖滑桿）
    await page.waitForFunction(() => document.getElementById('frameTime').textContent === '0.0 秒', null, { timeout: 10000 });
    const cards = await page.$$eval('#modelCards .model-card', els => els.map(e => e.textContent));
    assert.equal(cards.length, 2);
    assert.match(cards[0], /A：MediaPipe lite/);
    assert.match(cards[0], /次數：2 下/);
    assert.match(cards[1], /B：YOLO26n/);
    assert.match(cards[1], /次數：2 下/);
    assert.match(cards[1], /判斷不了：腳跟離地/);
    assert.doesNotMatch(cards[0], /判斷不了/);
    // 同一串骨架：每個關節的平均絕對差都是 0
    const joints = await page.$$eval('#jointTable tbody tr', rows => rows.map(r => [...r.children].map(c => c.textContent)));
    assert.equal(joints.length, 4);
    for (const row of joints) {
        assert.ok(Number(row[1]) > 0, row.join(' '));
        assert.equal(row[3], '0°', row.join(' '));
    }
    // 角度曲線預設看主要的關節（深蹲是膝蓋）比到比較多格的那一側；一樣多時是左邊
    const [left, right] = joints;
    assert.equal(await page.$eval('#chartJoint', s => s.selectedOptions[0].textContent), Number(right[1]) > Number(left[1]) ? right[0] : left[0]);
    const reps = await page.$$eval('#repTable tbody tr', rows => rows.map(r => [...r.children].map(c => c.textContent)));
    assert.deepEqual(reps.map(r => r[3]), ['0°', '0°']);
    // 每一列寫這一下在影片的第幾秒開始（照時間配對，12/5）
    assert.ok(reps.every((r, k) => new RegExp('^第 ' + (k + 1) + ' 下（\\d+\\.\\d 秒）$').test(r[0])), reps.map(r => r[0]).join('、'));
    // 下載：錄製檔是網站的格式，重播分析的算法讀得懂、一樣數到 2 下
    for (const [btn, model] of [['#downloadA', 'pose_landmarker_lite'], ['#downloadB', 'yolo26n-pose']]) {
        const [dl] = await Promise.all([page.waitForEvent('download'), page.click(btn)]);
        const text = readFileSync(await dl.path(), 'utf8');
        const parsed = parseRecording(text);
        assert.equal(parsed.meta.model, model);
        assert.equal(parsed.meta.source, 'compare');
        const r = await analyzeRecording(parsed, parsed.meta.videoWidth, parsed.meta.videoHeight, { workout: 'squat' });
        assert.equal(r.reps.length, 2, model);
    }
    const [csv] = await Promise.all([page.waitForEvent('download'), page.click('#downloadCsv')]);
    const lines = readFileSync(await csv.path(), 'utf8').replace(/^﻿/, '').trim().split('\n');
    assert.match(lines[0], /^t,A_LEFT_KNEE,.*B_RIGHT_ELBOW$/);
    assert.ok(lines.length > 200, '每一格一列：' + lines.length);
    // 老師的四個指標（12/1）：還沒標 → 寫「還沒標」；整段都是做對 → 兩個模型都沒事 2 下、準確率 100%（沒有真的做錯的，召回率算不出來）
    const metrics = () => page.$$eval('#metricTable tbody tr', rows => rows.map(r => [...r.children].map(c => c.textContent)));
    assert.match(await page.textContent('#metricNote'), /還沒標/);
    assert.deepEqual((await metrics()).map(r => r.slice(1, 5)), [['0', '0', '0', '0'], ['0', '0', '0', '0']]);
    await page.selectOption('#truthAll', 'good');
    const good = await metrics();
    assert.deepEqual(good.map(r => r.slice(1)), [['0', '0', '0', '2', '—', '—', '100%', '—'], ['0', '0', '0', '2', '—', '—', '100%', '—']]);
    assert.deepEqual(good.map(r => r[0].slice(0, 2)), ['A：', 'B：']);
    // 整段都是故意腳跟離地：A（MediaPipe，有腳跟）這兩下都沒報 → 漏掉 2、召回率 0%；B（YOLO 沒有腳跟）判斷不了，不算
    await page.selectOption('#truthAll', 'heel');
    const heel = await metrics();
    assert.deepEqual(heel[0].slice(1), ['0', '2', '0', '0', '—', '0%', '0%', '0%']);
    assert.deepEqual(heel[1].slice(1), ['0', '0', '0', '0', '—', '—', '—', '—']);
    assert.match(await page.textContent('#metricNote'), /B 有 2 下的錯誤判斷不了/);
    // 自己標一下：第 1 下改成做對 → A 沒事 1、漏掉 1；整段那個選單回到「每一下自己標」
    await page.selectOption('#truthTable select[data-rep="0"]', 'good');
    assert.equal(await page.$eval('#truthAll', el => el.value), '');
    assert.deepEqual((await metrics())[0].slice(1, 5), ['0', '1', '0', '1']);
    // 選單被改成不在清單裡的值：改回原本的
    await page.$eval('#truthTable select[data-rep="1"]', el => {
        const bad = document.createElement('option');
        bad.value = 'constructor';
        el.append(bad);
        el.value = 'constructor';
        el.dispatchEvent(new Event('change'));
    });
    assert.equal(await page.$eval('#truthTable select[data-rep="1"]', el => el.value), 'heel');
    // 畫面：拖到中間一格，畫得出來、不出錯
    await page.$eval('#frameSlider', el => { el.value = '120'; el.dispatchEvent(new Event('input')); });
    await page.waitForFunction(() => document.getElementById('frameTime').textContent === '4.0 秒', null, { timeout: 10000 });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(overflow <= 0, '不超出畫面：' + overflow);
    assert.deepEqual(await violations(page), []);
    assert.deepEqual(page.errors, []);
    // 自由模式（不數次數、不評分）：四個指標那一段收起來，只寫一句為什麼（12/1：以前寫「還沒標」，卻沒有可以標的）
    await page.selectOption('#workoutPick', 'free');
    await page.selectOption('#ratePick', '15');
    await page.click('#runBtn');
    await page.waitForFunction(() => /自由模式/.test(document.getElementById('metricNote').textContent), null, { timeout: 240000 });
    assert.equal(await page.textContent('#metricNote'), '自由模式不數次數、不評分，沒有四個指標；選了動作再比。');
    assert.equal(await page.isVisible('#truthBox'), false);
    assert.equal(await page.$$eval('#truthTable tr, #metricTable tr, #truthAll option', els => els.length), 0);
    assert.deepEqual(await violations(page), []);
    assert.deepEqual(page.errors, []);
    await context.close();
});

test('模型對照：YOLO 中間漏數一下 → 照時間配對，第 2 下寫 B 沒數到，後面不會對錯', async () => {
    const { context, page } = await open(browser, THREE, { yoloFrames: MISS_SECOND });
    await page.goto(site.base + 'compare.html');
    await page.setInputFiles('#videoInput', CLIP);
    await page.waitForFunction(() => /選好動作/.test(document.getElementById('loadStatus').textContent), null, { timeout: 20000 });
    await page.selectOption('#workoutPick', 'squat');
    await page.selectOption('#modelA', 'lite');
    await page.selectOption('#modelB', 'yolo-n');
    await page.click('#runBtn');
    await page.waitForFunction(() => /完成/.test(document.getElementById('runStatus').textContent), null, { timeout: 240000 });
    const cards = await page.$$eval('#modelCards .model-card', els => els.map(e => e.textContent));
    assert.match(cards[0], /次數：3 下/);
    assert.match(cards[1], /次數：2 下/);
    // 每一下最低的角度：第 2 下 B 沒數到；第 3 下兩邊是同一下、差 0°
    //   （以前照順序：A 的第 2 下對到 B 的第 2 下，其實是第 3 下；B 的第 3 欄留空）
    const reps = await page.$$eval('#repTable tbody tr', rows => rows.map(r => [...r.children].map(c => c.textContent)));
    assert.equal(reps.length, 3);
    assert.match(reps[1][0], /^第 2 下（\d+\.\d 秒）$/);
    assert.equal(reps[1][2], '沒數到');
    assert.deepEqual(reps.map(r => r[3]), ['0°', '—', '0°']);
    // 四個指標：第 2 列 B 寫沒數到；整段都是做對 → A 沒事 3、B 沒事 2，下面寫 B 沒數到 1 下
    const truthRows = await page.$$eval('#truthTable tbody tr', rows => rows.map(r => [...r.children].map(c => c.textContent)));
    assert.equal(truthRows.length, 3);
    assert.equal(truthRows[1][3], '沒數到');
    // 下載標好的錄製檔：還沒標 → 說要先標；沒填代號 → 說要填（都不下載）
    let downloads = 0;
    page.on('download', () => downloads++);
    const labelNote = () => page.$eval('#labelNote', el => [el.textContent, el.classList.contains('error')]);
    await page.click('#downloadLabeled');
    assert.deepEqual(await labelNote(), ['還沒標：先在上面標每一下的標準答案（「—（不算）」的不放進去）。', true]);
    // 第 1 下做對、第 2 下（B 沒數到，A 有）故意腳跟離地、第 3 下不算
    await page.selectOption('#truthTable select[data-rep="0"]', 'good');
    await page.selectOption('#truthTable select[data-rep="1"]', 'heel');
    await page.click('#downloadLabeled');
    assert.deepEqual(await labelNote(), ['先填影片裡的人的代號（英文字母或數字，例如 C1），不寫名字。', true]);
    assert.equal(downloads, 0);
    // 代號整理成大寫、只留英文字母和數字（和實測模式一樣）
    await page.fill('#labelSubject', 'c-1');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#downloadLabeled')]);
    assert.equal(await page.inputValue('#labelSubject'), 'C1');
    assert.deepEqual(await labelNote(), ['下載了 2 下標好的（代號 C1）：拿去訓練 AI 模型（tools/train.mjs 檔案或資料夾 --cv）。', false]);
    assert.match(dl.suggestedFilename(), /^labeled_C1_A_pose_landmarker_lite_squat\.json$/);
    const text = readFileSync(await dl.path(), 'utf8');
    const labeled = parseRecording(text);
    assert.equal(labeled.meta.model, 'pose_landmarker_lite');
    assert.equal(labeled.meta.source, 'compare');
    assert.equal(labeled.meta.labels.subject, 'C1');
    assert.deepEqual(labeled.meta.labels.reps.map(r => r.condition), ['good', 'heel']);
    // 訓練工具讀得懂：重算之後兩下都配得到，每一下的標記是標的答案、有特徵
    const data = await buildDataset([{ name: dl.suggestedFilename(), text }]);
    assert.deepEqual(data.failed, []);
    assert.deepEqual(data.labels, { files: 1, rows: 2, missed: 0, relabeled: 0 });
    assert.deepEqual(data.rows.map(r => [r.subject, r.workout, r.condition, r.n, r.blind, r.synthetic]), [['C1', 'squat', 'good', 1, false, false], ['C1', 'squat', 'heel', 2, false, false]]);
    assert.ok(data.rows.every(r => typeof r.features.min === 'number' && typeof r.features.heel === 'number'));
    await page.selectOption('#truthAll', 'good');
    const metrics = await page.$$eval('#metricTable tbody tr', rows => rows.map(r => [...r.children].map(c => c.textContent)));
    assert.deepEqual(metrics.map(r => r.slice(1, 5)), [['0', '0', '0', '3'], ['0', '0', '0', '2']]);
    assert.match(await page.textContent('#metricNote'), /B 沒數到 1 下/);
    assert.deepEqual(page.errors, []);
    await context.close();
});

test('模型對照：不是影片、打不開的檔案 → 說清楚，不能按開始', async () => {
    const { context, page } = await open(browser, SQUAT);
    await page.goto(site.base + 'compare.html');
    await page.setInputFiles('#videoInput', { name: 'note.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
    await page.waitForFunction(() => /不是影片/.test(document.getElementById('loadStatus').textContent), null, { timeout: 10000 });
    assert.equal(await page.evaluate(() => document.getElementById('runBtn').disabled), true);
    await page.setInputFiles('#videoInput', { name: 'broken.mp4', mimeType: 'video/mp4', buffer: Buffer.from('not a video') });
    await page.waitForFunction(() => /打不開/.test(document.getElementById('loadStatus').textContent), null, { timeout: 10000 });
    assert.equal(await page.evaluate(() => document.getElementById('runBtn').disabled), true);
    assert.deepEqual(page.errors, []);
    await context.close();
});

// 12/9：影片裡每一格的時間存成整數（webm 是毫秒），剛好跳到「第 i 格 ÷ 每秒格數」時三格有一格拿到前一格；
//   「跳好了」有時比新的一格畫出來早。網站真的拿到的每一格（假的 MediaPipe 讀條紋）要剛好是第 0、1、2…格，不重複、不跳過
test('模型對照：跳格準（每秒 30 格：第 0～59 格各一次；每秒 15 格：第 0、2、4…格）', async () => {
    const { context, page } = await open(browser, script([stand('squat', 60)]));
    await page.goto(site.base + 'compare.html');
    for (const [rate, want] of [['30', Array.from({ length: 60 }, (_, i) => i)], ['15', Array.from({ length: 30 }, (_, i) => i * 2)]]) {
        await page.setInputFiles('#videoInput', FRAMES);
        await page.waitForFunction(() => /選好動作/.test(document.getElementById('loadStatus').textContent), null, { timeout: 20000 });
        await page.selectOption('#workoutPick', 'squat');
        await page.selectOption('#modelA', 'lite');
        await page.selectOption('#modelB', 'yolo-n');
        await page.selectOption('#ratePick', rate);
        const before = (await seenFrames(page)).length;
        await page.click('#runBtn');
        await page.waitForFunction(() => /完成/.test(document.getElementById('runStatus').textContent), null, { timeout: 120000 });
        // 背景執行緒送回來的訊息可能還在路上：等到數量夠（或 5 秒）
        await page.waitForFunction(n => window.__fakeSeen.length >= n, before + want.length, { timeout: 5000 }).catch(() => {});
        assert.deepEqual((await seenFrames(page)).slice(before), want, '每秒 ' + rate + ' 格');
    }
    assert.deepEqual(page.errors, []);
    await context.close();
});
