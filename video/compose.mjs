// 示範影片第二步：手機畫面＋右邊的說明，一格一格畫成 1920×1080，再用 ffmpeg 接起來
//   node compose.mjs <record.mjs 錄的資料夾> <輸出.mp4> [--still 秒,秒,…（只畫這幾格來看）]
import { createRequire } from 'node:module'; import { readFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'; import { createServer } from 'node:http'; import { join } from 'node:path'; import { spawnSync } from 'node:child_process';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const [rec, out, flag, stills] = process.argv.slice(2), HERE = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/video';
const log = JSON.parse(readFileSync(join(rec, 'log.json'), 'utf8')), FPS = 30;
const at = name => { const m = log.marks.find(x => x[1] === name); if (!m) throw new Error('沒有標記 ' + name); return m[0]; };
const said = (text, n = 0) => log.said.filter(x => x[1].includes(text))[n]?.[0];
const { scenes, OPEN, END, HIDE = [] } = (await import('./scenes.mjs')).default({ at, said, log });
// 影片的時間 → { 錄到的時間, 第幾幕, 這一幕過了幾秒 }
const total = OPEN + scenes.reduce((s, c) => s + (c.to - c.from) / 1000 / (c.speed || 1), 0) + END;
const spot = T => { let t = T - OPEN; if (t < 0) return { open: T }; for (const [i, c] of scenes.entries()) { const d = (c.to - c.from) / 1000 / (c.speed || 1); if (t < d) return { i, u: t, left: d - t, rec: c.from + t * 1000 * (c.speed || 1) }; t -= d; } return { end: t }; };
const frameAt = t => { let lo = 0, hi = log.frames.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (log.frames[m][0] <= t) lo = m; else hi = m - 1; } return log.frames[lo][1]; };
// 影片裡每一句話在第幾秒講（同一句話留 2.2 秒；下一句來就換掉）
const srv = createServer((q, r) => { const p = decodeURIComponent(q.url.split('?')[0]);
    const f = p.startsWith('/f/') ? join(rec, 'f', p.slice(3)) : p === '/qr.svg' ? join(HERE, 'qr.svg') : join(HERE, 'compose.html');
    r.writeHead(200, { 'Content-Type': /jpg$/.test(f) ? 'image/jpeg' : /svg$/.test(f) ? 'image/svg+xml' : 'text/html; charset=utf-8' }).end(readFileSync(f)); });
await new Promise(r => srv.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + srv.address().port + '/';
const list = flag === '--still' ? stills.split(',').map(Number).map(s => Math.round(s * FPS)) : Array.from({ length: Math.round(total * FPS) }, (_, i) => i);
const dir = join(rec, flag === '--still' ? 'still' : 'v'); rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', env: { ...process.env, LANG: 'C.UTF-8' } });
const words = log.said.filter(([, x]) => x.trim() && !HIDE.some(h => x.includes(h)));
const state = n => {
    const T = n / FPS, s = spot(T), c = s.i !== undefined ? scenes[s.i] : null, prev = c && s.i > 0 ? scenes[s.i - 1] : null;
    const w = c && c.voice !== false ? [...words].reverse().find(([t]) => t <= s.rec && s.rec - t < 2300 * (c.speed || 1)) : null;
    const tap = c ? log.taps.find(([t]) => s.rec >= t - 120 && s.rec < t + 520) : null;
    const same = prev && prev.head === c.head;
    const z0 = prev ? prev.zoom || 1 : 1, z1 = c ? c.zoom || 1 : scenes.at(-1).zoom || 1, zu = c ? Math.min(1, s.u / .7) : 1, zoom = z0 + (z1 - z0) * (zu < .5 ? 4 * zu ** 3 : 1 - (-2 * zu + 2) ** 3 / 2);
    return { zoom, open: s.open !== undefined ? 1 : c && s.i === 0 ? Math.max(0, 1 - s.u / .45) : 0, openText: s.open !== undefined ? Math.max(0, Math.min(1, s.open / .6, (OPEN - s.open - .05) / .35)) : 0, showOpen: s.open !== undefined || (c && s.i === 0 && s.u < .45), end: s.end !== undefined ? Math.min(1, s.end / .4) : null, endText: s.end !== undefined ? Math.max(0, Math.min(1, (s.end - .4) / .4)) : 0,
        img: 'f/' + frameAt(c ? s.rec : s.open !== undefined ? scenes[0].from : scenes.at(-1).to), no: c ? c.no : scenes.at(-1).no, head: c ? c.head : scenes.at(-1).head, sub: c ? c.sub : scenes.at(-1).sub, u: c && !same ? Math.min(1, s.u / .4) : 1,
        say: w ? { text: w[1].trim(), warn: !!(c.warn && c.warn.test(w[1])), u: Math.min(1, (s.rec - w[0]) / 180) } : null, tap: tap ? { x: tap[1], y: tap[2], u: (s.rec - tap[0] + 120) / 640 } : null };
};
const draw = s => { const $ = id => document.getElementById(id), ease = u => 1 - (1 - u) ** 3;
    $('open').hidden = !s.showOpen; $('open').style.opacity = s.showOpen ? s.open : 0; for (const x of $('open').children) x.style.opacity = s.openText; $('end').hidden = s.end === null; if (s.end !== null) { $('end').style.opacity = s.end; for (const x of $('end').children) x.style.opacity = s.endText; }
    $('no').textContent = s.no; $('head').innerHTML = s.head; $('sub').innerHTML = s.sub; $('step').style.opacity = ease(s.u); $('step').style.transform = 'translateY(' + (1 - ease(s.u)) * 26 + 'px)';
    $('say').hidden = !s.say; if (s.say) { $('words').textContent = '「' + s.say.text + '」'; $('say').className = 'say' + (s.say.warn ? ' warn' : ''); $('say').style.opacity = s.say.u; }
    document.querySelector('.phone').style.transform = 'scale(' + s.zoom + ')';
    const r = $('ring'); r.hidden = !s.tap; if (s.tap) { r.style.left = 10 + s.tap.x * 462 / 390 + 'px'; r.style.top = 4 + s.tap.y * 1000 / 844 + 'px'; r.style.opacity = 1 - s.tap.u ** 2; r.style.transform = 'scale(' + (.55 + .6 * s.tap.u) + ')'; }
    const f = $('frame'); if (f.dataset.src !== s.img) { f.dataset.src = s.img; f.src = s.img; return f.decode(); } };
const N = 3, jobs = Array.from({ length: N }, (_, k) => list.filter((_, i) => Math.floor(i / 20) % N === k)), t0 = Date.now();
await Promise.all(jobs.map(async job => { const p = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage(); await p.goto(base); await p.evaluate(() => { document.getElementById('qr').src = '/qr.svg'; return document.fonts.ready; });
    await p.evaluate(() => Promise.all(['400', '700', '900'].map(w => document.fonts.load(w + ' 40px "Noto Sans TC"', '智慧運動分析系統打開網頁架好手機看姿勢'))));
    for (const n of job) { await p.evaluate(draw, state(n)); await p.screenshot({ path: join(dir, String(n).padStart(5, '0') + '.jpg'), type: 'jpeg', quality: 95 }); } }));
await browser.close(); srv.close(); console.log('總長', total.toFixed(1), '秒；畫了', list.length, '格，花', Math.round((Date.now() - t0) / 1000), '秒');
writeFileSync(join(rec, 'scenes.json'), JSON.stringify({ total, scenes }, null, 1));
if (flag !== '--still') { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', join(dir, '%05d.jpg'), '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out]); console.log(String(r.stderr) || '存好 ' + out); }
