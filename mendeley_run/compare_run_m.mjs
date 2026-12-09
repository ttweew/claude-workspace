// Mendeley 七種健身動作影片（12/9，深蹲、伏地挺身）→ 網站的「模型對照」頁（真的 MediaPipe lite、真的 YOLO26n）→ 兩個模型的錄製檔（暫存區，不放進 repo）
// 用法：DEADLINE=<毫秒> node compare_run_m.mjs <網站資料夾> <輸出資料夾> <影片.mp4…>
//   影片每秒 15 格：模型對照頁選 15 格（每一格都算到）；已經算過的（有 _run.json）跳過；過了 DEADLINE 就不開始新的影片（背景工作最多 2 小時）
// 照 model1121/real.mjs：網站自己架在本機，CDN 的 MediaPipe、LiteRT、模型檔改成本機的同一個版本；其他外部網址一律擋掉
import { createRequire } from 'node:module';
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join, normalize, extname, basename } from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad';
const [siteArg, outArg, ...clips] = process.argv.slice(2);
const DEADLINE = Number(process.env.DEADLINE) || Infinity;
const SITE = normalize(siteArg);
const OUT = normalize(outArg);
mkdirSync(OUT, { recursive: true });
const LRT = S + '/lrweb/node_modules/@litertjs/core/wasm/';
const MPPKG = S + '/mp/node_modules/@mediapipe/tasks-vision';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
    '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.wasm': 'application/wasm', '.tflite': 'application/octet-stream',
    '.mp4': 'video/mp4' };
const server = createServer((req, res) => {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const f = normalize(join(SITE, p === '/' ? 'index.html' : p));
    if (!f.startsWith(SITE) || !existsSync(f)) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'Content-Type': TYPES[extname(f)] || 'application/octet-stream' }).end(readFileSync(f));
}).listen(0, '127.0.0.1');
await new Promise(r => server.on('listening', r));
const BASE = 'http://127.0.0.1:' + server.address().port + '/';

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true, serviceWorkers: 'block' });
await ctx.route('https://cdn.jsdelivr.net/npm/@litertjs/core@2.6.0/wasm/**', r => {
    const f = LRT + new URL(r.request().url()).pathname.split('/').pop();
    r.fulfill({ path: f, contentType: f.endsWith('.wasm') ? 'application/wasm' : 'text/javascript', headers: { 'Access-Control-Allow-Origin': '*' } });
});
await ctx.route('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.0.1/**', r => {
    const f = MPPKG + new URL(r.request().url()).pathname.replace('/npm/@mediapipe/tasks-vision@1.0.1', '');
    r.fulfill({ path: f, contentType: f.endsWith('.wasm') ? 'application/wasm' : 'text/javascript', headers: { 'Access-Control-Allow-Origin': '*' } });
});
await ctx.route('https://storage.googleapis.com/mediapipe-models/**', r => {
    const name = new URL(r.request().url()).pathname.split('/').pop();
    r.fulfill({ path: S + '/mp/' + name, headers: { 'Access-Control-Allow-Origin': '*' } });
});
// 其他外部網址（字型、分析之類）：擋掉，不要讓頁面等網路
await ctx.route(url => !url.href.startsWith(BASE) && !/cdn\.jsdelivr\.net\/npm\/(@litertjs|@mediapipe)|storage\.googleapis\.com\/mediapipe-models/.test(url.href), r => r.abort());

const pg = await ctx.newPage();
const errors = [];
pg.on('pageerror', e => errors.push(String(e)));
pg.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 200)); });
await pg.goto(BASE + 'compare.html');

for (const clip of clips) {
    const name = basename(clip, '.mp4');
    if (existsSync(join(OUT, name + '_run.json'))) continue;
    if (Date.now() > DEADLINE) { console.log(JSON.stringify({ stopped: '時間到', next: name })); break; }
    const t0 = Date.now();
    errors.length = 0;
    await pg.setInputFiles('#videoInput', clip);
    await pg.waitForFunction(() => !document.getElementById('runBtn').disabled, null, { timeout: 120000 });
    // 檔名裡的動作（subject_001_squat_good_side）→ 網站的動作
    const m = /^subject_\d{3}_(squat|push_up)_(good|bad)_(front|side|diagonal)$/.exec(name);
    const workout = m ? { squat: 'squat', push_up: 'pushup' }[m[1]] : null;
    if (!workout) { console.log(JSON.stringify({ clip: name, skipped: '檔名看不出動作' })); continue; }
    await pg.selectOption('#workoutPick', workout);
    await pg.selectOption('#modelA', 'lite');
    await pg.selectOption('#modelB', 'yolo-n');
    await pg.selectOption('#ratePick', '15');
    await pg.click('#runBtn');
    await pg.waitForFunction(() => !document.getElementById('resultCard').hidden || /中斷/.test(document.getElementById('runStatus').textContent), null, { timeout: 3600000 });
    const status = await pg.evaluate(() => document.getElementById('runStatus').textContent);
    const cards = await pg.evaluate(() => document.getElementById('modelCards').innerText.replace(/\s+/g, ' ').slice(0, 400));
    const saved = {};
    for (const side of ['A', 'B']) {
        const [dl] = await Promise.all([pg.waitForEvent('download', { timeout: 120000 }), pg.click('#download' + side)]);
        const path = join(OUT, name + '_' + side + '.json');
        await dl.saveAs(path);
        saved[side] = path;
    }
    const line = { clip: name, seconds: Math.round((Date.now() - t0) / 1000), status, cards, errors: errors.slice(0, 5) };
    console.log(JSON.stringify(line));
    writeFileSync(join(OUT, name + '_run.json'), JSON.stringify(line, null, 1));
}
await browser.close();
server.close();
