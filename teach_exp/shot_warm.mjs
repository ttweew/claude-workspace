// 課表暖身的鏡頭畫面、首頁課表卡片：node shot_warm.mjs <專案> <輸出資料夾> [寬x高 …]
import { pathToFileURL } from 'node:url';
const [, , root, out, ...sizes] = process.argv;
const H = await import(pathToFileURL(root + '/tests/browser/harness.mjs').href);
const site = await H.serve(), browser = await H.launch();
for (const size of sizes.length ? sizes : ['390x844']) {
    const [width, height] = size.split('x').map(Number);
    const { context, page } = await H.open(browser, H.script([{ id: 'squat', depth: 0, frames: 4000 }]), { width, height, mobile: Math.min(width, height) < 700 });
    await page.goto(site.base + 'index.html');
    await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
    await page.click('#planBox .plan-more summary');
    await page.waitForTimeout(200);
    await (await page.$('#planBox')).screenshot({ path: `${out}/home_${size}.png` });
    await page.click('#planStart');
    await page.waitForFunction(() => !document.getElementById('warmCard').hidden, null, { timeout: 60000 });
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${out}/warm_${size}.png` });
    console.log(size, await page.textContent('#planLine'), '|', await page.evaluate(() => ({ said: window.__said, reps: document.getElementById('hudReps').textContent, name: document.getElementById('hudRepsName').textContent, status: document.getElementById('poseStatus').textContent, wide: document.documentElement.scrollWidth > innerWidth })));
    await page.click('.warm-skip');
    await page.waitForTimeout(700);
    await page.screenshot({ path: `${out}/after_${size}.png` });
    console.log(await page.evaluate(() => [document.getElementById('activityText').textContent, document.getElementById('hudReps').textContent, document.getElementById('hudRepsName').textContent, document.getElementById('warmCard').hidden, window.__said.at(-1)]), page.errors);
    await context.close();
}
await browser.close(); await site.close();
