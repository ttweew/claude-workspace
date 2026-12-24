// 書面報告用的網站畫面（圖 3-3、3-4）：照專案的瀏覽器測試工具打開現在的網站，鏡頭裡是電腦畫的人（跟著同一串骨架動），沒有真人
//   node shots.mjs <網站的資料夾> <存到哪>
import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
const root = process.argv[2], out = process.argv[3]; mkdirSync(out, { recursive: true });
const h = await import('file://' + join(root, 'tests/browser/harness.mjs'));
const { launch, serve, open, script, workout, fakeModule, fakeWorkerScript, leaning } = h;
const PHONE = { width: 390, height: 844, mobile: true };
const CDNS = ['https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@*/**', 'https://unpkg.com/@mediapipe/tasks-vision@*/**'];
const stand = frames => ({ id: 'squat', depth: 0, frames });
const heel = (lm, how) => lm.map((p, k) => (k === 29 || k === 30 ? { ...p, y: p.y - 0.045 * how } : k === 27 || k === 28 ? { ...p, y: p.y - 0.03 * how } : p));
const down = (d, lift = null, hold = 14) => { const edit = how => (lift ? (lm, i) => lift(lm, how(i)) : undefined);
    return [{ id: 'squat', depth: i => d * i / 24, frames: 25, edit: edit(i => i / 24) }, { id: 'squat', depth: d, frames: hold, edit: edit(() => 1) },
        { id: 'squat', depth: i => d * (1 - i / 24), frames: 25, edit: edit(i => 1 - i / 24) }, stand(12)]; };
const upright = frames => frames.map(f => f.map(([x, y, z, v]) => [0.5 + (x * 640 - 288) * 2.05 / 720, 0.74 + (y * 480 - 396) * 2.05 / 1280, z, v]));
const lean = deg => (lm, how) => leaning(deg * how)(lm);

// 假鏡頭：客廳的牆、地板、瑜珈墊，和一個跟著骨架動的人（關節位置和假 AI 給的一模一樣）
const CAMERA = frames => `(() => { const F = ${JSON.stringify(frames.map(f => f.map(p => [p[0], p[1]])))}; let idx = 0;
  new BroadcastChannel('fake-idx').onmessage = e => { idx = e.data; };
  const cam = async () => { const c = document.createElement('canvas'); c.width = 720; c.height = 1280; const g = c.getContext('2d');
    const draw = () => { const f = F[Math.max(0, Math.min(idx, F.length - 1))]; const X = k => f[k][0] * 720, Y = k => f[k][1] * 1280;
      const wall = g.createLinearGradient(0, 0, 0, 1000); wall.addColorStop(0, '#c9d3da'); wall.addColorStop(1, '#dfe5e8'); g.fillStyle = wall; g.fillRect(0, 0, 720, 1280);
      const foot = Math.max(...[29, 30, 31, 32].map(Y)); const F0 = window.__floor = window.__floor || foot;
      const floor = g.createLinearGradient(0, F0 - 70, 0, 1280); floor.addColorStop(0, '#b79f86'); floor.addColorStop(1, '#9c856d'); g.fillStyle = floor; g.fillRect(0, F0 - 70, 720, 1280);
      g.fillStyle = '#f2f4f5'; g.fillRect(0, F0 - 82, 720, 12);
      g.fillStyle = '#5f7f86'; g.beginPath(); g.ellipse((X(27) + X(28)) / 2, F0 + 8, 300, 26, 0, 0, 7); g.fill();
      const limb = (a, b, w, col, w2) => { g.strokeStyle = col; g.lineCap = 'round'; g.lineWidth = w; g.beginPath(); g.moveTo(X(a), Y(a)); g.lineTo(X(b), Y(b)); g.stroke(); };
      const mid = (a, b) => [(X(a) + X(b)) / 2, (Y(a) + Y(b)) / 2];
      const far = { skin: '#c79a7c', cloth: '#27405f', shoe: '#3b3f45', top: '#c8553d' }, near = { skin: '#dcae8f', cloth: '#31507a', shoe: '#4a4f57', top: '#dd6a4f' };
      const side = (s, c) => { limb(11 + s, 13 + s, 40, c.top); limb(13 + s, 15 + s, 30, c.skin); };
      const leg = (s, c) => { limb(23 + s, 25 + s, 66, c.cloth); limb(25 + s, 27 + s, 50, c.cloth); limb(29 + s, 31 + s, 28, c.shoe); limb(27 + s, 29 + s, 28, c.shoe); };
      leg(1, far); side(1, far);
      const sh = mid(11, 12), hp = mid(23, 24); g.strokeStyle = near.top; g.lineCap = 'round'; g.lineWidth = 96; g.beginPath(); g.moveTo(sh[0] + (hp[0] - sh[0]) * .12, sh[1] + (hp[1] - sh[1]) * .12); g.lineTo(sh[0] + (hp[0] - sh[0]) * .9, sh[1] + (hp[1] - sh[1]) * .9); g.stroke();
      leg(0, near);
      const hd = mid(7, 8), nx = X(0) - hd[0], ny = Y(0) - hd[1], r = Math.max(46, Math.hypot(nx, ny) * 1.15);
      g.strokeStyle = near.skin; g.lineWidth = 40; g.beginPath(); g.moveTo(sh[0], sh[1]); g.lineTo(hd[0], hd[1]); g.stroke();
      g.fillStyle = near.skin; g.beginPath(); g.arc(hd[0] + nx * .25, hd[1] + ny * .25, r, 0, 7); g.fill();
      g.fillStyle = '#3a2f2a'; g.beginPath(); g.arc(hd[0] - nx * .12, hd[1] - r * .3, r * .98, Math.PI * .85, Math.PI * 2.02); g.fill();
      side(0, near); };
    draw(); setInterval(draw, 33); return c.captureStream(30); };
  Object.defineProperty(navigator.mediaDevices, 'getUserMedia', { configurable: false, writable: false, value: cam }); })();`;
const speak = body => body.replace('used.push([i, ts]);', "used.push([i, ts]); (self.__idxCh = self.__idxCh || new BroadcastChannel('fake-idx')).postMessage(i);");

const browser = await launch(), site = await serve(root);
const sharp = { newContext: o => browser.newContext({ ...o, deviceScaleFactor: 2, timezoneId: 'Asia/Taipei', locale: 'zh-TW' }) };
async function go(frames, size, storage = {}) {
    frames = upright(frames); const { context, page } = await open(sharp, frames, size);
    for (const cdn of CDNS) await context.route(cdn, route => { const file = new URL(route.request().url()).pathname.split('/').pop(), headers = { 'Access-Control-Allow-Origin': '*' };
        if (file === 'vision_bundle.mjs') return route.fulfill({ body: speak(fakeModule(frames)), contentType: 'text/javascript', headers });
        if (file === 'vision_bundle.js') return route.fulfill({ body: speak(fakeWorkerScript(frames)), contentType: 'text/javascript', headers });
        return route.fulfill({ status: 404, headers }); });
    await page.addInitScript(CAMERA(frames));
    await page.addInitScript(s => { try { for (const [k, v] of Object.entries(s)) if (!localStorage.getItem(k)) localStorage.setItem(k, v); } catch (e) { /* 沒關係 */ } }, { cloudAsked: '1', ...storage });
    return { context, page };
}
const shot = (page, name) => page.screenshot({ path: join(out, name + '.png') });
const only = (process.argv[4] || 'home,live,card,rep').split(',');

if (only.includes('home')) {
    const { context, page } = await go(script([stand(30)]), PHONE);
    await page.goto(site.base + 'index.html'); await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
    await page.waitForTimeout(1200); await shot(page, 'home'); console.log('home', page.errors); await context.close();
}
if (only.includes('live')) {
    // 3 下做對，第 4 下上身太前傾：在最低點停久一點拍
    const frames = script([stand(60), ...down(1), ...down(1), ...down(1), ...down(1, lean(17), 90), stand(60)]);
    const { context, page } = await go(frames, PHONE);
    await page.goto(site.base + 'index.html?workout=squat'); await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
    await page.click('#startBtn'); await page.waitForFunction(() => document.getElementById('hudReps').textContent === '1', null, { timeout: 60000 });
    await page.waitForTimeout(700); await shot(page, 'live_ok');
    await page.waitForFunction(() => document.getElementById('hudReps').textContent === '3', null, { timeout: 60000 });
    for (let i = 0; i < 8; i++) { await page.waitForTimeout(450); await shot(page, 'live_' + i); }
    console.log('live', page.errors, await page.evaluate(() => window.__said)); await context.close();
}
if (only.includes('card')) {
    const frames = script([stand(60), ...down(1), ...down(1), ...down(0.8), ...down(1), ...down(1, heel), ...down(0.8, heel), stand(30)]);
    const day = 86400000, past = (count, ago, extra = {}) => ({ workout: 'squat', date: Date.now() - ago * day, minutes: 1, count, clean: count, errors: {}, good: count, close: 0, shallow: 0, best: 85, average: 86, tempo: 2.1, similarity: 95, ...extra });
    const { context, page } = await go(frames, PHONE, { workoutHistory: JSON.stringify([past(4, 2), past(5, 1)]), workoutGoals: JSON.stringify({ squat: 8 }) });
    await workout(page, site.base, 'squat', () => document.getElementById('hudReps').textContent === '6');
    await page.waitForFunction(() => document.getElementById('rsCount').textContent === '6'); await page.waitForTimeout(1500); await shot(page, 'card');
    await page.evaluate(() => { const now = document.querySelector('.rp-now'); let box = now.parentElement; while (box && !/auto|scroll/.test(getComputedStyle(box).overflowY)) box = box.parentElement; box = box || document.scrollingElement; let c = now; while (c.parentElement !== box && c.parentElement && c.getBoundingClientRect().height < 420) c = c.parentElement; box.scrollTop += c.getBoundingClientRect().top - 72; }); await page.waitForTimeout(900); await shot(page, 'rep');
    console.log('card', page.errors); await context.close();
}
if (only.includes('growth')) {
    // 示範資料：六週、十二次深蹲，次數和蹲到位的比例慢慢變多
    const day = 86400000, plan = [[42, 6, 3], [38, 7, 4], [35, 7, 4], [31, 8, 5], [28, 8, 6], [24, 9, 7], [20, 9, 7], [17, 10, 8], [13, 10, 9], [9, 11, 9], [5, 12, 11], [2, 12, 11]];
    const list = plan.map(([ago, count, good]) => ({ workout: 'squat', date: Date.now() - ago * day, minutes: 1, count, clean: good, errors: { heel: count - good }, good, close: count - good, shallow: 0, best: 62, average: 70, tempo: 2.3, similarity: 90 })).reverse();
    const { context, page } = await go(script([stand(30)]), PHONE, { workoutHistory: JSON.stringify(list) });
    await page.goto(site.base + 'index.html'); await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
    await page.click('#growthBox > summary'); await page.waitForFunction(() => !document.getElementById('growthChart').hidden, null, { timeout: 20000 });
    await page.evaluate(() => window.scrollBy(0, document.getElementById('growthBox').getBoundingClientRect().top - 12)); await page.waitForTimeout(900); await shot(page, 'growth');
    console.log('growth', page.errors, await page.evaluate(() => document.getElementById('growthBox').innerText.slice(0, 400))); await context.close();
}
await browser.close(); await site.close();
