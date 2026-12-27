// 按鈕會不會自己跳開：每一個動作之後的 3 秒，每 50 毫秒記下看得到的按鈕在哪裡，出現以後又移動超過 6 像素的列出來
const [root, w = '390', h = '844'] = process.argv.slice(2);
const H = await import(root + '/tests/browser/harness.mjs');
const site = await H.serve(), browser = await H.launch(), width = +w, height = +h;
const watch = async (page, what, act, ms = 3000) => {
    await page.evaluate(() => {
        const seen = new Map(), t0 = performance.now(), moves = window.__moves = [];
        const name = b => b.id || b.getAttribute('aria-label') || (b.closest('[id]') ? '#' + b.closest('[id]').id + ' ' : '') + b.textContent.trim().slice(0, 14);
        const shown = b => { const r = b.getBoundingClientRect(); return b.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) && r.width > 0 && r.bottom > 0 && r.top < innerHeight ? r : null; };
        window.__timer = setInterval(() => {
            for (const b of document.querySelectorAll('button, summary, select, a.btn, input[type=checkbox]')) {
                const r = shown(b);
                if (!r) { seen.delete(b); continue; }
                const was = seen.get(b), now = [Math.round(r.left), Math.round(r.top)];
                if (was && Math.hypot(now[0] - was.at[0], now[1] - was.at[1]) > 6) moves.push([Math.round(performance.now() - t0), name(b), was.at, now, Math.round(performance.now() - was.t)]);
                if (!was || was.at[0] !== now[0] || was.at[1] !== now[1]) seen.set(b, { at: now, t: performance.now() });
            }
        }, 50);
    });
    await act();
    await page.waitForTimeout(ms);
    const moves = await page.evaluate(() => { clearInterval(window.__timer); return window.__moves; });
    console.log('■ ' + what + '：' + (moves.length ? '' : '都沒有動'));
    for (const m of moves.slice(0, 14)) console.log('   ' + m[0] + ' 毫秒 ' + m[1] + ' ' + m[2] + ' → ' + m[3] + '（出現或停住 ' + m[4] + ' 毫秒後）');
    if (moves.length > 14) console.log('   …共 ' + moves.length);
};
const squats = H.script([{ id: 'squat', depth: 0, frames: 75 }, ...Array.from({ length: 6 }, () => H.rep('squat', { hold: 10, rest: 20 })).flat(), { id: 'squat', depth: 0, frames: 2400 }]);
const start = async (extra = {}) => {
    const { context, page } = await H.open(browser, squats, { width, height, mobile: width < 700 });
    await context.addInitScript(x => { try { for (const k in x) localStorage.setItem(k, x[k]); } catch (e) {} }, extra);
    await page.goto(site.base + 'index.html?workout=squat');
    await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus')?.textContent), null, { timeout: 60000 });
    return { context, page };
};
{   // 數據面板：停止錄製
    const { context, page } = await start();
    await page.click('#startBtn');
    await page.waitForFunction(() => !document.getElementById('stage').hidden);
    await H.tool(page, '#dataBtn');
    await watch(page, '數據面板：按開始錄製', () => page.click('#recordBtn'), 2000);
    await watch(page, '數據面板：按停止錄製（第 1 段）', () => page.click('#recordBtn'));
    await page.click('#recordBtn'); await page.waitForTimeout(1200);
    await watch(page, '數據面板：按停止錄製（第 2 段）', () => page.click('#recordBtn'));
    await H.tool(page, '#dataBtn');
    await context.close();
}
{   // 錄影控制列
    const { context, page } = await start();
    await page.click('#startBtn');
    await page.waitForFunction(() => !document.getElementById('stage').hidden);
    await watch(page, '打開錄影控制列', () => H.tool(page, '#recModeBtn'), 1500);
    await watch(page, '控制列：開始錄', () => page.click('#recMain'), 2000);
    await watch(page, '控制列：停止', () => page.click('#recMain'));
    await context.close();
}
for (const exam of ['basic', 'trial', 'place', 'tired']) {   // 實測模式
    const { context, page } = await H.open(browser, squats, { width, height, mobile: width < 700 });
    await page.goto(site.base + 'index.html?workout=squat');
    await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus')?.textContent), null, { timeout: 60000 });
    await H.settings(page, async () => { await page.click('#testToggle'); await page.fill('#testSubject', 'd'); await page.selectOption('#testExam', exam); });
    await watch(page, exam + '：開鏡頭', () => page.click('#startBtn'), 4000);
    const ids = await page.$$eval('#testPicks button', l => l.map(b => b.dataset.condition));
    for (const id of ids.slice(0, 2)) {
        await page.click(`#testPicks button[data-condition="${id}"]`);
        await page.waitForFunction(() => document.getElementById('testState').textContent.startsWith('● 錄製中'), null, { timeout: 12000 });
        await page.waitForTimeout(2500);
        await watch(page, exam + '：這組做完（' + id + '）', () => page.click('#testAction'), 3000);
        await page.screenshot({ path: root.replace(/\/wt_[a-z0-9_]+$/, '') + '/load_exp/jump_' + exam + '_' + id + '_' + width + '.png' });
        if (exam === 'trial' && id === ids[0]) {
            await watch(page, exam + '：休息時間到', () => page.evaluate(() => { const real = performance.now.bind(performance); performance.now = () => real() + (new Error().stack.includes('test-bar.js') ? 58000 : 0); }), 4000);
            await page.evaluate(() => { delete performance.now; });
        }
    }
    await context.close();
}
{   // 做完：按結束 → 成績單
    const { context, page } = await start();
    await page.click('#startBtn');
    await page.waitForFunction(() => document.getElementById('hudReps').textContent === '6', null, { timeout: 90000 });
    await watch(page, '做完 6 下：站著不動 12 秒', async () => {}, 12000);
    await watch(page, '按結束：成績單', () => page.click('#stopBtn'), 4000);
    await watch(page, '成績單：按完成回首頁', () => page.click('#rsDone'), 3000);
    await context.close();
}
await browser.close(); await site.close();
