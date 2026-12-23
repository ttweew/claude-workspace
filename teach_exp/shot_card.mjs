// 成績單的「怎麼練」：node shot_card.mjs <專案> <輸出資料夾> [寬x高 …]
import { pathToFileURL } from 'node:url';
const [, , root, out, ...sizes] = process.argv;
const H = await import(pathToFileURL(root + '/tests/browser/harness.mjs').href);
const site = await H.serve(), browser = await H.launch();
const day = 86400000, now = Date.now();
const base = { workout: 'squat', minutes: 1, count: 10, good: 10, close: 0, shallow: 0, best: 60, average: 65, tempo: 2.4, similarity: 90, clean: 10, errors: {}, score: 80 };
const hist = {
    lean: [{ ...base, date: now - 2 * day }, { ...base, date: now - 60000, clean: 4, errors: { lean: 6 }, score: 60, marks: 'gcccgccgcg' }],
    fixed: [{ ...base, date: now - 2 * day, clean: 4, errors: { lean: 6 }, score: 60 }, { ...base, date: now - 60000, count: 8, good: 8, clean: 8, marks: 'gggggggg' }]
};
for (const size of sizes.length ? sizes : ['390x844']) {
    const [width, height] = size.split('x').map(Number);
    for (const [name, list] of Object.entries(hist)) {
        const { context, page } = await H.open(browser, H.script([{ id: 'squat', depth: 0, frames: 60 }]), { width, height, mobile: width < 700 });
        await context.addInitScript(`localStorage.setItem('workoutHistory', ${JSON.stringify(JSON.stringify(list))}); localStorage.setItem('cloudAsked','1');`);
        await page.goto(site.base + 'index.html');
        await page.waitForTimeout(400);
        await page.click('#lastCard');
        await page.waitForTimeout(900);
        await page.screenshot({ path: `${out}/card_${name}_${size}.png` });
        if (await page.isVisible('#rsHow')) {
            await page.click('#rsHow');
            await page.waitForTimeout(1200);
            await page.screenshot({ path: `${out}/drill_${name}_${size}.png` });
        }
        console.log(size, name, await page.textContent('#rsNewsText'), '|', await page.evaluate(() => [document.getElementById('rowDrill').hidden, document.documentElement.scrollWidth > innerWidth]), page.errors);
        await context.close();
    }
}
await browser.close(); await site.close();
