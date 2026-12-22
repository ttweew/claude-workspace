// 成績單的實際畫面：10 下深蹲，第 5、7、8 下不夠低，第 7、8 下腳跟離地（假鏡頭、假骨架）
import { pathToFileURL } from 'node:url';
const R = process.argv[2], OUT = process.argv[3], which = (process.argv[4] || 'phone,pc').split(',');
const h = await import(pathToFileURL(R + '/tests/browser/harness.mjs').href);
const heel = lm => lm.map((p, k) => (k === 29 || k === 30 ? { ...p, y: p.y - 0.045 } : k === 27 || k === 28 ? { ...p, y: p.y - 0.03 } : p));
const one = (d, edit) => [{ id: 'squat', depth: i => d * i / 24, frames: 25, edit }, { id: 'squat', depth: d, frames: 14, edit }, { id: 'squat', depth: i => d * (1 - i / 24), frames: 25, edit }, { id: 'squat', depth: 0, frames: 12 }];
const DEPTHS = [1, 0.98, 0.96, 1, 0.9, 0.97, 0.76, 0.86, 0.95, 0.98];
const TEN = h.script([{ id: 'squat', depth: 0, frames: 60 }, ...DEPTHS.flatMap((d, i) => one(d, i === 6 || i === 7 ? heel : undefined)), { id: 'squat', depth: 0, frames: 30 }]);
const site = await h.serve(), browser = await h.launch();
const SIZES = { phone: { width: 390, height: 844, mobile: true }, pc: { width: 1366, height: 768 }, small: { width: 320, height: 640, mobile: true } };
const OLD = [{ workout: 'squat', date: Date.now() - 86400000 * 2, minutes: 1, count: 6, clean: 6, errors: {}, good: 6, close: 0, shallow: 0, best: 85, average: 86, tempo: 2.1, similarity: 95, marks: 'gggggg', score: 90 }, { workout: 'squat', date: Date.now() - 86400000, minutes: 1, count: 8, clean: 8, errors: {}, good: 8, close: 0, shallow: 0, best: 85, average: 86, tempo: 2.1, similarity: 95, marks: 'gggggggg', score: 91 }];
await Promise.all(which.map(async name => {
    const { context, page } = await h.open(browser, TEN, SIZES[name]);
    await page.addInitScript(list => { try { if (!localStorage.getItem('workoutHistory')) localStorage.setItem('workoutHistory', JSON.stringify(list)); localStorage.setItem('cloudAsked', '1'); localStorage.setItem('workoutGoals', JSON.stringify({ squat: 10 })); } catch (e) {} }, OLD);
    await h.workout(page, site.base, 'squat', () => document.getElementById('hudReps').textContent === '10', { settle: 600 });
    await page.waitForTimeout(1300);
    await page.screenshot({ path: OUT + '/' + name + '_1.png' });
    const info = await page.evaluate(() => { const r = document.getElementById('resultScreen'); return { open: !r.hidden, scroll: r.scrollHeight, view: innerHeight, focus: document.activeElement.id, count: document.getElementById('rsCount').textContent, legend: document.getElementById('rsLegend').textContent, tiles: document.getElementById('rsTiles').textContent, news: document.getElementById('rsNewsText').textContent, goal: document.getElementById('rsGoalText').textContent, fix: document.getElementById('rsFix').innerText, rep: document.querySelector('.rp-words')?.innerText, rows: [...document.querySelectorAll('.rs-row:not([hidden]) > summary')].map(s => s.textContent) }; });
    console.log(name, JSON.stringify(info)); if (page.errors.length) console.log('ERR', page.errors.slice(0, 3));
    // 整張長圖：把那一層攤開
    await page.evaluate(() => { const r = document.getElementById('resultScreen'); r.style.position = 'absolute'; r.style.height = 'auto'; r.style.overflow = 'visible'; document.querySelector('.page').style.display = 'none'; });
    await page.screenshot({ path: OUT + '/' + name + '_full.png', fullPage: true });
    await context.close();
}));
await browser.close(); await site.close();
