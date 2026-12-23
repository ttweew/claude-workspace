import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import fs from 'node:fs';
const [file, sel, out] = process.argv.slice(2);
const html = '<!doctype html><html><head><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1"><style>:root{color-scheme:light}body{margin:0;font:14px sans-serif}</style></head><body>' + fs.readFileSync(file, 'utf8') + '</body></html>';
const b = await chromium.launch();
for (const [w, scheme] of [[390, 'light'], [1100, 'dark']]) { const p = await b.newPage({ viewport: { width: w, height: 900 }, colorScheme: scheme }); await p.route(/^https?:/, r => r.abort()); await p.setContent(html, { waitUntil: 'domcontentloaded' }); await p.locator(sel).screenshot({ path: `${out}_${w}.png` }); await p.close(); }
await b.close();
