// 首頁載入時誰在跳：node jumps.mjs <專案>（四種情況 × 五種寬度）
import { join } from 'node:path';
const root = process.argv[2]; const { launch, serve, open } = await import('file://' + join(root, 'tests/browser/harness.mjs'));
const day = 86400000, rec = (w, ago, x) => ({ workout: w, date: Date.now() - ago * day, minutes: 1, count: 12, clean: 8, errors: { lean: 3, heel: 1 }, good: 9, close: 2, shallow: 1, best: 62, average: 71, tempo: 2.3, similarity: 91, score: 82, ...x });
const HISTORY = JSON.stringify([rec('squat', 0.1), rec('squat', 5), rec('squat', 9)]);
const CASES = { 第一次: {}, 有紀錄: { workoutHistory: HISTORY }, 有紀錄選了深蹲: { workoutHistory: HISTORY, workout: 'squat' }, 實測模式: { testMode: '{"on":true,"subject":"A","exam":"basic"}' } };
const browser = await launch(), site = await serve(root);
await Promise.all([360, 390, 600, 768, 1024].map(async width => { const out = [];
    for (const [name, set] of Object.entries(CASES)) {
        const { context, page } = await open(browser, [], { width, height: 800, mobile: width < 700 });
        await page.addInitScript(set => { try { for (const [k, v] of Object.entries(set)) localStorage.setItem(k, v); localStorage.setItem('cloudAsked', '1'); } catch (e) { /* 沒關係 */ }
            window.__m = []; const n = x => (!x ? '?' : x.nodeType === 3 ? '「' + x.data.trim().slice(0, 14) + '」' : x.id ? '#' + x.id : x.tagName.toLowerCase() + '.' + x.className);
            new PerformanceObserver(l => { for (const e of l.getEntries()) window.__m.push(Math.round(e.startTime) + 'ms ' + e.value.toFixed(3) + ' ' + e.sources.map(s => n(s.node) + ' ' + Math.round(s.previousRect.y) + '→' + Math.round(s.currentRect.y) + '(' + Math.round(s.previousRect.height) + '→' + Math.round(s.currentRect.height) + ')').join('、')); }).observe({ type: 'layout-shift', buffered: true }); }, set);
        await page.goto(site.base + 'index.html'); await page.waitForTimeout(1000);
        const m = await page.evaluate(() => window.__m); if (m.length) out.push(width + ' ' + name + '：' + m.join(' ｜ ').slice(0, 620)); await context.close();
    }
    console.log(out.join('\n') || width + ' 都不跳'); }));
await browser.close(); await site.close();
