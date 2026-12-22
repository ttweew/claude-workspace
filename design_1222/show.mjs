// 給使用者看的對照圖（2 倍解析度）：同一組 10 下，按「結束」後的第一個畫面，以前（主資料夾）和現在（工作副本）
import { pathToFileURL } from 'node:url'; import { readFileSync, writeFileSync } from 'node:fs';
const [, , R, OUT, name, w, ht] = process.argv;
const h = await import(pathToFileURL(R + '/tests/browser/harness.mjs').href);
const heel = lm => lm.map((p, k) => (k === 29 || k === 30 ? { ...p, y: p.y - 0.045 } : k === 27 || k === 28 ? { ...p, y: p.y - 0.03 } : p));
const one = (d, edit) => [{ id: 'squat', depth: i => d * i / 28, frames: 29, edit }, { id: 'squat', depth: d, frames: 14, edit }, { id: 'squat', depth: i => d * (1 - i / 28), frames: 29, edit }, { id: 'squat', depth: 0, frames: 14 }];
const D = [1, 0.98, 0.96, 1, 0.9, 0.97, 0.76, 0.86, 0.95, 0.98];
const TEN = h.script([{ id: 'squat', depth: 0, frames: 60 }, ...D.flatMap((d, i) => one(d, i === 6 || i === 7 ? heel : undefined)), { id: 'squat', depth: 0, frames: 30 }]);
const site = await h.serve(), browser = await h.launch(), nc = browser.newContext.bind(browser); browser.newContext = o => nc({ ...o, deviceScaleFactor: 2 });
const past = (count, ago) => ({ workout: 'squat', date: Date.now() - ago * 86400000, minutes: 1, count, clean: count, errors: {}, good: count, close: 0, shallow: 0, best: 85, average: 86, tempo: 2.1, similarity: 95 });
const { context, page } = await h.open(browser, TEN, { width: +w, height: +ht, mobile: +w < 700 });
await page.addInitScript(l => { try { localStorage.setItem('workoutHistory', JSON.stringify(l)); localStorage.setItem('cloudAsked', '1'); localStorage.setItem('workoutGoals', '{"squat":10}'); } catch (e) {} }, [past(6, 2), past(8, 1)]);
await h.workout(page, site.base, 'squat', () => document.getElementById('hudReps').textContent === '10', { settle: 500 });
await page.waitForTimeout(1500); await page.screenshot({ path: OUT + '/' + name + '.png' }); await browser.close(); await site.close(); console.log(name);
