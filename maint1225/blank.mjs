// 關掉實測模式、清掉紀錄以後，先留的位置還在不在：node blank.mjs <專案>
import { join } from 'node:path';
const root = process.argv[2]; const { launch, serve, open, settings } = await import('file://' + join(root, 'tests/browser/harness.mjs'));
const browser = await launch(), site = await serve(root), { context, page } = await open(browser, [], { width: 390, height: 844, mobile: true });
const rec = { workout: 'squat', date: Date.now() - 3600000, minutes: 1, count: 12, clean: 8, errors: { lean: 3 }, good: 9, close: 2, shallow: 1, best: 62, average: 71, score: 82 };
await page.addInitScript(v => { if (!sessionStorage.x) { sessionStorage.x = 1; localStorage.setItem('workoutHistory', v); localStorage.setItem('testMode', '{"on":true,"subject":"A","exam":"basic"}'); localStorage.setItem('cloudAsked', '1'); } }, JSON.stringify([rec]));
page.on('dialog', d => d.accept());
await page.goto(site.base); await page.waitForFunction(() => /已就緒/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 }); await page.waitForTimeout(300);
const look = async t => console.log(t, JSON.stringify(await page.evaluate(() => Object.fromEntries(['#lastCard', '#testOnNote', '#pickTitle'].map(s => { const e = document.querySelector(s), r = e.getBoundingClientRect(); return [s, [Math.round(r.top + scrollY), Math.round(r.height), getComputedStyle(e).visibility]]; })))));
await look('打開');
await settings(page, async () => { await page.click('#testToggle'); }); await look('關掉實測模式');
console.log(await page.$$eval('button', l => l.filter(b => /清除|刪除/.test(b.textContent)).map(b => b.id + ':' + b.textContent.trim()).join(' | ')));
await context.close(); await browser.close(); await site.close();
