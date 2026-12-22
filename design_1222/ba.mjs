// 改之前、改之後的截圖（手機 390×844，2 倍）：node ba.mjs <網站資料夾> <輸出前綴> [new]
import { pathToFileURL } from 'node:url';
import path from 'node:path';
const [root, prefix, isNew] = process.argv.slice(2);
const h = await import(pathToFileURL(path.join(root, 'tests/browser/harness.mjs')).href);
const site = await h.serve(), browser = await h.launch(), PHONE = { width: 390, height: 844, mobile: true };
const make = browser.newContext.bind(browser);
browser.newContext = o => make({ ...o, deviceScaleFactor: 2 });
const st = (frames, yaw = 0) => ({ id: 'squat', depth: 0, frames, yaw });
const day = 86400000, H = [3, 2, 1].map((ago, i) => ({ workout: 'squat', date: Date.now() - ago * day, minutes: 1, count: [6, 8, 8][i], clean: 5, errors: { heel: 2 }, good: [4, 5, 6][i], close: 2, shallow: 0, best: 85, average: 88, tempo: 2.2, similarity: 92, marks: ['gggcgc', 'ggcggcgg', 'gggcgggc'][i], score: [71, 78, 82][i] }));
const seed = list => { localStorage.setItem('workoutHistory', JSON.stringify(list)); localStorage.setItem('cloudAsked', '1'); };
const ready = page => page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
const shot = (page, name) => page.screenshot({ path: prefix + name + '.png' });
const down = d => [{ id: 'squat', depth: i => d * i / 24, frames: 25 }, { id: 'squat', depth: d, frames: 14 }, { id: 'squat', depth: i => d * (1 - i / 24), frames: 25 }, st(12)];
const set = [st(100), ...down(1), ...down(1), ...down(0.8), ...down(1), ...down(1), ...down(1), ...down(0.8), ...down(1), ...down(1)];
const start = async (page, id = 'squat') => { await page.goto(site.base + 'index.html?workout=' + id); await ready(page); await page.click('#startBtn'); };
const jobs = {
    async home() {
        const { context, page } = await h.open(browser, h.script([st(10)]), PHONE);
        await page.addInitScript(seed, H); await page.goto(site.base + 'index.html?workout=squat'); await ready(page); await page.waitForTimeout(1800); await shot(page, 'home'); await context.close();
    },
    async live() {
        const { context, page } = await h.open(browser, h.script([st(60), ...down(1), ...down(1), { id: 'squat', depth: i => Math.min(0.62, i / 30), frames: 4000 }]), PHONE);
        await start(page); await page.waitForFunction(() => document.getElementById('hudReps').textContent === '2', null, { timeout: 40000 }); await page.waitForTimeout(1500); await shot(page, 'live'); await context.close();
    },
    async done() {
        const { context, page } = await h.open(browser, h.script([...set, st(900)]), PHONE);
        await page.addInitScript(seed, H); await start(page); await page.waitForFunction(() => document.getElementById('hudReps').textContent === '9', null, { timeout: 60000 });
        await page.waitForTimeout(700); await page.click('#stopBtn'); await page.waitForTimeout(1500); await shot(page, 'done');
        if (isNew) { await page.evaluate(() => { const f = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (s, ...a) { return f.call(this, /^127\./.test(s) ? 'ttweew.github.io/claude-workspace' : s, ...a); }; const m = CanvasRenderingContext2D.prototype.measureText; CanvasRenderingContext2D.prototype.measureText = function (s) { return m.call(this, /^127\./.test(s) ? 'ttweew.github.io/claude-workspace' : s); }; }); await page.click('#shareBtn'); await page.waitForFunction(() => document.getElementById('shareImage').naturalWidth === 1080); await page.waitForTimeout(500); await shot(page, 'share'); }
        await context.close();
    }
};
if (isNew) Object.assign(jobs, {
    async place() {
        const { context, page } = await h.open(browser, h.script([st(4000, 1)]), PHONE);
        await start(page); await page.waitForFunction(() => document.getElementById('stage').classList.contains('placing')); await page.waitForTimeout(700); await shot(page, 'place'); await context.close();
    },
    async refused() {
        const { context, page } = await h.open(browser, h.script([st(100)]), PHONE);
        await page.addInitScript(() => { navigator.mediaDevices.getUserMedia = async () => { throw Object.assign(new Error('x'), { name: 'NotAllowedError' }); }; });
        await start(page); await page.waitForFunction(() => document.getElementById('notice').open); await page.waitForTimeout(500); await shot(page, 'refused'); await context.close();
    }
});
await Promise.all(Object.entries(jobs).map(([k, f]) => f().catch(e => console.log(k, String(e).slice(0, 200)))));
await browser.close(); await site.close();
