import { pathToFileURL } from 'node:url';
const [, , root, out, ...sizes] = process.argv;
const H = await import(pathToFileURL(root + '/tests/browser/harness.mjs').href);
const site = await H.serve(), browser = await H.launch();
for (const size of sizes) {
    const [width, height] = size.split('x').map(Number);
    const context = await browser.newContext({ viewport: { width, height } }), page = await context.newPage();
    const errors = []; page.on('pageerror', e => errors.push(String(e)));
    await page.goto(site.base + 'help.html');
    await page.addStyleTag({ content: '.site-nav{position:static!important}' }).catch(() => {});
    for (const id of ['trialTasksCard', 'placeTasksCard']) await (await page.$('#' + id)).screenshot({ path: `${out}/${id}_${size}.png` });
    console.log(size, await page.textContent('#trialProgress'), await page.textContent('#placeProgress'), errors);
    await context.close();
}
await browser.close(); await site.close();
