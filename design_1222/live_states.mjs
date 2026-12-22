// 運動中的各種狀態，一次截好幾張（12/22，打磨 2）：上身前傾的紅字、更多選單、編號打開、正面數、做到目標、三位數、錄影控制列、320 寬、橫拿
import { pathToFileURL } from 'node:url'; import { mkdirSync } from 'node:fs';
const [ROOT, OUT, only = ''] = process.argv.slice(2); mkdirSync(OUT, { recursive: true });
const h = await import(pathToFileURL(ROOT + '/tests/browser/harness.mjs').href);
const { P } = await import(pathToFileURL(ROOT + '/js/skeleton/landmarks.js').href);
const site = await h.serve(), browser = await h.launch();
const stand = (id, frames, more = {}) => ({ id, depth: 0, frames, ...more });
const reps = (id, n, o = {}) => Array.from({ length: n }, () => h.rep(id, { hold: 8, rest: 20, ...o })).flat();
// 上半身（肩膀以上、手）繞著髖部往前（畫面左邊）轉 deg 度：做出上身前傾；腳跟抬起來 lift（畫面高的比例）：腳跟離地
const UP = [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22];
const lean = (deg, W = 640, H = 480) => lm => { const hx = (lm[P.LEFT_HIP].x + lm[P.RIGHT_HIP].x) / 2 * W, hy = (lm[P.LEFT_HIP].y + lm[P.RIGHT_HIP].y) / 2 * H, r = Math.sign(lm[P.LEFT_FOOT_INDEX].x - lm[P.LEFT_HEEL].x) * deg * Math.PI / 180;
    return lm.map((p, k) => { if (!UP.includes(k)) return p; const dx = p.x * W - hx, dy = p.y * H - hy; return { ...p, x: (hx + dx * Math.cos(r) - dy * Math.sin(r)) / W, y: (hy + dx * Math.sin(r) + dy * Math.cos(r)) / H }; }); };
const PHONE = { width: 390, height: 844, mobile: true }, SMALL = { width: 320, height: 640, mobile: true }, LAND = { width: 844, height: 390, mobile: true }, PC = { width: 1366, height: 768 };
const shots = {
    more: { size: PHONE, id: 'squat', until: '1', act: async page => { await page.click('#moreBtn'); await page.waitForTimeout(500); } },
    more320: { size: SMALL, id: 'squat', until: '1', act: async page => { await page.click('#moreBtn'); await page.waitForTimeout(500); } },
    labels: { size: PHONE, id: 'squat', until: '1', store: { showLabels: '1' }, act: async page => { await page.waitForTimeout(2600); } },
    goal: { size: PHONE, id: 'squat', until: '2', store: { workoutGoals: '{"squat":2}' }, act: async page => { await page.waitForTimeout(300); } },
    rec: { size: PHONE, id: 'squat', until: '1', act: async page => { await page.click('#recModeBtn'); await page.waitForTimeout(700); } },
    recland: { size: LAND, id: 'squat', until: '1', act: async page => { await page.click('#recModeBtn'); await page.waitForTimeout(700); } },
    front: { size: PHONE, id: 'squat', until: '1', frames: () => h.script([stand('squat', 60, { yaw: 1 }), ...reps('squat', 2, { yaw: 1 }), stand('squat', 60, { yaw: 1 })]), act: async page => { await page.waitForTimeout(1900); } },
    pushup: { size: PHONE, id: 'pushup', until: '1', act: async page => { await page.waitForTimeout(1450); } },
    lunge: { size: LAND, id: 'lunge', until: '1', act: async page => { await page.waitForTimeout(1450); } },
    wrong: { size: PHONE, id: 'squat', until: '1', frames: () => h.script([stand('squat', 60), ...h.rep('squat', { hold: 8, rest: 20 }), ...[...h.rep('squat', { hold: 60, rest: 30 })].map((x, i) => (i < 3 ? { ...x, edit: lean(28) } : x)), stand('squat', 40)]), act: async page => { await page.waitForFunction(() => !document.getElementById('formTip').hidden, null, { timeout: 9000 }); await page.waitForTimeout(500); } },
    wrongland: { size: LAND, id: 'squat', until: '1', frames: () => shots.wrong.frames(), act: async page => shots.wrong.act(page) },
    wrongtoast: { size: PHONE, id: 'squat', until: '2', frames: () => shots.wrong.frames(), act: async page => { await page.waitForTimeout(300); } },
    free: { size: PHONE, id: 'free', until: null, act: async page => { await page.waitForTimeout(2500); } },
    data: { size: PHONE, id: 'squat', until: '1', act: async page => { await page.click('#moreBtn'); await page.click('#dataBtn'); await page.waitForTimeout(500); } },
    pushupland: { size: { width: 568, height: 320, mobile: true }, id: 'pushup', until: '1', act: async page => { await page.waitForTimeout(1450); } },
};
await Promise.all(Object.entries(shots).filter(([k]) => !only || only.split(',').includes(k)).map(async ([name, s]) => {
    const frames = s.frames ? s.frames() : h.script([stand(s.id === 'free' ? 'squat' : s.id, 60), ...reps(s.id === 'free' ? 'squat' : s.id, 3), stand(s.id === 'free' ? 'squat' : s.id, 60)]);
    const { context, page } = await h.open(browser, frames, s.size);
    if (s.store) await context.addInitScript(x => { try { for (const [a, b] of Object.entries(x)) localStorage.setItem(a, b); } catch (e) {} }, s.store);
    try {
        await page.goto(site.base + 'index.html?workout=' + s.id); await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
        await page.click('#startBtn'); await page.waitForFunction(() => !document.getElementById('stage').hidden, null, { timeout: 15000 });
        if (s.until) await page.waitForFunction(t => document.getElementById('hudReps').textContent === t, s.until, { timeout: 15000 });
        await s.act(page); await page.screenshot({ path: OUT + '/' + name + '.png' });
    } catch (e) { console.log(name, 'FAILED', e.message.split('\n')[0]); await page.screenshot({ path: OUT + '/' + name + '_fail.png' }).catch(() => {}); }
    if (page.errors && page.errors.length) console.log(name, page.errors); await context.close();
}));
await browser.close(); await site.close(); console.log('done');
