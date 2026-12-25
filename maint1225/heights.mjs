// 首頁幾塊「程式還沒填」和「填好」的高度：node heights.mjs <專案> <寬度,…>（每種上次成績；第一次打開、第二次打開）
import { join } from 'node:path';
const root = process.argv[2]; const { launch, serve, open } = await import('file://' + join(root, 'tests/browser/harness.mjs'));
const day = 86400000, rec = (w, ago, x) => ({ workout: w, date: Date.now() - ago * day, minutes: 1, count: 12, clean: 8, errors: { lean: 3 }, good: 9, close: 2, shallow: 1, best: 62, average: 71, tempo: 2.3, similarity: 91, score: 82, ...x });
const hist = (...l) => ({ workoutHistory: JSON.stringify(l) });
const CASES = { 第一次: {}, 深蹲: { ...hist(rec('squat', 0.1), rec('squat', 5), rec('squat', 9)), workout: 'squat' }, 伏地: { ...hist(rec('pushup', 3, { count: 24, score: 100 })), workout: 'pushup' },
    棒式: { ...hist({ workout: 'plank', date: Date.now() - 2 * day, minutes: 2, seconds: 95, count: 95, errors: {}, score: 88 }), workout: 'plank' }, 測驗: { ...hist(rec('pushup', 1, { strict: 60, valid: 12, marks: 'g'.repeat(12) })), workout: 'lunge' },
    自動: { ...hist(rec('lunge', 1, { errors: { knee: 6 } })), aiAuto: '1' }, 實測: { testMode: '{"on":true,"subject":"A","exam":"trial"}' }, 紀錄多: { ...hist(...Array.from({ length: 9 }, (_, i) => rec(['squat', 'pushup', 'lunge'][i % 3], i * 0.8))), workout: 'lunge' } };
const WIDTHS = (process.argv[3] || '320,360,390,600,1440').split(',').map(Number);
const browser = await launch(), site = await serve(root);
const IDS = ['#lastCard', '#testOnNote', '#quickLine', '.start-status', '#planLine', '.plan-box > .check-row', '#pickTitle'];
const go = async (width, set) => {
    const { context, page } = await open(browser, [], { width, height: 844, mobile: width < 700 });
    await page.addInitScript(([set, ids]) => { try { for (const [k, v] of Object.entries(set)) localStorage.setItem(k, v); localStorage.setItem('cloudAsked', '1'); } catch (e) { /* 沒關係 */ }
        // [高度, 離頁面最上面多遠]
        window.__h = () => Object.fromEntries(ids.map(s => { const e = document.querySelector(s); return [s, e && e.offsetParent !== null ? [Math.round(e.getBoundingClientRect().height), Math.round(e.getBoundingClientRect().top + scrollY)] : [0, 0]]; })); }, [set, IDS]);
    // 把主程式擋住，先量「還沒填」的樣子
    let free; const held = new Promise(ok => { free = ok; });
    await page.route('**/js/pages/main.js*', async r => { await held; await r.continue(); });
    await page.goto(site.base + 'index.html', { waitUntil: 'commit' });
    await page.waitForSelector('footer', { state: 'attached' }); await page.waitForTimeout(200);
    const before = await page.evaluate(() => window.__h()); free();
    await page.waitForFunction(() => /已就緒/.test(document.getElementById('poseStatus').textContent) && document.querySelector('.plan-list, #planSteps').children.length, null, { timeout: 25000 }); await page.waitForTimeout(200);
    const after = await page.evaluate(() => window.__h()), size = await page.evaluate(() => localStorage.getItem('lastCardSize'));
    await context.close();
    return { size, diff: IDS.filter(s => Math.abs(before[s][0] - after[s][0]) > 1 || (Math.abs(before[s][1] - after[s][1]) > 1)).map(s => s + ' 高 ' + before[s][0] + '→' + after[s][0] + ' 位置 ' + before[s][1] + '→' + after[s][1]) };
};
for (const width of WIDTHS) for (const [name, set] of Object.entries(CASES)) {
    const a = await go(width, set), b = a.size ? await go(width, { ...set, lastCardSize: a.size }) : a;
    if (a.diff.length || b.diff.length) console.log(width, name, a.size || '', '第一次打開：', a.diff.join('、') || '不跳', '｜第二次：', b.diff.join('、') || '不跳');
}
console.log(WIDTHS.join('、') + ' 量完'); await browser.close(); await site.close();
