// 手機大小的畫面：太淺的提示、按結束的說明、成績單。node shots232.mjs <專案> <輸出>
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { mkdirSync } from 'node:fs';
const [, , W, OUT] = process.argv; mkdirSync(OUT, { recursive: true });
const { launch, serve, open, script, rep } = await import(pathToFileURL(join(W, 'tests/browser/harness.mjs')).href);
const half = 30, stand = frames => ({ id: 'squat', depth: 0, frames }), shy = [{ id: 'squat', depth: i => i / half * 0.28, frames: half + 1 }, { id: 'squat', depth: i => (1 - i / half) * 0.28, frames: half + 1 }, stand(20)];
const site = await serve(), browser = await launch();
const ready = p => p.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
{ const { context, page } = await open(browser, script([stand(75), ...shy, ...shy, ...shy, ...rep('squat'), stand(900)]), { width: 390, height: 844, mobile: true });
  await page.goto(site.base + 'index.html?workout=squat'); await ready(page); await page.click('#startBtn');
  await page.waitForFunction(() => window.__toasts.length === 1, null, { timeout: 60000 }); await page.waitForTimeout(250); await page.screenshot({ path: join(OUT, 'toast.png') });
  await page.waitForFunction(() => document.getElementById('hudReps').textContent === '1', null, { timeout: 60000 }); await page.waitForTimeout(1500); await page.click('#stopBtn'); await page.waitForTimeout(2500); await page.screenshot({ path: join(OUT, 'result.png') });
  await context.close(); }
{ const { context, page } = await open(browser, script([stand(75), ...Array.from({ length: 5 }, () => shy).flat(), stand(900)]), { width: 390, height: 844, mobile: true });
  await page.goto(site.base + 'index.html?workout=squat'); await ready(page); await page.click('#startBtn');
  await page.waitForFunction(() => window.__toasts.length === 5, null, { timeout: 60000 }); await page.click('#stopBtn'); await page.waitForTimeout(1200); await page.screenshot({ path: join(OUT, 'notice.png') });
  await context.close(); }
await browser.close(); await site.close();
