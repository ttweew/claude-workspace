// 資料一致性（11/1 保養，瀏覽器端到端）：同一次運動，手機上、雲端、重播三個地方的數字一樣
//   首頁：開鏡頭做 8 下深蹲（假的 AI；後 3 下比較淺、整個人前後晃）、棒式 26 秒（後半髖部上下晃），同時錄製、下載錄製檔；雲端同步打開（假的 Firebase）
//   手機上：總結、「每一下」的圖、疲勞分析、流暢度、穩定度、AI 判斷（11/7）、這台裝置的紀錄、運動紀錄的 CSV、成長曲線今天那一點
//   雲端：上傳的那一筆（js/cloud/sync.js 的白名單）
//   重播：同一個錄製檔拿到重播分析，總結、每一下的圖、疲勞分析、流暢度、穩定度、AI 判斷、每一下的角度和深度
//   即時 AI 判斷（11/7）：運動中每一下提示的 AI 那一行，和重播分析每一下的 AI 判斷一樣
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { launch, serve, open, script, rep, closeCard, tool } from './harness.mjs';
import { P } from '../../js/skeleton/landmarks.js';
import { cloudSession, sessionId } from '../../js/cloud/sync.js';
import { parseRecording, analyzeRecording } from '../../js/data/replay-core.js';
import { aiJudge, judgeText, modelSource } from '../../js/analysis/ai-judge.js';
import { phasesText } from '../../js/analysis/phases.js';

const stand = (id, frames) => ({ id, depth: 0, frames });
// 整個人（腳不動）每秒前後晃一次（和 workout.test.mjs 一樣）
const rock = px => (p, k, n) => (k < 25 ? { ...p, x: p.x + px / 640 * Math.sin(n / 30 * 2 * Math.PI) } : p);
// 淺一點的一下：只蹲到示範動作的 depth 倍
const shallow = (depth, move) => [
    { id: 'squat', depth: i => depth * i / 30, frames: 31, move },
    { id: 'squat', depth, frames: 15, move },
    { id: 'squat', depth: i => depth * (1 - i / 30), frames: 31, move },
    stand('squat', 40)
];
const SQUAT = script([stand('squat', 75), ...[1, 2, 3, 4, 5].flatMap(() => rep('squat', { hold: 15, rest: 40 })),
    ...[0.62, 0.6, 0.58].flatMap(d => shallow(d, rock(10))), stand('squat', 60)]);

let browser, site;
test.before(async () => {
    site = await serve();
    browser = await launch();
});
test.after(async () => {
    await browser.close();
    await site.close();
});

// 成績（12/23 起重播分析也有同一張）：大數字、圖例、三格數字、下次先改哪一件事
const SHEET = () => {
    const text = id => (document.getElementById(id).closest('[hidden]') ? '' : document.getElementById(id).textContent);
    return {
        name: text('rsName'), big: text('rsCount') + text('rsUnit'), legend: text('rsLegend'), fix: text('rsFixTitle') + '｜' + text('rsFixWhy'),
        tiles: [...document.querySelectorAll('#rsTiles div')].map(d => d.textContent), ring: [...document.querySelectorAll('#rsRing .seg')].map(s => s.getAttribute('class'))
    };
};
const rows = (page, sel) => page.evaluate(s => [...document.querySelectorAll(s)].map(tr => [...tr.cells].map(td => td.textContent)), sel);

// 首頁：開鏡頭、馬上錄製（數據面板的「開始錄製」；harness 把錄製前倒數設成 0）、等做完（done）、停錄、下載錄製檔、關鏡頭看總結
// settle：做完後再等多久才停止錄製（棒式要等撐完起身，見下面）
async function homeSession(frames, workoutId, done, settle = 1500) {
    const { context, page } = await open(browser, frames);
    await context.addInitScript(() => {
        try { localStorage.setItem('cloudSync', '1'); localStorage.setItem('cloudAsked', '1'); } catch (e) {}
        window.__fakeCloud = { docs: [] };
    });
    await page.goto(site.base + 'index.html?workout=' + workoutId);
    await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
    await page.click('#startBtn');
    await page.waitForFunction(() => !document.getElementById('stage').hidden, null, { timeout: 10000 });
    await tool(page, '#dataBtn');
    await page.click('#recordBtn');
    await tool(page, '#dataBtn');
    await page.waitForFunction(done, null, { timeout: 120000 });
    await page.waitForTimeout(settle);
    await tool(page, '#dataBtn');
    await page.click('#recordBtn');
    const [json] = await Promise.all([page.waitForEvent('download'), page.click('#jsonBtn')]);
    const recording = readFileSync(await json.path(), 'utf8');
    await tool(page, '#dataBtn');
    await page.click('#stopBtn');
    await page.waitForFunction(() => !document.getElementById('summary').hidden, null, { timeout: 10000 });
    await page.waitForFunction(() => (window.__cloudWrites || []).length > 0, null, { timeout: 10000 });
    const home = await page.evaluate(() => ({
        lines: [...document.querySelectorAll('#summaryLines li')].map(li => li.textContent),
        charts: [...document.querySelectorAll('#repChart svg[role=img]')].map(svg => svg.getAttribute('aria-label')),
        fatigue: document.querySelector('#fatigueBox .fatigue-line') ? document.querySelector('#fatigueBox .fatigue-line').textContent : '',
        fluency: document.getElementById('fluencyBox').textContent,
        stability: document.getElementById('stabilityBox').textContent,
        ai: document.getElementById('aiSummaryBox').hidden ? '' : document.getElementById('aiSummaryBox').textContent,
        score: document.getElementById('scoreSummaryBox').hidden ? '' : document.getElementById('scoreSummaryBox').textContent,
        explain: document.getElementById('explainSummaryBox').hidden ? '' : document.getElementById('explainSummaryBox').textContent,
        compare: document.getElementById('poseCompareBox').hidden ? null : { labels: [...document.querySelectorAll('#poseCompareBox .pose-compare-label')].map(t => t.textContent), figures: document.querySelectorAll('#poseCompareBox .demo-bones').length },
        toasts: window.__toasts,
        record: JSON.parse(localStorage.getItem('workoutHistory')).pop(),
        cloud: window.__cloudWrites
    }));
    home.reps = await rows(page, '#repChart .rep-table tbody tr');
    await page.waitForTimeout(900);     // 大數字從 0 數上來，數完再讀
    home.sheet = await page.evaluate(SHEET);
    return { context, page, home, recording };
}
// 雲端上傳的就是這台裝置那一筆的白名單欄位（多的 savedAt 是雲端的時間）
function cloudOf(home) {
    const up = home.cloud.find(w => w.path.endsWith('/' + sessionId(home.record)));
    assert.ok(up, '雲端有這一筆：' + home.cloud.map(w => w.path));
    const { savedAt, ...data } = up.data;
    assert.deepEqual(data, cloudSession(home.record));
    return data;
}
// 運動紀錄的 CSV 最後一列（欄名 → 字）
async function csvLast(page) {
    await closeCard(page);
    await page.click('#historyBox > summary');
    const [csv] = await Promise.all([page.waitForEvent('download'), page.click('#historyCsv')]);
    const lines = readFileSync(await csv.path(), 'utf8').replace(/^\uFEFF/, '').trim().split('\r\n').map(l => l.split(','));
    return name => lines[lines.length - 1][lines[0].indexOf(name)];
}
// 成長曲線今天那一點（選的數字）
async function growthToday(page, metric) {
    await closeCard(page);
    if (!(await page.evaluate(() => document.getElementById('growthBox').open))) {
        await page.click('#growthBox > summary');
        await page.waitForFunction(() => !document.getElementById('growthChart').hidden && !document.getElementById('growthNote').textContent.startsWith('正在讀'), null, { timeout: 20000 });
    }
    await page.selectOption('#growthMetric', metric);
    return (await rows(page, '#growthChart tbody tr'))[0][1];
}
// 重播分析讀同一個錄製檔
async function replayOf(page, recording, prefix) {
    await page.goto(site.base + 'replay.html');
    await page.setInputFiles('#fileInput', { name: 'consistency.json', mimeType: 'application/json', buffer: Buffer.from(recording) });
    await page.waitForFunction(p => !document.getElementById('squatCard').hidden && document.getElementById('squatSummary').textContent.startsWith(p), prefix, { timeout: 60000 });
    const replay = await page.evaluate(() => ({
        summary: document.getElementById('squatSummary').textContent.split('。').filter(Boolean),
        charts: [...document.querySelectorAll('#repChart svg[role=img]')].map(svg => svg.getAttribute('aria-label')),
        fatigue: document.querySelector('#fatigueBox .fatigue-line') ? document.querySelector('#fatigueBox .fatigue-line').textContent : '',
        fluency: document.getElementById('fluencyBox').textContent,
        stability: document.getElementById('stabilityBox').textContent,
        ai: document.getElementById('aiBox').hidden ? '' : document.getElementById('aiBox').textContent,
        score: document.getElementById('scoreBox').hidden ? '' : document.getElementById('scoreBox').textContent,
        explain: document.getElementById('explainBox').hidden ? '' : document.getElementById('explainBox').textContent,
        compare: document.getElementById('poseCompareBox').hidden ? null : { labels: [...document.querySelectorAll('#poseCompareBox .pose-compare-label')].map(t => t.textContent), figures: document.querySelectorAll('#poseCompareBox .demo-bones').length },
        aiDiffer: [...document.querySelectorAll('#squatTable tbody tr')].map(tr => tr.lastElementChild.classList.contains('ai-differ'))
    }));
    replay.reps = await rows(page, '#squatTable tbody tr');
    replay.sheet = await page.evaluate(SHEET);
    return replay;
}
// 重播和首頁：總結每一行（重播沒有目標、沒有和上一次比）、每一下的圖、疲勞分析、流暢度、穩定度、AI 判斷那一句（11/7）
// workoutId：AI 判斷那一句的括號照動作寫（12/15：深蹲、伏地挺身另外用了公開資料的真人，ai-judge.js 的 modelSource）
function sameAnalysis(home, replay, workoutId) {
    for (const line of replay.summary) assert.ok(home.lines.includes(line), '重播的「' + line + '」首頁也有：' + home.lines.join('｜'));
    assert.deepEqual(replay.charts, home.charts, '每一下的圖');
    assert.deepEqual(replay.sheet, home.sheet, '成績單：圓環、大數字、三格數字、下次先改哪一件事');
    assert.equal(replay.fatigue, home.fatigue, '疲勞分析');
    assert.equal(replay.fluency, home.fluency, '動作流暢度');
    assert.equal(replay.stability, home.stability, '動作穩定度');
    assert.ok(home.ai.startsWith('AI 判斷（' + modelSource(workoutId) + '）：'), home.ai);
    assert.match(home.ai, /）：.+；和規則一樣 \d+ [下次]/);
    assert.equal(replay.ai, home.ai, 'AI 判斷');
    // AI 動作評分（11/10）：平均、最好、最差的一下，兩邊一字不差
    assert.match(home.score, /^AI 評分（每一[下次] 0～100 分：AI 覺得做對的把握.*）：.+分。$/);
    assert.equal(replay.score, home.score, 'AI 評分');
    // AI 解釋（11/11）：最差的那一下為什麼這樣判，兩邊一字不差
    assert.match(home.explain, /^AI 解釋（(最差的)?第 \d+ [下次]，判成.+）：.+。$/);
    assert.equal(replay.explain, home.explain, 'AI 解釋');
    // 你這一下 vs 標準動作（11/12）：同一下（分數最差的）最低點的骨架和標準動作並排；棒式不畫
    if (/棒式/.test(home.lines[0])) assert.equal(home.compare, null);
    else {
        const n = home.explain.match(/第 (\d+) 下/)[1];
        assert.deepEqual(home.compare, { labels: ['你（第 ' + n + ' 下）', '標準動作'], figures: 2 });
    }
    assert.deepEqual(replay.compare, home.compare, '你這一下 vs 標準動作');
}

test('深蹲 8 下：手機上（總結、圖、CSV、成長曲線）、雲端、重播的數字一樣', async () => {
    const { context, page, home, recording } = await homeSession(SQUAT, 'squat', () => document.getElementById('hudReps').textContent === '8');
    const s = home.record;
    assert.equal(s.count, 8);
    assert.match(home.fatigue, /變淺/, '這組要有疲勞分析可以比：' + home.fatigue);
    assert.match(home.stability, /^動作穩定度：/);
    const cloud = cloudOf(home);
    for (const k of ['count', 'clean', 'good', 'close', 'shallow', 'best', 'average', 'tempo', 'similarity']) assert.equal(cloud[k], s[k], '雲端的 ' + k);
    assert.deepEqual(cloud.errors, s.errors);
    // 總結那幾行的數字就是紀錄的數字
    assert.equal(home.lines[0], '深蹲 8 下：到位 ' + s.good + '、再低一點 ' + s.close + '、太淺 ' + s.shallow);
    // 下去、停、上來（12/24）加起來就是每下幾秒
    assert.equal(Math.round((s.phases.down + s.phases.hold + s.phases.up) * 10) / 10, s.tempo);
    assert.equal(home.lines[1], '膝蓋最低 ' + s.best + '°、平均 ' + s.average + '°，每下約 ' + s.tempo + ' 秒（' + phasesText(s.phases) + '）；和示範動作相似 ' + s.similarity + '%');
    const col = await csvLast(page);
    assert.deepEqual(['次數', '沒有錯誤的', '到位', '再低一點', '太淺', '最低角度', '平均角度', '每下秒數', '相似度'].map(col),
        [s.count, s.clean, s.good, s.close, s.shallow, s.best, s.average, s.tempo, s.similarity].map(String));
    // 成長曲線今天那一點：一次最多幾下＝次數；到位比例＝總結的算法（四捨五入的 %）
    assert.equal(await growthToday(page, 'count'), s.count + ' 下');
    assert.equal(await growthToday(page, 'good'), Math.round(s.good / s.count * 100) + '%');
    assert.equal(await growthToday(page, 'similarity'), s.similarity + '%');
    const replay = await replayOf(page, recording, '深蹲');
    sameAnalysis(home, replay, 'squat');
    // 每一下：第幾下、最低角度、深度（重播的表格寫「蹲到位」「再低一點（大腿差 12°）」，首頁寫「到位」「再低一點（差 12°）」，差幾度要一樣）
    const depthWord = t => t.replace(/^蹲到位/, '到位').replace('（大腿', '（').replace(/（斜側面）$/, '');
    assert.deepEqual(replay.reps.map(r => [r[0], r[2], depthWord(r[3])]), home.reps.map(r => [r[0], r[1], r[2]]));
    // AI 判斷（11/4 保養）：首頁錄的檔案，重播分析每一下最後一欄和 node 用同一套程式算的一樣
    const parsed = parseRecording(recording);
    const node = await analyzeRecording(parsed, parsed.meta.videoWidth, parsed.meta.videoHeight, { workout: 'squat' });
    assert.deepEqual(replay.reps.map(r => r[r.length - 1]), node.reps.map(it => { const j = aiJudge('squat', it); return judgeText(j.label) + '（' + Math.round(j.confidence * 100) + '%）'; }));
    // 即時 AI 判斷（11/7）：運動中每一下提示的 AI 那一行（「AI：做對（97%） · 94 分」），和重播分析每一下的 AI 判斷、AI 評分（11/10）一樣；
    // 和規則不一樣的兩邊都標藍色
    assert.deepEqual(home.toasts.map(t => [t.ai, t.differ]), replay.reps.map((r, i) => ['AI：' + r[r.length - 1] + ' · ' + r[r.length - 2], replay.aiDiffer[i]]));
    assert.deepEqual(page.errors, []);
    await context.close();
});

// 棒式：先站 2 秒（開始錄製後才趴下），前 13 秒撐得穩，後 13 秒髖部上下晃（和 workout.test.mjs 一樣）
// 11/1 第一次寫成一開始就趴著：首頁從第一格就開始計時，錄製晚幾格才開始，重播少了開頭幾格，
// 每 2 秒一段的切法差幾格，後段髖部的位置首頁算出往上翹 0.1°、重播是一直線。重播只看得到錄下來的，要先錄再開始（使用說明有寫）
// 結束也一樣：最後起身站 2 秒，撐完起身才停止錄製（11/1 第二次：還在撐就停止錄製，首頁多算了停止錄製後的 0.3 秒，後段差 0.1°）
const hips = [P.LEFT_HIP, P.RIGHT_HIP];
const PLANK = script([{ id: 'squat', depth: 0, frames: 60 }, { id: 'plank', depth: 0, frames: 390 },
    { id: 'plank', depth: 0, frames: 390, move: (p, k, n) => (hips.includes(k) ? { ...p, y: p.y + 0.01 * Math.sin(n / 30 * 2 * Math.PI * 0.7) } : p) },
    { id: 'squat', depth: 0, frames: 60 }]);

test('棒式：手機上（總結、圖、CSV、成長曲線）、雲端、重播的秒數一樣（都無條件捨去）', async () => {
    // 計時到 0:24 以後還有 2 秒左右才撐完，再站 2 秒：等 4.5 秒再停止錄製
    const { context, page, home, recording } = await homeSession(PLANK, 'plank', () => document.getElementById('hudReps').textContent === '0:24', 4500);
    const s = home.record;
    const cloud = cloudOf(home);
    for (const k of ['count', 'clean', 'best', 'total']) assert.equal(cloud[k], s[k], '雲端的 ' + k);
    assert.deepEqual(cloud.seconds, s.seconds);
    assert.match(home.stability, /^動作穩定度：髖部上下晃動/);
    const col = await csvLast(page);
    assert.deepEqual(['次數', '最久（秒）', '總共（秒）'].map(col), [s.count, s.best, s.total].map(String));
    assert.equal(await growthToday(page, 'best'), s.best + ' 秒');
    assert.equal(await growthToday(page, 'total'), s.total + ' 秒');
    const replay = await replayOf(page, recording, '棒式');
    sameAnalysis(home, replay, 'plank');
    assert.ok(!/還在撐/.test(await page.textContent('#squatNote')), '撐完起身才停止：沒有說明');
    // 同一個檔案去掉開頭（像是撐到一半才按錄製）：重播的第 1 次少了沒錄到的秒數，說明裡寫出來
    const rec = JSON.parse(recording);
    const frames = rec.frames;
    const from = frames[0].t + 4000;   // 站 2 秒＋趴好 2 秒
    rec.frames = frames.filter(f => f.t >= from);
    const late = await replayOf(page, JSON.stringify(rec), '棒式');
    assert.match(await page.textContent('#squatNote'), /^錄製開始時已經在撐了：第 1 次只算錄到的秒數。先按錄製、撐完起身再停止錄製/);
    const first = Number(late.reps[0][2].split(':')[1]);
    assert.ok(first < s.seconds[0] && first >= s.seconds[0] - 3, '第 1 次少了沒錄到的 2 秒左右：' + late.reps[0] + ' / ' + s.seconds[0]);
    // 去掉結尾 5 秒（還在撐就停止錄製）：最後一次只算到停止錄製
    rec.frames = frames.filter(f => f.t <= frames[frames.length - 1].t - 5000);
    await replayOf(page, JSON.stringify(rec), '棒式');
    assert.match(await page.textContent('#squatNote'), /^停止錄製時還在撐：最後一次只算到停止錄製。/);
    assert.deepEqual(page.errors, []);
    await context.close();
});
