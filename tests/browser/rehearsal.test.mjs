// 錄影日的整條路，從頭走到尾（12/28，瀏覽器端到端）：模擬的人站到鏡頭前 → 主持人選組、倒數、錄、「這組做完」→ 匯出 zip → 解開來算報表
//   為什麼：每一段都有自己的測試，可是最重要的那個數字（第 1 組大腿平均還差幾度，docs/january-plan.md）要整條路都對才會對
//   考法：這個人故意 7 下差一截、3 下很淺（網站不算），他真的蹲多深我們知道，報表寫的要差不到 1 度
// 整個下午的版本（四種考法、好幾個人）在 test-tools 分支的 plan_exp2/rehearse.mjs，12/31 最後檢查時跑
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { launch, serve, open, closeCard, settings } from './harness.mjs';
import { film, hump, squat, FRAME, PHONES } from '../person.mjs';
import { readZip } from '../../js/data/unzip.js';
import { analyzeOne } from '../../js/data/report-core.js';
import { setResult } from '../../js/data/test-report.js';

let browser, site;
test.before(async () => {
    site = await serve();
    browser = await launch();
});
test.after(async () => {
    await browser.close();
    await site.close();
});

const KNEES = [138, 138, 138, 80, 80, 80, 80, 80, 80, 80], LEAD = 10;    // 站幾秒才開始做：開鏡頭、選組、倒數 5 秒
// 大腿比地面平行高幾度：直接從模擬的人的髖部、膝蓋算，不經過鏡頭和網站
function thigh(knee) {
    const b = squat({ knee }), hip = b.LEFT_HIP, k = b.LEFT_KNEE;
    return Math.atan2(hip[1] - k[1], Math.hypot(hip[0] - k[0], hip[2] - k[2])) * 180 / Math.PI;
}

test('模擬的人做一組 10 下：錄、匯出、算報表，第 1 組平均差幾度和他真的差的不到 1 度', async () => {
    const at = { x: 0, z: 2.6, yaw: 0 }, still = sec => [sec, () => ({ pose: squat(), ...at })];
    const rep = knee => [2.4, u => ({ pose: squat({ knee: 174 - (174 - knee) * hump(u) }), ...at })];
    const frames = film([still(LEAD), ...KNEES.flatMap(k => [rep(k), still(0.4)]), still(3)], PHONES.椅子上, { frame: FRAME, seed: 11 }).frames.map(f => f.landmarks);
    const { context, page } = await open(browser, frames, { width: 390, height: 844, mobile: true, tall: true });
    await page.goto(site.base + 'index.html?workout=squat');
    await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
    await settings(page, async () => {
        await page.click('#testToggle');
        await page.selectOption('#testExam', 'trial');
    });
    await page.click('#startBtn');
    await page.click('#testPicks button[data-condition="try1"]', { timeout: 15000 });
    // 錄到第 7 下數完，再等 2 秒（最後站著）
    await page.waitForFunction(() => /網站數到 7 下$/.test(document.getElementById('testClock').textContent), null, { timeout: 90000 });
    await page.waitForTimeout(2000);
    await page.click('#testAction');
    await page.waitForFunction(() => document.getElementById('testState').textContent.startsWith('✓'), null, { timeout: 15000 });
    assert.match(await page.textContent('#testState'), /^✓ 已存好：第 1 組（不提示） 10 下（網站算 7 下/);
    await page.click('#stopBtn');
    await page.waitForFunction(() => document.getElementById('stage').hidden, null, { timeout: 10000 });
    await closeCard(page);
    await page.click('#libraryBox > summary');
    await page.check('#homeLibrary .lib-all');
    const [zip] = await Promise.all([page.waitForEvent('download'), page.click('#homeLibrary .lib-zip')]);
    const { files } = await readZip(new Blob([readFileSync(await zip.path())]));
    assert.equal(files.length, 1);
    const r = await analyzeOne(await files[0].blob.text());
    const row = setResult(r.info, r.items, r.kind, r.startedAt, files[0].name, r.model, r.more);
    assert.equal(row.counted, 7);
    const real = KNEES.reduce((s, k) => s + Math.max(0, thigh(k)), 0) / KNEES.length;
    assert.ok(Math.abs(row.short - real) < 1, '報表寫 ' + row.short + '°，真的是 ' + real.toFixed(1) + '°');
    console.log('報表寫 ' + row.short.toFixed(1) + '°，真的是 ' + real.toFixed(1) + '°');
    assert.deepEqual(page.errors, []);
    await context.close();
});
