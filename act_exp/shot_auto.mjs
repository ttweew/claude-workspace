// AI 全自動從開鏡頭到成績單的畫面：node shot_auto.mjs <專案> <輸出前面> <寬> <高>
import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [, , W, OUT, w, h] = process.argv, H = await import(pathToFileURL(join(W, 'tests/browser/harness.mjs')).href); process.chdir(W);
const { script, rep } = H;
const S = script([{ id: 'squat', depth: 0, frames: 150 }, ...[1, 2, 3, 4, 5].flatMap(() => rep('squat', { rest: 20 })), { id: 'squat', depth: 0, frames: 90 }, ...[1, 2, 3, 4, 5, 6].flatMap(() => rep('lunge', { rest: 20 })), { id: 'lunge', depth: 0, frames: 200 }]);
const site = await H.serve(), browser = await H.launch(), { page, context } = await H.open(browser, S, { width: +w, height: +h, mobile: true });
await context.addInitScript(() => { try { localStorage.setItem('aiAuto', '1'); } catch (e) {} });
await page.goto(site.base + 'index.html'); await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
await page.click('#startBtn'); await page.waitForFunction(() => !document.getElementById('stage').hidden);
let last = '', n = 0; const t0 = Date.now();
while (Date.now() - t0 < 60000 && n < 14) {
    const s = await page.evaluate(() => { const t = id => { const e = document.getElementById(id); return e && !e.hidden && e.offsetParent !== null ? e.textContent.trim() : ''; }; return [t('activityText'), t('hudRepsBox') ? document.getElementById('hudReps').textContent : ''].join(' | '); });
    const key = s.replace(/\d+/g, '#');
    if (key !== last) { last = key; n++; await page.screenshot({ path: OUT + String(n).padStart(2, '0') + '.png' }); console.log(((Date.now() - t0) / 1000).toFixed(1), n, s); }
    if (/6$/.test(s) && /弓箭步/.test(s)) break;
    await page.waitForTimeout(150);
}
await page.waitForTimeout(1500); await page.screenshot({ path: OUT + 'end.png' });
await page.click('#stopBtn').catch(() => {}); await page.waitForTimeout(2500); await page.screenshot({ path: OUT + 'sheet.png' });
console.log(page.errors); await context.close(); await browser.close(); await site.close();
