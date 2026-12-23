// 成績單、首頁在手機上的樣子（合成的火柴人，不是真人）：node shot_card.mjs <專案> <輸出資料夾> [寬 高]
import { pathToFileURL } from 'node:url';
const [, , root, out, w = '390', h = '844', name = 'card'] = process.argv;
const H = await import(pathToFileURL(root + '/tests/browser/harness.mjs').href);
const site = await H.serve(), browser = await H.launch();
const hold = (id, frames) => ({ id, depth: 0, frames });
const FR = H.script([hold('squat', 90), ...Array.from({ length: 6 }, (_, i) => H.rep('squat', { depth: i === 3 ? 0.55 : 1, hold: 10, rest: 20 })).flat(), hold('squat', 900)]);
const { context, page } = await H.open(browser, FR, { width: Number(w), height: Number(h), mobile: Number(w) < 700, scale: 2 });
const day = 86400000, now = Date.now();
const old = (ago, count) => ({ workout: 'squat', date: now - ago * day, minutes: 1, count, clean: count, errors: {}, good: count, close: 0, shallow: 0, best: 60, average: 66, tempo: 2.1, similarity: 90, marks: 'g'.repeat(count), score: 80 });
await context.addInitScript(list => { try { if (!localStorage.getItem('workoutHistory')) localStorage.setItem('workoutHistory', list); } catch (e) {} }, JSON.stringify([old(3, 5), old(1, 4)]));
await H.workout(page, site.base, 'squat', () => document.getElementById('hudReps').textContent === '6');
await page.waitForTimeout(900);
await page.screenshot({ path: `${out}/${name}.png` });
console.log(JSON.stringify(await page.evaluate(() => { const r = id => { const e = document.getElementById(id); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.top), Math.round(b.height)]; }; return { fix: r('rsFix'), news: r('rsNews'), tiles: r('rsTiles'), foot: Math.round(document.querySelector('.rs-foot').getBoundingClientRect().top), h: innerHeight }; })));
await browser.close(); await site.close();
