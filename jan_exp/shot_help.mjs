const W = process.argv[2], OUT = process.argv[3];
const { launch, serve, open } = await import(W + '/tests/browser/harness.mjs');
const site = await serve(), browser = await launch();
for (const [n, o] of [['390', { width: 390, height: 844, mobile: true }], ['1280', { width: 1280, height: 900 }]]) {
    const { context, page } = await open(browser, [], o);
    await page.goto(site.base + 'help.html');
    await page.evaluate(() => { for (let e = document.getElementById('dayCard'); e; e = e.parentElement) { if (e.tagName === 'DETAILS') e.open = true; if (e.hidden) e.hidden = false; } });
    await page.waitForTimeout(400);
    const el = await page.$('#dayCard');
    await el.screenshot({ path: OUT + '/help_day_' + n + '.png' });
    console.log(n, await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), page.errors.length);
    await context.close();
}
await browser.close(); await site.close();
