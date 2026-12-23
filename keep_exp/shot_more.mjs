// 成績單其他樣子：棒式、有錯誤（字很長）、電腦、手機橫拿、看以前的紀錄：node shot_more.mjs <專案> <輸出資料夾>
import { pathToFileURL } from 'node:url';
const [, , root, out] = process.argv;
const H = await import(pathToFileURL(root + '/tests/browser/harness.mjs').href);
const site = await H.serve(), browser = await H.launch();
const day = 86400000, now = Date.now();
const mk = (workout, ago, count, extra = {}) => ({ workout, date: now - ago * day, minutes: 1, count, clean: count, errors: {}, good: count, close: 0, shallow: 0, best: 60, average: 66, tempo: 2.1, similarity: 90, marks: 'g'.repeat(count), score: 80, ...extra });
const plank = (ago, best) => ({ workout: 'plank', date: now - ago * day, minutes: 1, count: 1, clean: 1, errors: {}, seconds: [best], best, total: best, marks: 'g', score: 90 });
const LIST = [mk('squat', 3, 12), plank(1, 42), mk('squat', 0.001, 10, { clean: 4, errors: { lean: 6 }, marks: 'ggggcccccc' })];
for (const [name, w, h] of [['p320', 320, 568], ['p390', 390, 664], ['land', 844, 390], ['desk', 1366, 768], ['pad', 820, 1180]]) {
    const { context, page } = await H.open(browser, [], { width: w, height: h, mobile: w < 900 });
    await context.addInitScript(list => { try { localStorage.setItem('workoutHistory', list); } catch (e) {} }, JSON.stringify(LIST));
    await page.goto(site.base + 'index.html');
    await page.waitForTimeout(500);
    await page.click('#lastCard');
    await page.waitForTimeout(900);
    await page.screenshot({ path: `${out}/m_${name}.png` });
    console.log(name, page.errors, await page.evaluate(() => [document.getElementById('rsNext').hidden, document.documentElement.scrollWidth, Math.round(document.getElementById('rsFix').getBoundingClientRect().bottom), Math.round(document.querySelector('.rs-foot').getBoundingClientRect().top)]));
    await context.close();
}
await browser.close(); await site.close();
