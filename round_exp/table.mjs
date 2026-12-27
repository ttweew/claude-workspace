const W = process.argv[2];
const { launch, serve, open } = await import(W + '/tests/browser/harness.mjs');
const { syntheticSet } = await import(W + '/tests/synthetic-sets.mjs');
const site = await serve(), browser = await launch();
const set = syntheticSet('K', 'squat', 'heel', 1);
for (const opt of [{ width: 390, height: 844, mobile: true }, {}]) {
    const { context, page } = await open(browser, [], opt);
    await page.goto(site.base + 'replay.html');
    await page.setInputFiles('#fileInput', { name: set.name, mimeType: 'application/json', buffer: Buffer.from(set.text) });
    await page.waitForFunction(() => !document.getElementById('squatCard').hidden && document.getElementById('squatTable').rows.length > 1, null, { timeout: 60000 });
    console.log(JSON.stringify(opt), JSON.stringify(await page.$$eval('#squatTable tbody tr', trs => trs.map(tr => [...tr.children].map(c => c.textContent).join(' | ')))));
    console.log(await page.textContent('#scoreBox'), await page.textContent('#explainBox'));
    await context.close();
}
await browser.close(); await site.close();
