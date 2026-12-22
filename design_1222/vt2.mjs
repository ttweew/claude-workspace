// 換頁淡入真的有發生嗎：新的一頁 pagereveal 的 viewTransition 有沒有、有沒有順利播完；有沒有沒接住的錯誤
import { pathToFileURL } from 'node:url';
const h = await import(pathToFileURL(process.argv[2] + '/tests/browser/harness.mjs').href), site = await h.serve(), browser = await h.launch();
const { context, page } = await h.open(browser, [], { width: 1440, height: 900 }); let errs = 0; page.on('pageerror', () => errs++);
await context.addInitScript(() => { addEventListener('pagereveal', e => { window.__vt = e.viewTransition ? 'started' : 'none'; if (e.viewTransition) e.viewTransition.finished.then(() => { window.__vt = 'finished'; }, x => { window.__vt = 'failed ' + x.message; }); }); });
for (const [from, sel] of [['', '.nav-links a[href="help.html"]'], ['help.html', '.nav-links a[href="replay.html"]'], ['', 'a[href="battle.html"]'], ['replay.html', '.nav-links a[href="./"]'], ['help.html', '.nav-links a[href="./"]']]) {
    await page.goto(site.base + from); await page.waitForTimeout(500); errs = 0; await page.click(sel); await page.waitForTimeout(900); console.log(from || 'index', '→', page.url().split('/').pop() || 'index', await page.evaluate(() => window.__vt), 'errors', errs); }
await browser.close(); await site.close();
