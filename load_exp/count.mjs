const H = await import(process.argv[2] + '/tests/browser/harness.mjs');
const site = await H.serve(), browser = await H.launch();
let total = 0;
for (const name of ['index.html','replay.html','protractor.html','compare.html','battle.html','report.html','rate.html','survey.html','results.html','help.html']) {
    const { context, page } = await H.open(browser, [], { width: 390, height: 844 });
    let n = 0; page.on('request', r => { if (r.url().startsWith(site.base)) n++; });
    await page.goto(site.base + name).catch(() => {}); await page.waitForTimeout(1500);
    console.log(name, n); total += n; await context.close();
}
console.log('合計', total);
await browser.close(); await site.close();
