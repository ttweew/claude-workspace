// 換動作前後，次數框每一格看不看得到（不能閃）：node blink.mjs <專案> <課表>
import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [, , W, IDS] = process.argv; process.chdir(W); process.argv[3] = 'ready';
const F = await import('./plan_flow.mjs'), H = await import(pathToFileURL(join(W, 'tests/browser/harness.mjs')).href), P = await import(pathToFileURL(join(W, 'tests/person.mjs')).href);
const plan = IDS.split('-'), raw = [], r = F.run(plan, { phone: '椅子上', d: 3, yaw: 0, center: true, slow: 1, extra: 0, rest: 0 }, 'ready', 6000, f => raw.push(f));
const squeeze = P.FRAME.w / P.FRAME.h * 480 / 640, FRAMES = raw.map(f => f.map(([x, y, z, v]) => [+(0.5 + (x - 0.5) * squeeze).toFixed(4), +y.toFixed(4), 0, v]));
const site = await H.serve(), browser = await H.launch(), { page, context } = await H.open(browser, FRAMES, { width: 390, height: 844, mobile: true });
await context.addInitScript(`try { localStorage.setItem('workoutGoals', ${JSON.stringify(JSON.stringify(F.GOAL))}); localStorage.setItem('planPicks', ${JSON.stringify(JSON.stringify(plan))}); } catch (e) {}
document.addEventListener('DOMContentLoaded', () => { const log = window.__vis = []; let last = ''; const f = () => { const b = document.getElementById('hudRepsBox'), g = document.getElementById('placeGuide'), on = b.checkVisibility({ visibilityProperty: true, opacityProperty: true }), now = [localStorage.getItem('workout'), on, document.getElementById('poseStatus').checkVisibility({ visibilityProperty: true }) ? document.getElementById('poseStatus').textContent : ''].join('|'); if (now !== last) { last = now; log.push([Math.round(performance.now()), now]); } requestAnimationFrame(f); }; requestAnimationFrame(f); });`);
await page.goto(site.base + 'index.html'); await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
await page.click('#planStart'); await page.waitForTimeout(r.ms - 4000); const log = await page.evaluate(() => window.__vis); let t0 = log[0][0]; for (const [t, s] of log) console.log(((t - t0) / 1000).toFixed(2), s.slice(0, 90));
await context.close(); await browser.close(); await site.close();
