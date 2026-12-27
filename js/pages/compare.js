// 模型對照頁（compare.html，11/21，讓使用者自己選模型的第 4 步）：同一段影片的同一批畫面，兩個 AI 模型各算一次，並排比
// 做法：影片一格一格跳（每秒 30 或 15 格），每一格兩個模型各找一次骨架（js/ai/pose-source.js，和首頁同一個接口）；
// 存成兩份和首頁一樣格式的錄製檔，用重播分析同一套算法（js/data/replay-core.js）算次數、角度、錯誤，
// 再並排比（js/analysis/model-compare.js）。影片只在這個瀏覽器裡處理，不上傳
// 兩個模型一起跑的負擔 11/21 量過（MediaPipe、YOLO 各在自己的背景執行緒，不會互相拖慢）

import { setupOffline } from '../platform/offline.js';
import { looksLikeVideo } from '../platform/video-source.js';
import { plainError } from '../platform/plain-error.js';
import { openSource } from '../ai/pose-source.js';
import { Refind } from '../ai/refind.js';
import { MODEL_KEYS, profileOf, shortName, hasFeet, seesOcclusion } from '../ai/models.js';
import { analyzeRecording, ANGLE_KEYS } from '../data/replay-core.js';
import { compareResults, jointsFor, errorCounts, repsInRows } from '../analysis/model-compare.js';
import { scores, percentText } from '../data/metrics.js';
import { conditionsFor, subjectCode } from '../data/test-mode.js';
import { labelReps } from '../data/labels.js';
import { ANGLES } from '../analysis/angles.js';
import { WORKOUTS, isWorkout, formatSeconds } from '../analysis/workouts.js';
import { errorShort, unjudgedRules, errorRule, canSee } from '../analysis/form.js';
import { PoseRecorder, buildFile, downloadBlob, downloadText, recordedPoints } from '../data/recorder.js';
import { drawChart } from '../ui/chart.js';
import { CONNECTIONS } from '../ui/draw.js';
import { isVisible } from '../skeleton/landmarks.js';

setupOffline();

const $ = id => document.getElementById(id);
const video = $('video');
const status = $('loadStatus');
const runStatus = $('runStatus');
const progress = $('runProgress');
// 兩個模型的顏色：A 藍、B 橘（畫面上一定另外寫字，不是只靠顏色分）
const COLORS = { A: '#4cc3ff', B: '#ffb02e' };
const ANGLE_NAMES = Object.fromEntries(ANGLES.map(([key, name]) => [key, name]));
const SEEK_TIMEOUT_MS = 5000;   // 跳到某一格超過 5 秒沒好：影片壞了或瀏覽器不支援這種格式
// 跳到每一格的時間多 1 毫秒（12/9）：影片裡每一格的時間存成整數（webm 是毫秒；手機錄的 mp4 有 B 幀時換算也會差一點），
//   剛好跳到「第 i 格 ÷ 每秒格數」時常常比那一格的時間早一點點，瀏覽器就給前一格。
//   量過：每一格寫了自己是第幾格的測試影片（tests/browser/fixtures/frames.webm，每秒 30 格）60 格錯 20 格；
//   Mendeley 的手機影片（每秒 15 格，和 ffmpeg 解出來的畫面比）116 格錯 38 格。多 1 毫秒都對；每秒 1000 格以下的影片不會跳到下一格
const SEEK_NUDGE_S = 0.001;
// 「跳好了」（seeked）有時比新的那一格畫出來早，讀到的還是舊的那一格（12/9：測試影片 10 次有 4 次錯 1～2 格）：
//   再等瀏覽器真的畫出新的一格（requestVideoFrameCallback，10 次都對）。跳到同一格時瀏覽器不會再畫一次，最多等這麼久就繼續
//   （畫面本來就是那一格；只在選的每秒格數比影片多時才會碰到，例如每秒 15 格的影片選 30 格）
const FRAME_WAIT_MS = 100;

let file = null, fileUrl = null;
let running = false, cancelled = false;
let result = null;   // 算完的結果：{ keys, rate, times, frames, analyses, cmp, info, workout, width, height }

function setStatus(el, text, error = false) {
    el.textContent = text;
    el.classList.toggle('error', error);
}

// ---------- 選項 ----------
function fillOptions() {
    $('workoutPick').replaceChildren(...['squat', 'pushup', 'plank', 'lunge', 'free'].map(id => new Option(WORKOUTS[id].name, id)));
    for (const [id, key] of [['modelA', 'lite'], ['modelB', 'yolo-n']]) {
        $(id).replaceChildren(...MODEL_KEYS.map(k => new Option(profileOf(k).label, k)));
        $(id).value = key;
    }
}
fillOptions();

// ---------- 選影片 ----------
$('videoInput').addEventListener('change', () => {
    const f = $('videoInput').files[0];
    if (f) openVideo(f);
});

async function openVideo(f) {
    if (running) return;
    $('runBtn').disabled = true;
    $('resultCard').hidden = true;
    result = null;
    if (!looksLikeVideo(f)) {
        setStatus(status, '這不是影片檔，請選 MP4、MOV 或 WebM', true);
        return;
    }
    if (fileUrl) URL.revokeObjectURL(fileUrl);
    file = f;
    fileUrl = URL.createObjectURL(f);
    setStatus(status, '讀取影片中…');
    try {
        await new Promise((resolve, reject) => {
            video.onloadedmetadata = resolve;
            video.onerror = () => reject(new Error('cannot decode'));
            video.src = fileUrl;
        });
    } catch (err) {
        setStatus(status, '這段影片這個瀏覽器打不開（格式不支援或檔案壞了），請轉成 MP4（H.264）再試', true);
        return;
    }
    // 不知道多長（例如網頁錄的 WebM）就沒辦法一格一格跳
    if (!Number.isFinite(video.duration) || video.duration <= 0 || !video.videoWidth) {
        setStatus(status, '這段影片不知道有多長，沒辦法一格一格分析；請轉成 MP4 再試', true);
        return;
    }
    setStatus(status, '影片 ' + video.duration.toFixed(1) + ' 秒（' + video.videoWidth + '×' + video.videoHeight + '）；選好動作和兩個模型後按「開始對照」');
    $('runBtn').disabled = false;
}

// 跳到第 t 秒，等那一格的畫面準備好（跳好了、而且新的一格畫出來了，見 FRAME_WAIT_MS）
// 用 addEventListener（不用 onseeked）：拖滑桿時前一次還沒跳好又跳下一次，每一次都等得到，不會互相蓋掉
// 不支援 requestVideoFrameCallback 的瀏覽器（iOS 15.4 以前）只等「跳好了」，和以前一樣
function seek(t) {
    return new Promise((resolve, reject) => {
        let seeked = false, shown = typeof video.requestVideoFrameCallback !== 'function';
        let wait = null;
        const finish = () => {
            if (!seeked || !shown) return;
            clearTimeout(timer);
            clearTimeout(wait);
            resolve();
        };
        const onSeeked = () => {
            seeked = true;
            if (!shown) wait = setTimeout(() => {
                shown = true;
                finish();
            }, FRAME_WAIT_MS);
            finish();
        };
        const timer = setTimeout(() => {
            clearTimeout(wait);
            video.removeEventListener('seeked', onSeeked);
            reject(new Error('影片跳到 ' + t.toFixed(2) + ' 秒超過 ' + SEEK_TIMEOUT_MS / 1000 + ' 秒'));
        }, SEEK_TIMEOUT_MS);
        if (!shown) video.requestVideoFrameCallback(() => {
            shown = true;
            finish();
        });
        video.addEventListener('seeked', onSeeked, { once: true });
        video.currentTime = t;
    });
}

// ---------- 跑兩個模型 ----------
$('runBtn').addEventListener('click', () => run().catch(err => {
    console.error(err);
    setStatus(runStatus, '對照中斷：' + plainError(err), true);
    finishRun();
}));
$('cancelBtn').addEventListener('click', () => {
    cancelled = true;
    setStatus(runStatus, '停止中…');
});

function showProgress(fraction) {
    const pct = Math.round(fraction * 100);
    progress.firstElementChild.style.width = pct + '%';
    progress.setAttribute('aria-valuenow', String(pct));
}

function finishRun() {
    running = false;
    $('runBtn').disabled = !file;
    $('cancelBtn').hidden = true;
    progress.hidden = true;
    for (const id of ['videoInput', 'workoutPick', 'modelA', 'modelB', 'ratePick']) $(id).disabled = false;
}

// 載入一個模型（和首頁同一個接口）；下載進度寫在狀態列
async function load(label, key) {
    return openSource(key, p => {
        if (p.stage === 'download') setStatus(runStatus, '下載 ' + label + '（' + shortName(key) + '）… ' + Math.round(p.fraction * 100) + '%');
        else setStatus(runStatus, label + '（' + shortName(key) + '）準備中…');
    });
}

// 一格交給一個模型：回傳 { raw, world, ms }；這一格出錯（偶爾）當作沒找到人，不中斷整段。again：叫 AI 重新找人
async function detectOne(detector, ts, again) {
    const t0 = performance.now();
    try {
        const r = await detector.detect(video, ts, { again });
        return { raw: r && r.landmarks ? r.landmarks : null, world: r && r.world ? r.world : null, ms: performance.now() - t0 };
    } catch (err) {
        console.warn('這一格偵測出錯（當作沒找到人）：', err);
        return { raw: null, world: null, ms: performance.now() - t0 };
    }
}

async function run() {
    if (running || !file) return;
    const keys = { A: $('modelA').value, B: $('modelB').value };
    const workout = $('workoutPick').value;
    const rate = Number($('ratePick').value) === 15 ? 15 : 30;
    if (!MODEL_KEYS.includes(keys.A) || !MODEL_KEYS.includes(keys.B) || !isWorkout(workout)) return;
    running = true;
    cancelled = false;
    result = null;
    $('resultCard').hidden = true;
    $('runBtn').disabled = true;
    $('cancelBtn').hidden = false;
    for (const id of ['videoInput', 'workoutPick', 'modelA', 'modelB', 'ratePick']) $(id).disabled = true;
    progress.hidden = false;
    showProgress(0);
    const detectors = {};
    try {
        detectors.A = await load('模型 A', keys.A);
        if (cancelled) throw new Error('已停止');
        detectors.B = await load('模型 B', keys.B);
        if (cancelled) throw new Error('已停止');
        const W = video.videoWidth, H = video.videoHeight;
        const duration = video.duration;
        const n = Math.max(1, Math.floor(duration * rate));
        const frames = { A: [], B: [] }, ms = { A: [], B: [] };
        const times = [];
        const started = performance.now();
        // 骨架亂掉、好不回來時叫 AI 重新找人（js/ai/refind.js，和首頁一樣）
        const refind = { A: new Refind(), B: new Refind() }, again = { A: false, B: false };
        // 給 AI 的時間：MediaPipe 規定一直往前，而且要比暖機時用的時間（載入時的「現在」）晚，所以從現在開始、照影片裡的間隔往後加
        // （照片量角器 10/22 踩過：從 100 開始，在主畫面跑 AI 時比暖機早，AI 直接出錯）；錄製檔記的是影片裡的時間
        const base = Math.ceil(performance.now()) + 1000;
        for (let i = 0; i < n && !cancelled; i++) {
            const t = Math.min(i / rate + SEEK_NUDGE_S, Math.max(0, duration - 0.001));
            await seek(t);
            const at = Math.round(i * 1000 / rate);
            for (const side of ['A', 'B']) {
                const r = await detectOne(detectors[side], base + at, again[side]);
                // 點先取到錄製檔的小數位數：下載的錄製檔拿去重播，數字和這一頁一樣（js/data/recorder.js）
                const raw = recordedPoints(r.raw);
                frames[side].push({ t: at, raw, world: r.world });
                again[side] = seesOcclusion(keys[side]) && refind[side].take(raw, at, workout);
                ms[side].push(r.ms);
            }
            times.push(t);
            if (i % 5 === 4 || i === n - 1) {
                showProgress((i + 1) / n);
                const left = (performance.now() - started) / (i + 1) * (n - i - 1) / 1000;
                setStatus(runStatus, '分析中：第 ' + (i + 1) + '／' + n + ' 格' + (i > 10 ? '，大約還要 ' + Math.ceil(left) + ' 秒' : ''));
            }
        }
        if (!times.length) throw new Error('已停止');
        const info = {};
        for (const side of ['A', 'B']) {
            const sorted = [...ms[side]].sort((x, y) => x - y);
            info[side] = { computeMode: detectors[side].computeMode, ms: Math.round(sorted[sorted.length >> 1]) };
        }
        setStatus(runStatus, '算次數、角度中…');
        const analyses = {};
        for (const side of ['A', 'B']) {
            // meta.model：用 YOLO 時照頭朝哪邊挑靠近鏡頭的那一側（11/22，和重播分析同一套，replay-core.js 看這個）
            analyses[side] = await analyzeRecording({ meta: { workout, model: profileOf(keys[side]).file }, frames: frames[side].map(f => ({ t: f.t, raw: f.raw, world: f.world })) }, W, H, { workout });
        }
        result = { keys, rate, times, frames, analyses, info, workout, width: W, height: H, cut: cancelled,
            cmp: compareResults(analyses.A, analyses.B, workout) };
        showResult();
        setStatus(runStatus, (cancelled ? '已停止：只比了前 ' + times.length + ' 格（' + formatSeconds(times[times.length - 1]) + '）' : '完成：比了 ' + times.length + ' 格')
            + '。結果在下面');
    } finally {
        for (const d of Object.values(detectors)) d.close();
        finishRun();
    }
    // 跑完才畫第一格：跑的時候不能跳影片（會打亂正在分析的那一格，showFrame 會直接跳過）
    showFrame(0);
}

// ---------- 結果 ----------
// text：字，或做好的一小塊畫面（例如 repLabel 的兩行）
function cell(tag, text) {
    const el = document.createElement(tag);
    if (text instanceof Node) el.append(text);
    else el.textContent = text;
    return el;
}
function table(el, head, rows) {
    const thead = document.createElement('thead');
    const tr = document.createElement('tr');
    tr.append(...head.map(h => cell('th', h)));
    thead.append(tr);
    const tbody = document.createElement('tbody');
    tbody.append(...rows.map(r => {
        const row = document.createElement('tr');
        row.append(...r.map((v, i) => cell(i ? 'td' : 'th', v)));
        return row;
    }));
    el.replaceChildren(thead, tbody);
}
const deg = v => (v === null || v === undefined ? '—' : v + '°');
const signedDeg = v => (v === null || v === undefined ? '—' : (v > 0 ? '+' : '') + v + '°');
// 照時間配好的第 k 下（compareResults 的 pairs）：「第 2 下」，下面一行小字「（4.3 秒）」是這一下在影片裡開始的時間，
//   和下面拖曳畫面的秒數同一種寫法（小數 1 位），拖到那裡就看得到這一下。
//   秒數放第二行：放同一行時第一欄變寬，手機（390 寬）上「B 報的錯誤」那一欄被擠到要左右捲才看得到（12/5 截圖）
function repLabel(k, t, unit) {
    const label = document.createDocumentFragment();
    label.append('第 ' + (k + 1) + unit);
    if (Number.isFinite(t)) {
        const time = document.createElement('span');
        time.className = 'rep-time';
        time.textContent = '（' + t.toFixed(1) + ' 秒）';
        label.append(time);
    }
    return label;
}

function modelCard(side) {
    const key = result.keys[side];
    const s = result.cmp[side.toLowerCase()];
    const info = result.info[side];
    const card = document.createElement('div');
    card.className = 'model-card';
    card.style.setProperty('--model-color', COLORS[side]);
    const title = cell('h3', side + '：' + profileOf(key).label + '（' + (side === 'A' ? '藍線' : '橘線') + '）');
    const lines = [
        '運算：' + (info.computeMode || '—') + ' · 每格約 ' + info.ms + ' 毫秒',
        '找到人：' + s.seen + '% 的格子'
    ];
    if (WORKOUTS[result.workout].kind === 'hold') {
        const longest = s.seconds.filter(v => v !== null);
        lines.push('棒式：撐了 ' + s.reps + ' 次' + (longest.length ? '，最久 ' + Math.max(...longest) + ' 秒' : ''));
    } else if (WORKOUTS[result.workout].kind === 'reps') {
        lines.push('次數：' + s.reps + ' 下');
    }
    const errors = Object.entries(s.errors);
    if (WORKOUTS[result.workout].kind) lines.push(errors.length ? '錯誤：' + errors.map(([id, c]) => errorShort(id) + ' ' + c + ' 下').join('、') : '錯誤：沒有');
    const unjudged = unjudgedRules(result.workout, hasFeet(key));
    if (unjudged.length) lines.push('判斷不了：' + unjudged.join('、') + '（沒有腳跟、腳尖的點）');
    const list = document.createElement('ul');
    list.append(...lines.map(text => cell('li', text)));
    card.append(title, list);
    return card;
}

function showResult() {
    const { cmp, keys } = result;
    $('modelCards').replaceChildren(modelCard('A'), modelCard('B'));
    // 每一下最低的角度
    const kind = WORKOUTS[result.workout].kind;
    const repRows = [];
    if (kind === 'reps') {
        // 照時間配對（12/5）：只有一個模型數到的那一下，另一邊寫「沒數到」
        // 正面數的那一下（12/14）沒有角度：寫「正面」
        const min = (s, i) => (i === null ? '沒數到' : s.fronts[i] ? '正面' : deg(s.mins[i] ?? null));
        cmp.pairs.forEach((p, k) => repRows.push([repLabel(k, p.t, ' 下'), min(cmp.a, p.a), min(cmp.b, p.b), signedDeg(p.diff)]));
    }
    $('repTable').hidden = !repRows.length;
    table($('repTable'), ['第幾下', 'A 最低', 'B 最低', '差（A－B）'], repRows);
    // 角度差
    table($('jointTable'), ['關節', '比了幾格', '平均差（A－B）', '平均絕對差', '9 成在幾度內', '最大'],
        cmp.joints.map(j => [ANGLE_NAMES[j.key] || j.key, String(j.frames), signedDeg(j.mean), deg(j.meanAbs), deg(j.p90), deg(j.max)]));
    // 曲線
    const joints = jointsFor(result.workout);
    $('chartJoint').replaceChildren(...joints.map(k => new Option(ANGLE_NAMES[k] || k, k)));
    // 預設看主要的關節（計次用的，jointsFor 排在最前面，左右一對）比到比較多格的那一側：
    // 側面拍時被身體擋住的那一側常常一格都比不到，曲線是空的（11/21 伏地挺身示範影片：左肘 0 格、右肘 217 格；以前預設第一個「左肘」）
    let pick = null;
    for (let i = 0; i + 1 < cmp.joints.length && !pick; i += 2) {
        const [left, right] = [cmp.joints[i], cmp.joints[i + 1]];
        const better = right.frames > left.frames ? right : left;
        if (better.frames > 0) pick = better;
    }
    if (pick) $('chartJoint').value = pick.key;
    $('chartLegend').replaceChildren(...['A', 'B'].map(side => {
        const span = cell('span', side + '：' + shortName(keys[side]));
        span.style.setProperty('--model-color', COLORS[side]);
        return span;
    }));
    showTruth();
    $('resultCard').hidden = false;
    drawCurves();
    // 畫面（第一格等跑完再畫，見 run 的最後）
    $('frameSlider').max = String(result.times.length - 1);
    $('frameSlider').value = '0';
}

// ---------- 老師的四個指標（12/1）：每一下的標準答案由使用者標，兩個模型各算一次 ----------
// 標準答案的選項：做對、故意做哪一種錯（和實測模式的「這組要做的」一樣，js/data/test-mode.js）
let truths = [];
const truthOptions = () => conditionsFor(result.workout).map(c => [c.id, c.name]);
const isTruth = id => truthOptions().some(([value]) => value === id);
// 這個模型、這一下判斷得了這種錯嗎：要看腳跟、腳尖的規則，沒有腳的模型（YOLO）判斷不了；拍的方向看不到的也不算（12/24，canSee）
const judgedBy = key => (id, rep) => { const rule = errorRule(result.workout, id); return canSee(result.workout, id, rep) && (!rule || !rule.feet || hasFeet(key)); };
function select(options, value, label) {
    const el = document.createElement('select');
    el.setAttribute('aria-label', label);
    el.append(...options.map(([v, text]) => new Option(text, v)));
    el.value = value;
    return el;
}
function showTruth() {
    const reps = side => result.analyses[side].reps || [];
    // 每一列是照時間配好的一下（12/5，compareResults 的 pairs）：兩個模型都數到，或只有一個數到
    const pairs = result.cmp.pairs;
    const n = pairs.length;
    truths = new Array(n).fill(null);
    const options = truthOptions();
    const unit = WORKOUTS[result.workout].kind === 'hold' ? ' 次' : ' 下';
    // 沒有可以標的：自由模式不數次數、不評分（沒有選項）；兩個模型都沒數到任何一下。
    //   整段收起來、只寫為什麼（以前照樣寫「還沒標標準答案」、列一張全是 0 的表，卻沒有可以標的）
    const none = !options.length ? '自由模式不數次數、不評分，沒有四個指標；選了動作再比。'
        : !n ? '兩個模型都沒數到任何一' + unit.trim() + '，沒有可以標的。' : '';
    $('truthBox').hidden = !!none;
    if (none) {
        for (const id of ['truthAll', 'truthTable', 'metricTable']) $(id).replaceChildren();
        $('metricNote').textContent = none;
        return;
    }
    $('truthAll').replaceChildren(new Option('每一下自己標', ''), ...options.map(([v, text]) => new Option(text, v)));
    // 每一下一列：標準答案（選單）、A 和 B 這一下報了什麼錯
    const said = (side, i) => {
        const k = pairs[i][side.toLowerCase()];
        return k === null ? '沒數到' : (reps(side)[k].errors || []).map(errorShort).join('、') || '沒有錯誤';
    };
    const thead = document.createElement('thead');
    const head = document.createElement('tr');
    head.append(...['第幾' + unit.trim(), '標準答案', 'A 報的錯誤', 'B 報的錯誤'].map(h => cell('th', h)));
    thead.append(head);
    const tbody = document.createElement('tbody');
    for (let i = 0; i < n; i++) {
        const tr = document.createElement('tr');
        const pick = select([['', '—（不算）'], ...options], '', '第 ' + (i + 1) + unit + '的標準答案');
        pick.dataset.rep = String(i);
        pick.addEventListener('change', () => {
            // 選單的值被改過（開發工具）：不是清單裡的就改回原本的
            if (pick.value && !isTruth(pick.value)) pick.value = truths[i] || '';
            truths[i] = pick.value || null;
            $('truthAll').value = '';
            showMetrics();
        });
        const td = document.createElement('td');
        td.append(pick);
        tr.append(cell('th', repLabel(i, pairs[i].t, unit)), td, cell('td', said('A', i)), cell('td', said('B', i)));
        tbody.append(tr);
    }
    $('truthTable').replaceChildren(thead, tbody);
    // 換了一段影片、重新跑：上一次「下載了幾下」的那句改回說明（代號留著：下一段可能是同一個人）
    setStatus($('labelNote'), LABEL_NOTE);
    showMetrics();
}
$('truthAll').addEventListener('change', () => {
    const v = $('truthAll').value;
    if (!result || (v && !isTruth(v))) {
        $('truthAll').value = '';
        return;
    }
    if (!v) return;
    truths = truths.map(() => v);
    for (const pick of $('truthTable').querySelectorAll('select')) pick.value = v;
    showMetrics();
});
// 兩個模型的四格和四個指標；下面一句寫沒算的（沒數到、判斷不了）
function showMetrics() {
    const rows = [], notes = [];
    const unit = WORKOUTS[result.workout].kind === 'hold' ? ' 次' : ' 下';
    for (const side of ['A', 'B']) {
        const r = errorCounts(truths, repsInRows(result.cmp.pairs, result.analyses[side].reps, side.toLowerCase()), { judged: judgedBy(result.keys[side]), isTruth });
        const s = scores(r.counts);
        const { tp, fn, fp, tn } = r.counts;
        rows.push([side + '：' + shortName(result.keys[side]), String(tp), String(fn), String(fp), String(tn),
            percentText(s.precision), percentText(s.recall), percentText(s.accuracy), percentText(s.f1)]);
        if (r.missing) notes.push(side + ' 沒數到 ' + r.missing + unit + '，不算');
        if (r.skipped) notes.push(side + ' 有 ' + r.skipped + unit + '判斷不了（沒有腳跟、腳尖的點，或那個方向看不到），不算');
    }
    table($('metricTable'), ['模型', '抓到', '漏掉', '誤報', '沒事', '精確率', '召回率', '準確率', 'F1'], rows);
    const marked = truths.filter(Boolean).length;
    $('metricNote').textContent = !marked ? '還沒標標準答案：上面選「整段都是」或每一下自己標。'
        : '標了 ' + marked + unit + '。' + (notes.length ? notes.join('；') + '。' : '') + '「—」是分母是 0 算不出來（例如整段都做對時，沒有「真的做錯」可以抓，召回率算不出來）。';
}

function angleSeries(r, key) {
    const j = ANGLE_KEYS.indexOf(key), A = ANGLE_KEYS.length;
    const out = [];
    for (let i = 0; i < r.n; i++) {
        const v = r.present[i] ? r.angles[i * A + j] : NaN;
        out.push(Number.isFinite(v) ? v : null);
    }
    return out;
}

function drawCurves() {
    if (!result) return;
    const key = $('chartJoint').value;
    drawChart($('chart'), {
        key: 'compare|' + key + '|' + result.times.length,
        times: result.times,
        series: ['A', 'B'].map(side => ({ values: angleSeries(result.analyses[side], key), color: COLORS[side], width: 2 })),
        yMin: 0, yMax: 180, yStep: 30
    });
}
$('chartJoint').addEventListener('change', drawCurves);
window.addEventListener('resize', drawCurves);

// 一格畫面＋兩個模型的骨架（原始的點，看得到的才畫）
let frameRequest = 0;
async function showFrame(i) {
    if (!result || running) return;
    const request = ++frameRequest;
    const t = result.times[i];
    $('frameTime').textContent = t.toFixed(1) + ' 秒';
    try {
        await seek(t);
    } catch (err) {
        return;
    }
    if (request !== frameRequest) return;
    const canvas = $('frameView');
    canvas.width = result.width;
    canvas.height = result.height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const line = Math.max(2, Math.round(canvas.width / 240));
    for (const side of ['A', 'B']) {
        const raw = result.frames[side][i].raw;
        if (!raw) continue;
        ctx.strokeStyle = COLORS[side];
        ctx.lineWidth = line;
        ctx.beginPath();
        for (const [a, b] of CONNECTIONS) {
            if (!isVisible(raw[a]) || !isVisible(raw[b])) continue;
            ctx.moveTo(raw[a].x * canvas.width, raw[a].y * canvas.height);
            ctx.lineTo(raw[b].x * canvas.width, raw[b].y * canvas.height);
        }
        ctx.stroke();
    }
}
$('frameSlider').addEventListener('input', () => showFrame(Number($('frameSlider').value)));

// ---------- 下載 ----------
// 錄製檔：和首頁錄的同一個格式（js/data/recorder.js），可以拿到重播分析打開
// extra：多寫進 meta 的（標好的答案 labels）；prefix：檔名開頭
async function downloadRecording(side, extra = {}, prefix = 'compare_') {
    if (!result) return;
    const key = result.keys[side];
    const rec = new PoseRecorder();
    rec.start({
        app: 'AI 智慧運動分析系統',
        source: 'compare',          // 模型對照頁算的（不是鏡頭即時錄的）
        model: profileOf(key).file,
        modelChoice: key,
        computeMode: result.info[side].computeMode,
        videoWidth: result.width,
        videoHeight: result.height,
        workout: result.workout,
        sampleRate: result.rate,
        ...extra
    }, Math.ceil(result.times[result.times.length - 1]) + 10);
    for (const f of result.frames[side]) rec.add(f.t, f.raw, f.world);
    rec.stop();
    const blob = await buildFile(rec.jsonChunks(), 'application/json');
    downloadBlob(prefix + side + '_' + profileOf(key).file + '_' + result.workout + '.json', blob);
}
$('downloadA').addEventListener('click', () => downloadRecording('A'));

// 下載標好的錄製檔那一句本來的說明（showTruth 每次重新跑都改回來）
const LABEL_NOTE = $('labelNote').textContent;
// 標好的錄製檔（12/5，js/data/labels.js）：模型 A 的骨架＋標好的每一下（meta.labels），給 AI 模型當真人的訓練資料
// （tools/dataset.mjs、tools/train.mjs 讀得懂）。「—（不算）」的那幾下不放；代號和實測模式同一個規則（只有英文字母和數字）
$('downloadLabeled').addEventListener('click', async () => {
    if (!result) return;
    const note = $('labelNote');
    const unit = WORKOUTS[result.workout].kind === 'hold' ? ' 次' : ' 下';
    const reps = labelReps(result.cmp.pairs, truths, { a: result.analyses.A.reps || [], b: result.analyses.B.reps || [] }, 'a');
    const subject = subjectCode($('labelSubject').value);
    if (!reps.length) {
        setStatus(note, '還沒標：先在上面標每一' + unit.trim() + '的標準答案（「—（不算）」的不放進去）。', true);
        return;
    }
    if (!subject) {
        setStatus(note, '先填影片裡的人的代號（英文字母或數字，例如 C1），不寫名字。', true);
        return;
    }
    $('labelSubject').value = subject;
    // 檔案做好、交給瀏覽器下載之後才寫「下載了」
    await downloadRecording('A', { labels: { subject, reps } }, 'labeled_' + subject + '_');
    setStatus(note, '下載了 ' + reps.length + unit + '標好的（代號 ' + subject + '）：拿去訓練 AI 模型（tools/train.mjs 檔案或資料夾 --cv）。');
});
$('downloadB').addEventListener('click', () => downloadRecording('B'));

// 角度 CSV：每一格一列，兩個模型的每個角度各一欄（看不到的空著）
$('downloadCsv').addEventListener('click', () => {
    if (!result) return;
    const head = ['t'].concat(...['A', 'B'].map(side => ANGLE_KEYS.map(k => side + '_' + k)));
    const series = {};
    for (const side of ['A', 'B']) for (const k of ANGLE_KEYS) series[side + '_' + k] = angleSeries(result.analyses[side], k);
    const lines = [head.join(',')];
    result.times.forEach((t, i) => {
        lines.push([t.toFixed(3)].concat(head.slice(1).map(c => (series[c][i] === null ? '' : series[c][i].toFixed(1)))).join(','));
    });
    downloadText('compare_angles_' + result.keys.A + '_vs_' + result.keys.B + '.csv', '﻿' + lines.join('\n') + '\n', 'text/csv');
});
