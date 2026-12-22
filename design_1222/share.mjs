// 分享視窗的截圖：node share.mjs <網站資料夾> <輸出資料夾>
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
const [root, out] = process.argv.slice(2);
const h = await import(pathToFileURL(path.join(root, 'tests/browser/harness.mjs')).href);
fs.mkdirSync(out, { recursive: true });
const site = await h.serve(), browser = await h.launch();
const st = frames => ({ id: 'squat', depth: 0, frames });
const half = [{ id: 'squat', depth: i => i / 30 * 0.72, frames: 31 }, { id: 'squat', depth: 0.72, frames: 12 }, { id: 'squat', depth: i => 0.72 - i / 30 * 0.72, frames: 31 }, st(30)];
const frames = h.script([st(60), ...h.rep('squat', { hold: 12 }), ...half, ...h.rep('squat', { hold: 12 }), ...h.rep('squat', { hold: 12 }), st(400)]);
await Promise.all(Object.entries({ phone: { width: 390, height: 844, mobile: true }, land: { width: 844, height: 390, mobile: true }, pc: { width: 1280, height: 800 } }).map(async ([name, view]) => {
    const { context, page } = await h.open(browser, frames, view);
    if (name !== 'pc') await page.addInitScript(() => {
        Object.defineProperty(navigator, 'userAgent', { get: () => 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1' });
        navigator.canShare = d => !!d.files; navigator.share = async () => {};
    });
    await h.workout(page, site.base, 'squat', () => document.getElementById('hudReps').textContent === '4');
    await page.click('#shareBtn');
    await page.waitForFunction(() => document.getElementById('shareImage').naturalWidth === 1080);
    await page.waitForTimeout(500);
    if (name === 'pc') await page.click('#shareSave');
    await page.screenshot({ path: path.join(out, name + '.png') });
    console.log(name, page.errors);
    await context.close();
}));
await browser.close(); await site.close();
