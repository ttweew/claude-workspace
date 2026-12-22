// 成績單的其他情況：棒式、全部正面、一下、很多下、320 寬、手機橫拿、點開以前的紀錄、課表
import { pathToFileURL } from 'node:url';
const R = process.argv[2], OUT = process.argv[3], which = process.argv[4].split(',');
const h = await import(pathToFileURL(R + '/tests/browser/harness.mjs').href);
const st = (id, frames) => ({ id, depth: 0, frames });
const fast = d => [{ id: 'squat', depth: i => d * i / 9, frames: 10 }, { id: 'squat', depth: d, frames: 5 }, { id: 'squat', depth: i => d * (1 - i / 9), frames: 10 }, st('squat', 4)];
const CASES = {
    plank: { id: 'plank', size: { width: 390, height: 844, mobile: true }, frames: () => [st('squat', 20), { id: 'plank', depth: 0, frames: 330 }, st('squat', 30)], done: () => true, wait: 12500 },
    one: { id: 'squat', size: { width: 320, height: 640, mobile: true }, frames: () => [st('squat', 50), ...h.rep('squat', { hold: 10 }), st('squat', 40)], done: () => document.getElementById('hudReps').textContent === '1' },
    front: { id: 'squat', size: { width: 390, height: 844, mobile: true }, frames: () => [{ id: 'squat', depth: 0, frames: 90, yaw: 1 }, ...[1, 2, 3].flatMap(() => h.rep('squat', { yaw: 1, hold: 8 })), { id: 'squat', depth: 0, frames: 50, yaw: 1 }], done: () => document.getElementById('hudReps').textContent === '3' },
    many: { id: 'squat', size: { width: 390, height: 844, mobile: true }, frames: () => [st('squat', 50), ...Array.from({ length: 28 }, (_, i) => fast(i % 5 === 4 ? 0.8 : 1)).flat(), st('squat', 30)], done: () => Number(document.getElementById('hudReps').textContent) >= 28 },
    land: { id: 'pushup', size: { width: 844, height: 390, mobile: true }, frames: () => [st('pushup', 60), ...[1, 2, 3, 4].flatMap(() => h.rep('pushup', { half: 20, hold: 8, rest: 12 })), st('pushup', 30)], done: () => document.getElementById('hudReps').textContent === '4' },
    lunge: { id: 'lunge', size: { width: 390, height: 844, mobile: true }, frames: () => [st('lunge', 60), ...[1, 2, 3].flatMap(() => h.rep('lunge', { hold: 8, rest: 14 })), st('lunge', 30)], done: () => document.getElementById('hudReps').textContent === '3' }
};
const site = await h.serve(), browser = await h.launch();
await Promise.all(which.map(async name => {
    const c = CASES[name], { context, page } = await h.open(browser, h.script(c.frames()), c.size);
    try {
        await Promise.race([h.workout(page, site.base, c.id, c.done, { settle: c.wait || 500 }), new Promise((_, no) => setTimeout(() => no(new Error('太久')), 45000))]);
        await page.waitForTimeout(1200); await page.screenshot({ path: OUT + '/' + name + '.png' });
        const info = await page.evaluate(() => { const r = document.getElementById('resultScreen'); return { over: r.scrollWidth - r.clientWidth, count: document.getElementById('rsCount').textContent, legend: document.getElementById('rsLegend').textContent, tiles: document.getElementById('rsTiles').textContent, news: document.getElementById('rsNewsText').textContent, fix: document.getElementById('rsFix').innerText.replace(/\n+/g, ' | '), pick: document.getElementById('repPick').hidden ? null : document.querySelector('.rp-words').innerText.replace(/\n+/g, ' | '), rows: [...document.querySelectorAll('.rs-row:not([hidden]) > summary')].map(s => s.textContent) }; });
        console.log(name, JSON.stringify(info), page.errors.slice(0, 2).join(' '));
        if (name === 'many' || name === 'land') { await page.evaluate(() => { document.getElementById('repPick').scrollIntoView(); }); await page.waitForTimeout(200); await page.screenshot({ path: OUT + '/' + name + '_b.png' }); }
    } catch (e) { console.log(name, 'FAILED', String(e).slice(0, 200), await page.evaluate(() => document.getElementById('hudReps').textContent)); }
    await context.close();
}));
await browser.close(); await site.close();
