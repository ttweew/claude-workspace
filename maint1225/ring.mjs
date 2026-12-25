// 首頁的小圓環：舊紀錄（沒有每一下）和新紀錄（有）：node ring.mjs <專案> <輸出.png>
import { join } from 'node:path';
const root = process.argv[2]; const { launch, serve, open } = await import('file://' + join(root, 'tests/browser/harness.mjs'));
const rec = { workout: 'squat', date: Date.now() - 3600000, minutes: 1, count: 12, clean: 8, errors: { lean: 3, heel: 1 }, good: 9, close: 2, shallow: 1, best: 62, average: 71, tempo: 2.3, similarity: 91, score: 82 };
const browser = await launch(), site = await serve(root), out = [];
for (const [i, x] of [rec, { ...rec, marks: 'ggggcggscggc' }].entries()) {
    const { context, page } = await open(browser, [], { width: 390, height: 844, mobile: true });
    await page.addInitScript(v => { try { localStorage.setItem('workoutHistory', v); localStorage.setItem('cloudAsked', '1'); } catch (e) { /* 沒關係 */ } }, JSON.stringify([x]));
    await page.goto(site.base); await page.waitForFunction(() => document.getElementById('lastTitle').textContent, null, { timeout: 30000 }); await page.waitForTimeout(1200);
    console.log(i ? '新紀錄' : '舊紀錄', await page.$eval('#lastRing', e => { const b = e.getBoundingClientRect(), p = e.querySelector('path'), c = getComputedStyle(p); return [Math.round(b.width), Math.round(b.height), e.children.length, c.stroke, c.strokeWidth, c.opacity, c.animationName, c.fill].join(' '); }));
    await (await page.$('#lastCard')).screenshot({ path: process.argv[3] + '_' + i + '.png' }); await context.close();
}
await browser.close(); await site.close();
