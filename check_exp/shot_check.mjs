// 體檢的畫面：node shot_check.mjs <專案> <輸出> <寬x高…>；結果用存好的兩次（這次和兩週前）
import { pathToFileURL } from 'node:url';
const [, , root, out, ...sizes] = process.argv;
const H = await import(pathToFileURL(root + '/tests/browser/harness.mjs').href);
const site = await H.serve(), browser = await H.launch();
const now = Date.now(), DAY = 86400000;
const list = [
    { date: now - 15 * DAY, rows: { depth: { n: 5, good: 1, level: 18, errors: {} }, knees: { n: 5, cave: 3 }, sides: { n: 6, left: { n: 3, drop: 50 }, right: { n: 3, drop: 36 }, errors: {} }, core: { sec: 18, errors: {} } } },
    { date: now - 60000, rows: { depth: { n: 5, good: 4, level: 4, errors: {} }, knees: { n: 5, cave: 2 }, sides: { n: 6, left: { n: 3, drop: 50 }, right: { n: 3, drop: 48 }, errors: {} }, core: { sec: 24, errors: {} } } }
];
await Promise.all(sizes.map(async size => {
    const [width, height] = size.split('x').map(Number);
    const { context, page } = await H.open(browser, H.script([{ id: 'squat', depth: 0, frames: 30 }]), { width, height, mobile: Math.min(width, height) < 700 });
    await page.goto(site.base + 'index.html');
    await page.waitForTimeout(500);
    await page.evaluate(() => { document.querySelector('nav, .tabbar, .site-nav') && (document.querySelectorAll('nav').forEach(n => { n.style.visibility = 'hidden'; })); }); await (await page.$('#planBox')).screenshot({ path: `${out}/home0_${size}.png` });
    await page.evaluate(l => localStorage.setItem('checkups', JSON.stringify(l)), list);
    await page.reload();
    await page.waitForTimeout(500);
    await page.evaluate(() => { document.querySelector('nav, .tabbar, .site-nav') && (document.querySelectorAll('nav').forEach(n => { n.style.visibility = 'hidden'; })); }); await (await page.$('#planBox')).screenshot({ path: `${out}/home1_${size}.png` });
    await page.click('#checkSee');
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${out}/result_${size}.png` });
    await page.click('#ckHow'); await page.waitForTimeout(700);
    await page.screenshot({ path: `${out}/drill_${size}.png` });
    if (page.errors.length) console.log(size, page.errors);
    await context.close();
}));
await browser.close(); await site.close();
