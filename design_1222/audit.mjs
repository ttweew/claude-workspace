// 細節普查：每一頁 × 四種寬度，量得到的問題（按鈕太小、字太小、落單的字、左右超出、載入時版面跳動）
import { pathToFileURL } from 'node:url'; import { writeFileSync } from 'node:fs';
const ROOT = process.argv[2], OUT = process.argv[3];
const h = await import(pathToFileURL(ROOT + '/tests/browser/harness.mjs').href);
const PAGES = ['index', 'replay', 'help', 'results', 'report', 'compare', 'protractor', 'battle'], WIDTHS = [[360, 740, true], [390, 844, true], [820, 1180, true], [1440, 900, false]];
const measure = () => {
    const seen = el => { const r = el.getBoundingClientRect(), c = getComputedStyle(el); return r.width > 0 && r.height > 0 && c.visibility !== 'hidden' && c.opacity !== '0' && !el.closest('[hidden]'); };
    const name = el => (el.id ? '#' + el.id : el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : '')) + '「' + (el.getAttribute('aria-label') || el.textContent || el.value || '').trim().replace(/\s+/g, ' ').slice(0, 14) + '」';
    const out = { small: [], tiny: [], orphan: [], overflow: document.documentElement.scrollWidth - innerWidth, clipped: [] };
    // 觸控大小：按鈕、選單、開關、整塊的連結；文字裡的連結不算（WCAG 2.5.8 的例外）
    for (const el of document.querySelectorAll('button, select, input:not([type=hidden]), summary, a, label.check-pick, [role=button]')) {
        if (!seen(el)) continue; const r = el.getBoundingClientRect();
        if (el.matches('a') && el.parentElement && el.parentElement.matches('p, li, td, small, span') && el.parentElement.textContent.trim() !== el.textContent.trim()) continue;
        let w = r.width, ht = r.height; const lab = el.matches('input') && (el.closest('label') || (el.id && document.querySelector('label[for="' + el.id + '"]'))); if (lab) { const q = lab.getBoundingClientRect(); w = Math.max(w, q.width); ht = Math.max(ht, q.height); }
        if (Math.min(w, ht) < 43.5) out.small.push(name(el) + ' ' + Math.round(w) + '×' + Math.round(ht));
    }
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); const sizes = {}, blocks = new Set();
    while (walker.nextNode()) { const t = walker.currentNode, p = t.parentElement; if (!t.data.trim() || !p || p.closest('script,style,noscript,svg') || !seen(p)) continue; const f = parseFloat(getComputedStyle(p).fontSize); sizes[f] = (sizes[f] || 0) + 1; if (f < 12) out.tiny.push(name(p) + ' ' + f); let b = p; while (b && getComputedStyle(b).display.startsWith('inline') && b.parentElement) b = b.parentElement; if (b) blocks.add(b); }
    out.sizes = Object.keys(sizes).map(Number).sort((a, b) => a - b);
    // 落單的字：兩行以上，最後一行只剩 1～2 個字
    for (const b of blocks) { if (b.children.length && [...b.children].some(c => !getComputedStyle(c).display.startsWith('inline'))) continue; const r = document.createRange(); r.selectNodeContents(b); const rows = {}; const w2 = document.createTreeWalker(b, NodeFilter.SHOW_TEXT); while (w2.nextNode()) { const n = w2.currentNode; for (let i = 0; i < n.data.length; i++) { if (!n.data[i].trim()) continue; r.setStart(n, i); r.setEnd(n, i + 1); const q = r.getBoundingClientRect(); if (!q.width) continue; const k = Math.round((q.top + q.bottom) / 2 / 6); (rows[k] = rows[k] || []).push(n.data[i]); } } const ks = Object.keys(rows).map(Number).sort((x, y) => x - y); if (ks.length < 2) continue; const last = rows[ks[ks.length - 1]].join(''); if ([...last.replace(/[。，、：；！？）」\s]/g, '')].length <= 2) out.orphan.push(name(b) + ' → 最後一行「' + last + '」'); }
    for (const el of document.querySelectorAll('button, a, h1, h2, h3, p, li, span, td, th, summary, label')) if (seen(el) && el.scrollWidth > el.clientWidth + 1 && ['hidden', 'clip'].includes(getComputedStyle(el).overflowX)) out.clipped.push(name(el));
    out.cls = Math.round((window.__cls || 0) * 1000) / 1000; out.shifts = window.__shifts || [];
    out.height = document.documentElement.scrollHeight; return out;
};
const site = await h.serve(), browser = await h.launch(), all = {};
const jobs = PAGES.flatMap(p => WIDTHS.map(w => [p, w])); let k = 0;
async function worker() { while (k < jobs.length) { const [p, [width, height, mobile]] = jobs[k++]; const { context, page } = await h.open(browser, [], { width, height, mobile });
    await page.addInitScript(() => { window.__cls = 0; window.__shifts = []; try { new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) { window.__cls += e.value; window.__shifts.push(Math.round(e.startTime) + 'ms ' + e.value.toFixed(3) + ' ' + (e.sources || []).map(s => s.node && s.node.nodeType === 1 ? (s.node.id || s.node.className || s.node.tagName) : '').filter(Boolean).slice(0, 3).join(',')); } }).observe({ type: 'layout-shift', buffered: true }); } catch (e) { /* 沒有就算了 */ } });
    try { await page.goto(site.base + (p === 'index' ? '' : p + '.html')); await page.waitForTimeout(1300); all[p + '@' + width] = await page.evaluate(measure); } catch (e) { all[p + '@' + width] = { error: String(e).slice(0, 200) }; } await context.close(); } }
await Promise.all([worker(), worker()]); await browser.close(); await site.close(); writeFileSync(OUT, JSON.stringify(all, null, 1)); console.log('measured', Object.keys(all).length);
