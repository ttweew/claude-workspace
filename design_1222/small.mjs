// 鏡頭畫面上按得到的東西夠不夠大（打磨 2）：每一種面板都打開量一次；手機 390、320、橫拿 844、電腦
import { pathToFileURL } from 'node:url';
const ROOT = process.argv[2], h = await import(pathToFileURL(ROOT + '/tests/browser/harness.mjs').href);
const FR = h.script([{ id: 'squat', depth: 0, frames: 300 }]), site = await h.serve(), browser = await h.launch();
const measure = () => { const out = []; const pad = (el) => { const a = getComputedStyle(el, '::after'); if (a.content === 'none' || a.position !== 'absolute') return 0; const t = parseFloat(a.top); return t < 0 ? -t : 0; };
    for (const el of document.querySelectorAll('#stage button, #stage select, #stage input, #stage summary, #stage a')) { const r = el.getBoundingClientRect(); if (!r.width || !r.height || getComputedStyle(el).visibility === 'hidden') continue; let w = r.width, ht = r.height + 2 * pad(el); const lab = el.matches('input') && el.closest('label'); if (lab) { const q = lab.getBoundingClientRect(); w = Math.max(w, q.width); ht = Math.max(ht, q.height); } if (Math.min(w, ht) < 43.5) out.push((el.id ? '#' + el.id : el.className || el.tagName) + '「' + (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 8) + '」' + Math.round(w) + '×' + Math.round(ht)); }
    return out; };
const states = { base: async () => {}, perf: async p => p.click('#perfBtn'), demo: async p => p.click('#demoBtn'), rec: async p => p.click('#recModeBtn'), gallery: async p => { await p.click('#recModeBtn'); await p.evaluate(() => { document.getElementById('galleryPanel').hidden = false; }); },
    data: async p => { if (await p.isVisible('#moreBtn')) await p.click('#moreBtn'); await p.click('#dataBtn'); }, speed: async p => { if (await p.isVisible('#moreBtn')) await p.click('#moreBtn'); await p.click('#dataBtn'); await p.click('#speedBtn, #speedOpen, button:has-text("測 AI 速度")'); },
    advice: async p => p.evaluate(() => { document.getElementById('advice').hidden = false; document.getElementById('adviceText').textContent = 'x'; document.getElementById('adviceYes').textContent = '試試看'; }) };
await Promise.all([['390', { width: 390, height: 844, mobile: true }], ['844x390', { width: 844, height: 390, mobile: true }], ['pc', { width: 1366, height: 768 }]].map(async ([name, size]) => {
    const { context, page } = await h.open(browser, FR, size); await page.goto(site.base + 'index.html?workout=squat'); await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
    for (const [s, act] of Object.entries(states)) { try { await page.click('#startBtn', { timeout: 5000 }); await page.waitForFunction(() => !document.getElementById('stage').hidden && !document.getElementById('perfBtn').hidden, null, { timeout: 8000 }); await act(page); await page.waitForTimeout(350); const r = await page.evaluate(measure); console.log(name, s, r.length, r.join('  ')); } catch (e) { console.log(name, s, 'ERR', e.message.split('\n')[0]); }
        await page.evaluate(() => localStorage.clear()); await page.goto(site.base + 'index.html?workout=squat'); await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 }); }
    await context.close();
}));
await browser.close(); await site.close();
