// 智慧課表在真的頁面走一遍（模擬的人＋照真的速度講話）：第幾秒講了什麼、畫面寫什麼、數到幾下
// node page.mjs <專案> <規則 ready|prep> <課表，例如 squat-pushup-plank-lunge> <輸出資料夾或 -> [風格 json] [手機] [方向] [寬] [高]
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { mkdirSync } from 'node:fs';
const [, , W, RULE, IDS, OUT = '-', STYLE = '{}', PHONE = '椅子上', YAW = '0', w = '390', h = '844'] = process.argv; process.chdir(W); process.argv.splice(3, 0); process.argv[3] = RULE;
const F = await import('./plan_flow.mjs'), H = await import(pathToFileURL(join(W, 'tests/browser/harness.mjs')).href), P = await import(pathToFileURL(join(W, 'tests/person.mjs')).href);
const plan = IDS.split('-'), raw = [], o = { phone: PHONE, d: 3, yaw: +YAW, center: true, slow: 1, extra: 0, rest: 0, ...JSON.parse(STYLE) };
const r = F.run(plan, o, RULE, 6000, f => raw.push(f)); console.log('模擬：', r.counts.join('/'), (r.ms / 1000).toFixed(0) + ' 秒');
const squeeze = P.FRAME.w / P.FRAME.h * 480 / 640, r4 = v => Math.round(v * 1e4) / 1e4, FRAMES = raw.map(f => f.map(([x, y, z, v]) => [r4(0.5 + (x - 0.5) * squeeze), r4(y), 0, v]));
const site = await H.serve(), browser = await H.launch(), { page, context } = await H.open(browser, FRAMES, { width: +w, height: +h, mobile: +w < 700 });
// 講話照真的速度：每秒約 4.5 個字
await context.addInitScript(`(() => { const log = window.__voice = []; let cur = null; const syn = { speaking: false, pending: false, paused: false, onvoiceschanged: null, getVoices: () => [{ lang: 'zh-TW', name: '測試', localService: true, default: true }], resume() {}, pause() {}, addEventListener() {}, removeEventListener() {},
  cancel() { if (cur) { clearTimeout(cur.t); const u = cur.u; cur = null; syn.speaking = false; log.push([performance.now(), '（切斷）']); u.onend && u.onend({}); } },
  speak(u) { const text = u.text || ''; if (!text.trim()) { u.onend && setTimeout(() => u.onend({}), 5); return; } const go = () => { syn.speaking = true; const at = performance.now(); u.onstart && u.onstart({}); cur = { u, t: setTimeout(() => { cur = null; syn.speaking = false; log.push([at, text, performance.now()]); u.onend && u.onend({}); u.dispatchEvent && 0; }, Math.max(400, text.length * 220)) }; }; go(); } };
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: syn }); })();`);
await context.addInitScript(`try { localStorage.setItem('workoutGoals', ${JSON.stringify(JSON.stringify(F.GOAL))}); localStorage.setItem('planPicks', ${JSON.stringify(JSON.stringify(plan))}); } catch (e) {}`);
await page.goto(site.base + 'index.html'); await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
if (OUT !== '-') mkdirSync(OUT, { recursive: true });
await page.click('#planStart'); await page.waitForFunction(() => !document.getElementById('stage').hidden);
const t0 = await page.evaluate(() => performance.now()), rows = []; let last = '', n = 0; const T0 = Date.now();
while (Date.now() - T0 < r.ms + 4000) {
    const s = await page.evaluate(() => { const t = id => { const e = document.getElementById(id); return e && !e.hidden && e.offsetParent !== null ? e.textContent.trim().replace(/\s+/g, ' ') : ''; }; const g = document.querySelector('#placeGuide, .place-guide'); return { t: performance.now(), card: t('activityText'), reps: t('hudReps'), hint: t('poseStatus'), form: t('formNote') || t('formHint'), toast: t('repToast') }; });
    const key = [s.card, s.reps, s.hint, s.form].join('|');
    if (key !== last) { last = key; rows.push([(s.t - t0) / 1000, '畫面', [s.reps, s.hint, s.form, s.card].join(' ｜ ')]); if (OUT !== '-' && n < 60) { await page.screenshot({ path: OUT + '/' + String(++n).padStart(2, '0') + '.png' }); } }
    await page.waitForTimeout(90);
}
for (const [a, text, b] of await page.evaluate(() => window.__voice)) rows.push([(a - t0) / 1000, '語音', '「' + text + '」' + (b ? '（到 ' + ((b - t0) / 1000).toFixed(1) + '）' : '')]);
rows.sort((a, b) => a[0] - b[0]); for (const [t, k, s] of rows) console.log(t.toFixed(1).padStart(6), k, s.slice(0, 190));
console.log('錯誤', page.errors);
await context.close(); await browser.close(); await site.close();
