// 示範影片第一步：把現在的網站從頭走一遍，錄下手機畫面（每一格存 JPEG＋時間）、按了哪裡、網站說了什麼
//   node record.mjs <網站的資料夾> <存到哪>；鏡頭裡是電腦畫的人（跟著同一串骨架動），沒有真人
import { join } from 'node:path';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
const root = process.argv[2], out = process.argv[3];
rmSync(out, { recursive: true, force: true }); mkdirSync(out + '/f', { recursive: true });
const { launch, serve, open, script, fakeModule, fakeWorkerScript, leaning } = await import('file://' + join(root, 'tests/browser/harness.mjs'));
const PHONE = { width: 390, height: 844, mobile: true };
const CDNS = ['https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@*/**', 'https://unpkg.com/@mediapipe/tasks-vision@*/**'];
const stand = frames => ({ id: 'squat', depth: 0, frames });
const ease = u => (1 - Math.cos(Math.PI * u)) / 2;       // 頭尾慢一點，看起來像人
const down = (d, lift = null, { half = 32, hold = 10, rest = 20 } = {}) => {
    const edit = how => (lift ? (lm, i) => lift(lm, how(i)) : undefined);
    return [{ id: 'squat', depth: i => d * ease(i / half), frames: half + 1, edit: edit(i => ease(i / half)) }, { id: 'squat', depth: d, frames: hold, edit: edit(() => 1) },
        { id: 'squat', depth: i => d * (1 - ease(i / half)), frames: half + 1, edit: edit(i => 1 - ease(i / half)) }, stand(rest)];
};
const lean = deg => (lm, how) => leaning(deg * how)(lm);
const upright = frames => frames.map(f => f.map(([x, y, z, v]) => [0.5 + (x * 640 - 288) * 2.05 / 720, 0.74 + (y * 480 - 396) * 2.05 / 1280, z, v]));
// 3 下照標準 → 2 下上身太前傾（第 2 下做完網站會開口）→ 1 下改好了
const frames = upright(script([stand(95), ...down(1), ...down(1), ...down(1), ...down(1, lean(17), { hold: 22 }), ...down(1, lean(17), { hold: 22, rest: 45 }), ...down(1), stand(120)]));
const { CAMERA } = await import('./camera.mjs');
const speak = body => body.replace('used.push([i, ts]);', "used.push([i, ts]); (self.__idxCh = self.__idxCh || new BroadcastChannel('fake-idx')).postMessage(i);");

const browser = await launch(), site = await serve(root);
const sharp = { newContext: o => browser.newContext({ ...o, deviceScaleFactor: 2, timezoneId: 'Asia/Taipei', locale: 'zh-TW' }) };
const { context, page } = await open(sharp, frames, PHONE);
for (const cdn of CDNS) await context.route(cdn, route => {
    const file = new URL(route.request().url()).pathname.split('/').pop(), headers = { 'Access-Control-Allow-Origin': '*' };
    if (file === 'vision_bundle.mjs') return route.fulfill({ body: speak(fakeModule(frames)), contentType: 'text/javascript', headers });
    if (file === 'vision_bundle.js') return route.fulfill({ body: speak(fakeWorkerScript(frames)), contentType: 'text/javascript', headers });
    return route.fulfill({ status: 404, headers });
});
await page.addInitScript(CAMERA(frames));
const day = 86400000, past = (count, ago) => ({ workout: 'squat', date: Date.now() - ago * day, minutes: 1, count, clean: count - 2, errors: { lean: 2 }, good: count, close: 0, shallow: 0, best: 62, average: 70, tempo: 2.3, similarity: 88 });
await page.addInitScript(s => { for (const [k, v] of Object.entries(s)) if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, { cloudAsked: '1', workoutHistory: JSON.stringify([past(8, 2), past(6, 4)]) });
// 網站說了什麼、什麼時候說的
await page.addInitScript(() => { window.__saidAt = []; const list = window.__said; list.push = function (x) { window.__saidAt.push([Date.now(), x]); return Array.prototype.push.call(this, x); }; });

const log = { taps: [], marks: [], said: [], frames: [] };
const cdp = await context.newCDPSession(page);
let n = 0;
cdp.on('Page.screencastFrame', async e => {
    const name = String(n++).padStart(5, '0') + '.jpg';
    log.frames.push([e.metadata.timestamp * 1000, name]);
    writeFileSync(join(out, 'f', name), Buffer.from(e.data, 'base64'));
    await cdp.send('Page.screencastFrameAck', { sessionId: e.sessionId }).catch(() => {});
});
const mark = name => log.marks.push([Date.now(), name]);
const tap = async (sel, wait = 0) => {
    const box = await page.locator(sel).first().boundingBox();
    log.taps.push([Date.now(), box.x + box.width / 2, box.y + box.height / 2, sel]);
    await page.waitForTimeout(260); await page.click(sel); if (wait) await page.waitForTimeout(wait);
};
await page.goto(site.base + 'index.html');
await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(600);
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 780, maxHeight: 1688, everyNthFrame: 1 });
mark('home'); await page.waitForTimeout(2600);
await tap('[data-workout="squat"]', 3300); mark('picked');       // 換到「用哪一個 AI 看你做深蹲？」
await tap('#msGo'); mark('start');
await page.waitForFunction(() => document.getElementById('hudReps').textContent === '1', null, { timeout: 60000 }); mark('rep1');
for (const k of [2, 3, 4, 5, 6]) { await page.waitForFunction(v => document.getElementById('hudReps').textContent === v, String(k), { timeout: 60000 }); mark('rep' + k); }
await page.waitForTimeout(2600);
await tap('#stopBtn'); mark('stop');
await page.waitForFunction(() => !document.getElementById('summary').hidden, null, { timeout: 10000 });
await page.waitForFunction(() => document.getElementById('rsCount').textContent === '6', null, { timeout: 10000 }); mark('card');
await page.waitForTimeout(3800);
log.said = await page.evaluate(() => window.__saidAt); log.errors = page.errors;
if (process.env.STEP !== 'short') {
    const steps = await import('./after.mjs'); await steps.default({ page, tap, mark });
}
await cdp.send('Page.stopScreencast');
writeFileSync(join(out, 'log.json'), JSON.stringify(log));
const ts = log.frames.map(f => f[0]), gaps = ts.slice(1).map((t, i) => t - ts[i]).sort((a, b) => a - b);
console.log('幾格', ts.length, '秒', ((ts.at(-1) - ts[0]) / 1000).toFixed(1), '間隔 中間', gaps[gaps.length >> 1]?.toFixed(0), '九成', gaps[Math.floor(gaps.length * .9)]?.toFixed(0), '最長', gaps.at(-1)?.toFixed(0), 'ms');
console.log('說的話', log.said.map(([t, x]) => ((t - ts[0]) / 1000).toFixed(1) + ' ' + x).join('｜')); console.log('標記', log.marks.map(([t, x]) => ((t - ts[0]) / 1000).toFixed(1) + ' ' + x).join('｜'), page.errors);
await browser.close(); await site.close();
