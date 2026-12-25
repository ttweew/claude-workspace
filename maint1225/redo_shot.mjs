// 「這組錄過了」的黃字：node redo_shot.mjs <專案> <輸出資料夾>
import { join } from 'node:path';
const root = process.argv[2], out = process.argv[3]; const { launch, serve, open, script, rep } = await import('file://' + join(root, 'tests/browser/harness.mjs'));
const FRAMES = script([{ id: 'squat', depth: 0, frames: 90 }, ...Array.from({ length: 30 }, () => rep('squat', { half: 24, rest: 15 })).flat()]);
const browser = await launch(), site = await serve(root);
await Promise.all([[390, 844], [844, 390], [360, 640]].map(async ([width, height]) => {
    const { context, page } = await open(browser, FRAMES, { width, height, mobile: true });
    await page.addInitScript(() => { localStorage.setItem('testMode', '{"on":true,"subject":"PLAYER12","exam":"basic"}'); localStorage.setItem('cloudAsked', '1'); });
    await page.goto(site.base + 'index.html?workout=squat'); await page.waitForFunction(() => /已就緒/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
    await page.click('#startBtn'); await page.waitForFunction(() => document.getElementById('poseStatus').textContent === '已偵測到全身', null, { timeout: 20000 });
    for (const n of [1, 2]) { await page.click('#testPicks button[data-condition="good"]'); if (n === 2) { await page.waitForTimeout(400); await page.screenshot({ path: join(out, 'redo_' + width + '_a.png') }); }
        await page.waitForFunction(() => document.getElementById('testState').textContent.startsWith('● 錄製中'), null, { timeout: 12000 }); await page.waitForTimeout(1500);
        if (n === 2) await page.screenshot({ path: join(out, 'redo_' + width + '_b.png') });
        if (n === 1) { await page.click('#testAction'); await page.waitForFunction(() => document.getElementById('testState').textContent.startsWith('✓'), null, { timeout: 10000 }); } }
    const r = await page.$eval('#testBar .test-card', e => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map(Math.round); }); console.log(width + '×' + height, r.join(','), r[0] >= 0 && r[1] >= 0 && r[2] <= width && r[3] <= height ? '在畫面裡' : '超出畫面');
    await context.close(); }));
await browser.close(); await site.close();
