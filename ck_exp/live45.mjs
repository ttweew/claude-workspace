import { pathToFileURL } from 'node:url'; import { join } from 'node:path';
const [W, deep, sec] = process.argv.slice(2), imp = p => import(pathToFileURL(join(W, p)).href);
const { launch, serve, open } = await imp('tests/browser/harness.mjs'), { film, FRAME, PHONES } = await imp('tests/person.mjs'), { checkScript } = await imp('tests/checkup.mjs');
const squeeze = FRAME.w / FRAME.h * 480 / 640, frames = film(checkScript({ n: 5, deep: +deep, hold: 5 }), PHONES.椅子上).frames.map(f => f.landmarks.map(([x, ...r]) => [0.5 + (x - 0.5) * squeeze, ...r]));
const site = await serve(), browser = await launch(), { page } = await open(browser, frames, { width: 390, height: 844, mobile: true });
await page.goto(site.base + 'index.html'); await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
await page.click('#checkStart'); await page.waitForTimeout(+sec * 1000);
console.log('膝蓋', deep + '°，', sec, '秒後停在：', await page.textContent('#activityText'), '｜結果畫面', await page.isVisible('#checkScreen'), '｜說了：', (await page.evaluate(() => window.__said)).join('、')); await browser.close(); await site.close(); process.exit(0);
