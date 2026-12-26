// 停住的碼表有沒有用：node steady.mjs <harness.mjs> <幾秒>；印出每一格隔多久、停掉幾次、第幾格 ÷ 時間（人和網站有沒有對上）、時間有沒有倒退
import { pathToFileURL } from 'node:url';
const { launch, serve, open, script, rep, usedFrames } = await import(pathToFileURL(process.argv[2]).href), secs = +process.argv[3] || 25;
const site = await serve(), browser = await launch();
const F = script([{ id: 'squat', depth: 0, frames: 60 }, ...Array.from({ length: 30 }).flatMap(() => rep('squat', { hold: 10, rest: 30 }))]);
const { context, page } = await open(browser, F);
await page.goto(site.base + 'index.html?workout=squat');
await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
await page.evaluate(() => { window.__back = 0; let last = performance.now(); setInterval(() => { const t = performance.now(); if (t < last) window.__back++; last = t; }, 7); });
await page.click('#startBtn'); await page.waitForTimeout(secs * 1000);
const used = await usedFrames(page), gaps = used.slice(1).map((u, i) => u[1] - used[i][1]).sort((a, b) => b - a);
const more = await page.evaluate(() => ({ paused: (window.__paused || []).slice().sort((a, b) => b - a), back: window.__back, reps: document.getElementById('hudReps').textContent }));
const [f, l] = [used[0], used[used.length - 1]];
console.log(process.env.BROWSER || 'chromium', process.env.FREEZE ? '停 ' + process.env.FREEZE : '平常', '：看了', used.length, '格，網站看到隔最久', gaps.slice(0, 4).map(Math.round).join('、'), '毫秒；停掉', more.paused.length, '次，最久', more.paused.slice(0, 5).join('、'),
    '；播到第', l[0], '格（照時間應該是', Math.floor((l[1] - f[1]) / (1000 / 30)), '）；倒退', more.back, '次；', more.reps, '下');
await browser.close(); await site.close();
