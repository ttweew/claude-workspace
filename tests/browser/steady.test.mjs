// 按鈕出現以後，不能自己跳到別的位置（12/27，瀏覽器端到端）：人剛好要按下去，按到的就是別的東西
//   怎麼發現的：Safari 核心的測試有一次「下載 JSON」按了沒有檔案。停止錄製以後，存好了才出現的「看錄製檔」把它擠到別的位置
//   照著找，實測模式的「這組要做的」也會：開鏡頭 1.7 秒後「已依你的站姿校正」出現在上面，整排往下 39 像素，會按到上一排，那一組就標錯了
// 按下去的當場換位置不算（人看得到自己按了什麼）；這裡看的是過一下子才跳的
import test from 'node:test';
import assert from 'node:assert/strict';
import { launch, serve, open, script, rep, tool, settings, violations } from './harness.mjs';

const FRAMES = script([{ id: 'squat', depth: 0, frames: 60 }, ...Array.from({ length: 30 }, () => rep('squat', { half: 24, rest: 20 })).flat()]);
let browser, site;
test.before(async () => {
    site = await serve();
    browser = await launch();
});
test.after(async () => {
    await browser.close();
    await site.close();
});

// 這一塊裡看得到的每顆按鈕在哪裡
const places = (page, area) => page.evaluate(sel => Object.fromEntries([...document.querySelectorAll(sel + ' button, ' + sel + ' select')].filter(b => b.checkVisibility()).map(b => {
    const r = b.getBoundingClientRect();
    return [b.id || b.dataset.condition || b.textContent, [Math.round(r.left), Math.round(r.top)]];
})), area);
async function home(size, workout = 'squat') {
    const { context, page } = await open(browser, FRAMES, size);
    await page.goto(site.base + 'index.html?workout=' + workout);
    await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
    return { context, page };
}
const SIZES = [['手機', { width: 390, height: 844, mobile: true }], ['最小的手機', { width: 320, height: 568, mobile: true }], ['手機橫拿', { width: 844, height: 390, mobile: true }], ['電腦', { width: 1280, height: 900 }]];

for (const [name, size] of SIZES) {
    test('數據面板（' + name + '）：停止錄製以後，存好了、「看錄製檔」出現，其他按鈕都不動；表格收起來也一樣', async () => {
        const { context, page } = await home(size);
        await page.click('#startBtn');
        await page.waitForFunction(() => !document.getElementById('stage').hidden, null, { timeout: 10000 });
        await tool(page, '#dataBtn');
        for (const collapsed of [false, true]) {
            if (collapsed) await page.click('#panelToggle');
            await page.click('#recordBtn');
            await page.waitForTimeout(1200);
            // 按下去的那一刻，和存好以後比
            const area = '#dataPanel';
            await page.evaluate(() => document.getElementById('recordBtn').click());
            const before = await places(page, area);
            assert.ok(before.jsonBtn && before.csvBtn, JSON.stringify(before));
            await page.waitForFunction(() => /^已存進錄製檔/.test(document.getElementById('recordSaved').textContent), null, { timeout: 10000 });
            await page.waitForTimeout(300);
            const after = await places(page, area);
            assert.ok(after.galleryOpen, '「看錄製檔」出現了');
            delete after.galleryOpen;
            delete before.galleryOpen;
            assert.deepEqual(after, before, collapsed ? '收起來' : '打開');
        }
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        assert.deepEqual(await violations(page, '#dataPanel'), []);
        assert.deepEqual(page.errors, []);
        await context.close();
    });
}

test('很矮的手機：數據面板每顆按鈕按得到、表格最後一列看得到（以前「收合表格」和整張表在畫面外面，捲不到）', async () => {
    for (const [name, size] of SIZES.slice(0, 3)) {
        const { context, page } = await home(size);
        await page.click('#startBtn');
        await page.waitForFunction(() => !document.getElementById('stage').hidden, null, { timeout: 10000 });
        await tool(page, '#dataBtn');
        await page.click('#recordBtn');
        await page.waitForTimeout(900);
        await page.click('#recordBtn');
        await page.waitForSelector('#galleryOpen', { state: 'visible', timeout: 10000 });
        for (const id of ['recordBtn', 'csvBtn', 'jsonBtn', 'snapBtn', 'phoneInfoBtn', 'speedBtn', 'panelToggle', 'galleryOpen', 'smoothModeBtn']) {
            await page.click('#' + id, { trial: true, timeout: 5000 }).catch(e => assert.fail(name + ' 按不到 ' + id + '：' + e.message.split('\n')[0]));
        }
        const last = page.locator('#dataRows tr').last();
        await last.scrollIntoViewIfNeeded({ timeout: 5000 });
        assert.ok(await last.evaluate(el => { const r = el.getBoundingClientRect(), top = document.elementFromPoint(r.left + 20, (r.top + r.bottom) / 2); return !!top && el.contains(top); }), name + ' 看得到表格最後一列');
        await context.close();
    }
});

for (const [name, size] of SIZES) {
    test('實測模式（' + name + '）：上面的標籤怎麼換、怎麼多，「這組要做的」都不動；休息時間到也不動', async () => {
        const { context, page } = await home(size);
        await settings(page, async () => {
            await page.click('#testToggle');
            await page.fill('#testSubject', 'd');
            await page.selectOption('#testExam', 'trial');
        });
        await page.click('#startBtn');
        await page.waitForSelector('#testPicks button', { state: 'visible', timeout: 10000 });
        const first = await places(page, '#testBar');
        // 真的會出現的：站好以後的「已依你的站姿校正」
        await page.waitForFunction(() => !document.getElementById('autoNote').hidden, null, { timeout: 15000 });
        assert.deepEqual(await places(page, '#testBar'), first, '校正的說明出現');
        // 其他會出現的，字最長的都放出來看
        const saved = await page.evaluate(() => {
            const long = { poseStatus: '請往後退一點，讓頭到腳都在畫面裡，手機再放低一點', perfBtn: 'CPU · 30 FPS · 每格 33 毫秒 · 鏡頭 30 格', autoNote: '自動調整：AI 還有餘裕，改成每秒 60 格',
                gestureNote: '✋ 再舉 1.2 秒開始錄影', voiceChatChip: null, clipTag: '深蹲_側面.mp4', lightNote: null, modelNote: 'YOLO 沒有腳跟、腳尖：不判斷腳跟離地' };
            const was = {};
            for (const id in long) {
                const el = document.getElementById(id);
                was[id] = [el.textContent, el.hidden];
                if (long[id]) el.textContent = long[id];
                el.hidden = false;
            }
            window.__was = was;
            return Object.keys(long).length;
        });
        assert.equal(saved, 8);
        assert.deepEqual(await places(page, '#testBar'), first, '所有的標籤都出現');
        assert.deepEqual(await violations(page, '#infobar'), []);
        await page.evaluate(() => { for (const id in window.__was) { const el = document.getElementById(id); el.textContent = window.__was[id][0]; el.hidden = window.__was[id][1]; } });
        // 錄一組：每秒在變的字（數到幾下、錄多久）變長，「這組做完」不動
        await page.click('#testPicks button[data-condition="try1"]');
        await page.waitForFunction(() => /網站數到 0 下$/.test(document.getElementById('testClock').textContent), null, { timeout: 15000 });
        const recording = await places(page, '#testBar');
        await page.waitForFunction(() => /網站數到 [1-9]/.test(document.getElementById('testClock').textContent), null, { timeout: 15000 });
        await page.evaluate(() => { document.getElementById('testClock').textContent = '19:59 · 網站數到 120 下'; });
        assert.deepEqual(await places(page, '#testBar'), recording, '數到的次數變多');
        await page.evaluate(() => document.getElementById('testAction').click());
        await page.waitForFunction(() => /^休息 /.test(document.getElementById('testClock').textContent), null, { timeout: 10000 });
        const resting = await places(page, '#testBar');
        // 休息時間到（不真的等 1 分鐘：只有控制列看到的時鐘往後撥，和 exam.test.mjs 一樣）
        await page.evaluate(() => { const real = performance.now.bind(performance); performance.now = () => real() + (new Error().stack.includes('test-bar.js') ? 61000 : 0); });
        await page.waitForFunction(() => /^休息好了/.test(document.getElementById('testClock').textContent), null, { timeout: 5000 });
        assert.deepEqual(await places(page, '#testBar'), resting, '休息時間到');
        assert.deepEqual(page.errors, []);
        await context.close();
    });
}
