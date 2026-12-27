// AI 的骨架整個亂掉、好不回來，網站會叫它重新找人（12/27，js/ai/refind.js）：瀏覽器端到端
//   假的 AI 一開始一直播亂掉的骨架（腿看不清楚、每一格亂跳），收到空白的小圖才放掉、開始播真的在做深蹲的人（harness.mjs 的 stuck）
//   真人的影片真的會這樣：臉打了馬賽克的那一份，最久大約 17 秒，少數 7 下（docs/angle-accuracy.md）
import test from 'node:test';
import assert from 'node:assert/strict';
import { launch, serve, open, script, rep, workout, summary, seenFrames } from './harness.mjs';

const stand = { id: 'squat', depth: 0, frames: 45 };
const SQUATS = script([stand, ...[1, 2, 3].flatMap(() => rep('squat')), { ...stand, frames: 60 }]);
// 亂掉的骨架：站著的人縮小、歪到旁邊，每一格亂跳；膝蓋、腳踝看不清楚
const [STAND] = script([{ ...stand, frames: 1 }]);
const GHOST = Array.from({ length: 24 }, (_, n) => STAND.map(([x, y, z, v], i) => [0.2 + x * 0.5 + 0.03 * Math.sin(n * 2.1 + i), y * 0.7 + 0.03 * Math.cos(n * 1.7 + i), z, i >= 25 ? 0.45 : Math.min(v, 0.75)]));

let browser, site;
test.before(async () => {
    site = await serve();
    browser = await launch();
});
test.after(async () => {
    await browser.close();
    await site.close();
});

test('一開始骨架就亂掉：叫 AI 重新找一次，3 下深蹲都數到', async () => {
    const { context, page } = await open(browser, SQUATS, { stuck: GHOST });
    await workout(page, site.base, 'squat', () => /^3\b/.test(document.getElementById('hudReps').textContent.trim()));
    assert.match((await summary(page)).lines.join(' '), /3 下/);
    assert.deepEqual((await seenFrames(page)).filter(m => String(m).startsWith('again')), ['again 1'], '只叫一次');
    assert.deepEqual(page.errors, []);
    await context.close();
});

test('好好的人：一次都不叫 AI 重新找', async () => {
    const { context, page } = await open(browser, SQUATS, { stuck: [] });
    await workout(page, site.base, 'squat', () => /^3\b/.test(document.getElementById('hudReps').textContent.trim()));
    assert.deepEqual(await seenFrames(page), []);
    assert.deepEqual(page.errors, []);
    await context.close();
});
