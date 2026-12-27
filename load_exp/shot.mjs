const H = await import(process.argv[2] + '/tests/browser/harness.mjs'), out = process.argv[3];
const site = await H.serve(), browser = await H.launch();
for (const [name, w, h, files] of [['phone', 390, 844, ['js/analysis/view.js']], ['phone_css', 390, 844, ['css/style.css', 'css/home.css', 'css/score.css']], ['small', 320, 568, ['js/analysis/view.js']], ['wide', 1280, 800, ['js/analysis/view.js']]]) {
    site.busy = p => files.includes(p.slice(1)) ? 'busy' : null;
    const { context, page } = await H.open(browser, [], { width: w, height: h, mobile: w < 600 });
    await page.goto(site.base + 'index.html'); await page.locator('#loadTrouble').waitFor({ timeout: 20000 });
    await page.waitForTimeout(500); await page.screenshot({ path: out + '/shot_' + name + '.png' }); await context.close();
}
await browser.close(); await site.close();
