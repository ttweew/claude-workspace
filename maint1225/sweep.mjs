// 每一頁 × 沒測過的寬度：左右超出、比手指小、一行只剩一個字、載入時跳、東西互相蓋住：node sweep.mjs <專案> <寬x高,…>
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
const root = process.argv[2], sizes = process.argv[3].split(',').map(s => s.split('x').map(Number));
const { launch, serve, open } = await import('file://' + join(root, 'tests/browser/harness.mjs'));
const src = readFileSync(join(root, 'tests/browser/detail.test.mjs'), 'utf8'), measure = new Function('return ' + src.slice(src.indexOf('function measure()'), src.indexOf('\nfor (const size of SIZES)')))();
const PAGES = ['index', 'replay', 'help', 'results', 'report', 'compare', 'protractor', 'battle', 'rate', '404'];
const day = 86400000, rec = (w, ago, x) => ({ workout: w, date: Date.now() - ago * day, minutes: 1, count: 12, clean: 8, errors: { lean: 3, heel: 1 }, good: 9, close: 2, shallow: 1, best: 62, average: 71, tempo: 2.3, similarity: 91, score: 82, ...x });
const HISTORY = JSON.stringify([rec('squat', 0.1), rec('pushup', 1, { errors: { sag: 2 } }), rec('lunge', 2, { errors: { knee: 2 } }), { workout: 'plank', date: Date.now() - 3 * day, minutes: 1, count: 2, clean: 1, errors: { pike: 1 }, seconds: [30, 21], best: 30, total: 51 }, rec('squat', 5), rec('squat', 9)]);
const browser = await launch(), site = await serve(root);
for (const [width, height] of sizes) for (const used of [false, true]) {
    const { context, page } = await open(browser, [], { width, height, mobile: Math.min(width, height) < 700 });
    await page.addInitScript(h => { window.__jump = 0; window.__moved = []; const name = n => (!n ? '?' : n.nodeType === 3 ? '「' + n.data.trim().slice(0, 12) + '」' : n.id ? '#' + n.id : n.tagName.toLowerCase() + '.' + n.className);
        new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) { window.__jump += e.value; if (e.value > 0.003) window.__moved.push(e.value.toFixed(3) + ' ' + e.sources.map(s => name(s.node) + ' ' + Math.round(s.previousRect.y) + '→' + Math.round(s.currentRect.y)).slice(0, 3).join('、')); } }).observe({ type: 'layout-shift', buffered: true });
        try { if (h) { localStorage.setItem('workoutHistory', h); localStorage.setItem('testMode', '{"on":true,"subject":"A","exam":"place"}'); } } catch (e) { /* 沒關係 */ } }, used ? HISTORY : '');
    for (const p of PAGES) {
        if (used && !['index', 'help', 'report'].includes(p)) continue;
        await page.goto(site.base + p + '.html' + (used && p === 'index' ? '?workout=squat' : '')); await page.waitForTimeout(p === 'index' ? 900 : 450);
        const closed = await page.evaluate(measure);
        await page.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; })); await page.waitForTimeout(120);      // 收起來的也全部打開量
        const all = await page.evaluate(measure), say = [];
        if (closed.over > 0) say.push('左右超出 ' + closed.over); if (all.over > 0 && !closed.over) say.push('打開後左右超出 ' + all.over);
        if (closed.jump > 0.005) say.push('跳 ' + closed.jump + '：' + closed.moved.join(' ｜ '));
        if (all.small.length) say.push('太小 ' + all.small.slice(0, 5).join('、')); if (all.lonely.length) say.push('落單 ' + all.lonely.slice(0, 4).join('、')); if (page.errors.length) say.push('錯誤 ' + page.errors.splice(0).join(' / ').slice(0, 200));
        if (say.length) console.log(width + '×' + height + (used ? ' 用過' : '') + ' ' + p + '：' + say.join('；').slice(0, 700));
    }
    await context.close();
}
console.log(process.argv[3] + ' 量完'); await browser.close(); await site.close();
