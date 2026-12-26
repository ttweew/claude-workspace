// 成績單打開之後：往下看下次先改哪一件事 → 點最差的那一下，和標準動作疊在一起比
export default async function ({ page, tap, mark }) {
    // 慢慢往下滑到 sel（畫面裡離上緣 top 像素），像手指滑的
    const scrollTo = (sel, top, ms) => page.evaluate(([s, y, t]) => new Promise(done => {
        const el = document.querySelector(s); let box = el.parentElement;
        while (box && !/auto|scroll/.test(getComputedStyle(box).overflowY)) box = box.parentElement;
        box = box || document.scrollingElement;
        const from = box.scrollTop, to = Math.max(0, Math.min(box.scrollHeight - box.clientHeight, from + el.getBoundingClientRect().top - y)), t0 = performance.now();
        const step = now => { const u = Math.min(1, (now - t0) / t); box.scrollTop = from + (to - from) * (u < .5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2); if (u < 1) requestAnimationFrame(step); else done(); };
        requestAnimationFrame(step);
    }), [sel, top, ms]);
    mark('fix'); await scrollTo('#rsFix', 300, 900); await page.waitForTimeout(2600);
    mark('reps'); await scrollTo('.rp-field', 90, 1100); await page.waitForTimeout(900);
    const worst = '.rp-bar.wrong';
    if (await page.locator(worst).count()) await tap(worst, 0);
    mark('worst'); await page.waitForTimeout(3600);
}
