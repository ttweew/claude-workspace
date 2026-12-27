// 12 個模擬的人的報表卡片：手機、電腦各一張
import { pathToFileURL } from 'node:url'; import { join } from 'node:path'; import { readdirSync } from 'node:fs';
const [W, DATA, out] = process.argv.slice(2), imp = p => import(pathToFileURL(join(W, p)).href);
const { launch, serve, open } = await imp('tests/browser/harness.mjs');
const site = await serve(), browser = await launch();
for (const [name, opt] of [['phone', { width: 390, height: 844, mobile: true }], ['desk', { width: 1280, height: 900 }]]) {
    const { context, page } = await open(browser, [], opt);
    await page.goto(site.base + 'report.html');
    await page.setInputFiles('#fileInput', readdirSync(DATA).map(f => join(DATA, f)));
    await page.waitForFunction(() => /^已分析 36 組/.test(document.getElementById('loadStatus').textContent), null, { timeout: 90000 });
    await page.waitForTimeout(400);
    await (await page.$('#trialCard')).screenshot({ path: join(out, 'trial_' + name + '.png') });
    console.log(name, await page.$eval('#trialVerdict', e => e.textContent), '｜', await page.$eval('#trialWhy', e => e.textContent), await page.evaluate(() => document.documentElement.scrollWidth));
    if (name === 'desk') console.log(await page.$$eval('#trialFacts li', l => l.map(x => '・' + x.textContent).join('\n')));
    await context.close();
}
await browser.close(); await site.close();
