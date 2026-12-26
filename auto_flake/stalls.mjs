// 停住的時候是誰停：網頁的主程式（每 10 毫秒跳一次的計時器）還是鏡頭畫面（requestVideoFrameCallback）
//   node stalls.mjs <專案的 tests/browser/harness.mjs> <幾秒>；印出隔超過 150 毫秒的每一次：網站兩格之間隔多久、同時計時器停多久、畫面停多久
import { pathToFileURL } from 'node:url';
const H = await import(pathToFileURL(process.argv[2]).href), secs = +process.argv[3] || 45;
const { launch, serve, open, script, rep, usedFrames } = H;
const site = await serve(), browser = await launch();
const F = script([{ id: 'squat', depth: 0, frames: 60 }, ...Array.from({ length: 30 }).flatMap(() => rep('squat', { hold: 10, rest: 30 }))]);
const { context, page } = await open(browser, F);
await context.addInitScript(() => {
    const beat = window.__beat = [], frames = window.__vf = []; let last = performance.now();
    setInterval(() => { const t = performance.now(); if (t - last > 60) beat.push([last, t]); last = t; }, 10);
    const r = HTMLVideoElement.prototype.requestVideoFrameCallback;
    HTMLVideoElement.prototype.requestVideoFrameCallback = function (f) { return r.call(this, (t, m) => { frames.push(performance.now()); f(t, m); }); };
});
await page.goto(site.base + 'index.html?workout=squat');
await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
await page.click('#startBtn'); await page.waitForTimeout(secs * 1000);
const used = await usedFrames(page), { beat, vf } = await page.evaluate(() => ({ beat: window.__beat, vf: window.__vf }));
const big = used.slice(1).map((u, i) => [used[i][1], u[1]]).filter(([a, b]) => b - a > 150);
console.log(process.env.BROWSER || 'chromium', '看了', used.length, '格，隔超過 150 毫秒的', big.length, '次');
for (const [a, b] of big.slice(0, 25)) {
    const main = beat.filter(([s, e]) => e > a && s < b).reduce((n, [s, e]) => n + Math.min(e, b) - Math.max(s, a), 0), k = vf.filter(t => t > a + 1 && t < b - 1).length;
    console.log('  兩格隔', Math.round(b - a), '毫秒：主程式停', Math.round(main), '，中間送來的畫面', k, '格');
}
await browser.close(); await site.close();
