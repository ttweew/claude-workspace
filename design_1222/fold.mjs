// 做完按「結束」後，總結在畫面的哪裡？（手機、筆電、平板；只量，不改）
import { pathToFileURL } from 'node:url';
const h = await import(pathToFileURL('/home/user/claude-workspace/tests/browser/harness.mjs').href);
const S = [{ id: 'squat', depth: 0, frames: 60 }, ...[1, 2].flatMap(() => h.rep('squat', { hold: 20, rest: 30 })), { id: 'squat', depth: 0, frames: 40 }];
const site = await h.serve(), browser = await h.launch();
await Promise.all([['phone 390x844', { width: 390, height: 844, mobile: true }], ['phone 360x640', { width: 360, height: 640, mobile: true }], ['laptop 1366x768', { width: 1366, height: 768 }]].map(async ([name, o]) => {
    const { context, page } = await h.open(browser, h.script(S), o);
    await h.workout(page, site.base, 'squat', () => document.getElementById('hudReps').textContent === '2', { settle: 400 });
    await page.waitForTimeout(1200);
    const r = await page.evaluate(() => { const b = document.getElementById('summary').getBoundingClientRect(); return { scrollY: Math.round(scrollY), summaryTop: Math.round(b.top), summaryHeight: Math.round(b.height), view: innerHeight, focus: document.activeElement.id, page: document.documentElement.scrollHeight }; });
    console.log(name, JSON.stringify(r)); await context.close();
}));
await browser.close(); await site.close();
