// 伏地挺身「正面 3 下＋側面 3 下」在 Safari 核心數到幾下、每一下什麼時候數到、每秒看幾格
import { launch, serve, open, script, rep } from '/WORK/tests/browser/harness.mjs';
const wave = (i, n) => (1 - Math.cos(2 * Math.PI * i / n)) / 2;
const press = (from, frames) => ({ id: 'pushup', depth: i => from + (1 - from) * wave(i, frames), frames });
const PUSHUP = script([
    { id: 'pushup', depth: 0, frames: 75, yaw: 1 }, ...Array.from({ length: 3 }, () => ({ ...press(0, 48), yaw: 1 })), { id: 'pushup', depth: 0, frames: 30, yaw: 1 },
    { id: 'pushup', depth: 0.25, frames: 40 }, ...Array.from({ length: 3 }, () => press(0.25, 48)), { id: 'pushup', depth: 0.25, frames: 60 }
]);
const site = await serve(), browser = await launch();
for (let k = 0; k < Number(process.argv[2] || 1); k++) {
    const { context, page } = await open(browser, PUSHUP);
    await context.addInitScript(() => {
        window.__log = [];
        document.addEventListener('DOMContentLoaded', () => {
            const n = document.getElementById('hudReps'), s = document.getElementById('poseStatus');
            const add = () => window.__log.push([Math.round(performance.now()), n.textContent, s.textContent.slice(0, 40)]);
            new MutationObserver(add).observe(n, { childList: true, characterData: true, subtree: true });
            new MutationObserver(add).observe(s, { childList: true, characterData: true, subtree: true });
        });
    });
    await page.goto(site.base + 'index.html?workout=pushup');
    await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
    await page.click('#startBtn');
    await page.waitForFunction(() => !document.getElementById('stage').hidden, null, { timeout: 10000 });
    await page.waitForTimeout(Number(process.argv[3] || 25000));
    const r = await page.evaluate(() => ({ reps: document.getElementById('hudReps').textContent, log: window.__log, toasts: (window.__toasts || []).map(t => t.text), calls: window.__calls || null, fps: (document.getElementById('hudFps') || {}).textContent }));
    console.log('第', k + 1, '次：數到', r.reps, 'fps', r.fps, 'calls', JSON.stringify(r.calls));
    console.log('  提示：', r.toasts.join('｜'));
    let last = ''; for (const [t, n, s] of r.log) { const key = n + s; if (key !== last) console.log('  ', t, n, s); last = key; }
    await context.close();
}
await browser.close(); await site.close();
