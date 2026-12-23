// 鏡頭畫面的實測列：node shot_bar.mjs <專案> <輸出> <考法> <受測者> <寬x高…>
import { pathToFileURL } from 'node:url';
const [, , root, out, exam, subject, ...sizes] = process.argv;
const H = await import(pathToFileURL(root + '/tests/browser/harness.mjs').href);
const site = await H.serve(), browser = await H.launch();
const frames = H.script([{ id: 'squat', depth: 0, frames: 90 }, ...Array.from({ length: 30 }, () => H.rep('squat', { half: 25, rest: 15, edit: H.leaning(28) })).flat()]);
for (const size of sizes) {
    const [width, height] = size.split('x').map(Number);
    const { context, page } = await H.open(browser, frames, { width, height, mobile: Math.min(width, height) < 700 });
    await page.addInitScript(([exam, subject]) => localStorage.setItem('testMode', JSON.stringify({ on: true, subject, exam, autoDownload: false })), [exam, subject]);
    await page.goto(site.base + 'index.html?workout=squat');
    await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
    await H.settings(page, async () => { await page.waitForTimeout(300); await (await page.$('#testBox')).screenshot({ path: `${out}/box_${exam}_${size}.png` }); });
    await page.click('#startBtn');
    await page.waitForFunction(() => !document.getElementById('stage').hidden && document.getElementById('poseStatus').textContent === '已偵測到全身', null, { timeout: 30000 });
    await page.waitForTimeout(700);
    await page.screenshot({ path: `${out}/bar_${exam}_${size}_idle.png` });
    console.log(size, await page.evaluate(() => ({ title: document.getElementById('testTitle').textContent, state: document.getElementById('testState').textContent, blind: document.getElementById('stage').classList.contains('blind'), picks: [...document.querySelectorAll('#testPicks button')].map(b => b.textContent + '|' + (b.getAttribute('aria-label') || '') + '|' + Math.round(b.getBoundingClientRect().width) + 'x' + Math.round(b.getBoundingClientRect().height)) })));
    if (exam === 'trial') {
        for (const [id, name] of [['try1', 'one'], ['try2', 'two']]) {
            await page.click(`#testPicks button[data-condition="${id}"]`);
            await page.waitForFunction(() => document.getElementById('testState').textContent.startsWith('● 錄製中'), null, { timeout: 12000 });
            await page.waitForTimeout(7000);
            await page.screenshot({ path: `${out}/bar_${exam}_${size}_${name}.png` });
            console.log(id, await page.evaluate(() => ({ blind: document.getElementById('stage').classList.contains('blind'), hud: getComputedStyle(document.getElementById('hudReps')).visibility, said: window.__said.slice(-6) })));
            await page.click('#testAction');
            await page.waitForFunction(() => document.getElementById('testState').textContent.startsWith('✓'), null, { timeout: 10000 });
            await page.waitForTimeout(900);
            console.log(await page.evaluate(() => [document.getElementById('testState').textContent, document.getElementById('testClock').textContent, document.getElementById('testWarn').textContent]));
            if (name === 'one') await page.screenshot({ path: `${out}/bar_${exam}_${size}_rest.png` });
        }
    }
    if (page.errors.length) console.log('錯誤', page.errors);
    await context.close();
}
await browser.close(); await site.close();
