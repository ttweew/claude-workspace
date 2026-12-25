// 存在手機上的每一個設定都換成奇怪的值，打開首頁、按開始、做 2 下、結束看成績單：不能有程式錯誤、NaN、undefined、[object Object]，頁面要能用
//   node fuzz_storage.mjs <專案> <第幾份> <共幾份>
import { join } from 'node:path';
const [root, part, parts] = [process.argv[2], +process.argv[3], +process.argv[4]];
const { launch, serve, open, script, rep } = await import('file://' + join(root, 'tests/browser/harness.mjs'));
const KEYS = ['adviceSkipped', 'aiAuto', 'aiCoach', 'angleSnapshots', 'autoModel', 'cameraFps', 'checkups', 'cloudAsked', 'cloudSync', 'cloudSynced', 'expertRatings', 'gestureControl', 'lastModel.pose', 'lastModel.yolo', 'panelCollapsed', 'panelSmooth', 'planPicks', 'planRounds', 'planWarm', 'poseModel', 'recBarOpen', 'recordCountdown', 'recordLimit', 'scoreVoice', 'shadowOn', 'shadowTempo', 'showLabels', 'soundLevel', 'testMode', 'testdayTasks', 'tiltAllowed', 'voiceChat', 'voiceMode', 'voiceOn', 'weekGoal', 'workout', 'workoutGoals', 'workoutHistory', 'setTimes', 'sets', 'strict', 'records'];
const now = Date.now();
const EVIL = ['', 'null', 'undefined', '0', '-1', '1e999', 'NaN', 'true', '"x"', '{', '[]', '{}', '[null,1,"a",{},[]]', '{"on":true,"subject":{"a":1},"exam":"__proto__"}', '{"__proto__":{"x":1},"constructor":1}', '"<img src=x onerror=window.__xss=1>"', '[' + JSON.stringify({ workout: 'constructor', date: now, count: 'x', good: {}, best: 'NaN' }) + ']',
    '[' + JSON.stringify({ workout: 'squat', date: 1e20, count: 1e9, clean: -5, errors: { lean: 'x', constructor: 3 }, good: 5, close: 0, shallow: 0, best: null, average: {}, tempo: -1, similarity: 'a', strict: 'x', items: {}, minutes: 'z' }) + ']',
    '{"squat":1e9,"pushup":"x","plank":-3,"lunge":null,"constructor":5}', '[{"date":' + now + ',"parts":{"depth":"x"},"scores":[1,2],"items":"a"}]', 'constructor', 'x'.repeat(200000)];
const frames = script([{ id: 'squat', depth: 0, frames: 45 }, ...rep('squat', { half: 12, hold: 4, rest: 10 }), ...rep('squat', { half: 12, hold: 4, rest: 10 }), { id: 'squat', depth: 0, frames: 60 }]);
const browser = await launch(), site = await serve(root); let bad = 0, n = 0;
const { context, page } = await open(browser, frames, { width: 360, height: 740, mobile: true });
const ODD = /NaN|undefined|\[object|Infinity|null(?![a-z])/;
const only = process.argv[5];    // 只弄壞這幾個（找是誰害的）
for (let r = part; r < EVIL.length; r += parts) {
    page.errors.length = 0; n++;
    const set = Object.fromEntries(KEYS.map((k, i) => [k, EVIL[(i + r) % EVIL.length]]).filter(([k]) => !only || only.split(',').includes(k)));
    await page.goto(site.base + '404.html'); await page.evaluate(set => { localStorage.clear(); for (const [k, v] of Object.entries(set)) localStorage.setItem(k, v); }, set);
    await page.goto(site.base + 'index.html?workout=squat'); await page.waitForTimeout(150);
    const read = () => page.evaluate(() => document.body.innerText + [...document.querySelectorAll('details')].map(d => d.textContent).join(' '));
    let text = await read();
    await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 15000 }).catch(() => page.errors.push('AI 沒有就緒'));
    await page.click('#startBtn', { timeout: 4000 }).catch(e => page.errors.push('按不到開始：' + String(e).slice(0, 80)));
    await page.waitForFunction(() => Number(document.getElementById('hudReps').textContent) >= 2, null, { timeout: 12000 }).catch(() => page.errors.push('沒有數到 2 下'));
    text += await read(); await page.click('#stopBtn', { timeout: 4000 }).catch(e => page.errors.push('按不到結束')); await page.waitForTimeout(400); text += await read();
    for (const p of ['help.html', 'replay.html', 'report.html', 'rate.html', 'compare.html', 'battle.html']) { await page.goto(site.base + p); await page.waitForTimeout(60); text += await read(); }
    const odd = ODD.exec(text), xss = await page.evaluate(() => window.__xss === 1);
    if (page.errors.length || odd || xss) { bad++; console.log('✗ 第', r, '輪 ｜', page.errors.slice(0, 3).join(' / ').slice(0, 300), odd ? '怪字：' + text.slice(Math.max(0, odd.index - 50), odd.index + 40).replace(/\s+/g, ' ') : '', xss ? 'XSS' : ''); }
}
console.log('第 ' + (part + 1) + ' 份：' + n + ' 種，有問題 ' + bad); await context.close(); await browser.close(); await site.close();
