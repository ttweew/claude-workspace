// 「還能再做幾下」那一列在手機上的樣子（合成的火柴人）：node shot_next.mjs <專案> <輸出資料夾> <寬> <高> <名字> <第幾個答案>
import { pathToFileURL } from 'node:url';
const [, , root, out, w = '390', h = '844', name = 'next', pick = '1'] = process.argv;
const H = await import(pathToFileURL(root + '/tests/browser/harness.mjs').href);
const site = await H.serve(), browser = await H.launch();
const hold = (id, frames) => ({ id, depth: 0, frames });
const FR = H.script([hold('squat', 60), ...Array.from({ length: 4 }, () => H.rep('squat', { hold: 10, rest: 20 })).flat(), hold('squat', 900)]);
const { context, page } = await H.open(browser, FR, { width: Number(w), height: Number(h), mobile: Number(w) < 700 });
await H.workout(page, site.base, 'squat', () => document.getElementById('hudReps').textContent === '4');
await page.waitForTimeout(700);
const box = () => page.evaluate(() => { const b = s => { const r = document.querySelector(s).getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; }; return { foot: b('.rs-foot'), next: b('#rsNext'), again: b('#rsAgain'), scrollW: document.documentElement.scrollWidth, picks: [...document.querySelectorAll('#rsPicks button')].map(x => Math.round(x.getBoundingClientRect().width)) }; });
console.log(JSON.stringify(await box()));
await page.screenshot({ path: `${out}/${name}_ask.png` });
await page.click(`#rsPicks button:nth-child(${pick})`);
await page.waitForTimeout(400);
console.log(JSON.stringify(await box()), await page.evaluate(() => [document.getElementById('rsPlanLine').textContent, document.getElementById('rsPlanWhy').textContent, document.getElementById('rsRestTime').textContent, document.getElementById('rsFixTitle').textContent, document.getElementById('rsFixWhy').textContent]));
await page.screenshot({ path: `${out}/${name}_plan.png` });
console.log('errors', page.errors);
await browser.close(); await site.close();
