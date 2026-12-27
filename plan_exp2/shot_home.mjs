import { pathToFileURL } from 'node:url'; import { join } from 'node:path';
const [W, out] = process.argv.slice(2), imp = p => import(pathToFileURL(join(W, p)).href);
const { launch, serve, open } = await imp('tests/browser/harness.mjs');
const site = await serve(), browser = await launch();
for (const [name, opt] of [['phone', { width: 390, height: 844, mobile: true }], ['small', { width: 320, height: 640, mobile: true }], ['desk', { width: 1280, height: 900 }]]) {
    const { context, page } = await open(browser, [], opt);
    await page.goto(site.base + 'index.html');
    const el = await page.$('section.place'); await el.scrollIntoViewIfNeeded(); await page.waitForTimeout(700);
    await el.screenshot({ path: join(out, 'place_' + name + '.png') });
    console.log(name, await page.evaluate(() => document.documentElement.scrollWidth));
    await context.close();
}
await browser.close(); await site.close();
