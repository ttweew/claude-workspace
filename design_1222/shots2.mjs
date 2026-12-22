// 設計檢查用的截圖（12/22）：首頁、運動中、總結、重播、對戰、研究成果；假的鏡頭、假的骨架，用專案瀏覽器測試的工具
import { pathToFileURL } from 'node:url';
const R = process.argv[4] || '/home/user/claude-workspace', OUT = process.argv[2], only = (process.argv[3] || 'home,work,replay,other').split(',');
const h = await import(pathToFileURL(R + '/tests/browser/harness.mjs').href);
const stand = (id, frames) => ({ id, depth: 0, frames });
const SQUAT = h.script([stand('squat', 60), ...[1, 2, 3].flatMap(() => h.rep('squat', { hold: 20, rest: 30 })), stand('squat', 40)]);
const site = await h.serve(), browser = await h.launch();
const shot = (page, name, opt = {}) => page.screenshot({ path: OUT + '/' + name + '.png', ...opt });
if (only.includes('home')) for (const [name, o] of [['home_pc', { width: 1440, height: 900 }], ['home_phone', { width: 390, height: 844, mobile: true }]]) {
    const { context, page } = await h.open(browser, SQUAT, o); await page.goto(site.base); await page.waitForTimeout(1500);
    await shot(page, name); await shot(page, name + '_full', { fullPage: true }); await context.close();
}
if (only.includes('work')) for (const [name, o] of [['work_pc', { width: 1280, height: 800 }], ['work_phone', { width: 390, height: 844, mobile: true }]]) {
    const { context, page } = await h.open(browser, SQUAT, o);
    await h.workout(page, site.base, 'squat', () => document.getElementById('hudReps').textContent === '3', { settle: 600, beforeStop: async () => { await shot(page, name); } });
    await page.waitForTimeout(800); const box = await page.$('#lastSession, .last-session, #sessionBox');
    if (box) { await box.scrollIntoViewIfNeeded(); } await shot(page, name + '_summary'); await shot(page, name + '_summary_full', { fullPage: true }); await context.close();
}
if (only.includes('replay')) { const { context, page } = await h.open(browser, SQUAT, { width: 1280, height: 900 }); await page.goto(site.base + 'replay.html?demo'); await page.waitForTimeout(5000); await shot(page, 'replay_pc'); await shot(page, 'replay_pc_full', { fullPage: true }); await context.close(); }
if (only.includes('other')) for (const p of ['battle', 'results', 'help', 'report']) { const { context, page } = await h.open(browser, SQUAT, { width: 1280, height: 860 }); await page.goto(site.base + p + '.html'); await page.waitForTimeout(1200); await shot(page, p + '_pc'); await context.close(); }
await browser.close(); await site.close(); console.log('done');
