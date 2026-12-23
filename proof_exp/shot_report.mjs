import { pathToFileURL } from 'node:url';
import { readdirSync } from 'node:fs';
const [, , root, files, out, ...sizes] = process.argv;
const H = await import(pathToFileURL(root + '/tests/browser/harness.mjs').href);
const site = await H.serve(), browser = await H.launch();
for (const size of sizes) {
    const [width, height] = size.split('x').map(Number);
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 }), page = await context.newPage();
    const errors = []; page.on('pageerror', e => errors.push(String(e))); page.on('console', m => m.type() === 'error' && errors.push(m.text()));
    await page.goto(site.base + 'report.html');
    await page.setInputFiles('#fileInput', readdirSync(files).map(f => files + '/' + f));
    await page.waitForFunction(() => /^(已分析|沒有可以分析)/.test(document.getElementById('loadStatus').textContent), null, { timeout: 110000 });
    console.log(size, await page.textContent('#loadStatus'), await page.textContent('#trialVerdict'));
    for (const id of ['trialCard', 'placeCard']) await (await page.$('#' + id)).screenshot({ path: `${out}/${id}_${size}.png` });
    console.log(await page.evaluate(() => ({ wide: document.documentElement.scrollWidth, facts: [...document.querySelectorAll('#trialFacts li')].map(l => l.textContent), sum: [...document.querySelectorAll('#reportSummary li')].map(l => l.textContent) })));
    if (errors.length) console.log('錯誤', errors);
    await context.close();
}
await browser.close(); await site.close();
