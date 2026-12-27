// 一直重複：開鏡頭 → 錄 secs 秒 → 停 → 按「下載 JSON」，看檔案有沒有出來；沒有就印出畫面的狀態
//   node dl.mjs <工作資料夾> <幾次> <錄幾秒> <mode>
const [root, times, secs, mode = ''] = process.argv.slice(2);
const H = await import(root + '/tests/browser/harness.mjs');
const site = await H.serve(), browser = await H.launch();
const frames = H.script([{ id: 'squat', depth: 0, frames: 60 }, { id: 'plank', depth: 0, frames: 30 * 40 }]);
let bad = 0;
const state = page => page.evaluate(() => ({
    record: document.getElementById('recordBtn').textContent, cls: document.getElementById('recordBtn').className, jsonHidden: document.getElementById('jsonBtn').hidden, json: document.getElementById('jsonBtn').textContent,
    saved: document.getElementById('recordSaved').textContent, info: document.getElementById('recordInfo').textContent, panel: document.getElementById('dataPanel').hidden, clicks: window.__clicks, paused: (window.__paused || []).slice(-8)
}));
for (let i = 1; i <= +times; i++) {
    const { context, page } = await H.open(browser, frames);
    await context.addInitScript(() => {
        const log = window.__clicks = [];
        document.addEventListener('click', e => log.push([Math.round(Date.now() % 1e6), e.target.id || e.target.tagName + ':' + (e.target.download || '')]), true);
    });
    const t0 = Date.now();
    try {
        await page.goto(site.base + 'index.html?workout=plank');
        await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
        await page.click('#startBtn');
        await page.waitForFunction(() => !document.getElementById('stage').hidden, null, { timeout: 10000 });
        await H.tool(page, '#dataBtn');
        await page.click('#recordBtn');
        await H.tool(page, '#dataBtn');
        await page.waitForTimeout(+secs * 1000);
        await H.tool(page, '#dataBtn');
        await page.click('#recordBtn');
        const got = page.waitForEvent('download', { timeout: 8000 }).then(d => d.path()).then(() => 'ok', e => e.message.split('\n')[0]);
        const clicked = page.click('#jsonBtn', { timeout: 8000 }).then(() => 'clicked', e => e.message.split('\n').slice(0, 12).join(' | '));
        const [a, b] = await Promise.all([got, clicked]);
        if (a !== 'ok') { bad++; console.log('第', i, '次沒有檔案：', a, '／', b, JSON.stringify(await state(page)), page.errors); }
        else if (i % 10 === 0) console.log('第', i, '次', Date.now() - t0, 'ms');
    } catch (e) { bad++; console.log('第', i, '次別的問題：', e.message.split('\n')[0], JSON.stringify(await state(page).catch(() => null))); }
    await context.close();
}
console.log('共', times, '次，沒有檔案', bad);
await browser.close(); await site.close();
