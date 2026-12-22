// 各種狀態的截圖：node states.mjs <網站資料夾> <輸出資料夾>
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
const [root, out] = process.argv.slice(2);
const h = await import(pathToFileURL(path.join(root, 'tests/browser/harness.mjs')).href);
fs.mkdirSync(out, { recursive: true });
const site = await h.serve(), browser = await h.launch(), PHONE = { width: 390, height: 844, mobile: true };
const st = frames => ({ id: 'squat', depth: 0, frames });
const ready = page => page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 30000 });
const shot = (page, name) => page.screenshot({ path: path.join(out, name + '.png') });
const deny = name => () => { navigator.mediaDevices.getUserMedia = async () => { throw Object.assign(new Error('x'), { name: 'NAME' }); }; };
const CASES = {
    async refused() {
        const { context, page } = await h.open(browser, h.script([st(100)]), PHONE);
        await page.addInitScript(() => { navigator.mediaDevices.getUserMedia = async () => { throw Object.assign(new Error('x'), { name: 'NotAllowedError' }); }; });
        await page.goto(site.base + 'index.html?workout=squat'); await ready(page);
        await page.click('#startBtn'); await page.waitForTimeout(900); await shot(page, 'refused'); await context.close();
    },
    async zero() {
        const { context, page } = await h.open(browser, h.script([st(4000)]), PHONE);
        await page.goto(site.base + 'index.html?workout=squat'); await ready(page);
        await page.click('#startBtn'); await page.waitForTimeout(9000); await page.click('#stopBtn'); await page.waitForTimeout(700); await shot(page, 'zero'); await context.close();
    },
    async noai() {
        const { context, page } = await h.open(browser, h.script([st(100)]), PHONE);
        await context.route('https://cdn.jsdelivr.net/**', r => r.abort()); await context.route('https://unpkg.com/**', r => r.abort()); await context.route('https://storage.googleapis.com/**', r => r.abort());
        await page.goto(site.base + 'index.html?workout=squat'); await page.waitForSelector('#modelRetry', { state: 'visible', timeout: 40000 }); await shot(page, 'noai');
        await page.click('#startBtn').catch(() => {}); await page.waitForTimeout(1500); await shot(page, 'noai_start'); await context.close();
    },
    async ended() {
        const { context, page } = await h.open(browser, h.script([st(60), ...h.rep('squat', { hold: 12 }), ...h.rep('squat', { hold: 12 }), st(4000)]), PHONE);
        await page.goto(site.base + 'index.html?workout=squat'); await ready(page);
        await page.click('#startBtn'); await page.waitForFunction(() => document.getElementById('hudReps').textContent === '2', null, { timeout: 30000 });
        await page.evaluate(() => { const t = document.getElementById('video').srcObject.getVideoTracks()[0]; t.stop(); t.dispatchEvent(new Event('ended')); });
        await page.waitForTimeout(900); await shot(page, 'ended'); await context.close();
    },
    async shallow() {
        const half = Array.from({ length: 12 }, () => [{ id: 'squat', depth: i => i / 20 * 0.35, frames: 21 }, { id: 'squat', depth: i => 0.35 - i / 20 * 0.35, frames: 21 }]).flat();
        const { context, page } = await h.open(browser, h.script([st(30), ...half, st(900)]), { width: 1280, height: 800 });
        await page.goto(site.base + 'index.html?workout=squat'); await ready(page);
        await page.click('#startBtn'); await page.waitForTimeout(9600); await page.click('#stopBtn'); await page.waitForTimeout(700); await shot(page, 'pc_shallow'); await context.close();
    }
};
await Promise.all(Object.entries(CASES).map(([k, f]) => f().catch(e => console.log(k, String(e).slice(0, 300)))));
await browser.close(); await site.close();
