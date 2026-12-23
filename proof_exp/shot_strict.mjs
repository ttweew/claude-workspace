// 測驗 1 分鐘的畫面：node shot_strict.mjs <專案> <輸出> <寬x高…>；秒數改成 14 秒，跑得快一點（攔截 strict.js）
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
const [, , root, out, ...sizes] = process.argv;
const H = await import(pathToFileURL(root + '/tests/browser/harness.mjs').href);
const site = await H.serve(), browser = await H.launch();
const q = (extra = {}) => H.rep('squat', { half: 22, rest: 14, ...extra });
const shallow = [{ id: 'squat', depth: i => i / 22 * 0.55, frames: 23 }, { id: 'squat', depth: i => (1 - i / 22) * 0.55, frames: 23 }, { id: 'squat', depth: 0, frames: 14 }];
const FRAMES = H.script([{ id: 'squat', depth: 0, frames: 200 }, ...Array.from({ length: 12 }, () => [...q(), ...q({ edit: H.leaning(28) }), ...q(), ...shallow]).flat(2)]);
const body = readFileSync(root + '/js/analysis/strict.js', 'utf8').replace('seconds: 60,', 'seconds: 14,');
for (const size of sizes) {
    const [width, height] = size.split('x').map(Number);
    const { context, page } = await H.open(browser, FRAMES, { width, height, mobile: Math.min(width, height) < 700 });
    await context.route('**/js/analysis/strict.js*', r => r.fulfill({ body, contentType: 'text/javascript' }));
    await page.goto(site.base + 'index.html');
    await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
    await page.click('.workout-btn[data-workout="squat"]');
    await page.waitForTimeout(900);
    await page.screenshot({ path: `${out}/strict_${size}_pick.png` });
    await page.click('#msTest');
    await page.waitForFunction(() => !document.getElementById('stage').hidden, null, { timeout: 20000 });
    await page.waitForFunction(() => !document.getElementById('countdown').hidden, null, { timeout: 30000 });
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${out}/strict_${size}_count.png` });
    await page.waitForFunction(() => Number(document.getElementById('hudReps').textContent) >= 1, null, { timeout: 30000 });
    await page.waitForFunction(() => /^不算/.test(document.querySelector('#repToast').textContent), null, { timeout: 30000 });
    await page.waitForTimeout(150);
    await page.screenshot({ path: `${out}/strict_${size}_run.png` });
    await page.waitForFunction(() => document.getElementById('stage').hidden, null, { timeout: 60000 });
    await page.waitForTimeout(1300);
    await page.screenshot({ path: `${out}/strict_${size}_done.png` });
    console.log(size, JSON.stringify(await page.evaluate(() => ({ said: window.__said, name: document.getElementById('rsName').textContent, count: document.getElementById('rsCount').textContent + document.getElementById('rsUnit').textContent, tiles: document.getElementById('rsTiles').textContent, news: document.getElementById('rsNewsText').textContent, again: document.getElementById('rsAgain').textContent, last: document.getElementById('lastTitle').textContent, saved: JSON.parse(localStorage.getItem('workoutHistory') || 'null') }))).slice(0, 1500), page.errors);
    await context.close();
}
await browser.close(); await site.close();
