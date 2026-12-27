// 錄製資料重播分析（replay.html）：讀「數據」面板下載的 JSON / CSV，
// 用和鏡頭畫面相同的處理流程（js/skeleton/pipeline.js）重算一次，畫出角度曲線、統計、匯出
// 用途：真人錄影時一邊錄、事後檢查角度與拍攝方向判斷得對不對（驗證實驗）

import { ANGLES } from '../analysis/angles.js';
import { P } from '../skeleton/landmarks.js';
import { VIEW_NAMES } from '../analysis/view.js';
import { drawChart, xToTime } from '../ui/chart.js';
import { makeDemoRecording } from '../data/synth.js';
import { setupLab3d } from '../ui/lab3d.js';
import { downloadText } from '../data/recorder.js';
import { DEPTH_TEXT, levelText } from '../analysis/squat.js';
import { FRONT_WORKOUTS, FRONT_HOLD_TEXT, frontText } from '../analysis/front-count.js';
import { WORKOUTS, isWorkout, formatSeconds } from '../analysis/workouts.js';
import { summarize, describe, lowestText, autoList, AUTO_LIST_MAX } from '../analysis/session.js';
import { repSeries } from '../analysis/rep-series.js';
import { renderRepChart } from '../ui/rep-chart.js';
import { fatigueOf, fatigueSeries } from '../analysis/fatigue.js';
import { renderFatigue } from '../ui/fatigue-view.js';
import { fluencyOf, fluencyLine } from '../analysis/fluency.js';
import { stabilityOf, stabilityLine } from '../analysis/stability.js';
import { savedSides, sidesLine, shortSides, leadName } from '../analysis/sides.js';
import { errorShort, errorRule, unjudgedRules } from '../analysis/form.js';
import { keyOfFile, hasFeet, shortName } from '../ai/models.js';
import { parseRecording, needsFrameSize as metaNeedsFrameSize, analyzeRecording, ANGLE_KEYS, SIGNED_KEYS, VIEW_CODES,
    WORLD_BONES, WORLD_KNEES, BALANCE_FIELDS } from '../data/replay-core.js';
import { balanceLine, BALANCE } from '../analysis/balance.js';
import { drawBalance } from '../ui/draw.js';
import { setupOffline } from '../platform/offline.js';
import { testInfo } from '../data/test-mode.js';
import { judgeReps, aiLine, judgeCell, seenInTraining, repScore, scoreLine, scoreAverage, explainLine, explainRep, judgeText, worstIndex } from '../analysis/ai-judge.js';
import { userFigure, renderCompare } from '../ui/pose-compare.js';
import { coachFacts, topFix } from '../analysis/coach.js';
import { pickDrill } from '../analysis/drills.js';
import { setupDrillRow } from '../ui/drill-card.js';
import { marksOf, shortFatigue, shortFluency, shortStability, shortAi, whenText } from '../analysis/score-card.js';
import { setupScoreCard, setRow } from '../ui/score-card.js';
import { renderRepPick } from '../ui/rep-pick.js';
import { ACTIVITY_NAMES, activitySource } from '../analysis/activity.js';
import { listRecordings, getRecordingFile, itemTitle, itemDetail } from '../data/library.js';

const $ = id => document.getElementById(id);
const fileInput = $('fileInput'), drop = $('drop'), loadStatus = $('loadStatus');
const aspectRow = $('aspectRow'), aspectSelect = $('aspect');
const result = $('result'), summary = $('summary'), synthNote = $('synthNote');
const toggles = $('toggles'), chart = $('chart'), skeleton = $('skeleton'), readout = $('readout');
const playBtn = $('playBtn'), mirrorBtn = $('mirrorBtn'), stats = $('stats'), csvOut = $('csvOut');
const squatCard = $('squatCard'), squatEmpty = $('squatEmpty'), squatSummary = $('squatSummary'), squatTable = $('squatTable'), workoutPick = $('workoutPick'), squatNote = $('squatNote');
const repChart = $('repChart');   // 每一下的圖表（10/27，和首頁的運動總結同一套：js/ui/rep-chart.js）
const LATE_START_S = 0.5;   // 棒式第 1 次離檔案開頭（最後一次離檔案結尾）不到這麼久：錄製開始（停止）時還在撐（見 showSquats）
// 疲勞分析、動作流暢度、動作穩定度（11/1）：和首頁的運動總結同一套
const fatigueBox = $('fatigueBox'), fluencyBox = $('fluencyBox'), stabilityBox = $('stabilityBox');
const aiBox = $('aiBox');   // AI 判斷（11/4）
const scoreBox = $('scoreBox');   // AI 動作評分（11/10）
const explainBox = $('explainBox'), explainMore = $('explainMore'), explainList = $('explainList');   // AI 解釋（11/11）
const poseCompareBox = $('poseCompareBox');   // 你這一下 vs 標準動作（11/12）
const activityRow = $('activityRow'), activityBox = $('activityBox'), activityUse = $('activityUse');   // AI 自動辨識動作（11/8）
const autoSegBox = $('autoSegBox');   // AI 全自動分段（11/8 追加 3）
// 成績（12/23）：和首頁的成績單同一個元件（圓環、三格數字、下次先改哪一件事）
const scoreTop = $('scoreTop'), analysisRows = $('analysisRows');
const scoreCard = setupScoreCard({
    name: $('rsName'), when: $('rsWhen'), ring: $('rsRing'), big: scoreTop.querySelector('.rs-big'), count: $('rsCount'), unit: $('rsUnit'), goal: $('rsGoal'), goalText: $('rsGoalText'),
    legend: $('rsLegend'), tiles: $('rsTiles'), news: $('rsNews'), newsText: $('rsNewsText'), fix: $('rsFix'), fixHead: $('rsFixHead'), fixTitle: $('rsFixTitle'), fixWhy: $('rsFixWhy')
});
const drillRow = setupDrillRow({ row: $('rowDrill'), box: $('drillBox'), jump: $('rsHow') });     // 怎麼練（12/24）
// 圖要量得到寬度才畫得準：收著的那一列打開時再畫一次
$('rowReps').addEventListener('toggle', () => {
    if ($('rowReps').open && analysis && analysis.series) renderRepChart(repChart, analysis.series, { table: false });
});
// 錄製檔是什麼時候錄的、多長（合成示範資料沒有時間）
function recordedText(seconds) {
    const at = data && data.meta && !data.meta.synthetic ? Date.parse(data.meta.startedAt) : NaN;
    return (Number.isFinite(at) ? whenText(at) + '，' : '') + '錄了 ' + (seconds < 60 ? '' : Math.floor(seconds / 60) + ' 分 ') + Math.floor(seconds % 60) + ' 秒';
}

// 疲勞分析、流暢度、穩定度：series 是 repSeries() 的結果（null：收起來）、items 是每一下；寫法和首頁 main.js 的 showSummary 一樣
function showAnalysis(series, workoutId, items) {
    const fatigue = fatigueOf(fatigueSeries(workoutId, items));
    renderFatigue(fatigueBox, fatigue);
    setRow($('rowFatigue'), shortFatigue(fatigue));
    const fluency = fluencyOf(series);
    setRow($('rowFluency'), shortFluency(fluency));
    fluencyBox.hidden = !fluency;
    fluencyBox.textContent = fluencyLine(fluency);
    const stability = stabilityOf(series, workoutId);
    stabilityBox.hidden = !stability;
    stabilityBox.textContent = stabilityLine(stability);
    setRow($('rowStability'), shortStability(stability));
}
// 成績（12/23 打磨 7）：和首頁按「結束」看到的同一張；s 是 null（沒選動作、沒數到）時收起來，message 寫原因
function showScore(id, reps, judged, series, s, message) {
    squatEmpty.hidden = !message;
    squatEmpty.textContent = message;
    scoreTop.hidden = analysisRows.hidden = !s;
    if (!s) {
        $('repPick').hidden = true;
        squatSummary.textContent = '';      // 不留著上一個動作的那一句
        return;
    }
    const unit = WORKOUTS[id].kind === 'hold' ? '次' : '下';
    const facts = coachFacts(s, series, { fatigue: fatigueOf(fatigueSeries(id, reps)) }), fix = topFix(facts, reps);
    drillRow.show(pickDrill(facts, fix));
    scoreCard.show({ s, marks: marksOf(id, reps), score: scoreAverage(id, reps, judged), fix,
        sway: shortStability(stabilityOf(series, id)), when: recordedText(analysis.times[analysis.times.length - 1] || 0) });
    // 點長條看那一下的姿勢：先選分數最差的那一下；換一下時曲線圖跟著跳過去
    renderRepPick($('repPick'), { workout: id, items: reps.map(r => ({ ...r, pose: replayFrame(r) })), scores: reps.map((r, k) => (judged && judged[k] ? repScore(id, r, judged[k].ai) : null)),
        start: Math.max(0, worstIndex(id, reps, judged)), onPick: k => { stopPlaying(); selectTime(reps[k].bottom); } });
    squatSummary.textContent = describe(s).join('。') + '。';
    const sides = savedSides(s);
    $('sidesBox').hidden = !sides;
    $('sidesBox').textContent = sides ? sidesLine(sides) + '。' : '';
    setRow($('rowSides'), shortSides(sides));
    $('rowRepsName').textContent = '每一' + unit + '的圖表';
    setRow($('rowReps'), unit === '下' ? '每下 ' + s.tempo + ' 秒' : s.count + ' 次');
    setRow($('rowNumbers'), Number.isFinite(s.best) && unit === '下' ? lowestText(s) : '');
    setRow($('rowAi'), judged && judged.some(Boolean) ? shortAi(judged, unit) : null);
}
// AI 判斷（11/4，js/analysis/ai-judge.js）：每一下 AI 模型和規則各判成什麼（judgeReps，首頁的運動總結也用同一個）
// 表格上面一句：AI 判成哪幾種各幾下、和規則一樣幾下、不一樣的是第幾下（aiLine，和首頁的運動總結一字不差）；
// 實測模式錄的（知道這組要做的）再寫 AI、規則各猜對幾下；這位受測者的資料訓練時看過，猜對的不算數（先看過考題，見 tools/split.mjs）
// AI 自動辨識動作（11/8，js/analysis/activity.js）：這段錄影 AI 每 0.5 秒猜一次在做什麼，寫各猜了幾秒（秒數無條件捨去）、大部分在做的；
// 不到 1 秒的不寫（捨去之後是「0 秒」，看起來像沒有）；和現在分析的動作不一樣（或錄製時沒有選動作）時，按鈕一按就改用 AI 猜的動作分析
function showActivity(id) {
    const sum = analysis && analysis.activity;
    const list = sum ? sum.list.filter(x => x.seconds >= 1) : [];
    activityRow.hidden = !list.length;
    activityUse.hidden = true;
    if (activityRow.hidden) return;
    const name = label => ACTIVITY_NAMES[label];
    const top = list.some(x => x.label === sum.top) ? sum.top : null;
    activityBox.textContent = 'AI 自動辨識動作（' + activitySource() + '）：'
        + list.map(x => name(x.label) + ' ' + Math.floor(x.seconds) + ' 秒').join('、')
        + (top ? '；大部分在做' + name(top) + (id ? (top === id ? '，和現在分析的動作一樣' : '，和現在分析的「' + WORKOUTS[id].name + '」不一樣') : '') : '；沒有看到在做動作')
        + '。';
    if (top && top !== id) {
        activityUse.hidden = false;
        activityUse.textContent = '用' + name(top) + '分析';
        activityUse.dataset.workout = top;
    }
}
// AI 全自動分段（11/8 追加 3，js/analysis/auto-segments.js）：自由模式錄的影片做了兩個以上的動作時，照首頁 AI 全自動的做法切成幾段，
// 寫每一段的動作、幾下、AI 評分平均（和首頁 AI 全自動結束時的總結、換動作時講的同一個寫法）；只有一段時上面「用深蹲分析」就夠了
// 超過 6 段每種加起來（session.js 的 autoList，11/8 保養）
function showAutoSegments() {
    const all = analysis && Array.isArray(analysis.autoSegments) ? analysis.autoSegments : [];
    const segs = all.filter(x => x && isWorkout(x.workout) && x.workout !== 'free' && Array.isArray(x.items) && x.items.length);
    autoSegBox.hidden = segs.length < 2;
    if (autoSegBox.hidden) return;
    const avgs = segs.map(x => scoreAverage(x.workout, x.items, judgeReps(x.workout, x.items)));
    const list = autoList(segs.map(x => summarize(x.workout, x.items, 0, 0)), i => (avgs[i] === null ? '' : '（AI 評分平均 ' + avgs[i] + ' 分）'));
    autoSegBox.textContent = 'AI 全自動分段（和首頁 AI 全自動同一套做法）' + (segs.length > AUTO_LIST_MAX ? '：分成 ' + segs.length + ' 段，每種加起來：' : '：') + list + '。';
}
activityUse.addEventListener('click', () => {
    const id = activityUse.dataset.workout;
    if (!data || !isWorkout(id) || id === 'free') return;
    workoutPick.value = id;
    analyze();
});

// 這一下最低點（rep.bottom，秒）前後 0.2 秒內最近的那一格平滑後的骨架 → 你這一下 vs 標準動作的圖（js/ui/pose-compare.js）
// （重算的結果在 analysis.data：每一格的時間 t（秒）、平滑後的點 smooth、看不看得到 smoothVis、面向 facing）
function replayFrame(rep) {
    const r = analysis && analysis.data;
    if (!r || !rep || typeof rep.bottom !== 'number' || !r.t || !r.t.length) return null;
    let i = 0;
    for (let k = 1; k < r.t.length; k++) if (Math.abs(r.t[k] - rep.bottom) < Math.abs(r.t[i] - rep.bottom)) i = k;
    if (Math.abs(r.t[i] - rep.bottom) > 0.2 || !r.present[i]) return null;
    const POINTS = 33;
    const points = Array.from({ length: POINTS }, (_, j) => ({
        x: r.smooth[(i * POINTS + j) * 2], y: r.smooth[(i * POINTS + j) * 2 + 1], visibility: r.smoothVis[i * POINTS + j] ? 1 : 0
    }));
    return { landmarks: points, width: analysis.width, height: analysis.height, facing: r.facing[i] };
}
function replayPose(id, rep) {
    const p = replayFrame(rep);
    return p ? userFigure(id, p.landmarks, p.width, p.height, p.facing) : null;
}

function showAi(id, reps, judged) {
    // AI 動作評分（11/10）：平均幾分、最好、最差的是第幾下（和首頁的運動總結那一句一字不差）
    const score = judged && judged.length ? scoreLine(id, reps, judged) : '';
    scoreBox.hidden = !score;
    scoreBox.textContent = score ? score + '。' : '';
    // AI 解釋（11/11）：分數最差的那一下為什麼這樣判（和首頁的運動總結那一句一字不差），下面可以打開看每一下的
    const explain = judged && judged.length ? explainLine(id, reps, judged) : '';
    explainBox.hidden = explainMore.hidden = !explain;
    explainBox.textContent = explain ? explain + '。' : '';
    const each = explain && WORKOUTS[id].kind === 'hold' ? '次' : '下';
    // 只數次數的、身體沒拍清楚的那幾下 AI 沒判（judged[k] 是 null）：寫「只數次數，AI 沒判斷」「看不清楚姿勢，AI 沒判斷」
    explainList.replaceChildren(...(explain ? reps.map((r, k) => {
        const li = document.createElement('li');
        li.textContent = '第 ' + r.n + ' ' + each + ' ' + (judged[k] ? judgeText(judged[k].ai.label) + '：' + (explainRep(id, r, judged[k].ai) || '—') : (r.front ? (WORKOUTS[id].kind === 'hold' ? FRONT_HOLD_TEXT : frontText(r)) : '看不清楚姿勢') + '，AI 沒判斷');
        return li;
    }) : []));
    // 你這一下 vs 標準動作（11/12）：分數最差的那一下最低點那一格的骨架（和首頁的運動總結同一下）
    const k = explain ? worstIndex(id, reps, judged) : -1;
    poseCompareBox.hidden = !(k >= 0 && renderCompare(poseCompareBox, id, replayPose(id, reps[k]), '你（第 ' + reps[k].n + ' ' + each + '）', ''));
    // 只看 AI 判了的（正面數的那幾下沒判）；全部是正面數的就沒有這一段
    const done = judged ? judged.filter(Boolean) : [];
    aiBox.hidden = !done.length;
    if (aiBox.hidden) {
        aiBox.textContent = '';
        return;
    }
    const unit = WORKOUTS[id].kind === 'hold' ? '次' : '下';
    let text = aiLine(id, reps, judged);
    const test = data ? testInfo(data.meta) : null;
    // 「提示有沒有用」「手機怎麼擺」（12/24）沒有「這組要做哪一種」，不能算猜對幾下
    if (test && test.workout === id && !test.exam) {
        const hit = pick => done.filter(j => pick(j) === test.condition).length;
        text += '。這組要做的是「' + test.name + '」：AI 猜對 ' + hit(j => j.ai.label) + '／' + done.length + ' ' + unit
            + '、規則 ' + hit(j => j.rule) + '／' + done.length + ' ' + unit;
        if (seenInTraining(test.subject, data.meta.synthetic === true)) text += '（受測者 ' + test.subject + ' 的資料訓練時看過，AI 猜對的不能算數）';
    }
    aiBox.textContent = text + '。';
}

const worldCard = $('worldCard'), boneTable = $('boneTable'), kneeTable = $('kneeTable'), kneeNote = $('kneeNote');
const tapeThigh = $('tapeThigh'), tapeShank = $('tapeShank');

// 動作分析：用錄製時選的運動模式（檔案的 meta.workout）計算次數和錯誤，和鏡頭畫面同一套；也可以自己選
// 網址 ?workout=pushup 或以前的 ?lab=squat 可以直接指定
const URL_PARAMS = new URLSearchParams(location.search);
let jumped = false;   // 網址帶 #labCard 的，已經捲過去了
let toResult = false;   // 剛選了檔案：算好之後捲到結果，第一眼就是做了幾下、對不對（換動作重算不捲）
const glide = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');
const URL_WORKOUT = isWorkout(URL_PARAMS.get('workout')) ? URL_PARAMS.get('workout') : URL_PARAMS.get('lab') === 'squat' ? 'squat' : '';
const POINTS = 33;

// 曲線顏色：膝綠、髖藍、肘橘；左邊實線、右邊虛線
const COLORS = { KNEE: '#3DC98A', HIP: '#4CC3FF', ELBOW: '#FFB547' };
// 拍攝方向：正面以前是紅色；12/14 起正面也數次數，不是做錯，改成灰色（12/22，紅色只留給做錯）
const VIEW_COLORS = { side: '#3DC98A', oblique: '#FFC857', front: '#8C939A', none: 'rgba(255,255,255,0.18)' };
const shown = new Set(['LEFT_KNEE', 'RIGHT_KNEE', 'LEFT_HIP', 'RIGHT_HIP']);
let showRaw = false;
let show3d = false;    // 曲線圖上加畫 3D 膝蓋角度（處理過的 3D 座標算的）
const KNEE3D_COLOR = '#E8EEF7';

let data = null;       // 讀進來的錄製資料 { name, meta, frames: [{ t, raw }] }
let analysis = null;   // 重算的結果
let cursor = 0;        // 目前選到第幾格
let mirrored = false;
let playing = null;    // 播放中：{ start（真實時間）, from（從第幾秒開始） }
let analysisCount = 0;  // 每次重算加 1，曲線圖用來判斷底圖要不要重畫

// ---------- 讀檔與重算（優先在背景執行緒） ----------

// 背景執行緒的檔案；網址帶上和這個檔案相同的版本號，發布新版時才不會拿到舊的
const WORKER_URL = new URL('../data/replay-worker.js' + new URL(import.meta.url).search, import.meta.url);
let workerPromise = null;
let requestId = 0;      // 每次讀檔、重算加 1；比較舊的結果直接丟掉
let parsedOnMain = null; // 不能用背景執行緒時，在主畫面讀好的資料
let loadedSource = null; // 目前的檔案（File）或文字：背景執行緒中途當掉時，改在主畫面重新讀取用

// 錯誤後面寫這一下最嚴重的數字（例如「上身前傾 58°」，單位見 form.js 的 why），實測時好對照門檻
function peakText(workoutId, errorId, peaks) {
    const rule = errorRule(workoutId, errorId);
    const v = peaks ? peaks[errorId] : undefined;
    return rule && rule.why && typeof v === 'number' && Number.isFinite(v) ? ' ' + Math.round(v) + rule.why.unit : '';
}

// 開一個背景執行緒（module worker）；瀏覽器不支援或開不起來就回傳 null，改在主畫面計算
function getWorker() {
    if (!workerPromise) {
        workerPromise = new Promise(resolve => {
            let w;
            try {
                w = new Worker(WORKER_URL, { type: 'module' });
            } catch (err) {
                resolve(null);
                return;
            }
            const timer = setTimeout(() => { w.terminate(); resolve(null); }, 8000);
            w.onmessage = e => {
                if (e.data.type !== 'ready') return;
                clearTimeout(timer);
                w.onmessage = null;
                resolve(w);
            };
            w.onerror = e => {
                e.preventDefault();
                clearTimeout(timer);
                w.terminate();
                resolve(null);
            };
        });
    }
    return workerPromise;
}

// 送一個工作給背景執行緒，等它回傳；progress：進度回報
// 背景執行緒中途當掉：放棄它（下次改在主畫面算），這次的工作回報失敗，不會一直停在「分析中」
function ask(w, message, transfer, progress) {
    return new Promise((resolve, reject) => {
        const id = message.id;
        const cleanup = () => {
            w.removeEventListener('message', onMessage);
            w.removeEventListener('error', onError);
        };
        const onError = e => {
            e.preventDefault();
            cleanup();
            w.terminate();
            workerPromise = Promise.resolve(null);
            const err = new Error('背景計算出錯');
            err.crashed = true;
            reject(err);
        };
        const onMessage = e => {
            const m = e.data;
            if (m.id !== id) return;
            if (m.type === 'progress') {
                if (progress) progress(m.fraction);
                return;
            }
            cleanup();
            if (m.type === 'error') {
                const err = new Error(m.message);
                err.syntax = m.syntax;
                reject(err);
            } else resolve(m);
        };
        w.addEventListener('message', onMessage);
        w.addEventListener('error', onError);
        w.postMessage(message, transfer || []);
    });
}

// 主畫面計算時，每算一段讓畫面喘口氣（進度條才會動、按鈕才按得動）
const breathe = () => new Promise(resolve => setTimeout(resolve, 0));

// source：使用者選的檔案（File），或示範資料的文字
// 檔案直接交給背景執行緒讀（不先在主畫面讀成文字）：大檔案主畫面才不會卡、記憶體也不會多一份
async function load(name, source) {
    stopPlaying();
    const id = ++requestId;
    setStatus('讀取中…');
    loadedSource = source;
    toResult = true;
    parsedOnMain = null;
    try {
        let meta = null;
        const w = await getWorker();
        if (w) {
            try {
                meta = (await ask(w, { type: 'load', id, source })).meta;
            } catch (err) {
                if (!err.crashed) throw err;
                // 背景執行緒當掉：改在主畫面讀（下面）
            }
        }
        if (!meta) {
            // 讀檔要等一下：等的時候使用者可能又選了別的檔案，確定還是這個檔案才存起來
            const parsed = parseRecording(await readText(source));
            if (id !== requestId) return;
            parsedOnMain = parsed;
            meta = parsed.meta;
        }
        if (id !== requestId) return;
        data = { name, meta };
    } catch (err) {
        if (id !== requestId) return;
        console.error(err);
        // 收起上一個檔案的結果，避免誤以為是這個檔案的
        data = analysis = null;
        result.hidden = true;
        setStatus('讀取失敗：' + (err instanceof SyntaxError || err.syntax ? '檔案內容不完整或格式不正確' : err.message), true);
        return;
    }
    aspectRow.hidden = !needsFrameSize();
    // 預設和錄製時畫面上看到的一樣（前鏡頭是鏡像）
    mirrored = !!data.meta.displayMirrored;
    mirrorBtn.setAttribute('aria-pressed', mirrored);
    analyze();
}

function readText(source) {
    return typeof source === 'string' ? source : source.text();
}

function setStatus(text, error) {
    loadStatus.textContent = text;
    loadStatus.classList.toggle('error', !!error);
}

// 鏡頭畫面大小：JSON 有記錄；CSV（或沒記錄的檔案）用使用者選的
function needsFrameSize() {
    return metaNeedsFrameSize(data.meta);
}
function frameSize() {
    if (!needsFrameSize()) return [data.meta.videoWidth, data.meta.videoHeight];
    return aspectSelect.value.split('x').map(Number);
}

async function analyze() {
    const id = ++requestId;
    const [width, height] = frameSize();
    const progress = f => { if (id === requestId) setStatus('分析中… ' + Math.round(f * 100) + '%'); };
    let r;
    try {
        const w = await getWorker();
        if (w && !parsedOnMain) {
            try {
                r = (await ask(w, { type: 'analyze', id, width, height, workout: chosenWorkout() }, [], progress)).result;
            } catch (err) {
                if (!err.crashed) throw err;
                // 背景執行緒當掉：改在主畫面重新讀取、計算（下面），使用者不用重選檔案
            }
        }
        if (!r) {
            if (!parsedOnMain) {
                const parsed = parseRecording(await readText(loadedSource));
                if (id !== requestId) return;
                parsedOnMain = parsed;
            }
            if (id !== requestId) return;
            r = await analyzeRecording(parsedOnMain, width, height, { workout: chosenWorkout(), onProgress: progress, pause: breathe });
        }
    } catch (err) {
        if (id !== requestId) return;
        console.error(err);
        setStatus('分析失敗：' + err.message, true);
        return;
    }
    if (id !== requestId) return;
    analysis = { id: ++analysisCount, data: r, rows: buildRows(r), width, height, times: Array.from(r.t), reps: r.reps, workout: r.workout || null,
        activity: r.activity || null, autoSegments: r.autoSegments || [] };
    const rows = analysis.rows;
    // 一開始選在第一個有角度的格子（最前面幾格點還沒穩定，角度都是「—」）
    cursor = Math.max(0, rows.findIndex(row => row.present && Object.values(row.angles).some(a => a !== null)));
    result.hidden = false;
    // 首頁「3D 動作實驗室」連到 replay.html?demo#labCard（12/22）：內容出來之後才捲得到；只捲一次，之後選別的檔案不會又跳下去
    if (location.hash === '#labCard' && !jumped) {
        jumped = true;
        toResult = false;
        requestAnimationFrame(() => $('labCard').scrollIntoView());
    }
    if (toResult) requestAnimationFrame(() => squatCard.scrollIntoView({ behavior: glide() }));
    toResult = false;
    setStatus('已讀取「' + data.name + '」，共 ' + rows.length + ' 格');
    showSummary();
    showStats();
    showSquats();
    showWorld();
    lab.load({ world: r.world, n: r.n, times: analysis.times, reps: analysis.reps, rawVis: r.rawVis, workout: analysis.workout, hasWorld: r.hasWorld });
    buildToggles();
    redraw();
}

// 每一格的摘要（時間、角度、拍攝方向）；點的座標留在數字陣列裡，畫骨架時才拿
function buildRows(r) {
    const A = ANGLE_KEYS.length, S = SIGNED_KEYS.length;
    const val = x => (Number.isNaN(x) ? null : x);
    const rows = new Array(r.n);
    for (let i = 0; i < r.n; i++) {
        const present = r.present[i] === 1;
        const angles = {}, signed = {};
        ANGLE_KEYS.forEach((k, j) => { angles[k] = present ? val(r.angles[i * A + j]) : null; });
        SIGNED_KEYS.forEach((k, j) => { signed[k] = present ? val(r.signed[i * S + j]) : null; });
        let rawAngles = null;
        if (r.rawPresent[i]) {
            rawAngles = {};
            ANGLE_KEYS.forEach((k, j) => { rawAngles[k] = val(r.rawAngles[i * A + j]); });
        }
        const K = WORLD_KNEES.length;
        const knee3d = {};
        WORLD_KNEES.forEach(([k], j) => { knee3d[k] = val(r.knee3dStable[i * K + j]); });
        // 重心（js/analysis/balance.js）：算不出來（沒有人、正面拍、這個動作不算）是 null
        const B = BALANCE_FIELDS.length;
        let balance = null;
        if (present && !Number.isNaN(r.balance[i * B + 2])) {
            balance = {};
            BALANCE_FIELDS.forEach((k, j) => { balance[k] = val(r.balance[i * B + j]); });
        }
        rows[i] = {
            t: r.t[i], present, angles, signed, rawAngles, hasRaw: r.rawPresent[i] === 1, knee3d, balance,
            view: present ? { view: VIEW_CODES[r.view[i]], ratio: val(r.ratio[i]), facing: r.facing[i] } : null
        };
    }
    return rows;
}

// ---------- 動作分析（次數、深度、錯誤；js/analysis/tracker.js） ----------

// 要用哪個動作分析：選單選的；選「錄製時選的」就看網址、再看檔案記錄的運動模式（自由模式不分析）
function chosenWorkout() {
    if (workoutPick.value !== 'auto') return workoutPick.value;
    const recorded = data && data.meta && isWorkout(data.meta.workout) && data.meta.workout !== 'free' ? data.meta.workout : '';
    return URL_WORKOUT || recorded || null;
}
// 「錄製時選的」那一項寫出是哪個動作
function fillWorkoutPick() {
    const recorded = data && data.meta && isWorkout(data.meta.workout) && data.meta.workout !== 'free' ? WORKOUTS[data.meta.workout].name : '';
    workoutPick.options[0].textContent = URL_WORKOUT ? '網址指定的（' + WORKOUTS[URL_WORKOUT].name + '）'
        : recorded ? '錄製時選的（' + recorded + '）' : '錄製時沒有選動作';
}
workoutPick.addEventListener('change', () => { if (data) analyze(); });

function showSquats() {
    squatCard.hidden = false;
    fillWorkoutPick();
    const id = analysis.workout;
    const w = id ? WORKOUTS[id] : null;
    const reps = analysis.reps || [];
    const hold = w && w.kind === 'hold';
    showActivity(w ? id : null);
    showAutoSegments();
    if (!w) {
        squatTable.replaceChildren();
        squatNote.textContent = '';
        renderRepChart(repChart, null);
        showAnalysis(null, null);
        showAi(null, [], null);
        showScore(null, [], null, null, null, '這個檔案錄製時沒有選動作（或選了「自由」）：在上面選一個動作，就能算次數、深度和錯誤');
        return;
    }
    const s = summarize(id, reps, 0, 0);
    if (s && analysis.data.misses.length) s.misses = analysis.data.misses.length;      // 太淺、沒有算的（12/27），和首頁的成績單一樣
    // 正面也數的動作（12/14 深蹲、弓箭步，12/22 伏地挺身）：正面拍也數得到次數
    const frontOk = FRONT_WORKOUTS.includes(id);
    const missing = s ? '' : '沒有偵測到完整的' + w.name + '（' + (frontOk ? '側面拍最好，正面拍只數次數' : '要側面拍')
        + '；每一下都要伸直再彎下去' + (id === 'pushup' || id === 'plank' ? '，而且要趴著' : '') + '）';
    // 棒式：錄製開始時已經在撐了（11/1 保養，資料一致性）：第 1 次是從檔案的第一格開始（差不到 0.5 秒，AI 要一兩格才認得出趴好），
    // 按錄製前撐的秒數沒錄到，這一次的秒數、晃動會比運動完首頁的總結少一點；寫出來才知道為什麼和首頁不一樣
    // 停止錄製時還在撐也一樣：最後一次趴著到檔案的最後一格（lying，reps.js；不用 end：起身 3 秒才算結束，檔案結束時 end 一定是最後一格），
    // 停止錄製後撐的秒數沒錄到（11/1 檢查時首頁多算了 0.3 秒）
    const times = analysis.times;
    const lateStart = hold && reps.length > 0 && times.length > 0 && reps[0].start - times[0] < LATE_START_S;
    const last = reps[reps.length - 1];
    const earlyStop = hold && reps.length > 0 && times.length > 0 && Number.isFinite(last.lying) && times[times.length - 1] - last.lying < LATE_START_S;
    squatNote.textContent = (lateStart ? '錄製開始時已經在撐了：第 1 次只算錄到的秒數。' : '')
        + (earlyStop ? '停止錄製時還在撐：最後一次只算到停止錄製。' : '')
        + (lateStart || earlyStop ? '先按錄製、撐完起身再停止錄製，重播和首頁的總結才會一樣。' : '')
        + w.hint + '。' + (frontOk ? '側面、斜側面拍時量角度、判斷姿勢；' + (id === 'squat' ? '正對手機時看屁股的高度數次數、看膝蓋有沒有往內夾，沒有角度' : '正面拍時只數次數（看' + (id === 'pushup' ? '肩膀離手' : '屁股') + '的高度），沒有角度、不判斷錯誤') : '只在側面、斜側面拍時計算')
        + '；斜側面角度誤差約 10°，僅供參考。曲線圖上的虛線是每一下最低（棒式是開始）的時間點。';
    // 每一下的圖表：和首頁的運動總結同一套數字和畫法；下面的表格比較詳細，圖表就不再附表格
    const series = s ? repSeries(id, reps) : null;
    analysis.series = series;
    renderRepChart(repChart, series, { table: false });
    showAnalysis(series, id, reps);
    const judged = judgeReps(id, reps);
    showAi(id, reps, judged);
    showScore(id, reps, judged, series, s, missing);
    // 深蹲（重心算的動作）多一欄「重心（最低時）」，放在錯誤前面；有 AI 模型的動作最後多一欄「AI 判斷（把握）」（11/4），
    // 前面一欄「AI 評分」（11/10，0～100 分，和首頁運動中提示的分數一樣）
    const balanced = BALANCE.workouts.includes(id);
    // 下去、停、上來各幾秒（12/24）：和首頁「每一下的數字」同一個；一下都分不出來就不寫這一欄
    const pace = new Map((series && series.kind === 'reps' ? series.reps : []).filter(r => r.phases).map(r => [r.n, [r.phases.down, r.phases.hold, r.phases.up].join('-')]));
    const paced = !hold && pace.size > 0, sided = reps.some(leadName);
    const head = (hold ? ['第幾次', '時間', '撐了幾秒', '錯誤']
        : ['第幾下', '時間', '最小角度', '判斷', ...(paced ? ['下-停-上（秒）'] : []), ...(sided ? ['前腳', '屁股往下'] : []), '相似度', ...(balanced ? ['重心（最低時）'] : []), '錯誤']).concat(judged ? ['AI 評分', 'AI 判斷（把握）'] : []);
    const thead = document.createElement('thead');
    const htr = document.createElement('tr');
    head.forEach(h => { const th = document.createElement('th'); th.textContent = h; htr.appendChild(th); });
    thead.appendChild(htr);
    const tbody = document.createElement('tbody');
    const depthText = id === 'squat' ? DEPTH_TEXT : { good: '到位', close: '再低一點', shallow: '太淺' };
    reps.forEach((r, k) => {
        const tr = document.createElement('tr');
        const errors = (r.errors || []).map(e => errorShort(e) + peakText(id, e, r.peaks)).join('、') || '—';
        const cells = hold
            ? [r.n, r.start.toFixed(1) + '～' + r.end.toFixed(1) + ' 秒', formatSeconds(r.seconds) + (r.front ? '（' + FRONT_HOLD_TEXT + '）' : ''), errors]
            // 正面數的那一下（12/14）：沒有角度、深度（AI 也沒判）
            // 時間：從開始往下到回到最高（12/24），和「每下約幾秒」同一段；分不出來的寫計次的開始、結束
            : [r.n, (r.phases ? r.phases.from : r.start).toFixed(1) + '～' + (r.phases ? r.phases.to : r.end).toFixed(1) + ' 秒', r.front ? '—' : Math.round(r.min) + '°',
                // 深蹲沒到位的寫大腿還差幾度（判斷深度看的是大腿，不是前面那一欄的膝蓋角度）
                r.front ? frontText(r) : depthText[r.depth] + (id === 'squat' && r.depth !== 'good' ? '（大腿' + levelText(r.level) + '）' : '') + (r.oblique ? '（斜側面）' : ''),
                ...(paced ? [pace.get(r.n) || '—'] : []), ...(sided ? [leadName(r) || '—', Number.isFinite(r.drop) ? r.drop + '%' : '—'] : []), r.similarity === null || r.similarity === undefined ? '—' : r.similarity + '%', ...(balanced ? [lowestBalance(r.bottom)] : []), errors];
        const errorsAt = cells.length - 1;
        // 正面數的那一下 AI 沒判（judged[k] 是 null）
        const jk = judged ? judged[k] : null;
        if (judged) {
            const score = jk ? repScore(id, r, jk.ai) : null;
            cells.push(score === null ? '—' : score + ' 分', jk ? judgeCell(jk.ai) : '—');
        }
        cells.forEach((c, i) => {
            const td = document.createElement(i ? 'td' : 'th');
            td.textContent = c;
            if (!hold && i === 3 && !r.front) td.className = 'depth-' + r.depth;
            if (c !== '—' && i === errorsAt) td.className = 'has-errors';
            // AI 判斷和規則不一樣的那幾下標出來
            if (jk && i === errorsAt + 2 && jk.ai.label !== jk.rule) td.className = 'ai-differ';
            tr.appendChild(td);
        });
        // 點一列（或用鍵盤選到後按 Enter）跳到那一下最低的時間（棒式跳到開始）
        const at = hold ? r.start : r.bottom;
        const jump = () => {
            stopPlaying();
            selectTime(at);
            chart.scrollIntoView({ block: 'center', behavior: glide() });   // 曲線在表格下面，看不到的話按了像沒反應
        };
        tr.addEventListener('click', jump);
        tr.addEventListener('keydown', e => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                jump();
            }
        });
        tr.tabIndex = 0;
        tr.title = '跳到第 ' + r.n + (hold ? ' 次開始' : ' 下最低') + '的時間點';
        tr.className = 'jump-row';
        tbody.appendChild(tr);
    });
    squatTable.replaceChildren(thead, tbody);
}

// 一下最低的時間點的重心：「腳踝前 3.2%」；那一格算不出來時，找前後 0.2 秒內最近的一格
function lowestBalance(t) {
    const { rows } = analysis;
    let best = null;
    for (const row of rows) {
        if (!row.balance || Math.abs(row.t - t) > 0.2) continue;
        if (!best || Math.abs(row.t - t) < Math.abs(best.t - t)) best = row;
    }
    if (!best) return '—';
    const o = best.balance.offset;
    return '腳踝' + (o >= 0 ? '前 ' : '後 ') + Math.abs(o).toFixed(1) + '%';
}

// ---------- 3D 檢查（3D 座標；驗證實驗 D、H） ----------

// 排序好的數字陣列的第 q 分位（0～1）
function quantile(sorted, q) {
    if (!sorted.length) return NaN;
    const pos = (sorted.length - 1) * q, lo = Math.floor(pos), hi = Math.ceil(pos);
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

// 一欄數字陣列（每格 count 個值）第 k 個值，去掉 NaN、排序好
function column(values, count, k, keep = null) {
    const out = [];
    for (let i = k, row = 0; i < values.length; i += count, row++) {
        if (!Number.isNaN(values[i]) && (!keep || keep(row))) out.push(values[i]);
    }
    return out.sort((a, b) => a - b);
}

// 捲尺長度（公分）；沒填或不合理時回傳 null
function tapeLength(input) {
    const v = Number(input.value);
    return input.value.trim() !== '' && v >= 10 && v <= 150 ? v : null;
}

function makeTable(table, head, body, better = []) {
    const thead = document.createElement('thead');
    const htr = document.createElement('tr');
    head.forEach(h => { const th = document.createElement('th'); th.textContent = h; htr.appendChild(th); });
    thead.appendChild(htr);
    const tbody = document.createElement('tbody');
    body.forEach((cells, r) => {
        const tr = document.createElement('tr');
        cells.forEach((c, i) => {
            const td = document.createElement(i ? 'td' : 'th');
            td.textContent = c;
            if (better[r] && better[r].includes(i)) td.className = 'better';
            tr.appendChild(td);
        });
        tbody.appendChild(tr);
    });
    table.replaceChildren(thead, tbody);
}

// 兩個數字比較，絕對值小的那一欄標綠色；差不到 1 成、或差不到 minGap 時不標，避免把雜訊當成差別
function smaller(a, b, ia, ib, minGap = 0) {
    const gap = Math.abs(Math.abs(a) - Math.abs(b));
    if (!Number.isFinite(a) || !Number.isFinite(b) || gap <= minGap || gap <= 0.1 * Math.max(Math.abs(a), Math.abs(b))) return [];
    return Math.abs(a) < Math.abs(b) ? [ia] : [ib];
}

function showWorld() {
    const r = analysis.data;
    worldCard.hidden = !r.hasWorld;
    if (!r.hasWorld) return;
    const n = r.n, B = WORLD_BONES.length;
    const cm = v => (Number.isFinite(v) ? (v * 100).toFixed(1) : '—');
    const tapes = { THIGH: tapeLength(tapeThigh), SHANK: tapeLength(tapeShank) };
    const anyTape = tapes.THIGH !== null || tapes.SHANK !== null;
    // 每一格兩行：長度 ± 變動；有填捲尺時第二行改成「和捲尺差」（準不準比穩不穩重要，綠色也改看這個）
    const head = ['骨頭', '有資料', '原始', '處理過'];
    if (anyTape) head.push('捲尺');
    const better = [];
    const body = WORLD_BONES.map(([key, name], k) => {
        const raw = column(r.boneRaw, B, k), stable = column(r.boneStable, B, k);
        const rawMid = quantile(raw, 0.5), stMid = quantile(stable, 0.5);
        const rawSpread = quantile(raw, 0.9) - quantile(raw, 0.1), stSpread = quantile(stable, 0.9) - quantile(stable, 0.1);
        const tape = anyTape ? tapes[key.split('_')[1]] : null;
        const diff = v => (Number.isFinite(v) ? '差 ' + (v * 100 - tape >= 0 ? '+' : '−') + Math.abs(v * 100 - tape).toFixed(1) : '—');
        const cell = (mid, spread) => cm(mid) + '\n' + (tape === null ? '±' + cm(spread / 2) : diff(mid));
        const cells = [name, Math.round(raw.length / n * 100) + '%', cell(rawMid, rawSpread), cell(stMid, stSpread)];
        if (anyTape) cells.push(tape === null ? '—' : String(tape));
        // 和捲尺的差距要差 0.5 公分以上才算有差別（捲尺本身也量不到更準）
        better.push(tape === null ? smaller(rawSpread, stSpread, 2, 3, 0.002) : smaller(rawMid * 100 - tape, stMid * 100 - tape, 2, 3, 0.5));
        return cells;
    });
    makeTable(boneTable, head, body, better);

    // 3D 膝蓋角度 vs 側面拍的畫面角度：側面拍時畫面角度很準（模擬誤差 ≤ 4°），可以當標準答案
    const A = ANGLE_KEYS.length, K = WORLD_KNEES.length;
    const side = i => r.present[i] === 1 && VIEW_CODES[r.view[i]] === 'side';
    const kBetter = [];
    let sideFrames = 0;
    for (let i = 0; i < n; i++) if (side(i)) sideFrames++;
    const kBody = WORLD_KNEES.map(([key, name], j) => {
        const a = ANGLE_KEYS.indexOf(key);
        const diffs = which => {
            const out = [];
            for (let i = 0; i < n; i++) {
                if (!side(i)) continue;
                const ref = r.angles[i * A + a], v = which[i * K + j];
                if (!Number.isNaN(ref) && !Number.isNaN(v)) out.push(Math.abs(v - ref));
            }
            return out.sort((x, y) => x - y);
        };
        const raw = diffs(r.knee3dRaw), stable = diffs(r.knee3dStable);
        const mean = d => (d.length ? d.reduce((s, v) => s + v, 0) / d.length : NaN);
        const deg = v => (Number.isFinite(v) ? v.toFixed(1) + '°' : '—');
        kBetter.push(smaller(mean(raw), mean(stable), 2, 3, 0.5));
        const cell = d => '平均 ' + deg(mean(d)) + '\n9 成≤' + deg(quantile(d, 0.9));
        return [name, String(raw.length), cell(raw), cell(stable)];
    });
    makeTable(kneeTable, ['3D 膝角', '格數', '原始', '處理過'], kBody, kBetter);
    kneeNote.textContent = sideFrames
        ? '側面拍時畫面上的角度很準，拿來當標準答案，看 3D 座標算的膝蓋角度差多少（越小越好；綠色＝比較好的那一份）。「平均」＝平均差幾度，「9 成≤」＝9 成的格子差距在這個度數以內。曲線圖可以按「3D 膝角」一起看。'
        : '這段錄影沒有判斷為側面拍的格子，沒有標準答案可以對照。正面拍的 3D 膝角準不準，請用兩支手機同時錄（實驗 H），兩個檔案各下載角度 CSV 來比較；曲線圖可以按「3D 膝角」看。';
}

// ---------- 3D 動作實驗室（12/1，js/ui/lab3d.js、js/ui/lab3d-view.js、js/analysis/motion3d.js） ----------
// 立體骨架轉著看；時間和曲線圖同一個：點曲線圖、播放、拉這裡的時間拉桿，兩邊一起動
const lab = setupLab3d({
    none: $('labNone'), body: $('labBody'), canvas: $('lab3d'), views: $('labViews'), track: $('labTrack'),
    play: $('labPlay'), time: $('labTime'), clock: $('labClock'), readout: $('labReadout')
}, {
    onSeek: i => {
        stopPlaying();
        selectTime(analysis.times[i]);
    },
    onPlay: togglePlay
});

// ---------- 摘要 ----------

function showSummary() {
    const { rows, width, height } = analysis;
    const seconds = rows[rows.length - 1].t;
    const detected = rows.filter(r => r.present).length;
    const views = { side: 0, oblique: 0, front: 0 };
    const facing = { 1: 0, '-1': 0 };
    for (const r of rows) {
        if (r.present && r.view.view) views[r.view.view]++;
        if (r.present && r.view.facing) facing[r.view.facing]++;
    }
    const pct = n => (detected ? Math.round(n / detected * 100) : 0) + '%';
    const m = data.meta;
    const items = [
        ['長度', seconds.toFixed(1) + ' 秒 · ' + rows.length + ' 格'],
        ['每秒格數', seconds > 0 ? ((rows.length - 1) / seconds).toFixed(1) + ' 格' : '—'],
        ['偵測到人', Math.round(detected / rows.length * 100) + '% 的格子'],
        ['拍攝方向', '側面 ' + pct(views.side) + ' · 斜側 ' + pct(views.oblique) + ' · 正面 ' + pct(views.front)],
        ['面向（畫面上）', facingText(facing)],
        ['鏡頭畫面', width + '×' + height + (needsFrameSize() ? '（手動選擇）' : '') + (m.cameraFrameRate ? '，鏡頭每秒 ' + m.cameraFrameRate + ' 格' : '')],
        ['模型 · 運算', (m.model || '—') + ' · ' + (m.computeMode || '—')],
        ['錄製時間', m.startedAt && !m.synthetic ? new Date(m.startedAt).toLocaleString('zh-TW') : '—']
    ];
    // 用 YOLO 錄的（11/21）：沒有腳跟、腳尖的點，這個動作有哪些錯誤判斷不了（不能默默當作做對）
    // 錄製檔的模型名字先比對清單（js/ai/models.js 的 keyOfFile），不認得的（舊檔、被改過）當作 MediaPipe
    const modelKey = keyOfFile(m.model);
    const unjudged = modelKey && analysis.workout ? unjudgedRules(analysis.workout, hasFeet(modelKey)) : [];
    if (unjudged.length) items.push(['判斷不了', shortName(modelKey) + ' 沒有腳跟、腳尖的點：' + unjudged.join('、')]);
    // 重心（10/24）：站直時（兩膝都超過 160°，和 balance.js 一樣）重心比腳踝前多少（小腿長 100%）、晃多少，取中位數（偶爾跳一下的格子不影響）
    // 卡片很窄，只寫數字；單位、算法寫在使用說明
    // 前後晃動要站直不動 2.5 秒以上才有（例如合成示範資料每一下中間只站 1 秒，就沒有）
    const standing = rows.filter(r => {
        if (!r.balance) return false;
        const knees = [r.angles.LEFT_KNEE, r.angles.RIGHT_KNEE].filter(a => a !== null);
        return knees.length > 0 && knees.every(a => a > BALANCE.standKnee);
    });
    if (standing.length) {
        const mid = list => quantile(list.sort((a, b) => a - b), 0.5);
        const offset = mid(standing.map(r => r.balance.offset));
        const sways = standing.map(r => r.balance.sway).filter(v => v !== null);
        items.push(['重心（站直時）', '比腳踝' + (offset >= 0 ? '前 ' : '後 ') + Math.abs(offset).toFixed(1) + '%'],
            ['前後晃動（站直時）', sways.length ? mid(sways).toFixed(1) + '%' : '—（沒有站直 3 秒）']);
    }
    // 實測模式錄的（js/data/test-mode.js）：受測者代號、這組要做的
    const test = testInfo(m);
    if (test) items.unshift(['實測', '受測者 ' + test.subject + ' · ' + WORKOUTS[test.workout].name + ' · ' + test.name + ' ' + test.amount + ' ' + test.unit]);
    summary.replaceChildren(...items.map(([k, v]) => {
        const div = document.createElement('div');
        const dt = document.createElement('dt');
        const dd = document.createElement('dd');
        dt.textContent = k;
        // 以「 · 」分段，每一段放在一起不拆開（例如「436 格」不會把「格」擠到下一行）
        v.split(' · ').forEach((part, i) => {
            if (i) dd.append(' · ');
            const span = document.createElement('span');
            span.textContent = part;
            dd.append(span);
        });
        div.append(dt, dd);
        return div;
    }));
    synthNote.hidden = !m.synthetic;
    synthNote.textContent = m.synthetic ? '⚠ ' + (m.description || '合成示範資料，不是真人錄影') : '';
}

// 面向是用鏡頭原始畫面判斷的；鏡像顯示時左右對調，和使用者當時看到的一樣
function facingText(count) {
    const right = count[1], left = count[-1];
    if (!right && !left) return '看不出來（正面拍或看不到）';
    const dir = right >= left ? 1 : -1;
    return '畫面' + ((dir > 0) !== mirrored ? '右' : '左') + '邊' + (mirrored ? '（鏡像）' : '');
}

// ---------- 統計 ----------

function showStats() {
    const { rows } = analysis;
    const head = ['關節', '有角度', '最小', '最大', '平均', '抖動', '原始抖動'];
    const body = ANGLES.map(([key, name]) => {
        const vals = rows.map(r => r.angles[key]);
        const rawVals = rows.map(r => (r.rawAngles ? r.rawAngles[key] : null));
        const ok = vals.filter(v => v !== null);
        const cells = [name, Math.round(ok.length / rows.length * 100) + '%'];
        if (ok.length) {
            // 用迴圈找最小、最大值：Math.min(...陣列) 在超過約 12 萬格（例如別人轉換來的長檔案）時瀏覽器會出錯
            let min = Infinity, max = -Infinity, sum = 0;
            for (const v of ok) {
                if (v < min) min = v;
                if (v > max) max = v;
                sum += v;
            }
            cells.push(Math.round(min) + '°', Math.round(max) + '°', Math.round(sum / ok.length) + '°');
        } else {
            cells.push('—', '—', '—');
        }
        cells.push(jitter(vals), jitter(rawVals));
        return cells;
    });
    const thead = document.createElement('thead');
    const tr = document.createElement('tr');
    head.forEach(h => { const th = document.createElement('th'); th.textContent = h; tr.appendChild(th); });
    thead.appendChild(tr);
    const tbody = document.createElement('tbody');
    body.forEach(cells => {
        const row = document.createElement('tr');
        cells.forEach((c, i) => { const td = document.createElement(i ? 'td' : 'th'); td.textContent = c; row.appendChild(td); });
        tbody.appendChild(row);
    });
    stats.replaceChildren(thead, tbody);
}

// 相鄰兩格（都有角度）平均差幾度
function jitter(values) {
    let sum = 0, n = 0;
    for (let i = 1; i < values.length; i++) {
        if (values[i] !== null && values[i - 1] !== null) {
            sum += Math.abs(values[i] - values[i - 1]);
            n++;
        }
    }
    return n ? (sum / n).toFixed(2) + '°' : '—';
}

// ---------- 曲線圖 ----------

function buildToggles() {
    const buttons = ANGLES.map(([key, name]) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'toggle';
        b.textContent = (key.startsWith('LEFT') ? '━ ' : '┅ ') + name;
        b.style.color = COLORS[key.split('_')[1]];
        b.setAttribute('aria-pressed', shown.has(key));
        b.addEventListener('click', () => {
            if (shown.has(key)) shown.delete(key);
            else shown.add(key);
            b.setAttribute('aria-pressed', shown.has(key));
            redraw();
        });
        return b;
    });
    const raw = document.createElement('button');
    raw.type = 'button';
    raw.className = 'toggle';
    raw.textContent = '原始（未平滑）';
    raw.setAttribute('aria-pressed', showRaw);
    raw.addEventListener('click', () => {
        showRaw = !showRaw;
        raw.setAttribute('aria-pressed', showRaw);
        redraw();
    });
    const extra = [raw];
    if (analysis && analysis.data.hasWorld) {
        const b3 = document.createElement('button');
        b3.type = 'button';
        b3.className = 'toggle';
        b3.textContent = '3D 膝角';
        b3.style.color = KNEE3D_COLOR;
        b3.title = '處理過的 3D 座標算出來的膝蓋角度（白色）';
        b3.setAttribute('aria-pressed', show3d);
        b3.addEventListener('click', () => {
            show3d = !show3d;
            b3.setAttribute('aria-pressed', show3d);
            redraw();
        });
        extra.push(b3);
    }
    toggles.replaceChildren(...buttons, ...extra);
}

// 拍攝方向色條：連續同一類的格子合成一段
function viewBands() {
    const { rows } = analysis;
    const bands = [];
    rows.forEach((r, i) => {
        const v = r.present && r.view.view ? r.view.view : 'none';
        const t1 = i + 1 < rows.length ? rows[i + 1].t : r.t;
        const last = bands[bands.length - 1];
        if (last && last.view === v) last.to = t1;
        else bands.push({ view: v, from: r.t, to: t1, color: VIEW_COLORS[v] });
    });
    return bands;
}

// 拖曳時一秒可能有上百次移動事件，合併成每個畫面更新一次
let redrawPending = false;
function scheduleRedraw() {
    if (redrawPending) return;
    redrawPending = true;
    requestAnimationFrame(() => {
        redrawPending = false;
        redraw();
    });
}

function redraw() {
    if (!analysis) return;
    const { rows, times } = analysis;
    const series = [];
    for (const [key] of ANGLES) {
        if (!shown.has(key)) continue;
        const color = COLORS[key.split('_')[1]];
        const dash = key.startsWith('RIGHT') ? [6, 4] : [];
        if (showRaw) series.push({ values: rows.map(r => (r.rawAngles ? r.rawAngles[key] : null)), color, width: 1, dash, alpha: 0.45 });
        series.push({ values: rows.map(r => r.angles[key]), color, width: 2, dash });
        if (show3d && analysis.data.hasWorld && key in rows[0].knee3d) series.push({ values: rows.map(r => r.knee3d[key]), color: KNEE3D_COLOR, width: 1.5, dash, alpha: 0.8 });
    }
    const markers = (analysis.reps || []).map(r => ({ t: r.bottom ?? r.start, label: String(r.n) }));
    // 底圖代號：檔案、顯示的關節、是否顯示原始資料；只換游標時沿用底圖
    const key = analysis.id + '|' + [...shown].join(',') + '|' + showRaw + '|' + show3d;
    drawChart(chart, { key, times, series, bands: viewBands(), markers, cursor: rows[cursor].t, yMin: 0, yMax: 200, yStep: 30 });
    drawSkeleton();
    showReadout();
    lab.draw(cursor);
}

// ---------- 選擇時間點：骨架與數字 ----------

const BONES = [
    ['LEFT_SHOULDER', 'RIGHT_SHOULDER'], ['LEFT_HIP', 'RIGHT_HIP'],
    ['LEFT_SHOULDER', 'LEFT_HIP'], ['RIGHT_SHOULDER', 'RIGHT_HIP'],
    ['LEFT_SHOULDER', 'LEFT_ELBOW'], ['LEFT_ELBOW', 'LEFT_WRIST'],
    ['RIGHT_SHOULDER', 'RIGHT_ELBOW'], ['RIGHT_ELBOW', 'RIGHT_WRIST'],
    ['LEFT_HIP', 'LEFT_KNEE'], ['LEFT_KNEE', 'LEFT_ANKLE'], ['LEFT_ANKLE', 'LEFT_HEEL'], ['LEFT_HEEL', 'LEFT_FOOT_INDEX'], ['LEFT_ANKLE', 'LEFT_FOOT_INDEX'],
    ['RIGHT_HIP', 'RIGHT_KNEE'], ['RIGHT_KNEE', 'RIGHT_ANKLE'], ['RIGHT_ANKLE', 'RIGHT_HEEL'], ['RIGHT_HEEL', 'RIGHT_FOOT_INDEX'], ['RIGHT_ANKLE', 'RIGHT_FOOT_INDEX'],
    ['NOSE', 'LEFT_EAR'], ['NOSE', 'RIGHT_EAR']
];

function drawSkeleton() {
    const { rows, width, height, data: r } = analysis;
    const dpr = window.devicePixelRatio || 1;
    const w = skeleton.clientWidth, h = Math.round(w * height / width);
    skeleton.style.height = h + 'px';
    skeleton.width = Math.round(w * dpr);
    skeleton.height = Math.round(h * dpr);
    const ctx = skeleton.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const row = rows[cursor];
    const base = cursor * POINTS;
    // 第 j 個點在畫布上的位置（鏡像時左右對調）
    const at = (xy, j) => [(mirrored ? 1 - xy[(base + j) * 2] : xy[(base + j) * 2]) * w, xy[(base + j) * 2 + 1] * h];
    // 原始的點（淡色）：看得出平滑、擋鬼點前後的差別
    if (row.hasRaw) {
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.beginPath();
        for (let j = 0; j < POINTS; j++) {
            if (!r.rawVis[base + j]) continue;
            const [x, y] = at(r.raw, j);
            ctx.moveTo(x + 1.6, y);
            ctx.arc(x, y, 1.6, 0, Math.PI * 2);
        }
        ctx.fill();
    }
    if (!row.present) {
        ctx.fillStyle = '#9DABBE';
        ctx.font = '13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('這一格沒有人', w / 2, h / 2);
        return;
    }
    const seen = j => r.smoothVis[base + j] === 1;
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#EDEBE6';   // 線是粉筆白，和鏡頭畫面一樣（js/ui/draw.js）；關節的顏色和圖表的線一樣
    ctx.beginPath();
    for (const [a, b] of BONES) {
        const ia = P[a], ib = P[b];
        if (!seen(ia) || !seen(ib)) continue;
        ctx.moveTo(...at(r.smooth, ia));
        ctx.lineTo(...at(r.smooth, ib));
    }
    ctx.stroke();
    for (const [key] of ANGLES) {
        const j = P[key];
        if (!seen(j)) continue;
        ctx.fillStyle = COLORS[key.split('_')[1]];
        ctx.beginPath();
        ctx.arc(...at(r.smooth, j), 4, 0, Math.PI * 2);
        ctx.fill();
    }
    // 重心（和鏡頭畫面一樣的記號）
    if (row.balance) drawBalance(ctx, row.balance, 1, (x, y) => [(mirrored ? 1 - x : x) * w, y * h]);
}

function showReadout() {
    const row = analysis.rows[cursor];
    // 重心算的動作（沒選動作、深蹲）多一行重心；讀數的高度固定三行，播到沒有人的格子時版面不會跳
    const balanced = !analysis.workout || BALANCE.workouts.includes(analysis.workout);
    readout.classList.toggle('three', balanced);
    const head = row.t.toFixed(2) + ' 秒（第 ' + cursor + ' 格）';
    if (!row.present) {
        readout.textContent = head + ' · 沒有人';
        return;
    }
    const v = row.view;
    const parts = ANGLES.map(([key, name]) => {
        const a = row.angles[key];
        const s = row.signed[key] === undefined ? null : row.signed[key];
        // 往後反折、後伸時（超過 180°）另外標出來
        return name + ' ' + (a === null ? '—' : Math.round(a) + '°' + (s !== null && s > 180 ? '（反折 ' + Math.round(s) + '°）' : ''));
    });
    if (analysis.data.hasWorld) {
        const k = WORLD_KNEES.map(([key, name]) => name + ' ' + (row.knee3d[key] === null ? '—' : Math.round(row.knee3d[key]) + '°'));
        parts.push('3D（處理過）' + k.join(' '));
    }
    readout.textContent = head + ' · ' + (v.view ? VIEW_NAMES[v.view] + '（比值 ' + v.ratio.toFixed(2) + '）' : '拍攝方向判斷中') + '\n' + parts.join(' · ')
        + (balanced ? '\n' + balanceLine(row.balance) : '');
}

function selectTime(t) {
    const { times } = analysis;
    let lo = 0, hi = times.length - 1;
    while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (times[mid] < t) lo = mid + 1;
        else hi = mid;
    }
    if (lo > 0 && t - times[lo - 1] < times[lo] - t) lo--;
    if (lo === cursor) return;
    cursor = lo;
    scheduleRedraw();
}

// ---------- 播放 ----------

function togglePlay() {
    if (playing) {
        stopPlaying();
        return;
    }
    const { rows } = analysis;
    if (cursor >= rows.length - 1) cursor = 0;
    playing = { start: performance.now(), from: rows[cursor].t };
    playBtn.textContent = '❚❚ 暫停';
    lab.setPlaying(true);
    requestAnimationFrame(step);
}

function step(now) {
    if (!playing || !analysis) return;
    const { times } = analysis;
    const t = playing.from + (now - playing.start) / 1000;
    if (t >= times[times.length - 1]) {
        selectTime(times[times.length - 1]);
        stopPlaying();
        return;
    }
    selectTime(t);
    requestAnimationFrame(step);
}

function stopPlaying() {
    playing = null;
    playBtn.textContent = '▶ 播放';
    lab.setPlaying(false);
}

// ---------- 匯出 ----------

function exportCSV() {
    const { rows } = analysis;
    const keys = ANGLES.map(([key]) => key);
    const signedKeys = keys.filter(k => /_(KNEE|HIP)$/.test(k));
    const header = ['time_ms', 'detected', 'view', 'view_ratio', 'facing']
        .concat(keys.map(k => k.toLowerCase()))
        .concat(signedKeys.map(k => k.toLowerCase() + '_signed'))
        .concat(keys.map(k => k.toLowerCase() + '_raw'))
        .concat(...WORLD_KNEES.map(([k]) => [k.toLowerCase() + '_3d_raw', k.toLowerCase() + '_3d_stable']))
        .concat(...WORLD_BONES.map(([k]) => [k.toLowerCase() + '_cm_raw', k.toLowerCase() + '_cm_stable']));
    const num = v => (v === null || v === undefined ? '' : v.toFixed(1));
    const d = analysis.data, K = WORLD_KNEES.length, B = WORLD_BONES.length;
    const at = (arr, i, count, k, scale = 1) => (Number.isNaN(arr[i * count + k]) ? '' : (arr[i * count + k] * scale).toFixed(1));
    const lines = rows.map((r, i) => {
        const v = r.view;
        return [Math.round(r.t * 1000), r.present ? 1 : 0, v && v.view ? v.view : '', v && v.ratio !== null ? v.ratio.toFixed(3) : '', v ? v.facing : '']
            .concat(keys.map(k => num(r.angles[k])))
            .concat(signedKeys.map(k => num(r.signed[k])))
            .concat(keys.map(k => num(r.rawAngles ? r.rawAngles[k] : null)))
            .concat(...WORLD_KNEES.map((_, k) => [at(d.knee3dRaw, i, K, k), at(d.knee3dStable, i, K, k)]))
            .concat(...WORLD_BONES.map((_, k) => [at(d.boneRaw, i, B, k, 100), at(d.boneStable, i, B, k, 100)]))
            .join(',');
    });
    const base = data.name.replace(/\.(json|csv)$/i, '');
    downloadText(base + '_angles.csv', '﻿' + [header.join(',')].concat(lines).join('\r\n') + '\r\n', 'text/csv');
}

// ---------- 事件 ----------

// 選錯檔案（例如手機拍的影片，常常好幾 GB）：整個讀進來會讓分頁記憶體不夠而當掉
// 網站錄的檔案 20 分鐘的 JSON 約 135 MB，超過 400 MB 一定不是，直接說明
const MAX_FILE_MB = 400;
function readFile(file) {
    if (!file) return;
    if (file.size > MAX_FILE_MB * 1e6) {
        stopPlaying();
        requestId++;   // 還在讀的上一個檔案作廢
        data = analysis = null;
        result.hidden = true;
        setStatus('檔案太大（' + Math.round(file.size / 1e6) + ' MB）：網站錄的檔案 20 分鐘約 135 MB，'
            + '這應該不是「數據」面板下載的 JSON 或 CSV（例如是影片），請重新選擇', true);
        return;
    }
    load(file.name, file);
}

fileInput.addEventListener('change', () => readFile(fileInput.files[0]));

// 這支手機裡的錄製檔（10/20，js/data/library.js）：鏡頭畫面錄的每一段都存在這支手機，不用先下載、不用上傳雲端就能分析
// 列最新的 30 段；這個瀏覽器不能存（或還沒錄過）就不出現
const PHONE_MAX = 30;
listRecordings().then(items => {
    if (!items.length) return;
    $('phoneList').replaceChildren(...items.slice(0, PHONE_MAX).map(item => {
        const li = document.createElement('li');
        const text = document.createElement('span');
        const title = document.createElement('strong');
        title.textContent = itemTitle(item);
        const detail = document.createElement('small');
        detail.textContent = itemDetail(item);
        text.append(title, detail);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = '分析';
        btn.setAttribute('aria-label', '分析 ' + itemTitle(item) + '（' + itemDetail(item) + '）');
        btn.addEventListener('click', async () => {
            try {
                readFile(new File([await getRecordingFile(item.id)], item.name + '.json', { type: 'application/json' }));
            } catch (err) {
                setStatus('讀不到這一段：' + err.message, true);
            }
        });
        li.append(text, btn);
        return li;
    }));
    $('phoneFiles').hidden = false;
}).catch(() => { /* 這個瀏覽器不能存錄製檔：只能選檔案 */ });
drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
drop.addEventListener('dragleave', () => drop.classList.remove('over'));
drop.addEventListener('drop', e => {
    e.preventDefault();
    drop.classList.remove('over');
    readFile(e.dataTransfer.files[0]);
});
// 合成示範是深蹲：寫好動作，按了就看得到結果，不用再選一次（12/23）
const demoFile = yaw => {
    const rec = makeDemoRecording({ yaw });
    rec.meta.workout = 'squat';
    return JSON.stringify(rec);
};
$('demoSide').addEventListener('click', () => load('合成示範_側面深蹲.json', demoFile(8)));
$('demoFront').addEventListener('click', () => load('合成示範_正面深蹲.json', demoFile(85)));
aspectSelect.addEventListener('change', () => { if (data) analyze(); });  // 只重算，不用重新讀檔

// 捲尺長度：改了就重算表格；記在這個瀏覽器裡（同一個人錄好幾段不用重填），讀寫失敗（無痕模式等）就算了
for (const [input, name] of [[tapeThigh, 'tapeThigh'], [tapeShank, 'tapeShank']]) {
    try { input.value = localStorage.getItem(name) || ''; } catch (err) { /* 不能存就不記 */ }
    input.addEventListener('input', () => {
        try { localStorage.setItem(name, input.value); } catch (err) { /* 不能存就不記 */ }
        if (analysis) showWorld();
    });
}

// 點圖或拖曳選時間；左右鍵一次移一格
function pointerTime(e) {
    const rect = chart.getBoundingClientRect();
    selectTime(xToTime(chart, e.clientX - rect.left, analysis.times[analysis.times.length - 1]));
}
chart.addEventListener('pointerdown', e => {
    if (!analysis) return;
    stopPlaying();
    chart.setPointerCapture(e.pointerId);
    pointerTime(e);
});
chart.addEventListener('pointermove', e => {
    if (analysis && chart.hasPointerCapture(e.pointerId)) pointerTime(e);
});
chart.addEventListener('keydown', e => {
    if (!analysis || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
    e.preventDefault();
    stopPlaying();
    const stepSize = e.shiftKey ? 10 : 1;
    cursor = Math.max(0, Math.min(analysis.rows.length - 1, cursor + (e.key === 'ArrowRight' ? stepSize : -stepSize)));
    scheduleRedraw();
});
playBtn.addEventListener('click', togglePlay);
mirrorBtn.addEventListener('click', () => {
    mirrored = !mirrored;
    mirrorBtn.setAttribute('aria-pressed', mirrored);
    showSummary();
    redraw();
});
csvOut.addEventListener('click', exportCSV);
window.addEventListener('resize', scheduleRedraw);

buildToggles();
// 網址加上 ?demo 直接載入側面示範（方便展示）
if (new URLSearchParams(location.search).has('demo')) $('demoSide').click();
setupOffline();
