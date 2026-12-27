// 同一批畫面，用不同的瀏覽器核心、不同的運算方式算骨架（MediaPipe lite，和網站同一個版本、同樣的設定）→ 錄製檔
//   node eng.mjs <清單.txt> <輸出資料夾> <第幾份> <共幾份> <CPU|GPU> [最多幾格]；BROWSER=webkit 用 Safari 的核心
//   清單一行一段的名字，畫面在 frames/<名字>/00001.jpg…（每秒 15 格）；做過的跳過
import { createRequire } from 'node:module'; import { readFileSync, existsSync, mkdirSync, writeFileSync, readdirSync } from 'node:fs'; import { createServer } from 'node:http'; import { join } from 'node:path';
const HERE = import.meta.dirname, MPD = process.env.MPD || join(HERE, '..', 'mp'), PKG = MPD + '/node_modules/@mediapipe/tasks-vision', require = createRequire(import.meta.url), pw = require('playwright');
const [, , LIST, OUT, part, parts, DELEGATE = 'CPU', MAX = '100000'] = process.argv, FPS = 15, B = process.env.BROWSER === 'webkit' ? 'webkit' : 'chromium'; mkdirSync(OUT, { recursive: true });
const jobs = readFileSync(LIST, 'utf8').trim().split('\n').filter((_, i) => i % +parts === +part);
const TYPES = { js: 'text/javascript', mjs: 'text/javascript', wasm: 'application/wasm', task: 'application/octet-stream', jpg: 'image/jpeg' };
const server = createServer((q, r) => { const p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') return r.writeHead(200, { 'Content-Type': 'text/html' }).end('<!doctype html><title>x</title>');
  const f = p.startsWith('/pkg/') ? PKG + p.slice(4) : p.startsWith('/f/') ? join(HERE, 'frames', p.slice(3)) : p === '/m.task' ? MPD + '/pose_landmarker_lite.task' : ''; if (!f || f.includes('..' + '/..') || !existsSync(f)) return r.writeHead(404).end();
  r.writeHead(200, { 'Content-Type': TYPES[f.split('.').pop()] || 'application/octet-stream' }).end(readFileSync(f)); }).listen(0, '127.0.0.1');
await new Promise(r => server.on('listening', r)); const base = 'http://127.0.0.1:' + server.address().port;
const browser = await pw[B].launch(B === 'chromium' && process.env.PLAYWRIGHT_CHROMIUM ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM } : {}), page = await browser.newPage(); page.on('pageerror', e => console.log('網頁錯誤', String(e).slice(0, 200)));
const start = async () => { await page.goto(base + '/'); await page.evaluate(async delegate => { const M = await import('/pkg/vision_bundle.mjs'), fs = await M.FilesetResolver.forVisionTasks('/pkg/wasm'), model = new Uint8Array(await (await fetch('/m.task')).arrayBuffer());
  window.make = () => M.PoseLandmarker.createFromOptions(fs, { baseOptions: { modelAssetBuffer: model.slice(), delegate }, runningMode: 'VIDEO', numPoses: 1 }); }, DELEGATE); };
let since = 99;
for (const name of jobs) { const out = join(OUT, name + '_A.json'); if (existsSync(out)) continue; if (++since > 8) { since = 1; await start(); }
  const files = readdirSync(join(HERE, 'frames', name)).sort().slice(0, +MAX), t = Date.now();
  const res = await page.evaluate(async ([name, files, FPS]) => { const lm = await window.make(), frames = [], r5 = v => +v.toFixed(5); let w, h; const get = i => fetch('/f/' + name + '/' + files[i]).then(r => r.blob()).then(b => createImageBitmap(b)); let next = get(0);
    for (let i = 0; i < files.length; i++) { const b = await next; if (i + 1 < files.length) next = get(i + 1); w = b.width; h = b.height; const r = lm.detectForVideo(b, Math.round(i * 1000 / FPS) + 1); b.close(); const l = r.landmarks[0], g = r.worldLandmarks[0];
      frames.push({ t: Math.round(i * 1000 / FPS * 100) / 100, landmarks: l ? l.map(p => [p.x, p.y, p.z, p.visibility].map(r5)) : null, world: g ? g.map(p => [p.x, p.y, p.z].map(r5)) : null, smoothed: null, stableWorld: null }); } lm.close(); return { w, h, frames }; }, [name, files, FPS]);
  const workout = /push_up/.test(name) ? 'pushup' : 'squat', names = JSON.parse(readFileSync(join(HERE, 'names.json'), 'utf8'));
  writeFileSync(out, JSON.stringify({ format: 'ai-sport-pose', version: 1, meta: { app: 'AI 智慧運動分析系統', source: 'compare', model: 'pose_landmarker_lite', modelChoice: 'lite', computeMode: DELEGATE, videoWidth: res.w, videoHeight: res.h, workout, sampleRate: FPS, startedAt: '2026-12-27T00:00:00.000Z' }, ...names, frames: res.frames }));
  console.log(B, DELEGATE, name, files.length + ' 格', ((Date.now() - t) / 1000).toFixed(0) + ' 秒', '找到人 ' + res.frames.filter(f => f.landmarks).length); }
await browser.close(); server.close();
