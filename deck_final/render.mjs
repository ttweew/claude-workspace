// 一頁一頁畫成圖（不是真正的簡報畫面，只看版面）：node render.mjs [頁名…]
import { createRequire } from 'node:module'; import { readFileSync, readdirSync, existsSync } from 'node:fs'; import { createServer } from 'node:http';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const D = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/deck_final', S = D + '/..';
const BLOB = JSON.parse(readFileSync(D + '/blobs.json', 'utf8'));
const order = JSON.parse(readFileSync(D + '/project/deck.json', 'utf8')).order, want = process.argv.slice(2).length ? process.argv.slice(2) : order;
const css = readFileSync(D + '/project/deck.css', 'utf8');
const srv = createServer((q, r) => { const m = /^\/_blob\/(\w+)/.exec(q.url); if (m && BLOB[m[1]]) { r.writeHead(200, { 'Content-Type': 'image/png' }).end(readFileSync(BLOB[m[1]])); return; }
  const n = q.url.slice(1); if (!order.includes(n)) { r.writeHead(404).end(); return; }
  r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(`<!doctype html><meta charset=utf-8><link rel=stylesheet href="https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@400..900&display=swap"><link rel=stylesheet href="https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@500;700&display=swap"><style>*{box-sizing:border-box;margin:0}body{margin:0}section{position:relative;width:1920px;height:1080px;overflow:hidden}aside{display:none}table{border-collapse:collapse}td,th{padding:14px 20px;border-bottom:2px solid #C9C5B9;text-align:left}${css}</style>` + readFileSync(D + '/project/slides/' + n + '.html', 'utf8')); });
await new Promise(r => srv.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + srv.address().port + '/';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', env: { ...process.env, LANG: 'C.UTF-8' } }), p = await (await b.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
for (const n of want) { await p.goto(base + n, { waitUntil: 'load' }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(250);
  const out = await p.evaluate(() => { const bad = []; const foot = document.querySelector('.foot')?.getBoundingClientRect().top ?? 1080; for (const e of document.querySelectorAll('section h1,section h2,section h3,section p,section td,section th,section .card,section svg,section img')) { if (e.closest('aside')) continue; const r = e.getBoundingClientRect(); if (!r.width) continue; if (r.right > 1921 || r.bottom > 1081 || r.left < -1 || r.top < -1) bad.push('超出 ' + e.tagName + ' ' + (e.textContent || '').trim().slice(0, 14)); else if (!e.closest('.foot') && r.bottom > foot + 2) bad.push('碰到頁尾 ' + e.tagName + ' ' + (e.textContent || '').trim().slice(0, 14) + ' ' + Math.round(r.bottom - foot)); } return bad.slice(0, 6); });
  await p.screenshot({ path: D + '/shots/' + n + '.png' }); console.log(n, out.join('；') || '好'); }
await b.close(); srv.close();
