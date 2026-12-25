// 實測那天的流程（12/23，瀏覽器端到端，假的 AI，模擬的受測者 tests/person.mjs）：
//   「設定」打開實測模式、填代號 → 選深蹲 → 按「做對」、做 3 下、按「這組做完」→ 按「故意上身前傾」、做 2 下 → 按「故意腳跟離地」，人站太近拍不到腳
//   → 結束 → 錄製檔三段都在 → 實測報表讀這支手機裡的檔案
//   錄的時候網站不報數、不糾正：受測者會照網站數的做，故意做錯的也會跟著改正
import test from 'node:test';
import assert from 'node:assert/strict';
import { launch, serve, open, closeCard, settings, violations } from './harness.mjs';
import { film, FRAME, hump, PHONES, squat } from '../person.mjs';

const far = { x: 0, z: 3, yaw: 0 }, near = { x: 0, z: 1.2, yaw: 0 };
const still = (sec, place = far) => [sec, () => ({ pose: squat(), ...place })];
const rep = lean => [[2.4, u => { const v = hump(u); return { pose: squat({ knee: 174 - 92 * v, lean: lean ? 66 * v : null }), ...far }; }], still(0.25)];
// 每一組中間站 5 秒，讓測試有時間按按鈕（GitHub 的電腦比較慢）
const SCRIPT = [still(5), ...[1, 2, 3].flatMap(() => rep(false)), still(5), ...[1, 2].flatMap(() => rep(true)), still(5), still(60, near)];
const squeeze = FRAME.w / FRAME.h * 480 / 640;
const FRAMES = film(SCRIPT, PHONES.桌上).frames.map(f => f.landmarks.map(([x, ...rest]) => [0.5 + (x - 0.5) * squeeze, ...rest]));

let browser, site;
test.before(async () => {
    site = await serve();
    browser = await launch();
});
test.after(async () => {
    await browser.close();
    await site.close();
});
const text = (page, id) => page.$eval('#' + id, e => e.textContent.trim());

test('實測那天：設定 → 錄三組（錄的時候不報數、不糾正；拍得不好當場說要重錄）→ 錄製檔 → 實測報表', async () => {
    const { context, page } = await open(browser, FRAMES, { width: 390, height: 844, mobile: true });
    await page.goto(site.base + 'index.html?workout=squat');
    await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
    await settings(page, async () => {
        await page.click('#testToggle');
        await page.fill('#testSubject', 'b');
        await page.press('#testSubject', 'Tab');
    });
    assert.equal(await text(page, 'testOnNote'), '實測模式開著 · 受測者 B選動作後每一組自動錄製。實測做完記得到「設定」關掉「實測模式」');
    await page.click('#startBtn');
    await page.waitForFunction(() => document.getElementById('poseStatus').textContent === '已偵測到全身', null, { timeout: 20000 });
    assert.equal(await text(page, 'testTitle'), '實測 · 受測者 B · 深蹲');
    assert.deepEqual(await page.$$eval('#testPicks button', list => list.map(b => b.textContent)), ['做對 10 下', '故意上身前傾 5 下', '故意腳跟離地 5 下', '故意膝蓋內夾 5 下（面對手機）']);

    // 錄一組：按這一組的按鈕 → 做到 n 下（畫面上的次數從這一組的第 1 下算起，12/24）→ 按「這組做完」
    async function record(id, total) {
        await page.click('#testPicks button[data-condition="' + id + '"]');
        await page.waitForFunction(() => document.getElementById('testState').textContent.startsWith('● 錄製中'), null, { timeout: 10000 });
        await page.waitForFunction(n => document.getElementById('hudReps').textContent === String(n), total, { timeout: 30000 });
        await page.waitForTimeout(1200);
    }
    const done = async () => {
        await page.click('#testAction');
        await page.waitForFunction(() => document.getElementById('testState').textContent.startsWith('✓'), null, { timeout: 10000 });
    };
    await record('good', 3);
    assert.match(await text(page, 'testClock'), /^0:\d\d · 網站數到 3 下$/);
    await done();
    assert.equal(await text(page, 'testState'), '✓ 已存好：做對 10 下（網站算 3 下）');
    assert.equal(await text(page, 'testWarn'), '', '拍得好，不用重錄');
    // 第二組：次數從這一組開始算；做錯了也不糾正
    await record('lean', 2);
    assert.match(await text(page, 'testClock'), /網站數到 2 下$/);
    await done();
    assert.equal(await text(page, 'testState'), '✓ 已存好：故意上身前傾 5 下（網站算 2 下）');
    const said = await page.evaluate(() => window.__said.slice());
    assert.deepEqual(said.filter(t => / 下|胸口/.test(t)), [], '錄的時候不報數、不糾正：' + JSON.stringify(said));
    assert.deepEqual(await violations(page, '#testBar'), []);
    // 第三組：站太近，腳拍不到，按「這組做完」當場說要重錄
    await page.waitForFunction(() => /後退/.test(document.getElementById('poseStatus').textContent), null, { timeout: 20000 });
    await page.click('#testPicks button[data-condition="heel"]');
    await page.waitForTimeout(4500);
    await done();
    assert.match(await text(page, 'testWarn'), /^有 \d+% 的時間.*後退。調整好，按同一組再錄一次$/);
    const box = await page.$eval('#testWarn', e => { const r = e.getBoundingClientRect(); return [r.left, r.right, r.height]; });
    assert.ok(box[0] >= 0 && box[1] <= 390 && box[2] > 0, '黃字在畫面裡：' + box);
    // 同一組再錄一次：剛才的黃字收起來，說清楚上一次的不算（12/25）
    await page.click('#testPicks button[data-condition="heel"]');
    assert.match(await text(page, 'testWarn'), /^受測者 B 的這一組錄過了：再錄一次，上一次的就不算/);
    await page.waitForTimeout(600);
    await page.click('#testAction');

    await page.click('#stopBtn');
    await page.waitForFunction(() => document.getElementById('stage').hidden, null, { timeout: 10000 });
    await closeCard(page);
    await page.waitForFunction(() => /錄製檔/.test(document.getElementById('librarySummary').textContent) && document.querySelectorAll('#homeLibrary .lib-items li').length >= 3, null, { timeout: 10000 });
    const items = await page.$$eval('#homeLibrary .lib-items li', list => list.map(li => li.textContent));
    for (const name of ['做對 10 下', '故意上身前傾 5 下', '故意腳跟離地 5 下']) assert.ok(items.some(t => t.includes('深蹲 · 受測者 B · ' + name)), name + '：' + JSON.stringify(items));

    // 實測報表：直接讀這支手機裡的檔案
    await page.goto(site.base + 'report.html');
    await page.click('#phoneBtn');
    await page.waitForFunction(() => /^(已分析|沒有可以分析)/.test(document.getElementById('loadStatus').textContent), null, { timeout: 60000 });
    assert.match(await text(page, 'loadStatus'), /^已分析 [34] 組/);
    assert.match(await page.$eval('#reportSummary', e => e.textContent), /受測者：B/);
    const table = await page.$eval('#reportTable', e => e.textContent.replace(/\s+/g, ' '));
    assert.match(table, /故意上身前傾/);
    assert.deepEqual(page.errors, []);
    await context.close();
});
