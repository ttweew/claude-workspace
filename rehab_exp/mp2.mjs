// REHAB24-6 的影片 → 網站的 MediaPipe（同一個版本、同樣的設定）→ 網站讀得懂的錄製檔（有 3D 座標）
//   node mp.mjs <工作清單.json> <輸出資料夾> <第幾份> <共幾份> [lite|full]
//   工作清單：[{ name, file, from, to }]（from、to 是影片的第幾格，含頭含尾）；做過的跳過
import { createRequire } from 'node:module'; import { readFileSync, existsSync, mkdirSync, writeFileSync, readdirSync, rmSync } from 'node:fs'; import { createServer } from 'node:http'; import { join, basename } from 'node:path'; import { execFileSync } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)('playwright'), S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad', PKG = S + '/mp/node_modules/@mediapipe/tasks-vision';
const [, , LIST, OUT, part, parts, MODEL = 'lite'] = process.argv, FPS = 30, SHORT = 480; mkdirSync(OUT, { recursive: true });
const jobs = JSON.parse(readFileSync(LIST, 'utf8')).filter((_, i) => i % +parts === +part);
const { LANDMARKS: L33 } = await import(S + '/wt_review/js/skeleton/landmarks.js'), LANDMARKS = L33.map(([k]) => k);
let dir = null; const TYPES = { js: 'text/javascript', mjs: 'text/javascript', cjs: 'text/javascript', wasm: 'application/wasm', task: 'application/octet-stream', jpg: 'image/jpeg', html: 'text/html' };
const server = createServer((q, r) => { const p = decodeURIComponent(q.url.split('?')[0]), f = p === '/' ? null : p.startsWith('/pkg/') ? PKG + p.slice(4) : p.startsWith('/f/') ? join(dir, basename(p)) : p === '/m.task' ? S + '/mp/pose_landmarker_' + MODEL + '.task' : '';
    if (f === null) return r.writeHead(200, { 'Content-Type': 'text/html' }).end('<!doctype html><title>x</title>'); if (!f || !existsSync(f)) return r.writeHead(404).end(); r.writeHead(200, { 'Content-Type': TYPES[f.split('.').pop()] || 'application/octet-stream' }).end(readFileSync(f)); }).listen(0, '127.0.0.1');
await new Promise(r => server.on('listening', r)); const base = 'http://127.0.0.1:' + server.address().port, browser = await chromium.launch(), page = await browser.newPage(); page.on('pageerror', e => console.log('網頁錯誤', String(e).slice(0, 200))); await page.goto(base + '/');
const start = async () => { await page.goto(base + '/'); await page.evaluate(async () => { const M = await import('/pkg/vision_bundle.mjs'), V = M.PoseLandmarker ? M : (M.default || window.Vision || window), fs = await V.FilesetResolver.forVisionTasks('/pkg/wasm'), model = new Uint8Array(await (await fetch('/m.task')).arrayBuffer()); window.make = () => V.PoseLandmarker.createFromOptions(fs, { baseOptions: { modelAssetBuffer: model.slice(), delegate: 'CPU' }, runningMode: 'VIDEO', numPoses: 1 }); }); };
await start(); let since = 0;
for (const job of jobs) {
    const out = join(OUT, job.name + '.json'); if (existsSync(out)) continue; if (++since > 12) { since = 1; await start(); } const t0 = Date.now(); dir = join(OUT, '..', 'tmp_' + MODEL + '_' + part); rmSync(dir, { recursive: true, force: true }); mkdirSync(dir);
    execFileSync('ffmpeg', ['-v', 'error', '-threads', '2', '-i', job.file, '-vf', `select='between(n,${job.from},${job.to})',scale='if(gt(iw,ih),-2,${SHORT})':'if(gt(iw,ih),${SHORT},-2)'`, '-fps_mode', 'passthrough', '-q:v', '2', join(dir, '%05d.jpg')]);
    const files = readdirSync(dir).sort(); const t1 = Date.now();
    const res = await page.evaluate(async ([files, FPS]) => { const lm = await window.make(), frames = [], r5 = v => +v.toFixed(5); let w, h, next = files.map(() => null); const load = i => (next[i] = next[i] || (i < files.length ? fetch('/f/' + files[i]).then(r => r.blob()).then(b => createImageBitmap(b)) : null));
        for (let i = 0; i < files.length; i++) { for (let k = 1; k < 4; k++) load(i + k); const b = await load(i); next[i] = null; w = b.width; h = b.height; const r = lm.detectForVideo(b, Math.round(i * 1000 / FPS) + 1); b.close(); const l = r.landmarks[0], g = r.worldLandmarks[0];
            frames.push({ t: Math.round(i * 1000 / FPS * 100) / 100, landmarks: l ? l.map(p => [p.x, p.y, p.z, p.visibility].map(r5)) : null, world: g ? g.map(p => [p.x, p.y, p.z].map(r5)) : null }); } lm.close(); return { w, h, frames }; }, [files, FPS]);
    writeFileSync(out, JSON.stringify({ format: 'ai-sport-pose', version: 1, meta: { model: MODEL, videoWidth: res.w, videoHeight: res.h }, landmarkNames: LANDMARKS, fields: { landmarks: ['x', 'y', 'z', 'visibility'] }, frames: res.frames })); rmSync(dir, { recursive: true, force: true });
    console.log(job.name, files.length, '格', res.w + '×' + res.h, '抽圖', Math.round((t1 - t0) / 1000), '秒，AI', Math.round((Date.now() - t1) / 1000), '秒，找到人', res.frames.filter(f => f.landmarks).length);
}
await browser.close(); server.close();
