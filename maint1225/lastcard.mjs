// 「上次的成績」每一種字 × 每種寬度，卡片會多高：node lastcard.mjs <專案> [截圖資料夾]
import { join } from 'node:path';
const root = process.argv[2], shots = process.argv[3]; const { launch, serve, open } = await import('file://' + join(root, 'tests/browser/harness.mjs'));
const day = 86400000, rec = { workout: 'squat', date: Date.now() - 3600000, minutes: 1, count: 12, clean: 8, errors: { lean: 3, heel: 1 }, good: 9, close: 2, shallow: 1, best: 62, average: 71, tempo: 2.3, similarity: 91, score: 82 };
const browser = await launch(), site = await serve(root);
const { FORM_RULES } = await import('file://' + join(root, 'js/analysis/form.js'));
const speeches = Object.values(FORM_RULES).flat().map(r => r.speech);
const TITLES = ['上次深蹲 82 分', '上次深蹲 100 分', '上次伏地挺身 82 分', '上次伏地挺身 100 分', '上次弓箭步 82 分', '上次棒式 88 分', '上次棒式 1 分 35 秒', '上次深蹲測驗合格 12 下', '上次伏地挺身測驗合格 12 下', '上次伏地挺身 12 下'];
const SUBS = [...new Set([...speeches.map(s => '先改：' + s), '先改：第一下就做到位', '先改：左腳在前時，再低一點', '先改：下一組前多休息', '下次試試：一樣做 10 下', '下次試試：第一組做 12 下', '下次試試：撐到 30 秒', '3 天前'])];
await Promise.all([320, 345, 360, 375, 390, 412, 430, 480].map(async width => {
    const { context, page } = await open(browser, [], { width, height: 844, mobile: true });
    await page.addInitScript(v => { try { localStorage.setItem('workoutHistory', v); localStorage.setItem('workout', 'squat'); localStorage.setItem('cloudAsked', '1'); } catch (e) { /* 沒關係 */ } }, JSON.stringify([{ ...rec, date: Date.now() - 9 * day }, { ...rec, date: Date.now() - 5 * day }, rec]));
    await page.goto(site.base); await page.waitForFunction(() => document.getElementById('lastTitle').textContent, null, { timeout: 30000 }); await page.waitForTimeout(300);
    if (shots) await page.screenshot({ path: join(shots, 'last_' + width + '.png'), clip: { x: 0, y: 0, width, height: 420 } });
    const { setLine } = {}; const r = await page.evaluate(async ([titles, subs]) => {
        const { setLine } = await import('./js/ui/nowrap.js'); const card = document.getElementById('lastCard'), out = {}; const natural = card.style;
        for (const t of titles) for (const s of subs) { document.getElementById('lastTitle').textContent = t; setLine(document.getElementById('lastSub'), s); natural.minHeight = '0'; const h = Math.round(card.getBoundingClientRect().height); (out[h] ||= []).push(t + '｜' + s); }
        return { text: Math.round(document.querySelector('.last-text').getBoundingClientRect().width), out };
    }, [TITLES, SUBS]);
    const hs = Object.keys(r.out).map(Number).sort((a, b) => a - b);
    console.log(width, '字的寬度', r.text, hs.map(h => h + 'px×' + r.out[h].length).join(' '), '最高：' + r.out[hs[hs.length - 1]][0]);
    await context.close();
}));
await browser.close(); await site.close();
