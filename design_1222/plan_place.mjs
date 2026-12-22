// 智慧課表換到下一個動作時，教人站好的框和課表的說明會不會打架：node plan_place.mjs <網站資料夾> <輸出資料夾>
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
const [root, out] = process.argv.slice(2);
const h = await import(pathToFileURL(path.join(root, 'tests/browser/harness.mjs')).href);
fs.mkdirSync(out, { recursive: true });
const site = await h.serve(), browser = await h.launch();
const st = frames => ({ id: 'squat', depth: 0, frames });
const reps = Array.from({ length: 3 }, () => h.rep('squat', { half: 24, hold: 14, rest: 20 })).flat();
const frames = h.script([st(60), ...reps, st(240), { id: 'pushup', depth: 0, frames: 900 }]);
await Promise.all(Object.entries({ phone: { width: 390, height: 844, mobile: true }, land: { width: 844, height: 390, mobile: true } }).map(async ([name, view]) => {
    const { context, page } = await h.open(browser, frames, view);
    await page.addInitScript(() => { localStorage.setItem('workoutGoals', JSON.stringify({ squat: 3, pushup: 3 })); localStorage.setItem('planPicks', JSON.stringify(['squat', 'pushup'])); });
    await page.goto(site.base); await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
    await page.click('#planStart');
    await page.waitForFunction(() => localStorage.getItem('workout') === 'pushup', null, { timeout: 40000 });
    for (const [i, ms] of [[1, 600], [2, 1500], [3, 2500], [4, 5000]]) { await page.waitForTimeout(ms); await page.screenshot({ path: path.join(out, name + i + '.png') });
        console.log(name, i, await page.evaluate(() => [document.getElementById('stage').classList.contains('placing'), document.querySelector('.pg-say').textContent, document.getElementById('poseStatus').textContent, document.getElementById('infobar').innerText.replace(/\n+/g, '|').slice(0, 160)])); }
    await context.close();
}));
await browser.close(); await site.close();
