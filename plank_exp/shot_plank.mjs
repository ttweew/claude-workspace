// 棒式從頭到尾的畫面（面對手機撐 → 趴平 → 側面撐 → 趴平 → 成績單）：node shot_plank.mjs <專案> <輸出前面> <寬> <高> [kneel]
import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [, , W, OUT, w, h, mode] = process.argv; process.chdir(W);
const H = await import(pathToFileURL(join(W, 'tests/browser/harness.mjs')).href), P = await import(pathToFileURL(join(W, 'tests/person.mjs')).href);
const { between, film, flat, FRAME, lyingAt, PHONES, plank, kneelPlank } = P;
const up = mode === 'kneel' ? kneelPlank() : plank();
const facing = lyingAt(3.2, 90), side = lyingAt(3.2, 0);
const still = (sec, pose, at) => [sec, () => ({ pose, ...at })], move = (a, b, at) => [0.6, u => ({ pose: between(a, b, u), ...at })];
const SCRIPT = [still(2, flat(), facing), move(flat(), up, facing), still(6, up, facing), move(up, flat(), facing), still(5.5, flat(), facing),
    still(2, flat(), side), move(flat(), up, side), still(6, up, side), move(up, flat(), side), still(60, flat(), side)];
const squeeze = FRAME.w / FRAME.h * 480 / 640;
const FRAMES = film(SCRIPT, PHONES.椅子上, { workout: 'plank' }).frames.map(f => f.landmarks.map(([x, ...rest]) => [0.5 + (x - 0.5) * squeeze, ...rest]));
const site = await H.serve(), browser = await H.launch(), { page, context } = await H.open(browser, FRAMES, { width: +w, height: +h, mobile: +w < 700 });
await page.goto(site.base + 'index.html?workout=plank'); await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
await page.click('#startBtn'); await page.waitForFunction(() => !document.getElementById('stage').hidden);
let last = '', n = 0; const t0 = Date.now();
while (Date.now() - t0 < 45000 && n < 16) {
    const s = await page.evaluate(() => { const t = id => { const e = document.getElementById(id); return e && !e.hidden && e.offsetParent !== null ? e.textContent.trim().replace(/\s+/g, ' ') : ''; };
        return [t('hudReps').replace(/\d/g, '') && (t('hudReps') === '0:00' ? '沒計時' : '計時'), t('hudDepth'), document.getElementById('hudRepsBox').dataset.tone || '', document.getElementById('hudRepsBox').className, t('poseStatus'), t('repToast')].join(' | '); });
    const key = s.replace(/\d+/g, '#');
    if (key !== last) { last = key; n++; await page.waitForTimeout(400); await page.screenshot({ path: OUT + String(n).padStart(2, '0') + '.png' }); console.log(((Date.now() - t0) / 1000).toFixed(1), n, s); }
    if (await page.evaluate(() => window.__toasts.length) >= 2 && Date.now() - t0 > 22000) break;
    await page.waitForTimeout(120);
}
await page.waitForTimeout(1500); await page.click('#stopBtn'); await page.waitForTimeout(2500); await page.screenshot({ path: OUT + 'sheet.png' });
for (const id of ['rowReps', 'rowCoach']) { await H.openRow(page, id).catch(() => {}); }
await page.waitForTimeout(600); await page.evaluate(() => { const e = document.getElementById('rowReps'); e && e.scrollIntoView({ block: 'start' }); }); await page.waitForTimeout(500);
await page.screenshot({ path: OUT + 'rows.png' });
console.log('said', await page.evaluate(() => window.__said)); console.log('錯誤', page.errors, '寬出去', await page.evaluate(() => document.documentElement.scrollWidth - innerWidth));
await context.close(); await browser.close(); await site.close();
