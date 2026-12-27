// 蹲得很淺的人做體檢的畫面。node shots.mjs <專案> <輸出資料夾>
import { pathToFileURL } from 'node:url'; import { join } from 'node:path';
const [W, out] = process.argv.slice(2), imp = p => import(pathToFileURL(join(W, p)).href);
const { launch, serve, open } = await imp('tests/browser/harness.mjs'), { film, FRAME, PHONES } = await imp('tests/person.mjs'), { checkScript } = await imp('tests/checkup.mjs');
const squeeze = FRAME.w / FRAME.h * 480 / 640, frames = o => film(checkScript(o), PHONES.椅子上).frames.map(f => f.landmarks.map(([x, ...r]) => [0.5 + (x - 0.5) * squeeze, ...r]));
const site = await serve(), browser = await launch(), { context, page } = await open(browser, frames({ n: 5, deep: 134, hold: 5 }), { width: 390, height: 844, mobile: true });
await page.goto(site.base + 'index.html'); await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
await page.click('#checkStart');
await page.waitForFunction(() => /第 3 下/.test(document.getElementById('repToast').textContent) && !document.getElementById('repToast').hidden, null, { timeout: 60000 }); await page.waitForTimeout(250); await page.screenshot({ path: join(out, 'ck1.png') });
await page.waitForFunction(() => document.getElementById('activityText').textContent.includes('第 2／4')); await page.waitForFunction(() => /第 2 下/.test(document.getElementById('repToast').textContent) && !document.getElementById('repToast').hidden, null, { timeout: 60000 }); await page.waitForTimeout(250); await page.screenshot({ path: join(out, 'ck2.png') });
await page.waitForFunction(() => !document.getElementById('checkScreen').hidden, null, { timeout: 120000 }); await page.waitForTimeout(500); await page.screenshot({ path: join(out, 'ck3.png') });
console.log((await page.evaluate(() => window.__said)).join('｜')); await browser.close(); await site.close();
