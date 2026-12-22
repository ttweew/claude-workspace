// 換頁淡入有沒有在主控台留下錯誤（12/22）：每一種換頁都按一次，收集沒接住的錯誤
import { pathToFileURL } from 'node:url';
const h = await import(pathToFileURL(process.argv[2] + '/tests/browser/harness.mjs').href), site = await h.serve(), browser = await h.launch();
const { context, page } = await h.open(browser, [], { width: 1440, height: 900 }); const log = [];
page.on('pageerror', e => log.push([page.url().split('/').pop(), e.message.slice(0, 120)]));
const go = async (from, sel, wait = 600) => { await page.goto(site.base + from); await page.waitForTimeout(700); const n = log.length; await page.click(sel); await page.waitForTimeout(wait); console.log(from || 'index', '→', sel, '→', page.url().split('/').pop(), log.length === n ? 'ok' : JSON.stringify(log.slice(n))); };
for (let i = 0; i < 2; i++) { await go('', '.nav-links a[href="help.html"]'); await go('help.html', '.nav-links a[href="replay.html"]'); await go('', 'a[href="battle.html"]'); await go('replay.html', '.nav-links a[href="help.html"]'); await go('help.html', '.nav-links a[href="./"]'); }
if (await page.goto(site.base).then(() => page.$('.play-card[href^="replay.html"]'))) { await go('', '.play-card[href^="replay.html"]', 1500); await go('', '.play-card[href^="replay.html"]', 1500); }
await go('', '.nav-links a[href="replay.html"]'); 
console.log(await page.evaluate(() => navigator.userAgent.match(/Chrome\/\d+/)[0]));
await browser.close(); await site.close();
