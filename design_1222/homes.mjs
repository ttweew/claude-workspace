// 首頁截圖：手機、電腦；第一個畫面和整頁；有紀錄、沒紀錄（12/22，打磨 3）。用法：node homes.mjs <網站> <輸出> [有紀錄的假資料 1/0]
import { pathToFileURL } from 'node:url'; import { mkdirSync } from 'node:fs';
const [ROOT, OUT, hist = '1', which = 'p390,p320,pc,t820'] = process.argv.slice(2); mkdirSync(OUT, { recursive: true });
const h = await import(pathToFileURL(ROOT + '/tests/browser/harness.mjs').href);
const { summarize } = await import(pathToFileURL(ROOT + '/js/analysis/session.js').href);
const squat = (d, mins, n) => { const items = mins.map((min, i) => ({ n: i + 1, min, depth: min <= 90 ? 'good' : min <= 110 ? 'close' : 'shallow', start: i * 3, end: i * 3 + 2, errors: i === 2 ? ['heel-lift'] : [], similarity: 90 })); const s = summarize('squat', items, d, d + 60000); s.score = n; s.marks = mins.map(m => (m <= 90 ? 'g' : m <= 110 ? 'c' : 's')).join(''); return s; };
const day = 86400000, now = Date.now(), LIST = [squat(now - 2 * day, [85, 88, 96, 85, 120], 78), squat(now - day, [85, 85, 92, 85, 85, 84, 86, 85], 85)];
const SIZES = { p390: [390, 844, true], p320: [320, 640, true], pc: [1440, 900, false], t820: [820, 1180, true], l844: [844, 390, true] };
const site = await h.serve(), browser = await h.launch();
await Promise.all(which.split(',').map(async k => { const [w, ht, mobile] = SIZES[k]; const { context, page } = await h.open(browser, [], { width: w, height: ht, mobile });
    if (hist === '1') await context.addInitScript(l => { try { localStorage.setItem('workoutHistory', JSON.stringify(l)); } catch (e) {} }, LIST);
    await page.goto(site.base); await page.waitForTimeout(1500); await page.screenshot({ path: OUT + '/' + k + '.png' }); await page.screenshot({ path: OUT + '/' + k + '_full.png', fullPage: true });
    console.log(k, await page.evaluate(() => document.documentElement.scrollHeight), page.errors.join(' ')); await context.close(); }));
await browser.close(); await site.close();
