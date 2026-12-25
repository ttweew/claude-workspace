// 每一頁在某個寬度落單的字、載入時誰在跳：node lonely.mjs <專案> <寬度,…>
import { join } from 'node:path'; import { readFileSync } from 'node:fs';
const root = process.argv[2]; const { launch, serve, open } = await import('file://' + join(root, 'tests/browser/harness.mjs'));
const src = readFileSync(join(root, 'tests/browser/detail.test.mjs'), 'utf8'); const measure = eval('(' + src.slice(src.indexOf('function measure() {'), src.indexOf('\n}\n', src.indexOf('function measure() {')) + 2) + ')');
const PAGES = ['index', 'replay', 'compare', 'help', 'research', 'results', 'report', 'calibrate', 'rate', '404'].filter(p => { try { readFileSync(join(root, p + '.html')); return true; } catch (e) { return false; } });
const browser = await launch(), site = await serve(root);
await Promise.all(process.argv[3].split(',').map(Number).map(async width => { const { context, page } = await open(browser, [], { width, height: 844, mobile: width < 700 }); const out = [];
    await page.addInitScript(() => { window.__jump = 0; window.__moved = []; const n = x => (!x ? '?' : x.nodeType === 3 ? '「' + x.data.trim().slice(0, 12) + '」' : x.id ? '#' + x.id : x.tagName.toLowerCase() + '.' + x.className);
        new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) { window.__jump += e.value; window.__moved.push(e.value.toFixed(3) + ' ' + e.sources.map(s => n(s.node) + ' ' + Math.round(s.previousRect.y) + '→' + Math.round(s.currentRect.y) + ' 高 ' + Math.round(s.previousRect.height) + '→' + Math.round(s.currentRect.height)).join('、')); } }).observe({ type: 'layout-shift', buffered: true }); });
    for (const p of PAGES) { await page.goto(site.base + (p === 'index' ? '' : p + '.html')); await page.waitForTimeout(1000); const m = await page.evaluate(measure); if (m.lonely.length) out.push(p + ' 落單：' + m.lonely.join('｜')); if (m.over > 0) out.push(p + ' 超出 ' + m.over); if (m.moved.length) out.push(p + ' 跳 ' + m.jump.toFixed(3) + '：' + m.moved.join(' ｜ ').slice(0, 400)); }
    console.log('== ' + width + '\n' + out.join('\n')); await context.close(); }));
await browser.close(); await site.close();
