// COCO 的照片 → 網站自己的 AI（和「照片量角器」同樣的做法）→ 每個人的關節位置和角度
//   node coco.mjs <網站的資料夾> <模型 lite|full|yolo…> <第幾份> <幾份> <people.json> <照片資料夾> <輸出.json>
import { createRequire } from 'node:module'; import { readFileSync, writeFileSync, existsSync } from 'node:fs'; import { createServer } from 'node:http'; import { join, extname, normalize } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright'), S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad';
const [, , SITE, MODEL, part, parts, PEOPLE, IMG, OUT] = process.argv, MP = S + '/mp/node_modules/@mediapipe/tasks-vision/', LRT = S + '/lrweb/node_modules/@litertjs/core/';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.wasm': 'application/wasm' };
const server = createServer((q, r) => { const p = decodeURIComponent(q.url.split('?')[0]), f = normalize(p.startsWith('/__img/') ? join(IMG, p.slice(7)) : join(SITE, p));
    if (!existsSync(f)) { r.writeHead(404).end(); return; } r.writeHead(200, { 'Content-Type': TYPES[extname(f)] || 'application/octet-stream' }).end(readFileSync(f)); }).listen(0, '127.0.0.1');
await new Promise(r => server.on('listening', r)); const base = 'http://127.0.0.1:' + server.address().port + '/';
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }), context = await browser.newContext({ serviceWorkers: 'block' }), page = await context.newPage();
const give = (route, f) => (existsSync(f) ? route.fulfill({ body: readFileSync(f), contentType: TYPES[extname(f)] || 'application/octet-stream', headers: { 'Access-Control-Allow-Origin': '*' } }) : route.fulfill({ status: 404 }));
for (const c of ['https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@*/**', 'https://unpkg.com/@mediapipe/tasks-vision@*/**']) await context.route(c, route => give(route, MP + new URL(route.request().url()).pathname.split(/tasks-vision@[^/]*\//)[1]));
for (const c of ['https://cdn.jsdelivr.net/npm/@litertjs/core@*/**', 'https://unpkg.com/@litertjs/core@*/**']) await context.route(c, route => give(route, LRT + new URL(route.request().url()).pathname.split(/core@[^/]*\//)[1]));
await context.route('https://storage.googleapis.com/mediapipe-models/**', route => give(route, S + '/mp/' + new URL(route.request().url()).pathname.split('/').pop()));
page.on('pageerror', e => console.log('網頁錯誤', String(e).slice(0, 200)));
await page.goto(base + 'protractor.html');
const used = await page.evaluate(async key => {
    const { openSource } = await import('/js/ai/pose-source.js'), { PosePipeline } = await import('/js/skeleton/pipeline.js'), { seesOcclusion } = await import('/js/ai/models.js'), L = await import('/js/skeleton/landmarks.js');
    const det = await openSource(key, () => {}), canvas = document.createElement('canvas'), g = canvas.getContext('2d'); let ts = 0;
    const NAMES = ['SHOULDER', 'ELBOW', 'WRIST', 'HIP', 'KNEE', 'ANKLE'];
    window.look = async (url, [x, y, w, h]) => {
        // 換一張照片以前先給一張空白的：不要從上一張照片的人那裡找起
        canvas.width = 320; canvas.height = 240; g.fillStyle = '#808080'; g.fillRect(0, 0, 320, 240); ts = Math.max(ts + 100, performance.now()); await det.detect(canvas, ts);
        const bmp = await createImageBitmap(await (await fetch(url)).blob()), k = Math.min(1, 1280 / Math.max(w, h)), W = Math.max(1, Math.round(w * k)), H = Math.max(1, Math.round(h * k));
        canvas.width = W; canvas.height = H; g.drawImage(bmp, x, y, w, h, 0, 0, W, H); bmp.close();
        const pipeline = new PosePipeline(); pipeline.nearByFacing = !seesOcclusion(det.model); let pose = null;
        for (let i = 0; i < 3; i++) { ts = Math.max(ts + 100, performance.now()); const r = await det.detect(canvas, ts); pose = r && r.landmarks ? pipeline.process(r.landmarks, ts, W, H) : null; }
        if (!pose) return null;
        const at = (s, n) => { const p = pose.landmarks[L.P[s + '_' + n]]; return [+(x + p.x * w).toFixed(1), +(y + p.y * h).toFixed(1), L.isVisible(p) ? 1 : 0]; };
        const side = L.poseSide(pose);
        return { view: pose.view, near: side, angles: pose.angles, pts: Object.fromEntries(['LEFT', 'RIGHT'].flatMap(s => NAMES.map(n => [s + '_' + n, at(s, n)]))) };
    };
    return { model: det.model, mode: det.computeMode, background: det.background };
}, MODEL);
const people = JSON.parse(readFileSync(PEOPLE, 'utf8')).filter((p, i) => i % +parts === +part), out = {}, t0 = Date.now(); let none = 0;
for (const p of people) {
    const [bx, by, bw, bh] = p.bbox, m = 0.25, x = Math.max(0, Math.floor(bx - bw * m)), y = Math.max(0, Math.floor(by - bh * m)), w = Math.min(p.w, Math.ceil(bx + bw * (1 + m))) - x, h = Math.min(p.h, Math.ceil(by + bh * (1 + m))) - y;
    out[p.id] = await page.evaluate(([u, c]) => window.look(u, c), ['/__img/' + p.file, [x, y, w, h]]); if (!out[p.id]) none++;
    if (process.env.LIMIT && Object.keys(out).length >= +process.env.LIMIT) break;
}
writeFileSync(OUT, JSON.stringify({ used, out })); console.log(MODEL, JSON.stringify(used), '第', part, '份', Object.keys(out).length, '人，找不到人', none, '，', Math.round((Date.now() - t0) / 1000), '秒');
await browser.close(); server.close();
