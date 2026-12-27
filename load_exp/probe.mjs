const H = await import(process.argv[2] + '/tests/browser/harness.mjs');
const [file, how, name = 'index.html'] = process.argv.slice(3);
const site = await H.serve(), browser = await H.launch();
const { context, page } = await H.open(browser, [], { width: 390, height: 844, mobile: true });
let hits = 0, count = 0;
page.on('request', r => { if (r.url().startsWith(site.base)) count++; });
if (file) await context.route('**/' + file + '*', async route => {
    if (hits++) return route.fallback();
    return how === 'cut' ? route.abort('connectionreset') : route.fulfill({ status: 503, body: 'Service Unavailable' });
});
await page.goto(site.base + name);
await page.waitForTimeout(6000);
console.log(name, file || '（都正常）', how || '', '｜要了', count, '個檔案｜狀態：', JSON.stringify(await page.evaluate(() => document.getElementById('status')?.textContent.trim().slice(0, 80))));
console.log('  錯誤：', page.errors.slice(0, 3));
await page.screenshot({ path: process.argv[2].replace(/\/wt_[a-z0-9_]+$/, '') + '/load_exp/' + name.replace('.html', '') + '_' + (file ? file.replace(/\W/g, '_') : 'ok') + '.png' });
await browser.close(); await site.close();
