// 新標準的運動中畫面、成績單：用專案的假鏡頭做 3 下平行、2 下淺一點（截圖只自己看）
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; const [, , W, OUT] = process.argv;
const { launch, serve, open, script, workout } = await import(pathToFileURL(join(W, 'tests/browser/harness.mjs')).href);
const stand = n => ({ id: 'squat', depth: 0, frames: n }), part = d => [{ id: 'squat', depth: i => d * i / 24, frames: 25 }, { id: 'squat', depth: d, frames: 14 }, { id: 'squat', depth: i => d * (1 - i / 24), frames: 25 }, stand(12)];
const site = await serve(), browser = await launch(), frames = script([stand(60), ...part(1), ...part(1), ...part(0.75), ...part(1), ...part(0.75), stand(60)]);
const { context, page } = await open(browser, frames, { width: 390, height: 844, mobile: true });
await page.addInitScript(() => { try { localStorage.setItem('cloudAsked', '1'); } catch (e) { /* 沒關係 */ } });
let shot = false; const timer = setInterval(async () => { if (shot) return; const w = await page.evaluate(() => [document.querySelector('.gauge-word, #gaugeWord')?.textContent || '', document.getElementById('hudReps')?.textContent]).catch(() => null); if (w && w[1] === '3' && /再低|到位/.test(w[0])) { shot = true; await page.screenshot({ path: OUT + '_live.png' }).catch(() => {}); } }, 60);
await workout(page, site.base, 'squat', () => document.getElementById('hudReps').textContent === '5', { settle: 600 }); clearInterval(timer);
await page.waitForTimeout(1500); await page.screenshot({ path: OUT + '_card.png' });
await page.evaluate(() => { document.querySelector('.rp-bars label:nth-child(3)')?.click(); document.querySelector('.rp-now')?.scrollIntoView({ block: 'center' }); }); await page.waitForTimeout(500); await page.screenshot({ path: OUT + '_pick.png' });
console.log(shot, await page.evaluate(() => [document.querySelector('.rp-now')?.textContent, document.querySelector('.rp-note')?.textContent, [...document.querySelectorAll('#summaryLines li')].map(l => l.textContent)]));
await context.close(); await browser.close(); await site.close();
