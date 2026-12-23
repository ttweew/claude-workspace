import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
const [, , root, out, ...sizes] = process.argv;
const H = await import(pathToFileURL(root + '/tests/browser/harness.mjs').href);
const site = await H.serve(), browser = await H.launch();
const body = readFileSync(root + '/tests/browser/fixtures/clip.webm');
for (const size of sizes) {
    const [width, height] = size.split('x').map(Number);
    const context = await browser.newContext({ viewport: { width, height }, isMobile: width < 700, hasTouch: width < 700 }), page = await context.newPage();
    const errors = []; page.on('pageerror', e => errors.push(String(e))); page.on('console', m => m.type() === 'error' && errors.push(m.text()));
    await page.goto(site.base + 'rate.html');
    await page.fill('#rater', 't1');
    await page.setInputFiles('#fileInput', ['A1.webm', 'A3.webm', 'B1.webm', 'B3.webm', '影片.webm'].map((name, i) => ({ name, mimeType: 'video/webm', buffer: Buffer.concat([body, Buffer.alloc(i)]) })));
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${out}/rate_${size}_1.png`, fullPage: true });
    console.log(await page.textContent('#loadStatus'));
    await page.click('#startBtn');
    await page.waitForTimeout(900);
    for (const l of ['good', 'shallow', 'good', 'lean', 'good']) { await page.click(`#choices [data-label="${l}"]`); await page.waitForTimeout(180); }
    await page.click('#marks li:nth-child(2) button');
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${out}/rate_${size}_2.png`, fullPage: true });
    console.log(size, await page.evaluate(() => ({ at: document.getElementById('rateAt').textContent, hint: document.getElementById('rateHint').textContent, status: document.getElementById('rateStatus').textContent, wide: document.documentElement.scrollWidth, marks: [...document.querySelectorAll('#marks button')].map(b => b.textContent) })), errors);
    for (let i = 0; i < 5; i++) await page.click('#nextBtn');
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${out}/rate_${size}_3.png` });
    console.log(await page.textContent('#doneText'), errors);
    await context.close();
}
await browser.close(); await site.close();
