// 開著一層（設定）時重新整理：網頁會不會多載入一次？node reload_probe.mjs <專案資料夾>
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
const root = process.argv[2]; process.env.SITE_ROOT = root;
const h = await import(pathToFileURL(join(root, 'tests/browser/harness.mjs')).href);
const site = await h.serve(), browser = await h.launch();
const { page, context } = await h.open(browser, []);
const log = [], t0 = Date.now(), note = s => log.push((Date.now() - t0) + 'ms ' + s);
page.on('framenavigated', f => note('navigated ' + f.url().replace(site.base, '/')));
page.on('domcontentloaded', () => note('DOMContentLoaded')); page.on('load', () => note('load'));
await page.addInitScript(() => { window.__born = Math.round(performance.timeOrigin); addEventListener('popstate', () => { window.__pops = (window.__pops || 0) + 1; }); });
const state = () => page.evaluate(() => ({ born: window.__born, len: history.length, state: history.state, pops: window.__pops || 0, nav: performance.getEntriesByType('navigation')[0].type }));
await page.goto(site.base); await page.waitForTimeout(600); note('A ' + JSON.stringify(await state()));
await page.click('#navSettings'); await page.waitForFunction(() => history.state && history.state.layer === 1); note('設定打開 ' + JSON.stringify(await state()));
await page.reload(); note('重新整理好了'); await page.waitForTimeout(1500); note('B ' + JSON.stringify(await state()));
// 剛關掉、馬上再打開、馬上重新整理（測試做的事）
await page.click('#navSettings'); await page.waitForFunction(() => history.state && history.state.layer === 1);
await page.keyboard.press('Escape'); await page.click('#navSettings'); note('關掉又打開 ' + JSON.stringify(await state()));
await page.reload(); note('重新整理好了'); await page.waitForTimeout(1500); note('C ' + JSON.stringify(await state()));
console.log(log.join('\n')); await context.close(); await browser.close(); await site.close();
