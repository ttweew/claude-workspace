import { pathToFileURL } from 'node:url'; import { join } from 'node:path';
const W = process.argv[2], { launch, serve } = await import(pathToFileURL(join(W, 'tests/browser/harness.mjs')).href);
const site = await serve(), b = await launch(); const p = await b.newPage({ viewport: { width: 320, height: 700 } }); await p.goto(site.base + 'results.html');
for (const extra of ['', '.result-table{letter-spacing:.6px}', '.result-table{letter-spacing:1.2px}']) { if (extra) await p.addStyleTag({ content: extra });
  console.log(extra || '原本', JSON.stringify(await p.evaluate(() => [...document.querySelectorAll('.table-wrap')].map(w => { const t = w.querySelector('table'), c = w.closest('section'); return (c ? c.id : '') + ' 差 ' + (w.clientWidth - t.scrollWidth) + (w.scrollWidth > w.clientWidth ? ' 超出' : '') + ' 欄最小 ' + [...t.rows].map(r => r.cells[0]).reduce((m, c) => Math.max(m, c.getBoundingClientRect().width), 0).toFixed(0); })))); }
console.log(await p.evaluate(() => { const s = [...document.querySelectorAll('#distance th small')].at(-1); return s ? getComputedStyle(s).display + ' ' + getComputedStyle(s).whiteSpace : '沒有'; }));
await b.close(); await site.close();
