// 程式起點：取得畫面元素、串接鏡頭與 AI 骨架偵測、處理按鈕事件

import { SHOW_LABELS_AT_START, DEBUG, PREDICT, FPS_CHOICES, firstDownloadBytes } from '../config.js';
import { isCameraSupported, openCamera, stopCamera, shouldMirror, activeDeviceId, listCameras, cameraErrorMessage, cameraHelp, cameraFrameRate, maxFrameRate, getFrameRate, setFrameRate, getFpsChoice, isAutoFps, setAutoRate, changeFrameRate } from '../platform/camera.js';
import { videoFileSupported, looksLikeVideo, openVideoFile } from '../platform/video-source.js';
import { loadPose } from '../ai/pose-source.js';
import { MODEL_CHOICES, getModelChoice, setModelChoice, rememberAutoModel, autoRemembered, modelToLoad, choiceForFamily } from '../ai/model-choice.js';
import { shortName, hasFeet, profileOf, familyOf, seesOcclusion } from '../ai/models.js';
import { Refind } from '../ai/refind.js';
import { drawSkeleton, drawBalance } from '../ui/draw.js';
import { videoRect, updateLabels, hideLabels, nearestPoint, fromScreen } from '../ui/labels.js';
import { FpsCounter } from '../ai/fps.js';
import { SpeedMeter, AutoFps, ADVICE, advise, median, loadSkipped, skipAdvice } from '../ai/advisor.js';
import { PosePipeline } from '../skeleton/pipeline.js';
import { WorldStabilizer } from '../skeleton/world.js';
import { predictPose } from '../skeleton/predict.js';
import { getDerivedPoints } from '../skeleton/landmarks.js';
import { framingAdvice, FramingHint, NO_PERSON, readyHint, hintCategory } from '../analysis/framing.js';
import { PoseRecorder, buildFile, downloadBlob, downloadText, recordingName, recordedTime, recordedPoints } from '../data/recorder.js';
import { updateDataPanel, updateViewInfo } from '../ui/datapanel.js';
import { Hud } from '../ui/hud.js';
import { Gauge } from '../ui/gauge.js';
import { setupToolMenu } from '../ui/tool-menu.js';
import { backStack } from '../ui/back.js';
import { setupPlaceGuide, bodyFacing } from '../ui/place-guide.js';
import { setupNotice } from '../ui/notice.js';
import { SetWatch, whyEmpty } from '../analysis/empty-set.js';
import { setNote } from '../analysis/set-check.js';
import { Placing } from '../analysis/placing.js';
import { TiltSensor, cameraPitch } from '../platform/tilt.js';
import { setupSettingsScreen } from '../ui/settings-screen.js';
import { Sound, FramingSound, LEVEL_NAMES } from '../ui/sound.js';
import { isWakeLockSupported, isScreenKeptOn, keepScreenOn, allowScreenOff } from '../platform/screen.js';
import { getWorkout, onWorkoutChange, setWorkoutLocked, formatSeconds, setWorkout, onWorkoutLock, isWorkout, WORKOUTS } from '../analysis/workouts.js';
import { WorkoutTracker } from '../analysis/tracker.js';
import { BalanceMeter, balanceOf, BALANCE } from '../analysis/balance.js';
import { canSee, cueWords, errorShort, errorRule, whyText, unjudgedRules } from '../analysis/form.js';
import { makeSnapshot, addSnapshot, loadSnapshots } from '../analysis/validate.js';
import { setupCloudPanel } from '../ui/cloud-panel.js';
import { setupGrowth } from '../ui/growth-chart.js';
import { setupCoach } from '../ui/coach-view.js';
import { coachFacts, topFix, DEPTH_AGAIN } from '../analysis/coach.js';
import { bestBefore, marksOf, savedMarks, savedScore, shortFatigue, shortFluency, shortStability, shortAi } from '../analysis/score-card.js';
import { setupScoreCard, setupLastCard, setRow as setRowOf } from '../ui/score-card.js';
import { setupNextSet } from '../ui/next-set.js';
import { lastBest, saveEffort } from '../analysis/sets.js';
import { loadWeekGoal, weekNews } from '../analysis/week.js';
import { RecordWatch } from '../analysis/record.js';
import { renderRepPick } from '../ui/rep-pick.js';
import { setupResultScreen } from '../ui/result-screen.js';
import { setupStartPick } from '../ui/start-pick.js';
import { setupModelPick, choiceLabel } from '../ui/model-pick.js';
import { setupModelScreen } from '../ui/model-screen.js';
import { DemoFigure } from '../ui/demo.js';
import { poseSide } from '../skeleton/landmarks.js';
import { missesCount, summarize, compare, describe, lowestText, autoList, AUTO_LIST_MAX, saveSession, previousOf, loadHistory, clearHistory, setActual, parseActual, countAccuracy, countsReps, ACTUAL_MAX } from '../analysis/session.js';
import { historyCsv, historyFileName } from '../data/history-csv.js';
import { repSeries } from '../analysis/rep-series.js';
import { renderRepChart } from '../ui/rep-chart.js';
import { fatigueOf, fatigueSeries, FatigueWatch, TIRED_WORDS } from '../analysis/fatigue.js';
import { dropped, FAST } from '../analysis/phases.js';
import { renderFatigue } from '../ui/fatigue-view.js';
import { fluencyOf, fluencyLine } from '../analysis/fluency.js';
import { stabilityOf, stabilityLine } from '../analysis/stability.js';
import { savedSides, sidesLine, shortSides } from '../analysis/sides.js';
import { judgeRep, judgeReps, judgeCell, aiLine, repScore, scoreLine, scoreAverage, explainLine, worstIndex } from '../analysis/ai-judge.js';
import { userFigure, renderCompare } from '../ui/pose-compare.js';
import { ActivityMeter, ActivityDisplay, ACTIVITY_NAMES, hasActivityModel } from '../analysis/activity.js';
import { AutoSwitch, dropRecounted, StuckMeter, stuckHint } from '../analysis/auto-mode.js';
import { RaiseHand, HOLD_MS, SHOW_AFTER_MS } from '../analysis/gesture.js';
import { Voice, loadVoiceMode } from '../ui/voice.js';
import { NOT_COUNTED, SpeechPlan, ErrorStreak, DepthStreak, LastingError, missLine, speaks, spokenHint, framingWords, repLine } from '../ui/speech-plan.js';
import { setupVoicePick } from '../ui/voice-pick.js';
import { LightMeter, averageLuma } from '../analysis/light.js';
import { setupOffline, forgetAiFiles } from '../platform/offline.js';
import { setupInstall } from '../platform/install.js';
import { unsupportedAdvice, describeDevice } from '../platform/support.js';
import { phoneReport } from '../ui/phone-info.js';
import { copyText } from '../ui/copy.js';
import { setupSpeedCard } from '../ui/speed-card.js';
import { keepBelowInfobar } from '../ui/infobar-space.js';
import { loadTestMode, conditionsFor, testMeta, testFileName } from '../data/test-mode.js';
import { examWorkoutNote } from '../data/exams.js';
import { canTest, savedStrict, STRICT, StrictRun } from '../analysis/strict.js';
import { setupTestCard } from '../ui/test-card.js';
import { setupGoalPick } from '../ui/goal-pick.js';
import { loadGoals, HoldCaller, repGoalText, goalLabel } from '../analysis/goal.js';
import { repGauge, holdGauge } from '../analysis/depth-gauge.js';
import { PlanRun, stepSpeech, restSpeech, soonSpeech } from '../analysis/plan.js';
import { WarmUp } from '../analysis/warmup.js';
import { setupWarmCard } from '../ui/warm-card.js';
import { setupPlanCard } from '../ui/plan-card.js';
import { canPlan, CheckRun, checkFocus, clearChecks, loadChecks, saveCheck } from '../analysis/checkup.js';
import { setupCheckResult, setupCheckRow } from '../ui/check-card.js';
import { shareText } from '../analysis/share-text.js';
import { shareOrCopy } from '../ui/share.js';
import { cardPlan } from '../analysis/share-card.js';
import { pickDrill } from '../analysis/drills.js';
import { setupDrillRow } from '../ui/drill-card.js';
import { setupShareDialog } from '../ui/share-dialog.js';
import { TestBar } from '../ui/test-bar.js';
import { setupLibraryPanel } from '../ui/library-panel.js';
import { RecCountdown } from '../ui/rec-countdown.js';
import { setupRecLimit } from '../ui/rec-limit.js';
import { RecBar } from '../ui/rec-bar.js';
import { ShadowCoach, doneSoFar, hasShadow, rateText, shadowLine } from '../analysis/shadow.js';
import { Settled } from '../analysis/settled.js';
import { ghostFigure, frontGhost, standingBase, drawGhost } from '../ui/shadow-view.js';
import { setupShadowPanel } from '../ui/shadow-panel.js';
import { VoiceChat, voiceChatSupported } from '../ui/voice-chat.js';
import { HELP_TEXT } from '../analysis/voice-intent.js';
import { countReply, reportReply } from '../analysis/voice-reply.js';

// ---------- 畫面元素 ----------
const stage = document.getElementById('stage');
const video = document.getElementById('video');
const overlay = document.getElementById('overlay');
const ctx = overlay.getContext('2d');
const startBtn = document.getElementById('startBtn');
const stopBtn = document.getElementById('stopBtn');
const fullscreenBtn = document.getElementById('fullscreenBtn');
const labelBtn = document.getElementById('labelBtn');
const cameraSelect = document.getElementById('cameraSelect');
const statusText = document.getElementById('status');
const poseStatus = document.getElementById('poseStatus');
const modelStatus = document.getElementById('modelStatus');
// 選好動作之後選 AI 的轉場畫面（11/24，js/ui/model-screen.js）
const modelScreenEl = document.getElementById('modelScreen');
const msTitle = document.getElementById('msTitle');
const msStatus = document.getElementById('msStatus');
const msGo = document.getElementById('msGo');
const msTest = document.getElementById('msTest');
let resultScreen = null;     // 成績單那一層的開關（12/22，js/ui/result-screen.js，最下面啟動時接上）
let checkScreen = null;      // 動作體檢的結果那一層（12/24，同一個開關）
let resultAgain = false;     // 成績單按了「再做一組」：最下面那一行寫開鏡頭的進度、打不開的原因
let screenCamera = false;   // 轉場畫面按了「開始」：最下面那一行改寫開鏡頭的進度（showScreenStatus）
let startPick = null;       // 首頁的四個大按鈕（js/ui/start-pick.js；載入的後段才建好，換模型時用它重寫「開始深蹲 · MediaPipe lite」）
const modelProgress = document.getElementById('modelProgress');
const modelHint = document.getElementById('modelHint');
const modelRetry = document.getElementById('modelRetry');   // 自動重試也失敗之後才出現（12/22）
const perfBtn = document.getElementById('perfBtn');
const labelLayer = document.getElementById('labels');
const dataBtn = document.getElementById('dataBtn');
const toolbar = document.getElementById('toolbar');
const soundBtn = document.getElementById('soundBtn');
const dataPanel = document.getElementById('dataPanel');
const dataRows = document.getElementById('dataRows');
const viewInfo = document.getElementById('viewInfo');
const recordBtn = document.getElementById('recordBtn');
const countdownSelect = document.getElementById('countdownSelect');
const limitSelect = document.getElementById('limitSelect');
const limitNote = document.getElementById('limitNote');
const fpsSelect = document.getElementById('fpsSelect');  // 首頁「畫面流暢度」
const fpsLive = document.getElementById('fpsLive');      // 鏡頭畫面：點開運算標籤時出現
const fpsHint = document.getElementById('fpsHint');
const modelSelect = document.getElementById('modelSelect');  // 首頁「AI 模型」
const modelLive = document.getElementById('modelLive');      // 鏡頭畫面：點開運算標籤時出現
const modelPickHint = document.getElementById('modelPickHint');
const adviceBox = document.getElementById('advice');      // 速度建議（js/ai/advisor.js）
const adviceText = document.getElementById('adviceText');
const adviceYes = document.getElementById('adviceYes');
const adviceNo = document.getElementById('adviceNo');
const autoNote = document.getElementById('autoNote');  // 自動調整時短暫說明換了什麼
const lightNote = document.getElementById('lightNote');  // 光線太暗的提醒
const modelNote = document.getElementById('modelNote');  // 用的模型判斷不了的錯誤（11/21：YOLO 沒有腳跟、腳尖）
const countdownEl = document.getElementById('countdown');
const recNoticeEl = document.getElementById('recNotice');
const recordInfo = document.getElementById('recordInfo');
const csvBtn = document.getElementById('csvBtn');
const jsonBtn = document.getElementById('jsonBtn');
const panelToggle = document.getElementById('panelToggle');
const rawModeBtn = document.getElementById('rawModeBtn');
const smoothModeBtn = document.getElementById('smoothModeBtn');
const panelModeNote = document.getElementById('panelModeNote');
const panelBody = document.getElementById('panelBody');
const banner = document.getElementById('banner');
const hudRoot = document.getElementById('hud');
const hudRepsBox = document.getElementById('hudRepsBox');  // 次數或秒數（選了運動模式才顯示）
const hudRepsName = document.getElementById('hudRepsName');
const formTip = document.getElementById('formTip');  // 動作做錯時畫面上方的紅字
const formTipText = document.getElementById('formTipText');
const formWhy = document.getElementById('formWhy');    // 紅字下面說出原因的小字
const summaryBox = document.getElementById('summary');      // 首頁：這次運動的總結
const summaryLines = document.getElementById('summaryLines');
const historyBox = document.getElementById('historyBox');   // 首頁：運動紀錄
const historyList = document.getElementById('historyList');
// 成長曲線（11/1，js/ui/growth-chart.js）：首頁「運動紀錄」上面；運動紀錄改變時（showHistory）重新畫
const growth = setupGrowth();
const hudReps = document.getElementById('hudReps');
const repToast = document.getElementById('repToast');
const hud = new Hud(hudRoot);
const gauge = new Gauge(hudRepsBox);   // 次數和外面那一圈（深度計，12/22）

// ---------- 狀態 ----------
let currentStream = null;
// 示範模式（10/26，js/platform/video-source.js）：選一段影片當鏡頭。{ file, source }：source 是正在播的影片（停止時清掉）
// 不是自己運動：總結照樣顯示，但不存進運動紀錄、不上傳；實測的一組不能用
let demo = null;
let cameraRequest = 0;      // 每次開啟或關閉鏡頭就加 1，用來丟棄已經過時的開啟請求
let pose = null;           // AI 偵測器（js/ai/pose-source.js 的 loadPose，換得掉模型），載入完成前為 null
let lastVideoTime = -1;
let frameRequest = null;    // 下一次偵測的排程，關閉鏡頭時取消
let failures = 0;           // 連續偵測出錯的次數
let detecting = false;      // 有一格正在偵測（背景執行緒還沒回傳結果）
let waitingFrame = null;    // 偵測中又來了新畫面：記下它，算完馬上接著算
let streamGeneration = 0;   // 每次換鏡頭、關鏡頭、AI 重新啟動就加 1；比這個舊的偵測結果直接丟掉
let restarting = false;     // AI 正在重新啟動（或已經放棄），這段時間不偵測
let lastRestart = -Infinity;
let poseBroken = false;     // 重新啟動也救不回來；使用者重新開啟鏡頭時再試一次
// 「顯示編號」的開關會記在瀏覽器裡，下次打開網站維持上次的選擇；網址加 ?debug 則一律顯示
const LABELS_KEY = 'showLabels';
function loadLabelSetting() {
    try {
        return localStorage.getItem(LABELS_KEY) === '1';
    } catch (err) {
        return false;  // 無痕模式等情況可能無法讀取，就用預設的不顯示
    }
}
function saveLabelSetting(on) {
    try {
        localStorage.setItem(LABELS_KEY, on ? '1' : '0');
    } catch (err) {
        // 無法儲存也不影響使用，只是下次不會記得
    }
}
let showLabels = SHOW_LABELS_AT_START || loadLabelSetting();  // 是否在主要關節旁邊標出編號與名稱
let perfExpanded = false;   // 運算資訊標籤是否展開顯示詳細資訊
let lastPose = null;        // 最近一次偵測到的關鍵點，點選畫面時用來找最近的點
let picked = null;          // 使用者點選要查看的點與顯示期限 { id, until }
const fps = new FpsCounter();        // AI 每秒算幾格
const cameraFps = new FpsCounter();  // 鏡頭每秒送來幾格（AI 最多只能算這麼多格）
let lastCameraFrame = null;          // 上一次看到的鏡頭畫面（算鏡頭格數用）
const recentMs = [];                 // 最近 30 格 AI 每格花幾毫秒（運算標籤點開時顯示）
let speedCard = null;                // 測 AI 速度（11/25，js/ui/speed-card.js）：輪流用四個模型各量一次
let speedOn = false;                 // 正在測 AI 速度：不跳速度建議、不自動調、不能錄影、不能換模型和每秒格數
let speedStatus = null;              // 測速換模型時：下載進度也寫在卡片上
const speedMeter = new SpeedMeter(); // 速度建議：量這台裝置實際跑多快
let measureFrom = 0;                 // 從這個時間 3 秒後才開始量（剛開鏡頭、從背景回來的幾秒比較慢，不準）
let measuredCompute = '';            // 速度是用哪一種運算方式量的（GPU、CPU；11/27：YOLO 對完答案可能自己從 GPU 改成 CPU）
let lastPersonAt = -Infinity;        // 最近一次畫面裡有人的時間
let adviceDone = false;              // 這次開鏡頭已經量完、給過建議（換格數重開鏡頭會再量一次）
let shownAdvice = null;              // 畫面上正在顯示的建議
const secondMs = [];                 // 這一秒每格花幾毫秒（自動調每秒格數用）
const autoFps = new AutoFps();       // 每秒格數選「自動」時：依實際速度在 30、60 之間調整
const lightMeter = new LightMeter(); // 光線偵測：每秒算一次畫面平均亮度（js/analysis/light.js）
const lightCanvas = document.createElement('canvas');  // 縮成 32×24 的小圖來算亮度，很省
lightCanvas.width = 32;
lightCanvas.height = 24;
const lightCtx = lightCanvas.getContext('2d', { willReadFrequently: true });
const pipeline = new PosePipeline();  // 平滑、擋鬼點、角度、拍攝方向
const worldStabilizer = new WorldStabilizer();  // 3D 座標：平滑＋骨頭長度限制（錄製時另外存一份）
// 運動模式（js/analysis/workouts.js）：選了動作就計算次數（棒式計時），大字儀表板和骨架旁的角度跟著換
let workout = getWorkout();
// 次數（棒式計時）＋動作錯誤（js/analysis/tracker.js）；重播分析也用同一套
let tracker = new WorkoutTracker(workout.id);
// 重心、前後晃動（js/analysis/balance.js，10/24）：自由模式、深蹲才算；重播分析也用同一套
const balanceMeter = new BalanceMeter();
let sessionStart = Date.now();            // 這次運動從什麼時候開始（開鏡頭、換動作）
// 一直顯示角度的關節（例如深蹲是左右膝、髖，伏地挺身是左右肘、髖）
let shownAngleKeys = [];
const sound = new Sound();             // 提示音：所有聲音共用同一個音量（關、小、中、大）
const voice = new Voice(() => sound.level);  // 講話（站位、倒數、動作錯誤、次數）：音量和提示音一樣
// 說話規則（js/ui/speech-plan.js）：一次一句、過時的不講、先講重要的、錯誤連續兩下才講、一下做完才講
const speech = new SpeechPlan(voice);
voice.onIdle = () => speech.tick(performance.now());
const errorStreak = new ErrorStreak();    // 計次的動作：同一種錯誤連續兩下才講
const depthStreak = new DepthStreak();    // 一直不夠低：換一種說法；夠低了說一聲（12/24）
const fatigueWatch = new FatigueWatch();  // 疲勞提醒（10/28）：每組最多一次
const lastingError = new LastingError();  // 棒式：錯誤持續 2 秒才講
let voiceMode = loadVoiceMode();          // 首頁「語音提示」：完整、只講錯誤、不講話
// 每一下也唸 AI 分數（11/14）：「3 下，92 分」；預設關（AI 是合成資料訓練的示範，分數先只寫在畫面上），勾了會記住；要選「完整」才唸
const SCORE_VOICE_KEY = 'scoreVoice';
const scoreVoiceToggle = document.getElementById('scoreVoiceToggle');
let scoreVoiceOn = false;
try { scoreVoiceOn = localStorage.getItem(SCORE_VOICE_KEY) === '1'; } catch (err) { /* 不能讀就用預設（關） */ }
scoreVoiceToggle.checked = scoreVoiceOn;
scoreVoiceToggle.disabled = !voice.supported;
scoreVoiceToggle.addEventListener('change', () => {
    scoreVoiceOn = scoreVoiceToggle.checked;
    try { localStorage.setItem(SCORE_VOICE_KEY, scoreVoiceOn ? '1' : '0'); } catch (err) { /* 不能存就這次有效 */ }
});
// 語音對話教練（12/1，js/ui/voice-chat.js 聽、js/analysis/voice-intent.js 聽懂、voice-reply.js 回答）：
// 首頁「語音提示」卡片勾「語音對話」，開著鏡頭時一直聽；叫「教練」再說「幾下了」「開始錄影」「換伏地挺身」「打開影子」「我做得怎樣」「結束」
// 預設關：Chrome 的語音辨識會把聲音送到 Google 變成文字（網站只拿到文字、不錄音），勾的地方寫清楚；勾了會記住；關鏡頭就不聽
const VOICE_CHAT_KEY = 'voiceChat';
const voiceChatToggle = document.getElementById('voiceChatToggle');
const voiceChatNote = document.getElementById('voiceChatNote');
const voiceChatChip = document.getElementById('voiceChatChip');
let voiceChatOn = false;
try { voiceChatOn = localStorage.getItem(VOICE_CHAT_KEY) === '1'; } catch (err) { /* 不能讀就用預設（關） */ }
voiceChatToggle.checked = voiceChatOn && voiceChatSupported();
voiceChatToggle.disabled = !voiceChatSupported();
if (!voiceChatSupported()) voiceChatNote.textContent = '這個瀏覽器不能語音辨識（電腦、Android 請用 Chrome；iPhone 請用 Safari）';
voiceChatToggle.addEventListener('change', () => {
    voiceChatOn = voiceChatToggle.checked;
    try { localStorage.setItem(VOICE_CHAT_KEY, voiceChatOn ? '1' : '0'); } catch (err) { /* 不能存就這次有效 */ }
    if (voiceChatOn && currentStream) voiceChat.start();
    else voiceChat.stop();
});
let lastVoiceReply = '';
let lastCount = null;   // 最近一格的次數（棒式是秒數）：問「幾下了」時回答和儀表板一樣的數字
const voiceChat = new VoiceChat({
    onCommand: (intent, text) => answerVoice(intent, text),
    onState: (state, why) => {
        voiceChatChip.hidden = state !== 'listening';
        if (state === 'denied') flashGesture('🎤 沒有允許使用麥克風，語音對話停了（網址列旁邊的鎖頭可以改）');
        else if (state === 'error') flashGesture('🎤 語音辨識一直出錯（' + (why || '原因不明') + '），語音對話停了；Chrome 的辨識要連網路');
    },
    // 手機自己正在講話：聽到的是自己的聲音，不理（回答也不會講「教練」兩個字，見 voice-intent.js 的 HELP_TEXT）
    ignore: () => voice.busy
});
// 聽到叫「教練」的一句：先做（錄影、換動作、影子、結束），再回答（換動作會清掉排隊的話，所以先做再講）；回答寫在畫面上方 2.5 秒、唸出來
function answerVoice(intent, text) {
    if (!currentStream) return;
    let reply;
    switch (intent.type) {
        case 'wake': reply = '我在，請說'; break;
        case 'count':
        case 'time': reply = countReply(workout, lastCount, currentGoal()); break;
        case 'report': reply = reportReply(workout, tracker.items, errorShort); break;
        case 'help': reply = HELP_TEXT; break;
        case 'skip':
            // 跳過了就會自己講下一項做什麼（skipStep），不用再回答一次
            if (skipStep(intent.rest)) {
                flashGesture('🎤 ' + text + ' → 好');
                return;
            }
            reply = intent.rest ? '現在沒有在休息' : '現在沒有可以跳過的';
            break;
        case 'repeat': reply = lastVoiceReply || '我還沒說過話'; break;
        case 'record': reply = voiceRecord(intent.on); break;
        case 'shadow': reply = voiceShadow(intent.on); break;
        case 'workout': reply = voiceWorkout(intent.id); break;
        case 'finish':
            // 結束：和按「結束」一樣（關鏡頭、看總結）；不另外講話（關鏡頭時會清掉排隊的話）
            closeCamera();
            return;
        default: reply = '我聽不懂，可以問我會什麼';
    }
    if (!reply) return;
    if (intent.type !== 'repeat') lastVoiceReply = reply;
    flashGesture('🎤 ' + text + ' → ' + reply);
    if (voice.supported && voice.chinese && sound.level !== 'off') speech.offer('setup', reply, performance.now());
}
// 開始、停止錄影（和手勢、錄影控制列的大圓鈕一樣）；實測的一組、測 AI 速度時不能用講的
function voiceRecord(on) {
    if (testSet || speedOn) return '現在不能用講的錄影';
    if (on) {
        if (recorder.recording) return '已經在錄了';
        if (recCountdown.counting) return '正在倒數';
        startCountdown();
        return '開始錄影';
    }
    if (recorder.recording) {
        stopRecording();
        return '停止錄影';
    }
    if (recCountdown.counting) {
        cancelCountdown();
        return '取消倒數';
    }
    return '現在沒有在錄';
}
// 打開、關掉影子跟練（和示範視窗的「跟著影子做」一樣，會記住）
function voiceShadow(on) {
    if (!hasShadow(workout.id)) return '這個動作沒有影子，先換深蹲、伏地挺身、棒式或弓箭步';
    if (shadowPanel.on === on) return on ? '影子已經開著' : '影子已經關了';
    const toggle = document.getElementById('shadowToggle');
    toggle.checked = on;
    toggle.dispatchEvent(new Event('change'));
    return on ? '影子打開了，往下做影子就一起開始' : '影子關掉了';
}
// 換動作（和右上角選擇動作一樣）；錄製中、實測的一組進行中不能換
function voiceWorkout(id) {
    if (!isWorkout(id)) return '';
    if (id === workout.id) return '現在就是' + WORKOUTS[id].name;
    if (workoutLocked) return '錄影中不能換動作，先停止錄影';
    if (testSet) return '實測中不能換動作';
    setWorkout(id);
    return '換成' + WORKOUTS[id].name;
}
const advancedNote = document.getElementById('advancedNote');
const framingSound = new FramingSound(cueFraming);  // 離開畫面、站位不對、站好了

// ---------- 影子跟練（12/1，js/analysis/shadow.js、js/ui/shadow-view.js、js/ui/shadow-panel.js） ----------
// 鏡頭畫面的示範視窗打開「跟著影子做」：畫面上一個淡藍色的影子照節奏做標準動作，你一往下影子就一起開始；
// 影子開始往下、往上時各嗶一聲（人站遠、看不到螢幕也跟得上）；每一下的提示多一行「跟練 N 分」，總結寫平均和最好、最差的一下
// 12/23：站好停一下影子才準備好（走到定位、趴下去的時候不會自己先動）；面對手機時畫正面的影子（要看螢幕跟，很自然會面對它）
// 同步分只在畫面上：不存進運動紀錄、不上傳雲端（js/cloud/sync.js 的白名單沒有）、不錄進錄製檔
let shadowCoach = null;      // 打開、而且這個動作有影子時是 ShadowCoach，不然 null
const shadowScores = [];     // 這次運動每一下的同步分 { n, score, late, pace }（總結用）
const settled = new Settled();   // 人停下來了嗎（影子等你站好）
let ghostBase = null;        // 你站好時的樣子（面對手機時，影子照這個畫）
const shadowPanel = setupShadowPanel({
    box: document.getElementById('shadowBox'),
    toggle: document.getElementById('shadowToggle'),
    tempo: document.getElementById('shadowTempo'),
    note: document.getElementById('shadowNote')
}, reason => {
    // 按開關的當下喚醒聲音（iPhone 要在按的當下才能出聲，js/ui/sound.js）
    sound.unlock();
    resetShadow();
    if (reason === 'toggle' && currentStream && shadowCoach) {
        showAutoNote(shadowCoach.timed ? '影子跟練：站好停一下，你往下做，影子就一起開始' : '影子跟練：對著影子的一直線，看身體有沒有塌、有沒有翹');
    }
});
function resetShadow() {
    shadowCoach = shadowPanel.on && hasShadow(workout.id) ? new ShadowCoach(workout.id, shadowPanel.tempo) : null;
    settled.reset();
    ghostBase = null;
}
// 影子這一格：你做到哪裡（和深度計同一把尺）給影子；影子剛開始往下、往上時嗶一聲。回傳影子這一格（沒開、這個動作沒有影子是 null）
function shadowTick(tracked, pose, now) {
    if (!shadowCoach) return null;
    const you = tracked && tracker.counter ? doneSoFar(workout.id, tracked.count, tracker.counter.config) : null;
    const frame = shadowCoach.update(now, you, settled.update(pose, now));
    if (frame && frame.cue) sound.play(frame.cue === 'down' ? 'shadowDown' : 'shadowUp');
    return frame;
}
// 影子畫在哪裡：側面照示範動畫、疊在你的腳上；面對手機照你站好時的樣子，屁股往下。棒式面對手機看不出直不直，不畫
function ghostNow(ghost, points, view) {
    const w = overlay.width, h = overlay.height;
    if (ghost.front) {
        if (ghost.ready || !ghostBase) ghostBase = standingBase(workout.id, points, w, h) ?? ghostBase;
        return frontGhost(workout.id, ghost.depth, ghostBase);
    }
    return !shadowCoach.timed && view.view === 'front' ? null : ghostFigure(workout.id, ghost.depth, points, w, h, view.facing);
}
resetShadow();
shadowPanel.show(workout.id);
const framing = new FramingHint();    // 入鏡提示（請往後退、請站到中間…）
// 教人擺手機、站好（12/22，js/analysis/placing.js）：開鏡頭後還沒站好時的人形框、三項檢查；手機有沒有立直用手機的感測器量
const placing = new Placing();
const tilt = new TiltSensor();
const placeGuide = setupPlaceGuide(document.getElementById('placeGuide'), stage, { onAsk: () => tilt.start({ ask: true }) });
const lyingWorkout = () => !!tracker.counter && !!tracker.counter.config.position;   // 趴著做的動作：伏地挺身、棒式
const HOLD_STARTED_S = 3;      // 棒式撐過這麼久就算做過了：之後站起來、走回手機，不再唸站位（FramingSound 的 started）
// 開鏡頭（換鏡頭）時從頭教。不教的時候：自由模式沒有姿勢可以比；示範影片裡的人聽不到；實測模式由主持人擺手機；已經做過幾下，換個鏡頭不用再教
// changed：開著鏡頭換動作（placing.js）
function startPlacing(changed = false) {
    hudRoot.classList.remove('keep');   // 上一次開鏡頭留下的（placeTick 每一格會再設）
    if (!tracker.counter || demo || testMode.on || tracker.items.length) placing.stop();
    else placing.start({ frontCounts: !!tracker.counter.front, lying: lyingWorkout(), changed });
}
// 出狀況時的說明（第二輪打磨 6，12/22）：鏡頭打不開、鏡頭中斷、一下都沒數到、AI 沒載入
const notice = setupNotice(document.getElementById('notice'), { back: backStack() });
const setWatch = new SetWatch();       // 這次開鏡頭看到了什麼：一下都沒數到時說得出為什麼（js/analysis/empty-set.js）
// 每一格看到什麼；實測的一組另外記一份，按「這組做完」時說要不要重錄（js/analysis/set-check.js）
function watchFrame(frame, now) {
    setWatch.add(frame, now);
    if (testSet && recorder.recording && !recorder.paused) testSet.watch.add(frame, now);
}
const retryCamera = { label: '再試一次', run: () => startCamera(cameraSelect.value) };
async function copyAddress() {
    if (await copyText(location.href, startBtn, statusText)) setStatus('已複製網址，打開 Chrome 或 Safari 貼上');
}
// 趴著做的動作趴好了沒（站著的動作一直是 true）
// 伏地挺身斜前面拍時身體看起來不是躺平的，手撐在地上（counter.posed，js/analysis/pushup.js）也算
const isPosed = pose => !pose || !lyingWorkout() || tracker.counter.posed === true || tracker.counter.config.position(pose) === null;

// 正對手機、看得到膝蓋有沒有內夾（12/24，js/analysis/front-count.js 的 facing）；不看膝蓋的動作一直是 false
function isSquare(pose) {
    const front = tracker.counter && tracker.counter.front;
    return !!front && !!front.facing && pose.view.view === 'front' && front.facing(pose.width / pose.height);
}
// 面對手機看得到的錯誤（form.js 的 front）；沒有就是 null
const facingErrors = form => (form.errors.some(e => e.front) ? { ...form, errors: form.errors.filter(e => e.front) } : null);

// 每一格：hint 是入鏡提示、pose 是這一格的骨架（沒有人是 null）、count 是計次結果（已經開始做了就不用再教）
// 手機斜了時回傳要說的話，上方的大字、語音跟著講同一句；其他時候回傳 null
function placeTick(hint, pose, count, now) {
    const lying = lyingWorkout(), mirrored = video.classList.contains('mirrored');
    const r = placing.update({
        advice: hint, tell: hint.kind === 'warn' ? spokenHint(hint.text) : '', view: pose ? pose.view.view : null,
        posed: isPosed(pose), pitch: cameraPitch(tilt.value, mirrored),
        started: !!count && (count.state === 'squat' || count.reps > 0 || count.holding === true),
        anyView: (!!shadowCoach && shadowCoach.timed) || (checking() && !!plan.step && plan.step.view === 'front')   // 影子跟練要看著螢幕做、體檢看膝蓋的那一項要面對手機：不叫他側身
    }, now);
    // 站好之後次數、時間一直看得到，角度量不到（面對手機撐棒式、走回來太近）也一樣；還沒站好時先不出現，免得閃一下又換成人形框
    //   開著鏡頭換動作（智慧課表）：人形框還沒出來以前也留著，不然次數會不見半秒又回來
    const keep = !!tracker.counter && (r.state === 'done' || (r.state === 'wait' && placing.changed));
    if (hudRoot.classList.contains('keep') !== keep) hudRoot.classList.toggle('keep', keep);
    const facing = r.state === 'done' ? 0 : bodyFacing(pose, lying) * (mirrored ? -1 : 1);
    placeGuide.show(r, { id: workout.id, lying, at: r.state === 'done' ? null : viewRect(), flip: facing ? facing < 0 : null, canAsk: tilt.needsAsk, covered: !dataPanel.hidden });
    return r.tilted ? { text: r.say, kind: 'warn' } : null;
}
const recorder = new PoseRecorder();  // 錄製關鍵點資料，匯出 CSV / JSON
let testMode = loadTestMode();        // 實測模式（js/data/test-mode.js）：{ on, subject（受測者代號）, exam（這次考什麼） }
// 實測正在倒數或錄製的這一組：{ condition（conditionsFor 的一項）, startReps、skipReps、pauseReps（算這一組網站數了幾下）, watch（拍得好不好） }
// 錄的時候網站不報數、不糾正（12/23，sayRep、showForm）：受測者會照網站數的做，故意做錯的也會跟著改正，資料就不準了；數數由主持人來
let testSet = null;
// 自訂目標（js/analysis/goal.js，10/25 組員回饋）：首頁「目標」卡片設定，每個動作各一個；棒式另外每 10 秒報時、最後 5 秒倒數
let goals = loadGoals();
let holdCaller = new HoldCaller(null);
// 每週想運動幾天（12/24，js/analysis/week.js）；破紀錄當場說（js/analysis/record.js）
let weekGoal = loadWeekGoal();
const recordWatch = new RecordWatch();
// 成績單排的下一組（12/24，js/ui/next-set.js）：{ workout, goal }，按「再做一組」才有，做完那一組就清掉
let setGoal = null;
// 智慧課表（11/14，js/analysis/plan.js）：進行中的課表（PlanRun），沒有時 null；要按首頁的「開始課表」才有，關鏡頭就結束
let plan = null;
let planSwitching = false;   // 課表自己在換下一項（和使用者自己換動作分開：使用者換了動作就不照課表走了）
let strictStarting = false;  // 正在按「測驗 1 分鐘」開鏡頭（和 planStarting 一樣）
let planStarting = false;    // 正在按「開始課表」開鏡頭（其他方式開鏡頭時，之前沒走完的課表不算）
let planOkSince = null;      // 第一項：從什麼時候開始站好（站好一下才講「課表開始：…」，先讓「站好了」講完）
let strict = null;           // 測驗 1 分鐘（12/24，js/analysis/strict.js）；平常是 null
// 2 分鐘動作體檢（12/24，js/analysis/checkup.js）：也是一套課表（CheckRun），差在只量不教、量完看四項結果
const checking = () => !!plan && plan.check;
let checkRow = { refresh() {}, setDisabled() {} };
let planCard = { refresh() {}, setDisabled() {} };   // 首頁的課表卡片（js/ui/plan-card.js），下面設定好才換成真的
// 這個動作在實測模式有哪幾組（沒開實測模式是空的）
const testSets = () => (testMode.on ? conditionsFor(workout.id, testMode.exam, testMode.subject) : []);
// 「提示有沒有用」（12/24，js/data/exams.js）：除了有提示的那一組，從頭到尾都不提示，休息時也一樣——
//   休息時試蹲一下就看得到提示的話，第 3 組就不是「沒有提示」了
const trialOn = () => testMode.exam === 'trial' && !demo && testSets().length > 0;
// 現在不能講話、不能說改好了：實測的一組（會影響做的人），除了有提示的那一組
//   動作體檢也不糾正（12/24）：要看平常怎麼做；次數照報（sayRep）
const hushed = () => (testSet ? !testSet.condition.coach : trialOn() || checking());
// 畫面上的次數、角度、骨架、紅字也蓋起來（css/style.css 的 #stage.blind）：看得到就等於有提示
function setTest(set) {
    testSet = set;
    stage.classList.toggle('blind', trialOn() && hushed());
}
// 這次運動的目標；實測的一組進行中不用（每一組有自己要做的下數、秒數，主持人照受測者卡指揮）
// 課表進行中用課表這一項的（不看首頁「目標」卡片；課表排的時候已經看過了）
function currentGoal() {
    if (testSet || trialOn() || strict) return null;
    if (plan) {
        const step = plan.step;
        return step && step.workout === workout.id ? step.goal : null;
    }
    if (setGoal && setGoal.workout === workout.id) return setGoal.goal;
    return ownGoal(workout.id);
}
// 首頁「目標」卡片設的；沒設是 null
const ownGoal = id => (Object.prototype.hasOwnProperty.call(goals, id) ? goals[id] : null);
let lastPanelUpdate = 0;              // 數據面板上次更新的時間（每秒更新 5 次，數字才看得清楚）
let videoSize = '';                   // 鏡頭畫面大小（例如 640x480）；手機轉向時會改變

// 左上角的狀態列換行變高時，下面置中的大字（入鏡提示、紅字、每一下的提示）跟著往下（小手機上才不會被蓋住）
keepBelowInfobar(document.getElementById('infobar'), stage);

// ---------- AI 模型 ----------

// 首頁與鏡頭畫面同時顯示 AI 模型的載入狀態
// failed：載不起來（12/22）：首頁多一顆「重新載入 AI」，鏡頭畫面用上方的大字講（站遠也看得到：現在數不了）
function setModelStatus(text, { failed = false, retry = false } = {}) {
    if (modelStatus.textContent !== text) modelStatus.textContent = text;
    modelStatus.classList.toggle('failed', failed);
    modelRetry.hidden = !retry;
    if (speedStatus) speedStatus(text);
    setPoseStatus(text, failed ? 'warn' : '');
    showScreenStatus();
}

// 首頁的 #status：開鏡頭的進度、打不開的原因。「尚未開啟鏡頭」「鏡頭已關閉」這種平常的狀態不用特別寫出來（12/22，css/home.css 的 .idle）
const IDLE_STATUS = ['尚未開啟鏡頭', '鏡頭已開啟', '鏡頭已關閉', '示範影片播放中'];
function setStatus(text) {
    statusText.textContent = text;
    statusText.classList.toggle('idle', IDLE_STATUS.includes(text));
}

// 選 AI 的轉場畫面最下面那一行：平常寫 AI 模型的狀態（點了 YOLO 看得到下載進度），
// 按了「開始」之後寫開鏡頭的進度、打不開的原因（首頁的 #status：被轉場畫面蓋住，看不到）
function showScreenStatus() {
    const text = screenCamera ? statusText.textContent : modelStatus.textContent;
    if (msStatus.textContent !== text) msStatus.textContent = text;
    if (resultAgain && resultScreen.isOpen()) resultScreen.setStatus(statusText.textContent);
    if (checkScreen && checkScreen.isOpen()) checkScreen.setStatus(statusText.textContent);
}

// 鏡頭畫面左上角的狀態標籤；kind 決定顏色：'ok' 綠、'warn' 橘、'error' 紅，沒有則為預設深藍
// 需要使用者調整站位的提示（warn）改用畫面中央的大字橫幅，站遠也看得到；這時左上角的小標籤先收起來，不重複顯示
// 每一格都會呼叫，內容沒變就不動畫面，比較省電
// hint：每一格的入鏡提示（showHint）。其他的（AI 重新啟動、鏡頭停住…）是出狀況：教人站好的框會蓋掉這個標籤，先收起來
function setPoseStatus(text, kind, hint = false) {
    if (!hint) placeGuide.hide();
    if (poseStatus.textContent !== text) poseStatus.textContent = text;
    if (poseStatus.dataset.kind !== (kind || '')) poseStatus.dataset.kind = kind || '';
    const warn = kind === 'warn';
    if (warn && banner.textContent !== text) banner.textContent = text;
    // 深蹲實驗：每一下的提示和橫幅在同一個位置，橫幅（要使用者調整站位）比較重要
    if (warn && !repToast.hidden) repToast.hidden = true;
    if (banner.hidden === warn) banner.hidden = !warn;
    if (poseStatus.hidden !== warn) poseStatus.hidden = warn;
}

// 這一類（js/ui/speech-plan.js 的 KINDS）要不要用講的：使用者選的模式要講、瀏覽器能講話、音量不是關
// 站位、倒數另外要找得到中文的聲音，不然改用嗶聲（用預設的英文聲音唸中文會亂唸，站遠的人反而不知道怎麼做）
function canSpeak(kind) {
    if (!speaks(voiceMode, kind) || !voice.supported || sound.level === 'off') return false;
    return kind !== 'setup' || voice.chinese;
}

// 入鏡提示（js/ui/sound.js 的 FramingSound 決定什麼時候提醒）：完整語音時唸出來（「請往後退」「站好了」），不然照舊嗶聲
function cueFraming(name, text) {
    if (canSpeak('setup')) speech.offer('setup', framingWords(name, text, lyingWorkout()), performance.now());
    else sound.play(name);
}

// 錄製倒數、錄製快結束的提醒：完整語音時唸出來，不然嗶一聲（long：開始錄製、錄滿這種長音）
// 倒數每秒一個數字，0.9 秒內沒講出來就過時了，不講
function cueRecording(text, long, life) {
    if (canSpeak('setup')) speech.offer('setup', text, performance.now(), life);
    else sound.play(long ? 'long' : 'count');
}

// 偵測中每一格：顯示入鏡提示，狀況改變時提醒（完整語音時用講的；不然離開畫面「逼逼逼」、站位不對「逼逼」、站好了「叮」）
// floor：趴著做的動作，全身入鏡以後人還站著（'up'，說「側面趴下，手撐好」）還是趴好了（'down'），見 framing.js 的 hintCategory
function showHint(text, kind, now, floor = null) {
    setPoseStatus(text, kind, true);
    const started = tracker.items.length > 0 || (workout.kind === 'hold' && tracker.counter.best >= HOLD_STARTED_S);
    framingSound.update(hintCategory(text, kind, floor), text, now, started);
}

// 影像在螢幕上的位置和大小（骨架、標籤、點畫面都照這個對）。影像那一塊不一定是整個螢幕：
// 手機直拿時下面留給次數和角度，不蓋到腳（12/22，css/style.css 的 --view-bottom），所以看 <video> 真的在哪裡
function viewRect() {
    const rect = videoRect(video.offsetWidth, video.offsetHeight, video.videoWidth, video.videoHeight);
    rect.left += video.offsetLeft;
    rect.top += video.offsetTop;
    return rect;
}

// 畫布大小 = 影像實際顯示的大小 × 螢幕像素密度
// 手機螢幕一個點有 2～3 個實體像素，畫布太小會被放大而變模糊；回傳像素密度，畫線時用來換算粗細
function fitOverlay() {
    const rect = viewRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (overlay.width !== w || overlay.height !== h) {
        overlay.width = w;
        overlay.height = h;
    }
    return dpr;
}

// 進度條長度：下載佔前 85%，後面的啟動與暖機無法算出進度，給固定位置
// 不顯示百分比，避免使用者看到「96%」就以為快好了
const STAGE_TEXT = { download: '下載 AI 檔案…', start: '啟動 AI 運算…', warmup: '最後準備中…' };
function showLoadingStage(progress) {
    const text = progress.stage === 'start' && progress.delegate === 'GPU' ? '啟動 GPU 加速…' : STAGE_TEXT[progress.stage];
    const width = progress.stage === 'download' ? progress.fraction * 85 : progress.stage === 'start' ? 90 : 96;
    // 前面不加「AI 準備中：」（12/25）：加了就和後面的「第一次約 18 MB」排不進同一行，寬 375 以下的手機變兩行，
    // 下面的卡片往下跳 22 像素、載好又跳回來
    setModelStatus(text);
    modelProgress.firstElementChild.style.width = width + '%';
}

// 載入結束：成功時進度條補滿、變綠後淡出；失敗時直接收起
function finishLoading(success) {
    modelHint.hidden = true;
    if (success) {
        modelProgress.firstElementChild.style.width = '100%';
        modelProgress.classList.add('done', 'hide');
        // 淡出後收起來，不留一塊空白
        setTimeout(() => { modelProgress.hidden = true; }, 1400);
    } else {
        modelProgress.hidden = true;
    }
}

// 網頁一打開就在背景載入骨架模型，按下開啟鏡頭時通常已經準備好；失敗時鏡頭仍可正常使用
// 網路一時不穩（例如學校 Wi-Fi 斷一下）時自動重試，不用使用者重新整理頁面
const RETRY_DELAYS = [2, 5];  // 第 1、2 次重試前等幾秒
let loadingPose = false;
let loadCount = 0;  // 總共載入過幾次；每次都用新的次數，瀏覽器才不會沿用上次失敗的結果
let unsupportedText = '';  // 這個瀏覽器跑不了選的模型時，畫面上寫的原因和怎麼辦
async function initPose() {
    if (pose || loadingPose) return;
    loadingPose = true;
    for (let attempt = 0; ; attempt++) {
        const result = await tryLoadPose(loadCount++);
        if (result === true) break;
        // 這支手機的瀏覽器跑不了 AI：重試也沒用，直接說明原因與怎麼辦（鏡頭仍可開啟）
        if (result === 'unsupported') {
            setModelStatus(unsupportedText || '這支手機的瀏覽器無法執行 AI（不支援 WebGL2）。' + unsupportedAdvice(), { failed: true });
            finishLoading(false);
            break;
        }
        await forgetAiFiles();
        if (attempt >= RETRY_DELAYS.length) {
            // YOLO（實驗）載不起來：也可以改回 MediaPipe（11/21）
            setModelStatus(familyOf(modelToLoad()) === 'yolo'
                ? 'YOLO 模型載入失敗，請檢查網路，或到「進階設定」把 AI 模型改回 MediaPipe（鏡頭仍可使用）'
                : navigator.onLine === false ? '沒有網路，AI 模型載入失敗；連上網路會自動再試' : 'AI 模型載入失敗，請檢查網路（鏡頭仍可使用）', { failed: true, retry: true });
            finishLoading(false);
            break;
        }
        const wait = RETRY_DELAYS[attempt];
        // 「第一次約 18 MB」收起來：這時候沒有用，而且兩句排不進同一行，下面的按鈕會往下跳、重試時又跳回來（12/23）
        modelHint.hidden = true;
        setModelStatus('AI 載入失敗，' + wait + ' 秒後自動重試…');
        modelProgress.firstElementChild.style.width = '0%';
        await new Promise(resolve => setTimeout(resolve, wait * 1000));
    }
    loadingPose = false;
}
// 全部重試都失敗後，網路恢復時（或使用者按「重新載入 AI」）再試
function reloadPose() {
    if (pose || loadingPose) return;
    modelProgress.hidden = false;
    modelHint.hidden = false;
    setModelStatus('AI 準備中…');
    initPose();
}
window.addEventListener('online', reloadPose);
modelRetry.addEventListener('click', () => {
    reloadPose();
    // 按鈕收起來了：焦點留在旁邊的「開始」
    startBtn.focus({ preventScroll: true });
});

// 載入一次；成功回傳 true，失敗回傳 false，這支手機根本跑不了 AI 時回傳 'unsupported'
async function tryLoadPose(attempt) {
    const startTime = performance.now();
    try {
        const result = await loadPose(progress => {
            if (!pose) showLoadingStage(progress);
        }, attempt);
        if (result.gpuName) perfBtn.title = '瀏覽器回報的 GPU：' + result.gpuName;
        pose = result;
        const seconds = ((performance.now() - startTime) / 1000).toFixed(1);
        setModelStatus('AI 模型已就緒（載入 ' + seconds + ' 秒）');
        finishLoading(true);
        updatePerfInfo();
        showModelChoice();
        checkModel();
        return true;
    } catch (err) {
        console.error(err);
        // 這個模型在這個瀏覽器跑不了：錯誤寫了怎麼辦（例如 YOLO 要背景畫布）就用它的說明
        unsupportedText = err && err.unsupported && typeof err.advice === 'string' ? err.advice : '';
        return err && err.unsupported ? 'unsupported' : false;
    }
}

// 運算資訊標籤：平常只顯示「GPU · 30 FPS」
// 點一下展開成「GPU：晶片名稱 · 30 FPS · 螢幕保持亮著」
// 測試模式（網址加 ?debug）另外顯示「載入花費：下載 X 秒、啟動 Y 秒、暖機 Z 秒」，給開發團隊找出載入慢在哪裡
function updatePerfInfo() {
    if (!pose) return;
    const parts = [perfExpanded ? pose.computeMode + '：' + pose.computeDetail : pose.computeMode];
    if (currentStream) {
        const ai = fps.value ? fps.value + ' FPS' : 'FPS 計算中';
        // 選了每秒 60 格以上：分開顯示鏡頭送來幾格、AI 算了幾格，才知道卡在鏡頭還是 AI
        const high = getFrameRate() > 30;
        if (high) parts.push('鏡頭 ' + (cameraFps.value || '…') + ' · AI ' + ai);
        else parts.push(ai);
        // 點開時寫出鏡頭的解析度和最多每秒幾格：卡在 30 時一眼看出是鏡頭的上限（同學 10/13 筆電測試）
        if (perfExpanded) {
            const size = video.videoWidth ? video.videoWidth + '×' + video.videoHeight : '';
            const max = cameraMaxFps ? '最多 ' + cameraMaxFps : '';
            const rate = high ? (max && max + ' 格') : '每秒 ' + (cameraFps.value || '…') + ' 格' + (max && '（' + max + '）');
            const info = [size, rate].filter(Boolean).join('，');
            if (info) parts.push('鏡頭 ' + info);
            if (isAutoFps()) parts.push('每秒格數自動，目前 ' + getFrameRate() + ' 格');
            if (tracker.baseline) parts.push('校正：站直膝 ' + tracker.baseline.knee + '°、手機傾斜 ' + Math.abs(tracker.baseline.tilt).toFixed(1) + '°');
            const held = tilt.phonePose(video.classList.contains('mirrored'));
            if (held && held.roll !== null) parts.push('感測器：手機左右歪 ' + Math.abs(held.roll).toFixed(1) + '°');
            if (lightMeter.luma !== null) parts.push('畫面亮度 ' + Math.round(lightMeter.luma) + (lightMeter.dark ? '（太暗）' : ''));
            // AI 每格算幾毫秒、用哪個模型：組員回報手機速度時看這裡
            if (recentMs.length) parts.push('AI 每格 ' + Math.round(median(recentMs)) + ' 毫秒（' + modelLabel() + '）');
        }
    }
    if (currentStream && perfExpanded) {
        parts.push(!isWakeLockSupported() ? '此瀏覽器無法保持螢幕亮著'
            : isScreenKeptOn() ? '螢幕保持亮著' : '螢幕可能自動變暗');
    }
    if (perfExpanded && DEBUG) {
        const t = pose.timings;
        parts.push('載入花費：下載 ' + t.download + ' 秒、啟動 ' + t.start + ' 秒、暖機 ' + t.warmup + ' 秒');
    }
    perfBtn.textContent = parts.join(' · ');
    perfBtn.hidden = false;
    fpsLive.hidden = modelLive.hidden = !(perfExpanded && currentStream);
}

// 排下一次偵測：鏡頭每送來一格新畫面，就偵測一次
// 支援的瀏覽器用 requestVideoFrameCallback，新畫面到了才叫醒程式；
// 舊瀏覽器用 requestAnimationFrame，跟著螢幕更新（60～120 次／秒）檢查有沒有新畫面
// 鏡頭通常每秒 30 格，在 120Hz 螢幕的手機上，前者被叫醒的次數只有後者的 1/4，比較省電、不發燙
const VIDEO_FRAMES = 'requestVideoFrameCallback' in HTMLVideoElement.prototype;
function scheduleDetect() {
    frameRequest = VIDEO_FRAMES ? video.requestVideoFrameCallback(detectPose) : requestAnimationFrame(detectPose);
}
function cancelDetect() {
    if (frameRequest === null) return;
    if (VIDEO_FRAMES) video.cancelVideoFrameCallback(frameRequest);
    else cancelAnimationFrame(frameRequest);
    frameRequest = null;
}

// 偵測器壞掉時自動重新啟動，不用使用者重新整理頁面
// 常見情況：手機切到背景或鎖定螢幕，系統收回 GPU，回來後骨架就再也不出現
const MAX_FAILURES = 10;  // 連續出錯這麼多格（約 0.3 秒）才重新啟動，偶爾一格出錯不用大動作
async function restartPose(reason) {
    restarting = true;
    streamGeneration++;
    console.warn('AI 重新啟動：' + reason);
    clearPose();
    // 重新啟動後速度可能不一樣（例如 GPU 失效改用 CPU）：重新量
    resetSpeedMeter();
    // 5 秒內又壞掉，代表重新啟動也救不回來，不要一直重試
    if (performance.now() - lastRestart < 5000) {
        giveUpPose();
        return;
    }
    setPoseStatus('AI 重新啟動中…');
    try {
        await pose.restart();
    } catch (err) {
        console.error(err);
        giveUpPose();
        return;
    }
    lastRestart = performance.now();
    failures = 0;
    pipeline.reset();
    updatePerfInfo();
    restarting = false;
}

function giveUpPose() {
    poseBroken = true;
    setPoseStatus('AI 無法使用，請關閉鏡頭重開，或重新整理頁面', 'error');
}

// 清掉畫面上的骨架、標籤與儀表板
function clearPose() {
    hidePose();
    framing.reset();
    framingSound.reset();
}
function hidePose() {
    ctx.clearRect(0, 0, overlay.width, overlay.height);
    lastPose = null;
    hideLabels();
    hud.update(null);
}
const KEEP_POSE_MS = 200;  // 偵測不到人時，上一格的骨架最多再留這麼久
let lastSeen = 0;          // 最後一次偵測到人的時間

// 每一格新畫面做一次骨架偵測，並把關鍵點、連線（與編號）畫出來
// frame：requestVideoFrameCallback 提供的畫面資訊；用「第幾格」判斷是不是新畫面，
// 不用影像時間（有些瀏覽器的鏡頭影像時間不會每格都變，會漏掉畫面）
function detectPose(time, frame) {
    frameRequest = null;
    if (!currentStream) return;
    scheduleDetect();
    noteCameraFrame(frame);
    if (!pose || restarting) return;
    const lostReason = pose.lostReason();
    if (lostReason) {
        restartPose(lostReason);
        return;
    }
    const frameId = frame ? 'f' + frame.presentedFrames : video.currentTime;
    if (video.readyState >= 2) countCameraFrame(frame);
    if (video.readyState < 2 || frameId === lastVideoTime) return;
    // 背景執行緒還在算上一格：先記下「有新畫面」，算完馬上接著算最新的這一格（不排隊、也不空等下一格）
    if (detecting) {
        waitingFrame = frameId;
        return;
    }
    startDetect(frameId);
}

// 鏡頭每秒送來幾格：requestVideoFrameCallback 有「已經顯示幾格」，兩次叫醒之間送來幾格都算得到；
// 舊瀏覽器沒有，只能看影像時間有沒有變
function countCameraFrame(frame) {
    const id = frame ? frame.presentedFrames : video.currentTime;
    if (id === lastCameraFrame) return;
    const frames = frame && lastCameraFrame !== null ? Math.max(1, id - lastCameraFrame) : 1;
    lastCameraFrame = id;
    if (cameraFps.tick(performance.now(), frames)) updatePerfInfo();
}

// AI 的骨架整個亂掉、好不回來時，叫它放掉、整個畫面重新找人（12/27，js/ai/refind.js）；換動作、重開鏡頭就從頭看
// YOLO 不用：它每一格都整個找，「看得清楚」的意思也不一樣（被擋住的那一側照樣很高）
const refind = new Refind();
let refindFor = '';
let lookAgain = false;        // 下一格叫 AI 重新找
function watchLost(raw, now) {
    const key = streamGeneration + ' ' + workout.id;
    if (key !== refindFor) {
        refindFor = key;
        refind.reset();
    }
    lookAgain = seesOcclusion(currentModel()) && refind.take(raw, now, workout.id);
}

// 送一格去偵測；結果回來後畫出來，若等待期間又有新畫面，馬上接著偵測
function startDetect(frameId) {
    lastVideoTime = frameId;
    detecting = true;
    const generation = streamGeneration;
    const now = recordedTime(performance.now());
    const done = () => {
        detecting = false;
        const next = waitingFrame;
        waitingFrame = null;
        if (next !== null && next !== lastVideoTime && generation === streamGeneration && currentStream && !restarting) startDetect(next);
    };
    const again = lookAgain;
    lookAgain = false;
    pose.detect(video, now, { again }).then(result => {
        // 等結果的期間換了鏡頭、關了鏡頭或 AI 重新啟動：這一格作廢
        if (generation === streamGeneration && currentStream && !restarting) {
            measureFrame(performance.now() - now, !!result.landmarks);
            try {
                showResult(result, now);
                failures = 0;
                frameFailures = 0;
            } catch (err) {
                detectFailed(err);
            }
        }
        done();
    }, err => {
        if (generation === streamGeneration && currentStream && !restarting) {
            if (err && err.frame) frameFailed(err);
            else detectFailed(err);
        }
        done();
    });
}

// ---------- 鏡頭畫面停住了：自我修復 ----------
// 鏡頭開著、網頁在前景，卻一直沒有新畫面（iPhone 省電模式、從背景切回來時畫面可能停在最後一格；鏡頭驅動偶爾卡住）：
// 骨架、次數都停在最後一格，使用者會以為網站當掉。先試著繼續播放；還是沒有就重新開啟同一顆鏡頭（錄製中會先停止，錄到的保留）
// 重開過還是停住：不再一直重開，請使用者關掉鏡頭重開
const FROZEN = { playMs: 3000, restartMs: 8000, retryMs: 30000 };
let lastFrameKey = null;      // 上一格鏡頭畫面（看是不是新畫面）
let lastFrameAt = 0;          // 最近一次收到新畫面的時間
let frozenRestartAt = -Infinity;   // 最近一次因為畫面停住而重開鏡頭的時間
let frozenTold = false;
let frameFailures = 0;        // 連續抓不到鏡頭畫面的次數（js/ai/pose.js 的 err.frame）
function noteCameraFrame(frame) {
    const key = frame ? frame.presentedFrames : video.currentTime;
    if (key === lastFrameKey) return;
    lastFrameKey = key;
    lastFrameAt = performance.now();
    frozenTold = false;
}
function resetFrozenWatch() {
    lastFrameKey = null;
    lastFrameAt = performance.now();
    frameFailures = 0;
}
let frozenTick = performance.now();
setInterval(() => {
    // 這個檢查本身晚了很久才執行（電腦睡眠、網頁整個卡住）：那段時間沒有畫面是正常的，重新計時，不要誤判成鏡頭停住
    const tick = performance.now();
    const late = tick - frozenTick > 2500;
    frozenTick = tick;
    if (late) resetFrozenWatch();
    if (!currentStream || document.hidden || late) return;
    const idle = performance.now() - lastFrameAt;
    if (idle < FROZEN.playMs) return;
    if (video.paused) video.play().catch(() => {});
    if (idle < FROZEN.restartMs || frozenTold) return;
    fixCamera('鏡頭畫面停住 ' + Math.round(idle / 1000) + ' 秒');
}, 1000);

// 重開同一顆鏡頭；剛重開過（30 秒內）還是不行，就不再一直重開，請使用者自己關掉重開
function fixCamera(why) {
    if (demo) {
        frozenTold = true;
        setPoseStatus('示範影片停住了，請按「結束」再選一次影片', 'error');
        return;
    }
    if (performance.now() - frozenRestartAt < FROZEN.retryMs) {
        frozenTold = true;
        setPoseStatus('鏡頭畫面停住了，請關閉鏡頭再重新開啟', 'error');
        return;
    }
    frozenRestartAt = performance.now();
    console.warn(why + '，重新開啟鏡頭');
    showAutoNote('鏡頭畫面停住了，自動重新開啟鏡頭');
    startCamera(activeDeviceId(currentStream));
}

// 抓不到鏡頭畫面（不是 AI 的問題）：偶爾一格不用管，連續 10 格就當作鏡頭停住了
// 以前算成 AI 出錯，會重新啟動 AI、最後說「AI 無法使用」，其實要重開的是鏡頭
function frameFailed(err) {
    if (frameFailures === 0) console.warn(err);
    frameFailures++;
    if (frameFailures === MAX_FAILURES && !frozenTold) fixCamera('連續 ' + frameFailures + ' 格抓不到鏡頭畫面');
}

// ---------- 速度建議（js/ai/advisor.js） ----------
// 開鏡頭 3 秒後開始量，畫面裡有人的時間量滿 8 秒給一次建議；錄製中、網頁在背景時不量也不打擾

// 量得準的時候：沒在錄製、網頁在前景、開鏡頭（或換格數、從背景回來）3 秒後
function measuring() {
    return !recorder.recording && !document.hidden && performance.now() - measureFrom >= ADVICE.warmupMs;
}

// 每一格：AI 這格花了幾毫秒（送出畫面到結果回來）
function measureFrame(ms, person) {
    if (speedCard) speedCard.frame(ms, person);
    recentMs.push(ms);
    if (recentMs.length > 30) recentMs.shift();
    if (!person) return;
    lastPersonAt = performance.now();
    if (!measuring()) return;
    secondMs.push(ms);
    if (!adviceDone) speedMeter.addFrame(ms);
}

// 每一秒：AI、鏡頭每秒幾格。還沒量完：量滿就給建議（自動時直接調整）；量完之後：自動調每秒格數
function measureSecond() {
    // AI 的運算方式自己換了（11/27：YOLO 的 GPU 和 CPU 對答案對不起來，改用 CPU，js/ai/yolo-worker.js）：
    // 之前量的是 GPU 的速度，重新量（和 AI 重新啟動一樣）；測 AI 速度時一直在換模型，測完會重新量
    const compute = pose ? pose.computeMode : '';
    if (!speedOn && compute !== measuredCompute) {
        const changed = measuredCompute !== '';
        measuredCompute = compute;
        if (changed) {
            resetSpeedMeter();
            return;
        }
    }
    const ms = median(secondMs);
    secondMs.length = 0;
    // 測 AI 速度的時候（js/ui/speed-card.js）一直在換模型：不給建議、不自動調（測完換回原本的模型會重新量）
    if (speedOn || !measuring() || performance.now() - lastPersonAt > 500 || !ms) return;
    if (adviceDone) {
        if (!isAutoFps()) return;
        const rate = autoFps.second({ aiFps: fps.value, cameraFps: cameraFps.value, msPerFrame: ms }, getFrameRate(), cameraMaxFps);
        if (rate === 30) applyAutoRate(30, 'AI 跟不上每秒 60 格，改回 30 格');
        else if (rate === 60) applyAutoRate(60, 'AI 一直很有餘裕，再試每秒 60 格');
        return;
    }
    speedMeter.addSecond(fps.value, cameraFps.value);
    if (!speedMeter.ready) return;
    adviceDone = true;
    const result = speedMeter.result();
    const list = advise({ ...result, chosenFps: getFrameRate(), cameraMax: cameraMaxFps, model: currentModel() });
    console.info('速度量測：', result, list.map(item => item.key).join('、') || '設定剛好');
    // AI 模型選「自動」：用 full 跟不上就改用 lite 並記住（換完重新量，每秒格數等換完再判斷）
    const autoModel = getModelChoice() === 'auto';
    if (autoModel && currentModel() === 'full' && list.some(item => item.key === 'lite')) {
        rememberAutoModel('lite');
        switchPoseModel('lite', '自動調整：AI 用 full 跟不上，改用比較快的 lite');
        return;
    }
    // 每秒格數選「自動」：格數不用問，直接調；只剩模型的建議給使用者決定
    if (isAutoFps()) {
        if (list.some(item => item.key === 'fps60')) applyAutoRate(60, 'AI 還有餘裕，改成每秒 60 格');
        else if (getFrameRate() > 30 && list.some(item => item.action && item.action.fps === 30)) applyAutoRate(30, 'AI 跟不上每秒 60 格，改回 30 格');
    }
    const skipped = loadSkipped();
    // 選了自動的那一項（每秒格數、模型）不用問，只建議其他的
    const advice = list.find(item => !skipped.includes(item.key)
        && !(isAutoFps() && item.action && item.action.fps) && !(autoModel && item.action && item.action.model));
    // AI 全自動（11/13 整合測試找到）：人站在 2～3 公尺外不碰手機，按不到「不用了」；建議出現時會藏起 AI 全自動的卡片
    // （橫拿時兩張卡片疊在同一個地方），卡片寫的「現在數什麼」就一直看不到。所以 AI 全自動開著時不跳建議（選「自動」的照樣自己調）
    if (!advice || aiAutoAllowed()) return;
    // 選了動作：先記著，做完放在成績單最下面問（12/22）；自由模式沒有成績單，照舊跳在鏡頭畫面上
    if (tracker.counter) laterAdvice = advice;
    else showAdvice(advice);
}

// 自動調每秒格數：直接換鏡頭的格數（不用重開鏡頭），瀏覽器不支援才重開；換完重新暖機、重新累積秒數
async function applyAutoRate(rate, why) {
    const stream = currentStream;
    if (!stream || demo || rate === getFrameRate()) return;
    setAutoRate(rate);
    autoFps.clear();
    measureFrom = performance.now();
    showAutoNote('自動調整：' + why);
    recLimit.show();
    updatePerfInfo();
    try {
        await changeFrameRate(stream, rate);
    } catch (err) {
        console.warn('無法直接換每秒格數，改成重開鏡頭：', err);
        if (stream === currentStream) startCamera(activeDeviceId(stream));
    }
}

// 光線偵測（每秒一次）：太暗時在運算標籤旁邊提醒，亮了就收起來
function checkLight() {
    if (!video.videoWidth) return;
    let luma;
    try {
        lightCtx.drawImage(video, 0, 0, lightCanvas.width, lightCanvas.height);
        luma = averageLuma(lightCtx.getImageData(0, 0, lightCanvas.width, lightCanvas.height).data);
    } catch (err) {
        return;  // 讀不到畫面（極少數瀏覽器）就不判斷
    }
    const dark = lightMeter.update(luma);
    if (lightNote.hidden === dark) lightNote.hidden = !dark;
}
function resetLight() {
    lightMeter.reset();
    lightNote.hidden = true;
}

// 個人校正的說明：站直時膝蓋幾度；手機歪超過 3° 才提（量的是腿，見 js/analysis/calibrate.js 的 phoneTilt）
function calibrationText(b) {
    return '已依你的站姿校正：站直時膝蓋 ' + b.knee + '°' + (Math.abs(b.tilt) >= 3 ? '、手機傾斜約 ' + Math.round(Math.abs(b.tilt)) + '°' : '');
}

// 自動調整時在運算標籤旁邊短暫說明換了什麼（6 秒後收起來）
let autoNoteTimer = null;
function showAutoNote(text) {
    autoNote.textContent = text;
    autoNote.hidden = false;
    clearTimeout(autoNoteTimer);
    autoNoteTimer = setTimeout(() => { autoNote.hidden = true; }, 6000);
}
function hideAutoNote() {
    clearTimeout(autoNoteTimer);
    autoNote.hidden = true;
}

function showAdvice(advice) {
    shownAdvice = advice;
    adviceText.textContent = advice.text;
    adviceYes.hidden = !advice.button;
    adviceYes.textContent = advice.button || '';
    adviceNo.textContent = advice.button ? '不用了' : '知道了';
    adviceBox.hidden = false;
}

function hideAdvice() {
    shownAdvice = null;
    laterAdvice = null;
    adviceBox.hidden = true;
}
// 成績單最下面的速度建議：問要不要打開雲端同步的那次先不問（一次只問一件事），下次再說
let laterAdvice = null;
const rsAdvice = document.getElementById('rsAdvice'), rsAdviceYes = document.getElementById('rsAdviceYes'), rsAdviceNo = document.getElementById('rsAdviceNo');
let askedAdvice = null;
function askAdvice(advice) {
    askedAdvice = advice && document.getElementById('cloudAsk').hidden ? advice : null;
    rsAdvice.hidden = !askedAdvice;
    if (!askedAdvice) return;
    document.getElementById('rsAdviceText').textContent = advice.text;
    rsAdviceYes.hidden = !advice.button;
    rsAdviceYes.textContent = advice.button || '';
    rsAdviceNo.textContent = advice.button ? '不用了' : '知道了';
}
function applyAdvice(action) {
    if (!action) return;
    if (action.fps) applyFps(action.fps);
    else if (action.model) chooseModel(action.model);
}
rsAdviceYes.addEventListener('click', () => {
    applyAdvice(askedAdvice && askedAdvice.action);
    askAdvice(null);
    rsAgain.focus({ preventScroll: true });   // 按鈕收起來了：焦點到「再做一組」，下一組就用新的
});
rsAdviceNo.addEventListener('click', () => {
    if (askedAdvice) skipAdvice(askedAdvice.key);
    askAdvice(null);
    rsAgain.focus({ preventScroll: true });
});

// 重新開始量（開鏡頭、換格數、錄製、切到背景）
function resetSpeedMeter() {
    speedMeter.reset();
    autoFps.reset();
    recentMs.length = 0;
    secondMs.length = 0;
    adviceDone = false;
    measureFrom = performance.now();
    hideAdvice();
}

adviceYes.addEventListener('click', () => {
    const action = shownAdvice && shownAdvice.action;
    hideAdvice();
    applyAdvice(action);
});
adviceNo.addEventListener('click', () => {
    if (shownAdvice) skipAdvice(shownAdvice.key);
    hideAdvice();
});

// 偵測或顯示出錯：偶爾一格出錯不用大動作，連續出錯才重新啟動 AI
function detectFailed(err) {
    // 同樣的錯誤每一格都印，會塞爆主控台、拖慢速度，只印第一次
    if (failures === 0) console.error(err);
    failures++;
    if (failures >= MAX_FAILURES) restartPose('連續 ' + failures + ' 格偵測出錯');
}

// 畫出一格的偵測結果，更新角度、儀表板、提示、錄製與數據面板
// result：{ landmarks（33 點原始比例座標，沒有人時為 null）, world（3D 座標） }；now：這一格送去偵測的時間
function showResult(result, now) {
    let inFrame = false;       // 這一格全身入鏡（AI 全自動一直認不出來時才說怎麼辦）
    // 手機轉向（直拿改橫拿）時鏡頭畫面的寬高會對調，點的座標意義跟著變
    const size = video.videoWidth + 'x' + video.videoHeight;
    if (size !== videoSize) {
        if (videoSize) videoResized();
        videoSize = size;
    }
    // 畫布和影像的長寬比例相同，座標才會對齊
    const dpr = fitOverlay();
    // 排隊的那句話：上一句講完了就接著講，過時的丟掉（講完一句時也會叫，這裡是保險：有些瀏覽器講完不通知）
    speech.tick(performance.now());
    if (fps.tick(now)) {
        checkLight();
        updatePerfInfo();
        measureSecond();
    }
    // 點畫面換人（11/22，YOLO）：點的那裡有人就從頭開始跟著他；沒有人就照常跟著原本的人，寫一句說明
    if (result.focus === 'ok') personSwitched();
    else if (result.focus === 'miss') showAutoNote('點的地方沒有找到人：點在人身上才會改跟他');
    // landmarks 就是 33 個關鍵點，每點有 x、y、z（0～1 的比例座標）
    // 畫面上用平滑後的點（不抖動）；原始的點保留在 raw，之後分析資料時使用
    // 時間（now）和點都先取到錄製檔的小數位數：錄下來重播，每一個數字都和運動中一樣（js/data/recorder.js）
    const raw = recordedPoints(result.landmarks);
    watchLost(raw, now);
    // world：以公尺為單位的 3D 座標（髖部中心為原點），錄製時保存
    const rawWorld = result.world;
    // 平滑 → 擋鬼點 → 角度 → 拍攝方向（js/skeleton/pipeline.js）；沒有人或是鬼骨架時為 null
    // 用 YOLO 時照頭朝哪邊決定靠近鏡頭的那一側（11/22：YOLO 被擋住的那一側可信度也很高，見 pipeline.js）
    pipeline.nearByFacing = !seesOcclusion(currentModel());
    const processed = pipeline.process(raw, now, video.videoWidth, video.videoHeight);
    keepPose(processed, now);
    if (processed) {
        const { landmarks, angles } = processed;
        lastSeen = now;
        // 畫出來的位置往前推到「現在」（從送去偵測到現在經過的時間），骨架才不會跟在身體後面
        // 角度、提示、錄製都用沒預測的 landmarks
        const shown = PREDICT
            ? predictPose(landmarks, pipeline.smoother.velocity(), performance.now() - now, video.videoWidth, video.videoHeight)
            : landmarks;
        const shownDerived = shown === landmarks ? processed.derived : getDerivedPoints(shown);
        // 次數、動作錯誤：做錯的部位畫成紅線
        // 智慧課表剛換下一項、人還沒站好：不數，當成沒有人，骨架照畫；多做的那一下上一個動作也不算（js/analysis/plan-start.js）
        const resting = !!plan && plan.resting(now);
        const tracked = tracker.update(plan && !plan.counting(processed, now) ? null : processed, now);
        if (plan && tracked.done && !plan.counts(tracked.done)) {
            const wrong = checking() && plan.wrongView(tracked.done) ? plan.refuse() : '';
            tracker.undo(tracked);
            if (wrong) planSay(wrong);      // 體檢：側面、面對手機站錯邊（12/24）
        }
        // 測驗（12/24）：倒數完才開始算，開始以前就蹲下去的、時間到以後才站起來的那一下不算
        if (strict && tracked.done && !strict.covers(tracked.done)) tracker.undo(tracked);
        const ghost = resting ? null : shadowTick(tracked, processed, now);
        if (resting && shadowCoach) shadowTick(null, null, now);
        // 個人校正（js/analysis/calibrate.js）：站直不動約 2 秒後，依這個人調整，短暫說明
        // 正在錄製就記進錄製檔（這一格馬上會存），重播才會在同一格套用
        if (tracked.calibrated) {
            showAutoNote(calibrationText(tracked.calibrated));
            recorder.calibrated(tracked.calibrated, now);
        }
        // 重心：數字用沒預測的點；畫的記號用畫出來的點（往前預測過），才會和骨架對齊
        const balance = BALANCE.workouts.includes(workout.id) ? balanceMeter.update(processed, now) : null;
        const drawn = balance && shown !== landmarks ? balanceOf({ ...processed, landmarks: shown }) : balance;
        ctx.clearRect(0, 0, overlay.width, overlay.height);
        // 影子跟練（12/1）：影子畫在骨架下面，你的骨架永遠看得清楚
        if (ghost) drawGhost(ctx, ghostNow(ghost, shown, processed.view), dpr);
        drawSkeleton(ctx, shown, shownDerived, dpr, tracked.form.red, showLabels);
        if (drawn) drawBalance(ctx, drawn, dpr);
        // 拍攝方向（view）之後做動作判斷時使用，目前顯示在數據面板
        lastPose = { ...processed, raw, rawWorld, shown, shownDerived, balance };
        showPoseLabels();
        hud.update(landmarks, anglesHidden(processed) ? {} : angles, processed.near);
        // 依拍到的部位提示怎麼站，全身入鏡時顯示綠色「已偵測到全身」
        const framed = readyHint(framing.update(framingAdvice(landmarks, processed.width / processed.height), now), !!tracker.counter && tracker.counter.posed === true);
        const hint = resting ? awayHint() : framed;
        // 運動模式：站位沒問題時，換成計算次數的提示（例如正面拍時請側身、伏地挺身請趴下）
        const counting = workout;
        const prompt = showCount(tracked);
        // 智慧課表這一格剛換下一項：這一格的計次結果是上一項的，不拿來判斷「已經開始做了」
        const count = workout === counting ? tracked.count : null;
        watchFrame({ person: true, hint, view: processed.view.view, posed: isPosed(processed), flat: !!count && count.flat === true, value: count ? count.value : null, square: isSquare(processed) }, now);
        const told = resting ? hint : placeTick(hint, processed, count, now) || (prompt && hint.kind === 'ok' ? prompt : hint);
        if (resting) setPoseStatus(told.text, told.kind);
        else showHint(told.text, told.kind, now, hint.kind !== 'ok' || !lyingWorkout() ? null : isPosed(processed) ? 'down' : 'up');
        // 站位沒問題時才顯示動作錯誤（站位不對時先處理站位）
        // 智慧課表這一格剛換下一項（workout 換了）：這一格的錯誤是上一項的，不顯示
        // 面對手機數的時候，計次一直有一句說明：只顯示面對手機看得到的錯（12/24，膝蓋內夾）
        showForm(hint.kind !== 'ok' || workout !== counting ? null : prompt ? facingErrors(tracked.form) : tracked.form);
        inFrame = hint.kind === 'ok';
        planTick(hint.kind === 'ok', true);
        strictTick(hint.kind === 'ok' && isPosed(processed) && processed.view.view !== 'front');
    } else {
        // 偵測不到人的頭一小段時間（AI 偶爾漏掉一兩格、某個關節跳一下被擋鬼點擋掉）：保留上一格的骨架，畫面不會閃一下
        // 「未偵測到人體」的提示也和其他提示一樣，要持續一下才換上去，不會突然跳出大橫幅又馬上消失
        if (!lastPose || now - lastSeen > KEEP_POSE_MS) hidePose();
        showCount(tracker.update(null, now));
        // 影子：看不到人時不畫；太久沒看到（休息、走開）影子回到站直等
        if (shadowCoach) shadowTick(null, null, now);
        balanceMeter.update(null, now);
        showForm(null);
        const hint = framing.update(NO_PERSON, now);
        watchFrame({ person: false }, now);
        if (plan && plan.resting(now)) {
            const hint = awayHint();
            setPoseStatus(hint.text, hint.kind);      // 走開喝水：不叫他回來、不逼逼叫
        } else {
            const told = placeTick(hint, null, null, now) || hint;
            showHint(told.text, told.kind, now);
        }
        planTick(false);
        strictTick(false);
    }
    // 錄製：原始資料（未平滑、未過濾，模型輸出什麼就記什麼）＋平滑後的點（和畫面上的骨架相同），兩種都存
    // 3D 座標每一格都要處理（平滑需要連續的資料），錄製時才存
    const stableWorld = worldStabilizer.process(rawWorld, now);
    if (recorder.recording && !recorder.add(now, raw, rawWorld, processed ? processed.landmarks : null, stableWorld)) {
        stopRecording(true);
    } else if (recorder.recording && !recWarned && recorder.seconds >= recorder.maxSeconds - WARN_BEFORE_END) {
        recWarned = true;
        showRecNotice('錄製剩 ' + WARN_BEFORE_END + ' 秒', false);
    }
    // AI 自動辨識動作（11/8）：自由模式才猜（選了動作就不用猜）
    showActivity(processed, now, inFrame);
    // 手勢控制（11/8）：舉起一隻手過頭 2 秒，開始（結束）錄影
    showGesture(processed, now);
    if (now - lastPanelUpdate > 200) {
        lastPanelUpdate = now;
        if (!dataPanel.hidden) updatePanel();
        if (recorder.recording) showRecordInfo();
    }
}

// 鏡頭畫面大小改變：平滑、提示重新開始，骨架才不會從轉向前的位置滑過來
// 錄製中就自動停止：錄製檔記的是開始時的畫面大小，轉向後的資料混在同一份裡，重播時角度會算錯
function videoResized() {
    pipeline.reset();
    resetActivity();
    resetGesture();
    worldStabilizer.reset();
    framing.reset();
    if (recorder.recording) {
        stopRecording();
        recordInfo.textContent += '（畫面方向改變，已自動停止）';
    }
}

// ---------- AI 自動辨識動作（11/8，js/analysis/activity.js）：自由模式時 AI 猜你在做哪個動作，一鍵切換過去 ----------
// AI 全自動（11/9，js/analysis/auto-mode.js）：首頁「AI 全自動」開著時，選了動作也一直猜；認出另一個動作就自動換過去開始計次，
// AI 認出來之前做的那幾下也算（最近幾秒的骨架交給新的動作重算）；錄製中不換（錄製檔只記一個動作）

const activityBox = document.getElementById('activity');
const activityTitle = document.getElementById('activityTitle');
const activityText = document.getElementById('activityText');
const activitySure = document.getElementById('activitySure');
const activitySwitch = document.getElementById('activitySwitch');
const aiAutoToggle = document.getElementById('aiAutoToggle');
const activityMeter = new ActivityMeter();
const activityDisplay = new ActivityDisplay();
const aiAutoSwitch = new AutoSwitch();
const aiAutoStuck = new StuckMeter();   // 一直認不出來（12/27）
let aiAutoHint = null;                  // 正在寫的那一句（{ text, say }）
const aiAutoTold = new Set();           // 這次開鏡頭講過哪幾句：每一句只講一次，字留在卡片上
// 首頁「AI 全自動」開關：預設關（12/23 起用公開資料的真人訓練，還沒在真的手機上試過；棒式有時認不出來），會記住；實測模式不用（每一組由主持人選）
const AI_AUTO_KEY = 'aiAuto';
let aiAutoOn = false;
try { aiAutoOn = localStorage.getItem(AI_AUTO_KEY) === '1'; } catch (err) { /* 不能讀就用預設（關） */ }
aiAutoToggle.checked = aiAutoOn;
aiAutoToggle.addEventListener('change', () => {
    aiAutoOn = aiAutoToggle.checked;
    try { localStorage.setItem(AI_AUTO_KEY, aiAutoOn ? '1' : '0'); } catch (err) { /* 不能存就這次有效 */ }
    resetActivity();
    if (startPick) startPick.refresh();      // 首頁的「直接開始 · AI 認動作」
});
// 智慧課表進行中也不用：課表已經知道現在做哪一個，不用猜（真人的棒式還沒有資料可以訓練，照課表換比較穩）
const aiAutoAllowed = () => aiAutoOn && hasActivityModel() && !testMode.on && !plan && !strict;
let workoutLocked = false;   // 錄製中（setWorkoutLocked）：不能換動作
let aiAutoNote = null;         // 剛自動換過去：{ text, until }，卡片上留 3 秒
// 這次開鏡頭做過的動作（11/8 追加）：AI 全自動換一次動作，前一個就存成一次運動，總結只剩最後一個；
// 每存一個記一句（「深蹲 8 下」），結束時「這次運動」最上面列出這次做了哪些（按「開啟鏡頭」時清掉）
let aiAutoDone = [];
// 剛存好的上一個動作（11/8 追加 2）：AI 全自動換過去時先講結果（「深蹲做完 8 下，AI 評分平均 72 分」），再講「開始數伏地挺身」；
// 人站在 2～3 公尺外不用看手機，也知道剛剛做得怎樣
let aiAutoLast = null;
// 正在因為 AI 全自動換動作而存上一個動作（11/9 保養）：教練建議只寫、不唸、不問 Gemini（js/ui/coach-view.js 的 quiet）
let aiAutoSwitching = false;

// 每一格（showResult）：自由模式（或 AI 全自動開著）才猜；選了動作、看不到人、剛開始資料不到 3 秒時收起來
// （AI 全自動時一直顯示，寫現在數什麼）；只在字變了的時候改畫面（每一格都寫會一直重新排版）
// inFrame：這一格全身入鏡（一直認不出來時才說怎麼辦；沒拍到全身的先處理站位）
function showActivity(processed, now, inFrame) {
    // 智慧課表（11/14）：同一張卡片寫現在第幾項、做到了自動換哪一個
    if (plan) {
        setActivityCard(plan.title, plan.cardText(workoutLocked), '', null);
        const skip = performance.now() < skipQuiet ? '' : plan.skipText();
        if (restSkip.textContent !== skip && skip) restSkip.textContent = skip;
        restSkip.hidden = !skip;
        return;
    }
    restSkip.hidden = true;
    // 測驗（12/24）：寫現在該做什麼、剩幾秒（秒數每秒在變，放在不給螢幕閱讀器念的那一格）
    if (strict) {
        const [text, sure] = strictText(performance.now());
        setActivityCard('測驗 1 分鐘', text, sure, null);
        return;
    }
    const auto = aiAutoAllowed();
    const watching = hasActivityModel() && (workout.id === 'free' || auto);
    const guess = watching ? activityMeter.update(processed, now) : undefined;
    const shown = watching ? activityDisplay.update(guess) : null;
    if (auto) {
        const change = aiAutoSwitch.update(processed, now, shown, workout.id, !workoutLocked);
        if (change) aiAutoStart(change, now);
        // 一直認不出來：卡片寫怎麼辦，認出來才收掉；同一句用講的只講一次。錄製中不寫（那時寫的是「先停止錄製」）
        const side = !!processed && processed.view.view === 'side';
        if (workoutLocked || !aiAutoStuck.update(shown, now, inFrame && workout.id === 'free', side)) aiAutoHint = null;
        else if (!aiAutoHint) {
            aiAutoHint = stuckHint(side);
            if (!aiAutoTold.has(aiAutoHint.say)) {
                aiAutoTold.add(aiAutoHint.say);
                if (canSpeak('setup')) speech.offer('setup', aiAutoHint.say, performance.now());
                else sound.play('wrong');
            }
        }
        setActivityCard('AI 全自動', aiAutoHint ? aiAutoHint.text : aiAutoText(shown, now), '', null);
        return;
    }
    if (!shown) {
        if (!activityBox.hidden) activityBox.hidden = true;
        return;
    }
    const label = shown.label;
    const text = label === null ? '還在看你在做什麼…' : label === 'stand' ? '現在沒在做動作；開始做，AI 會猜是哪一個' : '你在做' + ACTIVITY_NAMES[label];
    const sure = label === null ? '' : '（把握 ' + Math.round(shown.confidence * 100) + '%）';
    // 猜到在做動作（不是休息）才有「切換到深蹲」：按了就和首頁選深蹲一樣（開始計次、判斷錯誤）
    setActivityCard('AI 自動辨識動作', text, sure, label !== null && label !== 'stand' ? label : null);
}
// 卡片：標題、猜的動作那段字、把握幾 %、「切換到…」的按鈕（null：沒有按鈕）
function setActivityCard(title, text, sure, switchTo) {
    if (activityTitle.textContent !== title) activityTitle.textContent = title;
    if (activityText.textContent !== text) activityText.textContent = text;
    if (activitySure.textContent !== sure) activitySure.textContent = sure;
    const canSwitch = switchTo !== null;
    if (activitySwitch.hidden === canSwitch) activitySwitch.hidden = !canSwitch;
    if (canSwitch) {
        const button = '切換到' + ACTIVITY_NAMES[switchTo];
        if (activitySwitch.textContent !== button) activitySwitch.textContent = button;
        activitySwitch.dataset.workout = switchTo;
    }
    if (activityBox.hidden) activityBox.hidden = false;
}
// 開始數（棒式是開始計時）
const startWord = w => (w.kind === 'hold' ? '開始計時' : '開始數') + w.name;
// AI 全自動時卡片上的字：剛換過去寫換成什麼（3 秒）；錄製中寫不換；認出來了、在等他真的做完寫「你在做深蹲，做完這一下就開始數」；已經在數寫現在數什麼
function aiAutoText(shown, now) {
    if (aiAutoNote && now < aiAutoNote.until) return aiAutoNote.text;
    const doing = (workout.kind === 'hold' ? '現在計時' : '現在數') + workout.name;
    if (workoutLocked) return workout.id === 'free' ? '錄製中不自動開始數（先停止錄製）' : doing + '（錄製中不自動換動作）';
    const pending = aiAutoSwitch.pending;
    if (pending) return '你在做' + ACTIVITY_NAMES[pending] + (WORKOUTS[pending].kind === 'hold' ? '，撐好就' : '，做完這一下就') + (workout.id !== 'free' ? '換過去' : WORKOUTS[pending].kind === 'hold' ? '開始計時' : '開始數');
    if (workout.id !== 'free') return doing + '；換別的動作，AI 會跟著換';
    if (!shown || shown.label === null) return '還在看你在做什麼…';
    return '現在沒在做動作；開始做，AI 認出來就自動開始數';
}
// 自動換過去：和按「切換到深蹲」一樣換動作，再把最近幾秒的骨架交給新的動作重算（AI 認出來之前做的那幾下也算）
// 重算出來的那幾下不一下一下跳提示、不一下一下講（會一下子跳好幾個），卡片上寫一句、講一句「開始數深蹲」
function aiAutoStart(change, now) {
    aiAutoLast = null;
    // 上一個動作在 AI 認出換了動作之前多數到的那幾下（其實是新的動作）拿掉，新的動作會重算（11/8 保養，auto-mode.js）
    dropRecounted(tracker, change);
    aiAutoSwitching = true;
    try {
        setWorkout(change.workout);   // 先存好上一個動作（finishSession 記下 aiAutoLast；從自由模式換過來的沒有）
    } finally {
        aiAutoSwitching = false;
    }
    if (workout.id !== change.workout) return;   // 換不過去（錄製中鎖住）
    let last = null;
    for (const f of change.frames) last = tracker.update(f.processed, f.now);
    // 重算出來的那幾下也記最低點的骨架（你這一下 vs 標準動作，11/12）
    const poses = change.frames.filter(f => f.processed).map(f => ({ t: f.now, landmarks: f.processed.landmarks, facing: f.processed.view.facing, width: f.processed.width, height: f.processed.height }));
    for (const item of tracker.items) attachPose(item, poses);
    // 這次運動從重算的第一格開始算（總結的時間）
    if (change.frames.length) sessionStart = Date.now() - Math.max(0, now - change.frames[0].now);
    if (last && last.count) showCount({ ...last, count: { ...last.count, rep: null, hold: null } });
    const done = tracker.items.length;
    const start = startWord(workout);
    // 上一個動作的結果（11/8 追加 2）：先講「深蹲做完 8 下，AI 評分平均 72 分」再講「開始數伏地挺身」，卡片也寫
    const before = aiAutoLast ? aiAutoLast.text + '；' : '';
    aiAutoLast = null;
    aiAutoNote = { text: before + start + (done ? '（AI 認出來之前做的 ' + done + (workout.kind === 'hold' ? ' 次' : ' 下') + '也算進去）' : ''), until: now + (before ? 5000 : 3000) };
    if (canSpeak('setup')) speech.offer('setup', before + start, performance.now());
    else sound.play('long');
}
// 重新開始猜（換動作、重開鏡頭、畫面轉向、開關 AI 全自動）：之前的 3 秒不算
function resetActivity() {
    activityMeter.reset();
    activityDisplay.reset();
    aiAutoSwitch.reset();
    aiAutoStuck.reset();
    aiAutoHint = null;
    aiAutoNote = null;
    activityBox.hidden = true;
}
activitySwitch.addEventListener('click', () => {
    const id = activitySwitch.dataset.workout;
    // 錄製中不能換動作（setWorkout 也不會換）：按鈕變灰、說明原因
    if (isWorkout(id) && id !== 'free') setWorkout(id);
});
onWorkoutLock(on => {
    workoutLocked = on;
    activitySwitch.disabled = on;
    activitySwitch.title = on ? '錄製中不能換動作：先停止錄製' : '';
});

// ---------- 智慧課表（11/14，js/analysis/plan.js、js/ui/plan-card.js）：照紀錄排一套，做完一項自動換下一項 ----------
// 站好多久才講「課表開始：…」：先讓「站好了」講完
const PLAN_INTRO_MS = 1200;
function planSay(text) {
    if (canSpeak('plan')) speech.offer('plan', text, performance.now());
    else sound.play('long');
}
// 這一項做到了：換下一項；錄製中不能換動作（和 AI 全自動一樣），先記著，停止錄製後再換
// 回傳有沒有換過去（換過去了，這一格剩下的畫面更新都不做：那些是上一項的）
function planReached() {
    if (workoutLocked) {
        plan.waiting = true;
        return false;
    }
    return planAdvance();
}
// 換下一項（最後一項做完換成自由模式：不再數）：和按「切換到…」一樣換動作，上一項存成一次運動；
// 先講下一個是什麼，再講上一項的分數（finishSession 記在 aiAutoLast）：「下一個：伏地挺身 8 下，趴好就開始。剛才平均 85 分」
//   12/23 以前倒過來講，要聽完「深蹲做完 10 下，AI 評分平均 85 分」約 4 秒，才知道接下來做什麼；分數只講最短的，不要蓋掉「1 下」「2 下」
function planAdvance() {
    const next = plan.next;
    const target = next ? next.workout : 'free';
    aiAutoLast = null;
    aiAutoSwitching = true;   // 教練建議只寫、不唸、不問 Gemini（人還在運動）
    planSwitching = true;
    try {
        setWorkout(target);
    } finally {
        aiAutoSwitching = false;
        planSwitching = false;
    }
    // 換不過去（剛好開始錄製）：先記著
    if (workout.id !== target) {
        plan.waiting = true;
        return false;
    }
    const said = aiAutoLast ? [aiAutoLast.average !== null ? '平均 ' + aiAutoLast.average + ' 分' : '', aiAutoLast.record ? '破紀錄了' : ''].filter(Boolean) : [];
    const result = said.length ? '。剛才' + said.join('，') : '';
    aiAutoLast = null;
    plan.advance(performance.now());
    // 次數框上面的小字換成這一項的目標（換動作的當下課表還停在上一項：上一項存紀錄時要記它的目標）
    showGoal(null);
    planSay((!next ? plan.doneSpeech() : next.rest ? restSpeech(next) : plan.speech(next, false)) + result);
    if (!next && checking()) setTimeout(() => { if (checking() && plan.finished && currentStream) closeCamera(); }, STRICT_BYE_MS);      // 體檢做完自動看結果
    return true;
}
// 輪和輪中間的休息（12/24）：不提醒站位、不數，次數框倒數；人可以走開喝水。剩 10 秒講下一項是什麼，時間到講「開始」
const RESTING = { text: '休息中', kind: 'ok' }, WARMING = { text: '暖身中', kind: 'ok' };
const awayHint = () => (plan.warming ? WARMING : RESTING);
function showRest(left) {
    gauge.number(formatSeconds(left));
    if (hudRepsName.textContent !== '休息') hudRepsName.textContent = '休息';
    hudRepsBox.classList.remove('holding', 'goal-done');
    hudRoot.classList.add('keep');      // 沒有人在畫面裡，倒數也看得到
    gauge.show({ fill: left / plan.step.rest, tone: 'front', word: '' });
    return null;
}
// 課表先暖身（12/24，js/analysis/warmup.js）：時間到自動換下一個動作，次數框倒數；不提醒站位、不數
const warmCard = setupWarmCard(document.getElementById('warmCard'), { onSkip: () => skipStep() });
function showWarm() {
    const left = plan.warm.left(performance.now());
    gauge.number(formatSeconds(left));
    if (hudRepsName.textContent !== '暖身') hudRepsName.textContent = '暖身';
    hudRepsBox.classList.remove('holding', 'goal-done');
    hudRoot.classList.add('keep');
    gauge.show({ fill: left / plan.warm.move.sec, tone: 'front', word: '' });
    return null;
}
// 課表結束（自己換了動作、關鏡頭）：暖身的卡片也收起來
function endPlan() {
    plan = null;
    warmCard.hide();
}
// 暖身完（或跳過）：馬上講第一項做什麼
function warmDone(head) {
    warmCard.hide();
    sessionStart = Date.now();       // 「做了幾分鐘」不算暖身
    plan.introduced = true;
    setActivityCard('智慧課表', plan.cardText(workoutLocked), '', null);
    showGoal(null);
    planSay(head + stepSpeech(plan.step, !head));
}
// 「跳過休息」「跳過暖身」「跳過這一項」：按畫面上的按鈕，或叫「教練，跳過」。restOnly：只跳過休息（說「不用休息」時，不能把正在做的那一項跳過）
// 回傳有沒有東西可以跳過
// 按過以後按鈕先收起來一下：同一個位置馬上變成「跳過這一項」，手快多點一下會把下一項也跳掉
const SKIP_QUIET_MS = 1500;
let skipQuiet = 0;
function skipStep(restOnly = false) {
    if (!plan) return false;
    skipQuiet = performance.now() + SKIP_QUIET_MS;
    restSkip.hidden = true;      // 馬上收起來，不等下一格
    if (plan.warming) {
        plan.warm.skip();
        warmDone('');
        return true;
    }
    if (plan.skipRest()) {
        sessionStart = Date.now();
        setActivityCard('智慧課表', plan.cardText(workoutLocked), '', null);
        planSay(stepSpeech(plan.step, false));
        return true;
    }
    if (restOnly || plan.finished) return false;
    // 這一項做不下去、不想做（12/27；動作體檢 12/24 起就有）：做了幾下還是存成一次運動，換下一項；體檢的不留
    if (checking()) plan.drop();
    plan.introduced = true;                         // 第一項就跳過的：馬上會講下一個，不用再講「課表開始」
    if (!planReached()) plan.waiting = 'skip';      // 錄製中：先記著，停止錄製就換
    return true;
}
const restSkip = document.getElementById('restSkip');
restSkip.addEventListener('click', () => skipStep());
// 每一格：ok 是站位沒問題（全身入鏡）；seen 是看得到人
function planTick(ok, seen = false) {
    if (!plan || plan.finished) return;
    const now = performance.now();
    if (plan.warming) {
        const call = plan.warm.tick(now);
        if (call && call.kind === 'done') return warmDone(call.say + '。');
        if (call) planSay(call.say);
        warmCard.show(plan.warm);
        return;
    }
    if (plan.waiting) {
        if (!workoutLocked) planAdvance();
        return;
    }
    const call = plan.restCall(now);
    if (call === 'soon') {
        if (canSpeak('plan')) speech.offer('plan', soonSpeech(plan.step), now);
        else sound.play('count');
    } else if (call === 'go') {
        sessionStart = Date.now();       // 「做了幾分鐘」不算休息
        planSay('開始');
    }
    if (plan.resting(now)) return;
    // 到位了（或已經開始做了）：卡片不用再寫「趴好就開始」
    if (!plan.arrived) plan.arrive((ok && isPosed(lastPose)) || tracker.items.length > 0);
    // 第一項：站好之後講這一項要做什麼
    if (!plan.introduced) {
        if (!ok) planOkSince = null;
        else if (planOkSince === null) planOkSince = now;
        else if (now - planOkSince >= PLAN_INTRO_MS) {
            plan.introduced = true;
            planSay(plan.speech(plan.step, true));
        }
    }
    // 體檢：停在同一項太久，再講一次要做什麼；還是沒有動靜就換下一項（12/27）
    if (!checking()) return;
    const hold = workout.kind === 'hold', busy = !!lastCount && (hold ? lastCount.lying === true : lastCount.state === 'down' || lastCount.state === 'squat');
    const stuck = plan.idle(now, seen, busy, hold ? tracker.items.length : plan.tries(tracker.items.length));
    if (stuck && stuck.next) planReached();
    else if (stuck) planSay(stuck.say);
}
// 首頁按「開始課表」：選好第一項、開鏡頭（和按四個大按鈕一樣，開鏡頭前的準備都在 #startBtn）
// warm：先暖身（12/24）
const startPlan = (steps, rounds, warm = false) => runPlan(new PlanRun(steps, rounds, warm ? new WarmUp() : null));
function runPlan(run) {
    plan = run;
    planOkSince = null;
    if (plan.finished) {
        plan = null;
        return;
    }
    planSwitching = true;
    planStarting = true;
    try {
        setWorkout(plan.step.workout);
        startBtn.click();
    } finally {
        planSwitching = false;
        planStarting = false;
    }
}

// ---------- 測驗 1 分鐘（12/24，js/analysis/strict.js）：選 AI 的畫面按「測驗 1 分鐘」；站好 → 倒數 → 60 秒 → 自動結束看成績 ----------
const STRICT_BYE_MS = 2500;      // 時間到以後多久關鏡頭：等「時間到，合格 12 下」講完
const strictCount = new RecCountdown(document.getElementById('countdown'), {
    cue: cueRecording, onLeft() {}, onStop() {},
    onGo() {
        if (!strict) return;
        tracker.restart();                 // 從第 1 下數起
        sessionStart = Date.now();
        strict.go(performance.now());
    }
});
const strictText = now => (strict.phase === 'wait' ? [lyingWorkout() ? '側面趴好、手撐好就倒數' : '側面站好就倒數', '']
    : strict.phase === 'count' ? ['準備', ''] : strict.phase === 'run' ? ['不到位的不算', '剩 ' + strict.left(now) + ' 秒'] : ['時間到，合格 ' + strict.valid + ' 下', '']);
// 每一格：ready 是站好了沒（看得到全身、側面、趴著的動作撐好了）
function strictTick(ready) {
    if (!strict) return;
    const call = strict.tick(performance.now(), ready);
    if (!call) return;
    if (call === 'count') strictCount.start(STRICT.count);
    else if (call === 'cancel') {
        strictCount.cancel();
        planSay('站好再開始');
    } else if (call.kind === 'tick') sound.play('count');      // 用嗶的，不念「3、2、1」：和「3 下」分不出來
    else planSay(call.text);
    if (call.kind === 'end') setTimeout(() => { if (strict && strict.phase === 'done' && currentStream) closeCamera(); }, STRICT_BYE_MS);
}
function endStrict() {
    if (strict) strictCount.cancel();
    strict = null;
}
// 和 startPlan 一樣：先記好是測驗，再按 #startBtn 開鏡頭
function startStrict() {
    strict = canTest(workout.id) ? new StrictRun(workout.id) : null;
    strictStarting = true;
    try {
        startBtn.click();
    } finally {
        strictStarting = false;
    }
}

// ---------- 手勢控制（11/8，js/analysis/gesture.js）：站遠舉起一隻手過頭 2 秒，開始（結束）錄影 ----------
// 首頁「手勢控制錄影」開關（預設打開，會記住）；實測模式不用（每一組由主持人按、自動錄製）
const GESTURE_KEY = 'gestureControl';
const gestureToggle = document.getElementById('gestureToggle');
const gestureNote = document.getElementById('gestureNote');
const raiseHand = new RaiseHand();
let gestureOn = true;
let gestureNoteTimer = null;
try { gestureOn = localStorage.getItem(GESTURE_KEY) !== '0'; } catch (err) { /* 不能讀就用預設（打開） */ }
gestureToggle.checked = gestureOn;
gestureToggle.addEventListener('change', () => {
    gestureOn = gestureToggle.checked;
    try { localStorage.setItem(GESTURE_KEY, gestureOn ? '1' : '0'); } catch (err) { /* 不能存就這次有效 */ }
    resetGesture();
});
// 測 AI 速度的時候不能錄影，手勢也先不用
const gestureAllowed = () => gestureOn && !strict && !testSet && !speedOn && !testSets().length;

// 每一格（showResult）：舉著 0.5 秒以上寫「✋ 再舉 1.2 秒開始錄影」，舉滿 2 秒就和錄影控制列的大圓鈕一樣
// （還沒錄就開始、倒數中取消、錄製中結束），講出來（或嗶一聲），畫面上寫 2.5 秒
function showGesture(processed, now) {
    if (!gestureAllowed()) {
        if (!gestureNoteTimer && !gestureNote.hidden) gestureNote.hidden = true;
        return;
    }
    const r = raiseHand.update(processed, now);
    const what = recorder.recording ? '結束錄影' : recCountdown.counting ? '取消倒數' : '開始錄影';
    if (r.fired) {
        gestureRecord();
        cueRecording(what, true);
        flashGesture('✋ 手勢：' + what);
        return;
    }
    if (gestureNoteTimer) return;   // 剛觸發的說明還在顯示
    const show = r.holding >= SHOW_AFTER_MS;
    const text = show ? '✋ 再舉 ' + (Math.ceil((HOLD_MS - r.holding) / 100) / 10).toFixed(1) + ' 秒' + what : '';
    if (gestureNote.textContent !== text) gestureNote.textContent = text;
    if (gestureNote.hidden === show) gestureNote.hidden = !show;
}
function gestureRecord() {
    if (recorder.recording) stopRecording();
    else if (recCountdown.counting) cancelCountdown();
    else startCountdown();
}
function flashGesture(text) {
    gestureNote.textContent = text;
    gestureNote.hidden = false;
    clearTimeout(gestureNoteTimer);
    gestureNoteTimer = setTimeout(() => {
        gestureNoteTimer = null;
        gestureNote.hidden = true;
    }, 2500);
}
// 重新開始（重開鏡頭、畫面轉向、開關手勢）：之前舉的不算
function resetGesture() {
    raiseHand.reset();
    clearTimeout(gestureNoteTimer);
    gestureNoteTimer = null;
    gestureNote.hidden = true;
}

// ---------- 運動模式：次數、計時（js/analysis/workouts.js） ----------

let toastTimer = null;

// 每一格顯示次數（棒式顯示秒數）；完成一下時顯示這一下的深度和出現過的錯誤，並唸出次數
// tracked：tracker.update 的結果；回傳要提醒使用者的話 { text, kind }（例如請側身、請趴下），沒有則為 null
function showCount(tracked) {
    const result = tracked.count;
    if (!result) return null;
    lastCount = result;
    if (plan && plan.warming) return showWarm();
    // 智慧課表輪和輪中間（12/24）：次數框倒數；最後幾秒提早開始做的，馬上換成次數
    const left = plan ? plan.restLeft(performance.now()) : 0;
    if (left && !result.reps && !result.holding) return showRest(left);
    if (left) plan.skipRest();
    let text;
    if (workout.kind === 'hold') {
        text = formatSeconds(result.seconds);
        // 姿勢對、正在計時：數字變綠；姿勢跑掉暫停時恢復白色。面對手機只計時（看不到姿勢）：數字不變綠，圈是藍色的
        const sure = result.holding && !result.front && !result.flat;
        if (hudRepsBox.classList.contains('holding') !== sure) hudRepsBox.classList.toggle('holding', sure);
        if (result.hold) finishRep(result.hold, result.hold.front ? 'front' : 'good');
        // 報時（設了目標才有）：目標換了（首頁改了、實測的一組開始或結束）就重新來
        const goal = currentGoal();
        if (holdCaller.goal !== goal) holdCaller = new HoldCaller(goal);
        const call = holdCaller.update(result.seconds);
        // 智慧課表：時間到就換下一項（講這一項的結果和下一個是什麼，不另外講「時間到」）
        // 換過去了就到這裡為止：次數框、目標已經是下一項的（showWorkout），這一格算出來的是上一項的，不能再寫上去
        // （11/15 GitHub 的測試抓到：換過去的那一格次數框又被寫回上一項的次數、標成做到目標，下一格才變回 0）
        // 錄製中換不了：照常講「時間到」
        const reached = !!call && call.kind === 'done' && !!plan && plan.reached(workout.id, result.seconds);
        // 破紀錄（12/24）：比以前最久的那一次還久的那一秒說；正在倒數「3、2、1」時不插話，等「時間到」一起說
        const broke = breaksRecord(Math.floor(result.seconds)) && !(call && call.kind === 'countdown') && recordWatch.take();
        if (broke) showRepToast(['新紀錄', '', '以前最久 ' + formatSeconds(recordWatch.best)], 'good');
        if ((reached || (plan && result.hold && plan.stopped(result.hold))) && planReached()) return null;
        if (call) sayGoal(broke ? { ...call, text: call.text + '，新紀錄' } : call);
        else if (broke && canSpeak('count')) speech.offer('count', '新紀錄', performance.now());
    } else {
        if (result.rep) {
            // 正面數的那一下（12/14）沒有深度：提示、語音都只說第幾下
            finishRep(result.rep, result.rep.front ? 'front' : result.rep.depth);
            if (plan && plan.reached(workout.id, result.reps, tracker.items) && planReached()) return null;
            if (checking()) checkMore(result.reps);
        } else if (result.missed && checking()) {
            if (checkMiss(result)) return null;
        } else if (result.missed && !(strict && !strict.covers(result.missed))) missRep();
        // 測驗只寫合格的幾下；體檢連太淺的也算
        text = String(strict ? strict.valid : testSet && recorder.recording ? setReps(testSet) : repsDone(result));
    }
    gauge.number(text);
    const done = showGoal(result);
    // 深度計：往下蹲圈跟著填滿，到位變綠；下面寫還差多少（js/analysis/depth-gauge.js）
    gauge.show(workout.kind === 'hold' ? holdGauge(result, currentGoal(), workout.gauge)
        : repGauge(result, tracker.counter.config, workout.gauge, done));
    return result.prompt ? { text: result.prompt, kind: result.promptKind } : null;
}

// 這一刻破紀錄了沒（12/24，js/analysis/record.js）；示範影片、實測不存紀錄，不看。新的一組（或換了動作）重新拿以前最多的來比
let recordFor = '';
function breaksRecord(value) {
    const now = workout.id + sessionStart;
    if (now !== recordFor) recordWatch.start(demo || testMode.on || checking() ? null : bestBefore(workout.id, loadHistory()));
    recordFor = now;
    return recordWatch.update(value, tracker.items);
}

// 你這一下 vs 標準動作（11/12，js/ui/pose-compare.js）：最近 8 秒每一格的骨架（一下最多約 8 秒：更久的那一下記不到最低點，就不畫）
// 每一下做完時找最低點（rep.bottom）那一格記在這一下（rep.pose，只在畫面上用，不存進紀錄、不上傳）
const POSE_KEEP_MS = 8000;
const recentPoses = [];
function keepPose(processed, now) {
    if (processed) recentPoses.push({ t: now, landmarks: processed.landmarks, facing: processed.view.facing, width: processed.width, height: processed.height });
    while (recentPoses.length && now - recentPoses[0].t > POSE_KEEP_MS) recentPoses.shift();
}
// 最低點前後 0.2 秒內最近的那一格（中間漏掉幾格也找得到；找不到就不記）
function attachPose(rep, list) {
    if (!rep || rep.pose || typeof rep.bottom !== 'number') return;
    const at = rep.bottom * 1000;
    let best = null;
    for (const f of list) if (!best || Math.abs(f.t - at) < Math.abs(best.t - at)) best = f;
    if (best && Math.abs(best.t - at) <= 200) rep.pose = best;
}

// 完成一下（或一次棒式）：顯示提示（含這一下出現過的錯誤）、講出來
// 有錯誤時，深度到位也用黃色（提醒還有地方要改）
function finishRep(rep, depth) {
    const judge = strict ? strict.judge(rep) : null;      // 測驗：這一下算不算（12/24）
    const shorts = (rep.errors || []).map(errorShort);
    const kind = judge && judge.ok ? 'good' : judge && depth !== 'shallow' ? 'close' : shorts.length && (depth === 'good' || depth === 'front') ? 'close' : depth;
    const similar = rep.similarity === null || rep.similarity === undefined ? '' : ' · 相似 ' + rep.similarity + '%';
    // 疲勞提醒（10/28，js/analysis/fatigue.js）：做到第 6 下以後越來越淺就提醒一次（畫面和講話）；
    // 這一下有錯誤時先講錯誤（比較要緊），等沒有錯誤的那一下再提醒
    // 正面數的也提醒（12/27）：沒有角度，看往下多少；真人面對手機的 120 組，沒有一組正常做的會被提醒
    const tired = workout.kind === 'reps' && !shorts.length ? fatigueWatch.check(workout.id, tracker.items) : null;
    // 動作流暢度（10/29，js/analysis/fluency.js）：這一下中途卡住，提示寫出來（不講話：說話規則只講要緊的）
    const stall = rep.stalls > 0 ? ' · 卡了一下' : '';
    // 下去太快、像掉下去（12/24，js/analysis/phases.js）：寫在做錯了什麼那一行，但是不算錯誤（顏色、分數都不變）；連續兩下才講
    const fast = workout.kind === 'reps' && dropped(workout.id, rep);
    // AI 判斷（11/7，js/analysis/ai-judge.js）：提示的第二行寫 AI 模型判成什麼（「AI：做對（97%）」），和規則判的不一樣時藍色
    // 只寫在畫面上、不講話（講話只講要緊的；AI 現在是用合成資料訓練的示範）；這個動作沒有模型就沒有這一行
    // 你這一下 vs 標準動作（11/12）：記下這一下最低點那一格的骨架，總結畫分數最差的那一下
    attachPose(rep, recentPoses);
    // AI 動作評分（11/10）：同一行後面寫這一下幾分（0～100，和重播分析的「AI 評分」一樣）
    const judged = judgeRep(workout.id, rep);
    const score = judged ? repScore(workout.id, rep, judged.ai) : null;
    const ai = judged ? { text: 'AI：' + judgeCell(judged.ai) + (score === null ? '' : ' · ' + score + ' 分'), differ: judged.ai.label !== judged.rule } : null;
    // 影子跟練（12/1）：這一下和影子同步幾分、差在哪（提示多一行；總結寫平均、最好、最差）；影子這一下沒在帶就沒有
    const synced = shadowCoach ? shadowCoach.rate(rep.start * 1000, rep.end * 1000) : null;
    if (synced) shadowScores.push({ n: rep.n, ...synced });
    // 圈亮一下這一下的顏色、數字彈一下（和提示同一個顏色）：不看提示的字也知道算了、好不好
    gauge.bank(kind);
    // 三行：第幾下多深、做錯了什麼（或越來越淺）、其他（卡了一下、相似幾 %）
    const wrong = [shorts.join('、'), tired ? TIRED_WORDS[tired] : '', fast ? FAST.short : ''].filter(Boolean).join(' · ');
    // 破紀錄（12/24）：做錯、太淺的那一下不說，等做好的那一下
    const record = workout.kind === 'reps' && !strict && breaksRecord(rep.n) && !wrong && depth !== 'shallow' && recordWatch.take();
    // 要提醒的錯誤（同一種連續兩下才講）；剛才提醒過、這一下沒有了的：說「改好了」（12/24）。這一下看不到的（例如轉成面對手機）不算改好
    //   實測的一組不講話、也不說改好了：錄的時候不能影響做的人（「提示有沒有用」有提示的那一組除外）
    const cues = workout.kind === 'reps' && !hushed() && !strict ? errorStreak.update([...(rep.errors || []), ...(fast ? [FAST.id] : [])]) : [];
    const fixed = cues.length || hushed() ? [] : errorStreak.fixed.filter(id => (id === FAST.id ? !rep.front : canSee(workout.id, id, rep)));
    showRepToast([judge ? (judge.ok ? '合格 ' + judge.n + ' 下' : '不算：' + judge.why) : workout.toast(numbered(rep)), judge ? '' : wrong, (stall + similar).replace(/^ · /, '')], kind, ai, rateText(synced) || null,
        record ? '新紀錄，以前最多 ' + recordWatch.best + ' 下' : fixed.length ? fixed.map(id => (id === FAST.id ? FAST.short : errorShort(id))).join('、') + '改好了' : null);
    if (judge) sayJudge(judge);
    else sayRep(rep, depth, { tired, score, cues, record, fixed: fixed.length > 0 && !wrong });
}

// 太淺、沒有算的那一下（12/27，js/analysis/reps.js 的 tried）：次數不變、不記成一下，但是要說，不然新手會以為網站壞了
function missRep() {
    const again = depthStreak.update('shallow').again ? DEPTH_AGAIN[workout.id] : '';
    showRepToast([NOT_COUNTED, strict ? '' : '再蹲低一點才算', ''], 'shallow');      // 測驗不教怎麼改
    if (hushed()) return;
    speech.started();
    // 測驗：只講錯誤時也說，不講話時「逼逼」（和 sayJudge 一樣）
    const line = strict ? { kind: 'form', text: NOT_COUNTED } : missLine(voiceMode, again);
    if (line && canSpeak(line.kind)) speech.offer(line.kind, line.text, performance.now());
    else if (strict) sound.play('wrong');
}

// 動作體檢：太淺、平常不算的那一下，一樣算進這一項、一樣報第幾下（12/27，js/analysis/checkup.js）；站錯邊的不算、說怎麼站。回傳換到下一項了沒有
function checkMiss(result) {
    const wrong = plan.miss(result.missed);
    if (wrong) {
        planSay(wrong);
        return false;
    }
    const n = repsDone(result);
    gauge.bank('shallow');
    showRepToast(['第 ' + n + ' 下 · 太淺', '', ''], 'shallow');
    speech.started();
    if (canSpeak('count')) speech.offer('count', n + ' 下', performance.now());
    if (plan.reached(workout.id, result.reps, tracker.items) && planReached()) return true;
    checkMore(result.reps);
    return false;
}
// 這一項做了幾下：體檢連太淺、平常不算的也算
const repsDone = result => (checking() ? plan.tries(result.reps) : result.reps);
// 弓箭步做滿 6 下還看不出左右：請他再各做 1 下
function checkMore(reps) {
    const more = plan.more(reps);
    if (more) planSay(more);
}

// 測驗的每一下（12/24）：合格報第幾下，不算的說為什麼。只講錯誤時合格的「叮」一聲；不講話時合格「叮」、不算「逼逼」
function sayJudge({ ok, n, why }) {
    speech.started();
    const kind = ok ? 'count' : 'form';
    if (canSpeak(kind)) speech.offer(kind, ok ? n + ' 下' : '不算，' + why, performance.now());
    else sound.play(ok ? 'ok' : 'wrong');
}

// 一下做完的空檔才講話（js/ui/speech-plan.js）：「3 下」＋最多一個提醒；同一種錯誤連續兩下才講
// 棒式撐完一次：「撐了 30 秒」（棒式的錯誤在撐的時候講，見 showForm）
// score：這一下的 AI 評分（首頁勾了「每一下也唸 AI 分數」才唸，11/14）
// cues：這一下要提醒的錯誤（包括下去太快）；提醒了還是一樣，下一次換一種說法（form.js 的 cueWords）
// record：這一下破紀錄（12/24）；fixed：剛才提醒的改好了
function sayRep(rep, depth, { tired = null, score = null, cues = [], record = false, fixed = false } = {}) {
    speech.started();
    if (checking() && workout.kind === 'reps' && canSpeak('count')) speech.offer('count', numbered(rep).n + ' 下', performance.now());
    if (hushed()) return;
    let line;
    if (workout.kind === 'hold') {
        // 整次都沒一直線（0 秒）：說沒有計時，不說「撐了 0 秒」
        const sec = Math.floor(rep.seconds);
        line = voiceMode === 'full' ? { kind: 'count', text: sec ? '撐了 ' + sec + ' 秒' : '這次身體沒有一直線，沒有計時' } : null;
    } else {
        const words = cues.map(id => (id === FAST.id ? FAST : errorRule(workout.id, id))).filter(Boolean).map(rule => cueWords(rule, errorStreak.times(rule.id), rep.kneel === true));
        const low = depthStreak.update(depth);
        // 疲勞提醒和錯誤一樣講（「8 下，越來越淺了」；只講錯誤時也講）：這一下沒有錯誤才會有
        if (tired) words.push(TIRED_WORDS[tired]);
        // 做到目標的那一下：「10 下，完成目標」（這一下的提醒下一下再講；錯誤一直沒改會再提醒）
        const done = repGoalText(rep.n, currentGoal());
        if (done) {
            // 智慧課表：馬上要換下一項，那一句會講這一項做完幾下（錄製中換不了時照常講「完成目標」）
            if (!(plan && !workoutLocked)) sayGoal({ kind: 'done', text: done + (record ? '，新紀錄' : '') });
            return;
        }
        line = repLine(voiceMode, numbered(rep).n, depth, words, scoreVoiceOn ? score : null, record, { fixed, deep: low.deep, low: low.again ? DEPTH_AGAIN[workout.id] : '' });
    }
    if (line && canSpeak(line.kind)) speech.offer(line.kind, line.text, performance.now());
}

// 目標的提醒（js/analysis/goal.js）：倒數、時間到、完成目標在「只講錯誤」時也講；每 10 秒報時只有完整語音才講
// 不能講話（選了不講話、瀏覽器不能講）時：倒數每秒短嗶、到了長嗶，和錄製倒數一樣；報時不嗶（每 10 秒嗶一聲聽不出是什麼）
// 倒數每秒一個數字，0.9 秒內沒講出來就過時了，不講（和錄製倒數一樣）
function sayGoal(call) {
    const kind = call.kind === 'tick' ? 'count' : 'goal';
    if (canSpeak(kind)) speech.offer(kind, call.text, performance.now(), call.kind === 'countdown' ? 900 : undefined);
    else if (call.kind !== 'tick') sound.play(call.kind === 'countdown' ? 'count' : 'long');
}

// 次數框上面的小字：設了目標時寫「目標 10」「目標 1:00」（沒設寫動作名稱，和以前一樣），做到了變綠
// result：這一格的次數或秒數（tracker.update 的 count），沒有時只換字；回傳做到目標了沒有
function showGoal(result) {
    const goal = currentGoal();
    const label = strict && strict.phase !== 'wait' ? formatSeconds(strict.left(performance.now())) : goal === null ? workout.name : goalLabel(workout.id, goal);
    if (hudRepsName.textContent !== label) hudRepsName.textContent = label;
    const done = goal !== null && !!result && (workout.kind === 'hold' ? holdCaller.done : repsDone(result) >= goal);
    if (hudRepsBox.classList.contains('goal-done') !== done) hudRepsBox.classList.toggle('goal-done', done);
    return done;
}

// 動作錯誤：畫面上方紅字（只顯示第一個）
// 紅字和每一下的提示在同一個位置：剛做完一下時先讓那一下的提示顯示完（2.5 秒，裡面也寫了這一下的錯誤），之後紅字才回來
// 講話：計次的動作等一下做完才講（sayRep）；棒式沒有「一下」，錯誤持續 2 秒才講（js/ui/speech-plan.js 的 LastingError）
let formShown = new Set();
// 說出原因：這次紅字出現以來最嚴重的數字（每一格都換數字的話會一直跳，站遠看不清楚）
const whyPeak = new Map();
function showForm(formResult) {
    const errors = formResult ? formResult.errors : [];
    if (workout.kind === 'hold') {
        for (const id of lastingError.update(errors.map(e => e.id), performance.now())) {
            const words = cueWords(errors.find(e => e.id === id), lastingError.times(id), !!formResult.m && formResult.m.kneel === true);
            if (!hushed() && canSpeak('form')) speech.offer('form', words, performance.now());
        }
        // 提醒過、改好了，而且還在撐（12/24）：說一聲，撐的人才知道現在這樣是對的；站起來、走出畫面紅字也會不見，那不算
        if (lastingError.fixed.length && formResult && lastCount && lastCount.holding && !hushed() && canSpeak('count')) speech.offer('count', '改好了，繼續撐', performance.now());
    }
    formShown = new Set(errors.map(e => e.id));
    for (const id of [...whyPeak.keys()]) if (!formShown.has(id)) whyPeak.delete(id);
    const values = formResult ? formResult.values : {};
    for (const e of errors) if (values[e.id] !== undefined && !(whyPeak.get(e.id) >= values[e.id])) whyPeak.set(e.id, values[e.id]);
    const text = errors.length ? errors[0].text : '';
    const why = errors.length ? whyText(errors[0], whyPeak.get(errors[0].id)) : '';
    if (formTipText.textContent !== text) formTipText.textContent = text;
    if (formWhy.textContent !== why) formWhy.textContent = why;
    formWhy.hidden = !why;
    const hidden = !text || !dataPanel.hidden || !repToast.hidden;
    if (formTip.hidden !== hidden) formTip.hidden = hidden;
}

// kind：'good' 綠、'close' 黃、'shallow' 紅；ai：AI 判斷那一行 { text, differ }（11/7），沒有時 null
// shadow：影子跟練那一行（12/1，「跟練 92 分」），沒有時 null；record：破紀錄那一行（12/24），沒有時 null
// parts：[第一行, 做錯了什麼, 其他]；接起來的字和以前一樣（「第 2 下 · 再低 17° · 上身前傾 · 相似 87%」），畫面上分三行
function showRepToast([main, wrong, more], kind, ai = null, shadow = null, record = null) {
    // 數據面板打開時，大字儀表板也是收起來的（近距離看數字用），提示也不顯示，避免疊在面板上
    if (!dataPanel.hidden) return;
    formTip.hidden = true;
    repToast.replaceChildren();
    for (const [text, name] of [[main, 't-main'], [wrong, 't-err'], [more, 't-more']]) {
        if (!text) continue;
        const line = document.createElement('span');
        line.className = name;
        if (name !== 't-main') {
            const dot = document.createElement('span');
            dot.className = 't-dot';
            dot.textContent = ' · ';
            line.append(dot);
        }
        line.append(text);
        repToast.append(line);
    }
    if (ai) {
        const line = document.createElement('span');
        line.className = 'ai-toast' + (ai.differ ? ' ai-differ' : '');
        line.textContent = ai.text;
        // 前面空一格：畫面上換行看不出來，螢幕閱讀器念的時候「相似 96%」和「AI」才不會連在一起
        repToast.append(' ', line);
    }
    if (shadow) {
        const line = document.createElement('span');
        line.className = 'shadow-toast';
        line.textContent = shadow;
        repToast.append(' ', line);
    }
    if (record) {
        const line = document.createElement('span');
        line.className = 'record-toast';
        line.textContent = record;
        repToast.append(' ', line);
    }
    repToast.className = kind;
    repToast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { repToast.hidden = true; }, 2500);
}

// 講話的狀態重新開始：排隊的不講、正在講的停掉、錯誤連續幾下重新算
function resetSpeech() {
    speech.clear();
    voice.stop();
    errorStreak.reset();
    depthStreak.reset();
    lastingError.reset();
}

function resetCounter() {
    tracker.reset();
    fatigueWatch.reset();
    balanceMeter.reset();
    holdCaller = new HoldCaller(workout.kind === 'hold' ? currentGoal() : null);
    formTip.hidden = true;
    formShown.clear();
    resetSpeech();
    gauge.number(workout.kind === 'hold' ? '0:00' : '0');
    gauge.reset();
    hudRepsBox.classList.remove('holding');
    clearTimeout(toastTimer);
    repToast.hidden = true;
    // 影子跟練：新的一次運動，同步分重新記；影子回到站直等
    shadowScores.length = 0;
    if (shadowCoach) shadowCoach.reset();
    // 語音對話：問「幾下了」時從 0 開始
    lastCount = null;
}

// 鏡頭中斷（重開鏡頭）：進行中的這一下作廢、提示收起來，已經做完的次數保留
function interruptCounter() {
    tracker.interrupt();
    // 影子：鏡頭重開時回到站直等（不然重開後影子接著上一輪的節奏，對不上）
    if (shadowCoach) shadowCoach.reset();
    formTip.hidden = true;
    formShown.clear();
    resetSpeech();
    clearTimeout(toastTimer);
    repToast.hidden = true;
}

// ---------- 運動總結（js/analysis/session.js） ----------

// 一次運動結束（關鏡頭、換動作、關網頁）：存成紀錄，首頁顯示這次的總結和上一次比較
function finishSession() {
    // 棒式撐到一半就結束：撐到現在的算一次
    if (workout.kind === 'hold' && tracker.counter.current) tracker.interrupt();
    // 動作體檢（12/24）：記這一項量到什麼，不存成一次運動：做 5 下是為了量，拿去和平常的比、排課表都不對
    if (checking()) {
        if (plan.step && plan.step.workout === workout.id) plan.record(tracker.items);
        sessionStart = Date.now();
        resetCounter();
        return;
    }
    const record = recordFor === workout.id + sessionStart && recordWatch.broken;   // 這一組破紀錄了：智慧課表換下一項時講
    const s = summarize(workout.id, tracker.items, sessionStart, Date.now());
    // 每一下的圖表（10/27）：紀錄裡只存總結的數字，所以只畫剛做完的這一次；要在下面清掉計次之前算
    const series = s ? repSeries(workout.id, tracker.items) : null;
    // AI 判斷（11/7）：AI 判成哪幾種各幾下、和規則一樣幾下；和重播分析那一句同一個寫法（aiLine）。只在畫面上，不存進紀錄、不上傳
    // AI 動作評分（11/10）：平均幾分、最好、最差的是第幾下（scoreLine，和重播分析那一句一字不差）
    const judged = s ? judgeReps(workout.id, tracker.items) : null;
    const ai = s ? aiLine(workout.id, tracker.items, judged) : '';
    const score = s ? scoreLine(workout.id, tracker.items, judged) : '';
    const average = s ? scoreAverage(workout.id, tracker.items, judged) : null;   // AI 全自動換動作時講（11/8 追加 2）
    // AI 解釋（11/11）：分數最差的那一下 AI 為什麼這樣判（explainLine，和重播分析那一句一字不差）
    const explain = s ? explainLine(workout.id, tracker.items, judged) : '';
    // 你這一下 vs 標準動作（11/12）：同一下（分數最差的）最低點的骨架
    const k = s ? worstIndex(workout.id, tracker.items, judged) : -1;
    const posed = k >= 0 ? tracker.items[k].pose : null;
    const compare = posed ? { pose: userFigure(workout.id, posed.landmarks, posed.width, posed.height, posed.facing), n: tracker.items[k].n } : null;
    // 影子跟練（12/1）：這次每一下的同步分（resetCounter 會清掉，先算好）
    const shadow = s ? shadowLine(shadowScores, shadowPanel.tempo) : '';
    // 這次的目標記進總結（「目標 10 下：達成」）；只存在這台裝置，不上傳雲端（js/cloud/sync.js 的白名單沒有）
    const goal = currentGoal();
    if (s && goal !== null) s.goal = goal;
    // 測驗考完才算成績；中途按「結束」的當成平常的運動
    if (s && strict && strict.phase === 'done') s.strict = strict.result;
    setGoal = null;
    // 成績單（12/22）：每一下做得怎樣（一個字母）、AI 評分平均也記進這台裝置的紀錄，以後點開舊的紀錄看得到圓環和分數；不上傳雲端
    // items 是這次每一下的複本：resetCounter 會清掉計次，成績單點長條時還要用
    const items = tracker.items.slice();
    if (s) {
        if (workout.kind === 'reps' && tracker.counter.misses.length) s.misses = tracker.counter.misses.length;
        s.marks = marksOf(workout.id, items);
        if (average !== null) s.score = average;
    }
    const card = s ? { items, scores: items.map((r, i) => (judged && judged[i] ? repScore(workout.id, r, judged[i].ai) : null)), judged, worst: k, earlier: loadHistory() } : null;
    sessionStart = Date.now();
    resetCounter();
    if (!s) return;
    if (aiAutoAllowed() || plan) {
        aiAutoDone.push({ workout: s.workout, count: s.count, best: s.best });
        const did = WORKOUTS[s.workout].name + '做完 ' + s.count + (WORKOUTS[s.workout].kind === 'hold' ? ' 次，最久 ' + Math.floor(s.best) + ' 秒' : ' 下');
        aiAutoLast = { text: did + (average === null ? '' : '，AI 評分平均 ' + average + ' 分'), average, record };
    }
    // 示範影片（10/26）：不是自己運動，不存進運動紀錄、不上傳雲端、不和上一次比；總結照樣顯示
    if (demo) {
        showSummary(s, null, { fromDemo: true, series, goal, ai, score, explain, compare, shadow, card });
        return;
    }
    const previous = saveSession(s);
    runSessions.push(s);
    showSummary(s, previous, { series, goal, ai, score, explain, compare, shadow, card });
    // 智慧課表：紀錄多了一筆，下次的課表跟著重排
    planCard.refresh();
    // 雲端同步：上傳這一筆、還沒打開也還沒問過時在總結下面問一次（js/ui/cloud-panel.js）
    cloudPanel.afterSession();
}

// 首頁正在顯示的總結（填實際次數後重新寫一次總結用）
let shownSummary = null;
const repChart = document.getElementById('repChart');
const fatigueBox = document.getElementById('fatigueBox');
const fluencyBox = document.getElementById('fluencyBox');
const stabilityBox = document.getElementById('stabilityBox'), sidesBox = document.getElementById('sidesBox');
const aiSummaryBox = document.getElementById('aiSummaryBox');
const scoreSummaryBox = document.getElementById('scoreSummaryBox');   // AI 動作評分（11/10）
const explainSummaryBox = document.getElementById('explainSummaryBox');   // AI 解釋（11/11）
const shadowSummaryBox = document.getElementById('shadowSummaryBox');   // 影子跟練（12/1）
const poseCompareBox = document.getElementById('poseCompareBox');   // 你這一下 vs 標準動作（11/12）
const autoSummaryBox = document.getElementById('autoSummaryBox');   // AI 全自動這次做了哪些動作（11/8 追加）
// 成績單（第二輪打磨 1，12/22）：上半部、首頁「上次的成績」、點長條看那一下
const resultRoot = document.getElementById('resultScreen');
const rsAgain = document.getElementById('rsAgain');
const repPick = document.getElementById('repPick');
const lastCardEl = document.getElementById('lastCard');
const byId = id => document.getElementById(id);
const scoreCard = setupScoreCard({
    name: byId('rsName'), when: byId('rsWhen'), week: byId('rsWeek'), ring: byId('rsRing'), big: resultRoot.querySelector('.rs-big'), count: byId('rsCount'), unit: byId('rsUnit'), goal: byId('rsGoal'), goalText: byId('rsGoalText'),
    legend: byId('rsLegend'), tiles: byId('rsTiles'), news: byId('rsNews'), newsText: byId('rsNewsText'),
    fix: byId('rsFix'), fixHead: byId('rsFixHead'), fixTitle: byId('rsFixTitle'), fixWhy: byId('rsFixWhy')
});
const lastCard = setupLastCard({ card: lastCardEl, ring: byId('lastRing'), title: byId('lastTitle'), sub: byId('lastSub'), week: byId('lastWeek'), weekText: byId('lastWeekText') }, { onOpen: openLast });
const drillRow = setupDrillRow({ row: byId('rowDrill'), box: byId('drillBox'), jump: byId('rsHow') });   // 怎麼練（12/24）
let againTest = false;     // 剛考完：「再做一組」換成「再考一次」（12/24）
let againPlan = null;      // 課表做完了：「再做一組」換成「再做一次課表」{ steps, rounds }（12/24；以前會變成自由模式，不計次）
// 還能再做幾下（12/24）：答案記進這次開鏡頭做的每一筆（智慧課表一次好幾筆），「下次可以試試」、固定的教練建議、課表跟著換成同一個數字
let runSessions = [];
const nextSetRow = setupNextSet({
    root: resultRoot, box: byId('rsNext'), ask: byId('rsAsk'), text: byId('rsAskText'), picks: byId('rsPicks'), next: byId('rsPlan'), line: byId('rsPlanLine'),
    why: byId('rsPlanWhy'), rest: byId('rsRest'), restTime: byId('rsRestTime'), again: byId('rsRepick')
}, {
    onAnswer(effort) {
        saveEffort(runSessions, effort);
        const { s, series, card } = shownSummary, facts = factsOf(s, series, card.earlier, card.items);
        const fix = topFix(facts, card.items);
        scoreCard.fix(fix);
        drillRow.show(pickDrill(facts, fix));      // 說「快做到底了」、又做不多：換成簡單的版本
        if (!coach.enabled()) coach.show(facts, { quiet: true });
        planCard.refresh();
        showHistory();
    },
    // 休息夠了：人可能走開喝水，出個聲；切到別的 App 時不吵
    onRested() {
        if (document.hidden) return;
        if (canSpeak('setup') && !voice.busy) voice.speak('休息夠了，可以做下一組');
        else sound.play('ok');
    }
});
// 這一組要給教練看的數字；「下次做幾下」照今天做得最多的那一組算（js/analysis/sets.js 的 lastBest），和智慧課表一樣
const factsOf = (s, series, earlier, items = []) => coachFacts(s, series, { ...(lastBest(s.workout, [...earlier, s]) || {}), fatigue: fatigueOf(fatigueSeries(s.workout, items)) });
let resultReady = false;     // 這次開鏡頭有沒有做出成績：按「結束」要不要打開成績單
// 首頁「上次的成績」：剛做完的那一次有每一下的姿勢，直接打開；重新整理過就用存著的數字
function openLast() {
    const list = loadHistory(), last = list[list.length - 1];
    if (!last) return;
    if (shownSummary && shownSummary.card && shownSummary.s.date === last.date && shownSummary.s.workout === last.workout) resultScreen.open();
    else openRecord(last);
}
// 點開以前的一次：和它前一次同一個動作的比
function openRecord(s) {
    const earlier = loadHistory().filter(x => x.date < s.date);
    showSummary(s, previousOf(s, earlier), { old: true, card: { items: [], scores: [], judged: null, worst: 0, earlier } });
    resultScreen.open();
}
// 分享（11/14 只有文字；12/22 加上成績圖卡，js/ui/share-dialog.js）：文字是把畫面上這幾行整理成一段（js/analysis/share-text.js）；按了才傳出去
const shareRow = document.getElementById('shareRow');
const shareBtn = document.getElementById('shareBtn');
const shareNote = document.getElementById('shareNote');
const shareEl = id => document.getElementById('share' + id);
const shareDialog = setupShareDialog({
    dialog: shareEl('Dialog'), image: shareEl('Image'), send: shareEl('Send'), sendText: shareEl('SendText'), save: shareEl('Save'),
    words: shareEl('Words'), note: shareEl('State'), close: shareEl('Close')
}, { back: backStack() });
shareBtn.addEventListener('click', () => {
    if (!shownSummary) return;
    const { s, series, card } = shownSummary, url = location.origin + location.pathname.replace(/[^/]*$/, '');
    const texts = selector => [...document.querySelectorAll(selector)].map(el => el.textContent);
    const text = shareText({
        date: s.date,
        // 「（每個動作各存成一次運動，下面是最後一個）」是給看這一頁的人的說明，分享出去的不用
        list: autoSummaryBox.hidden ? '' : autoSummaryBox.textContent.replace(/（每個動作各存成一次運動，下面是最後一個）$/, ''),
        lines: texts('#summaryLines li'),
        // 影子跟練的同步分（12/1）也一起分享：和 AI 評分一樣是一句分數
        ai: [scoreSummaryBox, shadowSummaryBox].filter(box => !box.hidden).map(box => box.textContent),
        advice: document.getElementById('coachAdvice').hidden ? [] : texts('#coachLines li'),
        url
    });
    if (!shareDialog.supported) {
        shareOrCopy(text, shareBtn, shareNote);
        return;
    }
    const plan = cardPlan({ s, marks: savedMarks(s), score: savedScore(s), items: card.items, scores: card.scores, earlier: card.earlier, sway: shortStability(stabilityOf(series, s.workout)) });
    shareDialog.open({ plan, items: card.items, text, url: url.replace(/^https?:\/\//, '').replace(/\/$/, '') });
});
// series：每一下的圖表要畫的（js/analysis/rep-series.js）；goal：這次的目標（棒式的圖畫目標線）
// ai：AI 判斷那一句（js/analysis/ai-judge.js 的 aiLine，不含句號；這個動作沒有模型時 ''）
// score：AI 動作評分那一句（11/10，ai-judge.js 的 scoreLine，不含句號；沒有時 ''）；explain：AI 解釋那一句（11/11，explainLine）
// compare：你這一下 vs 標準動作（11/12）{ pose（userFigure 的結果）, n（第幾下） }，沒有時 null
// shadow：影子跟練那一句（12/1，shadow.js 的 shadowLine，不含句號；沒開時 ''）
// card（12/22）：成績單要的 { items（每一下）, scores（每一下的 AI 評分）, judged, worst（分數最差的是第幾個）, earlier（以前的紀錄）}
// old（12/22）：點開以前的紀錄：只有總結的數字，沒有每一下；不唸建議、不問 Gemini
function showSummary(s, previous, { fromDemo = false, series = null, goal = null, ai = '', score = '', explain = '', compare = null, shadow = '', card = null, old = false } = {}) {
    // model：這次用的模型（YOLO 判斷不了的錯誤，總結也寫出來）；以前的紀錄不知道是用哪個模型做的，不寫
    shownSummary = { s, previous, model: old ? null : currentModel(), series, goal, card };
    askAdvice(null);   // 剛做完的由 closeCamera 再放上來
    writeSummary();
    const items = card ? card.items : [], facts = factsOf(s, series, card && !fromDemo ? card.earlier : [], items), fix = topFix(facts, items);
    nextSetRow.hide();   // 剛做完的由 closeCamera 再放上來
    scoreCard.show({ s, marks: savedMarks(s), score: savedScore(s), earlier: card ? card.earlier : [], fix, demo: fromDemo, sway: shortStability(stabilityOf(series, s.workout)), week: old || fromDemo ? '' : weekNews(loadHistory(), weekGoal, runSessions.length) });
    drillRow.show(pickDrill(facts, fix));
    // AI 全自動做了兩個以上的動作：最上面一句列出來（每個動作各存成一次運動，下面是最後一個的總結）；超過 6 段每種加起來（session.js 的 autoList）
    const n = old ? 0 : aiAutoDone.length;
    autoSummaryBox.hidden = n < 2;
    autoSummaryBox.textContent = n < 2 ? '' : '這次做了 ' + n + ' 個動作（' + (plan ? '智慧課表' : 'AI 全自動') + '）' + (n > AUTO_LIST_MAX ? '，每種加起來：' : '：') + autoList(aiAutoDone) + '（每個動作各存成一次運動，下面是最後一個）';
    // 填「實際做了幾下」會改到存起來的最後一筆，示範影片沒有存，不能填；雲端同步的詢問也收起來
    if (fromDemo) document.getElementById('cloudAsk').hidden = true;
    // 計次準確率：計次的動作才有（棒式是計時）
    actualForm.hidden = fromDemo || !countsReps(s);
    actualInput.value = Number.isInteger(s.actual) ? String(s.actual) : '';
    actualNote.textContent = '';
    // 分享這次的結果（11/14）：示範影片不是自己運動，不分享；換了一次總結，上一次的「已複製」收起來
    shareRow.hidden = fromDemo;
    shareNote.textContent = '';
    for (const old of shareRow.querySelectorAll('.copy-fallback')) old.remove();
    summaryBox.hidden = false;
    drawCharts();
    // 疲勞分析（10/28）：前段和後段比（棒式沒有，收起來）
    const fatigue = fatigueOf(fatigueSeries(s.workout, items));
    renderFatigue(fatigueBox, fatigue);
    // 動作流暢度（10/29）：每一下順不順、整組的節奏（棒式沒有，收起來）
    const fluency = fluencyOf(series);
    fluencyBox.hidden = !fluency;
    fluencyBox.textContent = fluencyLine(fluency);
    // 動作穩定度（10/30）：深蹲、弓箭步每一下重心前後晃動、棒式髖部上下晃動（伏地挺身沒有，收起來）
    const stability = stabilityOf(series, s.workout);
    stabilityBox.hidden = !stability;
    stabilityBox.textContent = stabilityLine(stability);
    // 左右比一比（12/24）：弓箭步兩邊都 3 下以上才有
    const sides = savedSides(s);
    sidesBox.hidden = !sides;
    sidesBox.textContent = sides ? sidesLine(sides) + '。' : '';
    // AI 判斷（11/7）：AI 模型判成哪幾種各幾下、和規則一樣幾下、不一樣的是第幾下（和重播分析一字不差）
    aiSummaryBox.hidden = !ai;
    aiSummaryBox.textContent = ai ? ai + '。' : '';
    scoreSummaryBox.hidden = !score;
    scoreSummaryBox.textContent = score ? score + '。' : '';
    explainSummaryBox.hidden = !explain;
    explainSummaryBox.textContent = explain ? explain + '。' : '';
    shadowSummaryBox.hidden = !shadow;
    shadowSummaryBox.textContent = shadow ? shadow + '。' : '';
    poseCompareBox.hidden = !(compare && compare.pose && renderCompare(poseCompareBox, s.workout, compare.pose, '你（第 ' + compare.n + ' 下）', ''));
    // 教練建議（10/31）：兩三句；AI 教練打開時請 Gemini 寫，不然（或連不上）用固定句子
    // AI 全自動換動作時（還在運動）只寫固定句子，不唸、不問 Gemini（11/9 保養）
    coach.show(facts, { quiet: aiAutoSwitching || old });
    placeCoach();
    // 詳細分析：每一列右邊寫短短的結果；沒有東西可以說的那一列不出現
    const unit = WORKOUTS[s.workout].kind === 'hold' ? '次' : '下';
    setRow('rowNumbers', Number.isFinite(s.best) && unit === '下' ? lowestText(s) : '');
    setRow('rowCoach', facts ? document.querySelectorAll('#coachLines li').length + ' 句' : null);
    setRow('rowReps', series ? (unit === '下' ? '每下 ' + s.tempo + ' 秒' : s.count + ' 次') : null);
    document.getElementById('rowRepsName').textContent = unit === '下' ? '每一下的圖表' : '每一次的圖表';
    setRow('rowFluency', shortFluency(fluency));
    setRow('rowFatigue', shortFatigue(fatigue));
    setRow('rowStability', shortStability(stability));
    setRow('rowSides', shortSides(sides));
    setRow('rowShadow', shadow ? '看同步幾分' : null);
    setRow('rowAi', ai ? shortAi(card && card.judged, unit) : null);
    setRow('rowActual', actualForm.hidden ? null : Number.isInteger(s.actual) ? '你數的 ' + s.actual + ' 下' : missesCount(s) ? missesCount(s) + ' 下太淺，沒有算' : '告訴網站');
    rsAgain.hidden = fromDemo;
    rsAgain.textContent = '再做一組';
    againTest = false;
    againPlan = null;      // 課表做完的由 closeCamera 再放上來
    resultReady = !old;
    showHistory();
}

// 成績單的一列（js/ui/score-card.js，重播分析也用）
const setRow = (id, value) => setRowOf(document.getElementById(id), value);
// 要量寬度才畫得準的圖：成績單打開之後（量得到寬度）再畫一次
function drawCharts() {
    const { s, series, goal, card } = shownSummary;
    renderRepChart(repChart, series, { goal: s.workout === 'plank' ? goal : null });
    renderRepPick(repPick, { workout: s.workout, items: card ? card.items : [], scores: card ? card.scores : [], start: card ? Math.max(0, card.worst) : 0 });
}
// 收起來的那一列量不到寬度（圖用 320 畫）：打開時照實際的寬度再畫一次
document.getElementById('rowReps').addEventListener('toggle', event => {
    if (event.target.open && shownSummary) renderRepChart(repChart, shownSummary.series, { goal: shownSummary.s.workout === 'plank' ? shownSummary.goal : null });
});
// 教練建議：AI 教練打開時（Gemini 寫的）直接看得到；固定的建議第一句和「下次先改這一件事」是同一件，收在詳細分析裡
function placeCoach() {
    const open = coach.enabled();
    const box = document.getElementById('coachAdvice'), slot = open ? document.getElementById('coachSlot') : document.getElementById('rowCoach');
    if (box.parentElement !== slot) slot.append(box);
    if (open) document.getElementById('rowCoach').hidden = true;
}

function writeSummary() {
    const { s, previous, model } = shownSummary;
    const unjudged = model ? unjudgedText(s.workout, model) : '';
    const lines = [...describe(s), ...compare(s, previous), ...(unjudged ? ['這次用 ' + unjudged] : [])];
    summaryLines.replaceChildren(...lines.map(text => {
        const li = document.createElement('li');
        li.textContent = text;
        return li;
    }));
}

// 計次準確率（10/20）：關鏡頭後填「實際做了幾下」，總結多一行「計次準確率 90%」；實測時記下網站數得準不準
// 只存在這台裝置的紀錄裡，不上傳雲端（js/analysis/session.js）
const actualForm = document.getElementById('actualForm');
const actualInput = document.getElementById('actualInput');
const actualNote = document.getElementById('actualNote');
actualForm.addEventListener('submit', event => {
    event.preventDefault();
    if (!shownSummary) return;
    const actual = parseActual(actualInput.value);
    if (actual === null) {
        actualNote.textContent = '請填 0～' + ACTUAL_MAX + ' 的整數';
        return;
    }
    setActual(shownSummary.s, actual);
    writeSummary();
    setRow('rowActual', '你數的 ' + actual + ' 下');
    document.getElementById('rowActual').open = true;
    actualNote.textContent = '已記下：網站算 ' + shownSummary.s.count + ' 下，計次準確率 ' + countAccuracy(shownSummary.s.count, actual) + '%';
});

// 最近 10 次的紀錄（新的在上面）
function showHistory() {
    const list = loadHistory();
    historyBox.hidden = !list.length;
    historyBox.querySelector('summary').textContent = '運動紀錄（' + list.length + ' 次，存在這台裝置上）';
    historyList.replaceChildren(...list.slice(-10).reverse().map(s => {
        // 每一次都按得開（12/22）：看那一次的成績單
        const li = document.createElement('li'), button = document.createElement('button');
        const d = new Date(s.date);
        button.type = 'button';
        button.className = 'history-open';
        button.textContent = (d.getMonth() + 1) + '/' + d.getDate() + ' ' + d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0') + ' · ' + describe(s)[0];
        button.addEventListener('click', () => openRecord(s));
        li.append(button);
        return li;
    }));
    // 上次的成績（12/22）：最近一次；沒有紀錄就不出現
    const last = list[list.length - 1] || null;
    lastCard.show(last, last ? topFix(factsOf(last, null, list.slice(0, -1))) : null, list, weekGoal);
    if (startPick) startPick.refresh();   // 四個大按鈕的「上次 10 下」
    // 清單只列最近 10 次，CSV 是全部（最多 300 次）：按鈕上寫幾次
    historyCsvBtn.textContent = '下載 CSV（全部 ' + list.length + ' 次）';
    // 成長曲線（11/1）：多了一筆、清除紀錄時重新畫
    growth.refresh();
}
// 運動紀錄匯出 CSV（10/25，js/data/history-csv.js）：自己用 Excel 畫圖、寫報告
const historyCsvBtn = document.getElementById('historyCsv');
historyCsvBtn.addEventListener('click', () => {
    downloadText(historyFileName(), historyCsv(loadHistory()), 'text/csv');
});
document.getElementById('clearHistory').addEventListener('click', () => {
    clearHistory();
    clearChecks();
    checkRow.refresh();
    summaryBox.hidden = true;
    shownSummary = null;
    showHistory();
    planCard.refresh();
});
// ---------- 複製手機資訊（10/20，js/ui/phone-info.js）：實測時記下每支手機的速度 ----------
const phoneInfoBtn = document.getElementById('phoneInfoBtn');
const phoneInfoStatus = document.getElementById('phoneInfoStatus');
phoneInfoBtn.addEventListener('click', () => {
    const text = phoneReport({
        time: new Date(),
        device: describeDevice(),
        ua: navigator.userAgent,
        screen: { width: screen.width, height: screen.height, dpr: window.devicePixelRatio || 1 },
        compute: pose ? pose.computeMode : null,
        computeDetail: pose ? pose.computeDetail : null,
        model: modelLabel(),
        aiMs: recentMs.length ? median(recentMs) : null,
        aiFps: currentStream ? fps.value : 0,
        cameraFps: currentStream ? cameraFps.value : 0,
        cameraMax: cameraMaxFps,
        size: currentStream && video.videoWidth ? video.videoWidth + '×' + video.videoHeight : '',
        fpsSetting: fpsSettingText(),
        luma: lightMeter.luma,
        wake: !currentStream ? '' : !isWakeLockSupported() ? '這個瀏覽器無法保持螢幕亮著' : isScreenKeptOn() ? '螢幕保持亮著' : '螢幕可能自動變暗',
        baseline: tracker.baseline
    });
    copyText(text, phoneInfoBtn, phoneInfoStatus);
});
// 每秒格數的設定（複製手機資訊、測 AI 速度的文字）
function fpsSettingText() {
    return isAutoFps() ? '自動，目前 ' + getFrameRate() + ' 格' : '每秒 ' + getFrameRate() + ' 格';
}

// ---------- 測 AI 速度（11/25，js/ui/speed-card.js）：輪流用四個模型各量一次，組員用自己的手機按一下、複製結果 ----------
const speedBtn = document.getElementById('speedBtn');
speedCard = setupSpeedCard({
    root: document.getElementById('speedTest'),
    text: document.getElementById('speedText'),
    clock: document.getElementById('speedClock'),
    table: document.getElementById('speedTable'),
    note: document.getElementById('speedNote'),
    go: document.getElementById('speedGo'),
    copy: document.getElementById('speedCopy'),
    close: document.getElementById('speedClose'),
    copyStatus: document.getElementById('speedCopyStatus'),
    // 關卡片時焦點回到工具列的「數據」（「測 AI 速度」在數據面板裡，打開卡片時面板收起來了）
    opener: dataBtn
}, {
    blocked: () => !currentStream ? '先開鏡頭再測'
        : !pose ? 'AI 還在準備，等一下再按'
        : poseBroken ? 'AI 無法使用，請關閉鏡頭重開'
        : switchingModel || restarting ? 'AI 正在換模型，等一下再按'
        : recorder.recording || recCountdown.counting ? '錄影中不能測：先停止錄影' : '',
    broken: () => !pose || poseBroken,
    current: () => currentModel(),
    switchTo: speedSwitch,
    compute: () => ({ compute: pose ? pose.computeMode : '', detail: pose ? pose.computeDetail : '' }),
    onRunning(on) {
        speedOn = on;
        hideAdvice();
        hideAutoNote();
        fpsLive.disabled = on || recorder.recording;
        showModelChoice();
        // 測完重新量速度建議：換回原本的模型時已經重新量了；沒換（其他模型都載入失敗）也重新量，才不會混到別的模型的數字
        if (!on) resetSpeedMeter();
    },
    reportInfo: () => ({
        device: describeDevice(),
        ua: navigator.userAgent,
        screen: { width: screen.width, height: screen.height, dpr: window.devicePixelRatio || 1 },
        size: currentStream && video.videoWidth ? video.videoWidth + '×' + video.videoHeight : '',
        cameraFps: currentStream ? cameraFps.value : 0,
        cameraMax: cameraMaxFps,
        fpsSetting: fpsSettingText()
    })
});
// 先收起數據面板（和按「錄影」一樣）：小手機上面板會蓋住卡片的按鈕（11/25 瀏覽器測試 320 寬抓到），人也看得到自己
speedBtn.addEventListener('click', () => {
    if (!dataPanel.hidden) toggleDataPanel();
    speedCard.open();
});

// 測速換模型（不改使用者選的模型）：剛好在換模型、AI 重新啟動時先等它好（最多 30 秒）；換好回傳 ''，失敗回傳原因
async function speedSwitch(key, onStatus) {
    for (let waited = 0; pose && !poseBroken && (switchingModel || restarting) && waited < 30000; waited += 200) {
        await new Promise(resolve => setTimeout(resolve, 200));
    }
    if (!pose || poseBroken) return 'AI 無法使用';
    if (switchingModel || restarting) return 'AI 一直在忙';
    speedStatus = onStatus;
    try {
        return await switchPoseModel(key, '');
    } finally {
        speedStatus = null;
    }
}

// ---------- 驗證實驗：記下角度（js/analysis/validate.js） ----------
// 擺好姿勢不動時按，記下現在的關節角度；預設比對看得比較清楚那一側的主要關節（深蹲是膝蓋、伏地挺身是手肘）
const snapInfo = document.getElementById('snapInfo');
function showSnapCount(text) {
    const n = loadSnapshots().length;
    snapInfo.textContent = text || (n ? '已記 ' + n + ' 筆，到使用說明「驗證實驗」和量角器比對' : '');
}
document.getElementById('snapBtn').addEventListener('click', () => {
    if (!lastPose) {
        showSnapCount('還沒偵測到人，站進畫面再按');
        return;
    }
    const side = poseSide(lastPose);
    const n = addSnapshot(makeSnapshot(lastPose, workout.id, side + '_' + workout.hud[0], currentModel()));
    const joint = (side === 'LEFT' ? '左' : '右') + { KNEE: '膝', HIP: '髖', ELBOW: '肘' }[workout.hud[0]];
    const angle = lastPose.angles[side + '_' + workout.hud[0]];
    showSnapCount('第 ' + n + ' 筆：' + joint + ' ' + (angle === null ? '—' : Math.round(angle) + '°') + '（到使用說明「驗證實驗」和量角器比對）');
});
showSnapCount();

// 直接關網頁、切走（手機把網頁收起來）也把這次記下來
// 棒式撐到一半（還沒有做完的一次）也要記：finishSession 會把撐到現在的算一次
window.addEventListener('pagehide', () => {
    if (tracker.items.length || (workout.kind === 'hold' && tracker.counter.current)) finishSession();
});
showHistory();

// 換了運動模式：大字儀表板、骨架旁的角度、次數框、首頁的說明一起換
function showWorkout() {
    hud.setJoints(workout.hud);
    shownAngleKeys = workout.labels.flatMap(joint => ['LEFT_' + joint, 'RIGHT_' + joint]);
    hudRepsBox.hidden = !tracker.counter;
    showGoal(null);
    hudRoot.classList.toggle('lab', !!tracker.counter);
    // 影子跟練（12/1）：換了動作就換這個動作的影子；自由模式沒有影子（示範視窗那一塊收起來）
    resetShadow();
    shadowPanel.show(workout.id);
    resetCounter();
    showPoseLabels();
    showTestBar();
    showModelNote();
    showModelPick();
}
onWorkoutChange(next => {
    // 實測的一組還在倒數就換動作：這一組作廢（要做的錯誤是上一個動作的）。錄製中不能換動作（setWorkoutLocked）
    if (testSet) cancelCountdown();
    finishSession();
    // 智慧課表進行中，使用者自己換了動作（鏡頭畫面的「選擇動作」）：不照課表走了（上面那一筆還算課表的）
    if (plan && !planSwitching) endPlan();
    endStrict();
    resetActivity();
    workout = next;
    tracker = new WorkoutTracker(next.id);
    balanceMeter.reset();
    showWorkout();
    // 鏡頭開著時換動作：站著的換成趴著的（或反過來），手機、位置都要重新擺，從頭教
    if (currentStream) startPlacing(true);
    setWatch.reset();
});

// 顯示標籤：關節角度一直顯示；「顯示編號」開啟時標出主要關節；使用者點選的點另外顯示 3 秒
function showPoseLabels() {
    if (!lastPose) return;
    if (picked && performance.now() > picked.until) picked = null;
    const rect = viewRect();
    updateLabels(labelLayer, lastPose.shown, lastPose.shownDerived, rect, video.classList.contains('mirrored'),
        showLabels, picked ? picked.id : null, shownAngles());
}

// 面對手機做動作時不顯示關節角度（12/24）：從正面看，人蹲到底了畫面上的膝蓋還有 170 幾度（js/analysis/view.js），寫出來會誤導
//   次數、膝蓋有沒有內夾照樣顯示；自由模式就是拿來看角度的，照舊
const anglesHidden = pose => !!workout.kind && pose.view.view === 'front';

// 要一直顯示的關節角度
function shownAngles() {
    const angles = {};
    if (anglesHidden(lastPose)) return angles;
    for (const key of shownAngleKeys) angles[key] = lastPose.angles[key];
    return angles;
}

// 點畫面上任何一個點（包括臉、手指），顯示它的編號與名稱
function pickPoint(event) {
    if (event.target.closest('#toolbar, #infobar, #dataPanel')) return;
    const bounds = stage.getBoundingClientRect();
    const rect = viewRect();
    const x = event.clientX - bounds.left, y = event.clientY - bounds.top;
    const mirrored = video.classList.contains('mirrored');
    const id = lastPose ? nearestPoint(x, y, lastPose.shown, lastPose.shownDerived, rect, mirrored, 40) : null;
    // 點的不是正在跟著的人的關節（11/22）：用 YOLO 時改跟著點的那個人（YOLO 一次找到畫面裡每一個人；MediaPipe 只找一個，focusAt 回傳 false）
    // 下一格才知道點的地方有沒有人（showResult 的 result.focus）
    if (id === null && pose && !switchingModel) {
        const p = fromScreen(x, y, rect, mirrored);
        if (p && pose.focusAt(p.x, p.y)) {
            picked = null;
            showPoseLabels();
            return;
        }
    }
    if (!lastPose) return;
    picked = id === null ? null : { id, until: performance.now() + 3000 };
    showPoseLabels();
}

// 點畫面換人（11/22，YOLO）：換成另一個人，平滑、擋鬼點、拍攝方向從頭開始（不要從原本的人身上滑過去），
// 進行中的這一下作廢、重新校正（換了一個人，身體不一樣），已經做完的次數保留（和重開鏡頭一樣）
function personSwitched() {
    pipeline.reset();
    worldStabilizer.reset();
    framing.reset();
    resetActivity();
    resetGesture();
    interruptCounter();
    showAutoNote('改跟著你點的那個人');
}

// ---------- 鏡頭 ----------

// 開啟鏡頭並切換到全畫面；沒指定 deviceId 時使用裝置預設鏡頭
async function startCamera(deviceId) {
    const request = ++cameraRequest;
    // 手機的方向感測器（擺手機的檢查）：iPhone 以前同意過的，要在按下「開始」的這一下裡面再要一次，所以放在最前面
    tilt.start({ ask: tilt.remembered });
    stopStream();
    // 第一次使用時瀏覽器會先問要不要允許相機，這段時間首頁要有回應，不要還寫著「尚未開啟鏡頭」
    if (stage.hidden) setStatus(demo ? '正在開啟示範影片…' : '正在開啟鏡頭…（第一次使用請按「允許」使用相機）');
    showScreenStatus();
    let stream;
    let source = null;   // 示範模式：正在播的影片
    try {
        if (demo) {
            source = await openVideoFile(demo.file, { onEnded: () => demoEnded(source) });
            stream = source.stream;
        } else {
            stream = await openCamera(deviceId);
        }
    } catch (err) {
        if (request !== cameraRequest) return;
        // 之前選的鏡頭已經不在了（例如外接鏡頭被拔掉）：改用裝置預設鏡頭
        if (!demo && deviceId && (err.name === 'OverconstrainedError' || err.name === 'NotFoundError')) {
            cameraSelect.innerHTML = '';
            return startCamera();
        }
        const message = err.demo ? err.message : cameraErrorMessage(err), fromDemo = !!demo;
        closeCamera({ quiet: true });
        setStatus(message);
        // 跳出來說明怎麼辦（12/22）；影片打不開（示範模式）照舊只寫那一行
        if (!fromDemo) {
            const help = cameraHelp(err);
            notice.show(help, help.id === 'inapp' ? { label: '複製網址', run: copyAddress } : retryCamera);
        }
        // 從選 AI 的畫面按「開始」卻打不開：那個畫面留著，最下面寫原因（例如沒有允許使用相機），改好可以直接再按「開始」
        showScreenStatus();
        return;
    }
    // 等待鏡頭的期間，使用者已經又切換或關閉鏡頭：這個舊的鏡頭直接關掉
    if (request !== cameraRequest) {
        stopCamera(stream);
        if (source) source.stop();
        return;
    }
    if (source) demo.source = source;
    currentStream = stream;
    video.srcObject = stream;
    if (!tracker.items.length) {
        sessionStart = Date.now();
        setWatch.reset();
        openedAt = performance.now();
    }
    measureFrom = performance.now();
    resetFrozenWatch();
    // 保險起見主動播放（iPhone 省電模式可能擋掉自動播放，畫面會停在第一格）
    video.play().catch(() => {});
    setStatus(demo ? '示範影片播放中' : '鏡頭已開啟');
    showStage(true);
    // 語音對話教練（12/1）：開著鏡頭才聽
    if (voiceChatOn) voiceChat.start();
    showClipTag();
    hudRoot.hidden = !dataPanel.hidden;
    // 影片不用鏡像（影片裡的左邊本來就在畫面左邊）
    const mirror = !demo && shouldMirror(stream);
    video.classList.toggle('mirrored', mirror);
    overlay.classList.toggle('mirrored', mirror);
    hud.setMirrored(mirror);
    // 這顆鏡頭最多每秒幾格：做不到的選項變灰；檔案大小跟著鏡頭的每秒格數估算
    cameraMaxFps = maxFrameRate(stream);
    showFpsChoice();
    recLimit.show();
    // 鏡頭中途斷線（外接鏡頭被拔掉、被其他程式搶走）：回到首頁並說明原因
    stream.getVideoTracks()[0].addEventListener('ended', () => {
        if (stream !== currentStream) return;
        const wasDemo = !!demo;
        closeCamera({ quiet: true });
        setStatus(wasDemo ? '示範影片停止了' : '鏡頭連線中斷（可能被拔除或被其他程式使用），請重新開啟鏡頭');
        // 做到一半斷掉：成績單上說明為什麼停在這裡；還沒做就說怎麼辦
        if (wasDemo) return;
        if (resultReady) resultScreen.setStatus('鏡頭中斷了，先把做完的存起來');
        else notice.show({ title: '鏡頭中斷了', text: '鏡頭被拔掉，或被別的程式拿去用了。', steps: ['接好鏡頭，關掉視訊會議和相機', '按「再試一次」'] }, retryCamera);
    });
    // 上次 AI 壞掉沒救回來：重新開啟鏡頭時再試一次
    if (poseBroken) {
        poseBroken = false;
        lastRestart = -Infinity;
        restartPose('重新開啟鏡頭');
    }
    startPlacing();
    detectPose();
    updatePerfInfo();
    // 運動時手機不會因為沒碰螢幕而變暗、鎖定
    keepScreenOn(updatePerfInfo);
    // 示範影片沒有鏡頭可以選
    if (demo) {
        cameraSelect.hidden = true;
        return;
    }
    try {
        await fillCameraSelect();
    } catch (err) {
        console.warn('無法列出鏡頭清單，不影響使用：', err);
    }
}

// 只停止鏡頭串流（切換鏡頭時使用，畫面維持全螢幕）
// 錄製中也一併停止：換了鏡頭，解析度與角度都不同，不能接在同一份資料裡
function stopStream() {
    // 換鏡頭、畫面轉向時鏡頭會重開：測到一半的 AI 速度不準了，停下來（卡片留著寫原因）
    if (speedCard) speedCard.stop('鏡頭重開了');
    // 語音對話教練（12/1）：關鏡頭就不聽（重開鏡頭時 startCamera 再開始）
    voiceChat.stop();
    cancelCountdown();
    hideRecNotice();
    if (recorder.recording) stopRecording();
    if (currentStream) {
        stopCamera(currentStream);
        currentStream = null;
    }
    if (demo && demo.source) {
        demo.source.stop();
        demo.source = null;
    }
    video.srcObject = null;
    cancelDetect();
    streamGeneration++;
    waitingFrame = null;
    fps.reset();
    cameraFps.reset();
    lastCameraFrame = null;
    resetSpeedMeter();
    resetLight();
    pipeline.reset();
    resetActivity();
    resetGesture();
    worldStabilizer.reset();
    framing.reset();
    framingSound.reset();
    interruptCounter();
    ctx.clearRect(0, 0, overlay.width, overlay.height);
    lastVideoTime = -1;
    videoSize = '';
    lastPose = null;
    picked = null;
    hideLabels();
    hud.reset();
    // 清掉上一次的偵測狀態（綠色「已偵測到全身」或大字提示），等新的畫面進來再更新；AI 還在載入時保留載入進度文字
    // AI 還沒載入（或載不起來）：照舊寫 AI 的狀態，載不起來的大字也留著
    if (pose) setPoseStatus('等待鏡頭畫面…');
}

// 切換鏡頭畫面與首頁
// 鏡頭畫面蓋住首頁時，首頁的按鈕設為 inert（不能點、鍵盤 Tab 也不會跳過去），
// 鍵盤焦點移到「關閉鏡頭」；回到首頁時焦點回到「開啟鏡頭」
const page = document.querySelector('.page');
const siteNav = document.querySelector('.site-nav');
// 有一層蓋在上面（設定、選 AI、鏡頭、成績單）：後面的首頁和導覽列不能按
function coverPage(on) {
    page.inert = on || !stage.hidden;
    if (siteNav) siteNav.inert = page.inert;
}
// 回到首頁而且沒有成績單可看：焦點放在「開始深蹲」，沒選動作時放在第一個大按鈕（自由模式的按鈕在「更多玩法」最下面，焦點放那裡畫面會跳下去）
const focusHome = () => (document.getElementById('quickLine').hidden ? document.querySelector('.workout-btn') : startBtn).focus({ preventScroll: true });
let releaseStage = null;   // 手機的「上一頁」：運動中按了是結束這一組、看成績單，不是離開網站（js/ui/back.js，12/22）
function showStage(on) {
    if (stage.hidden !== on) return;
    stage.hidden = !on;
    toolMenu.close();
    const focused = document.activeElement;
    // 從選 AI 的轉場畫面按「開始」：鏡頭畫面已經蓋上來了，那一層直接收掉（不播收起來的動畫），結束時回到的是首頁
    if (on) modelScreen.close({ instant: true });
    // 「再做一組」：鏡頭畫面蓋上來，成績單直接收掉
    if (on) {
        resultReady = false;
        resultScreen.close({ refocus: false });
        checkScreen.close({ refocus: false });
    }
    if (on) releaseStage = backStack().push(() => closeCamera());
    else if (releaseStage) releaseStage();
    coverPage(on);
    if (on && (focused === startBtn || focused === document.body || modelScreenEl.contains(focused) || resultRoot.contains(focused) || document.getElementById('checkScreen').contains(focused))) stopBtn.focus();
    if (!on && (stage.contains(focused) || focused === document.body)) focusHome();
}

// AI 沒載入就按了「開始」、又等不到：一下都沒數到不是動作的問題
const AI_MISSING = { title: 'AI 還沒載入，所以沒有數', text: '鏡頭有開，但看骨架的 AI 還沒下載好。', steps: ['確認有連上網路', '「開始」按鈕下面寫「AI 模型已就緒」再開始'] };
let openedAt = 0;
// 關閉鏡頭並回到首頁。quiet：鏡頭打不開、中斷（那邊自己會說明），不用說「一下都沒數到」
function closeCamera({ quiet = false } = {}) {
    const advice = laterAdvice;   // 下面停掉鏡頭時會清掉
    const asking = !demo && !testMode.on;
    const guessing = workout.id === 'free' && aiAutoAllowed();      // AI 全自動，一直沒有認出來（12/27）
    const silent = quiet || demo || testMode.on || plan || aiAutoDone.length || !currentStream || (!tracker.counter && !guessing);
    const why = silent ? null : pose ? whyEmpty(setWatch, workout.id, tracker.counter ? tracker.counter.config : {}, spokenHint, guessing, (tracker.counter?.misses ?? []).length)
        : performance.now() - openedAt > 8000 ? AI_MISSING : null;
    if (speedCard) speedCard.close('關掉鏡頭了');
    cameraRequest++;
    stopStream();
    finishSession();
    // 智慧課表到關鏡頭為止（做到一半按「結束」：做完的幾項已經各存成一次運動）
    const checked = checking() ? plan.result(Date.now()) : null;
    if (plan && plan.finished && !plan.check) {
        againPlan = { steps: plan.once, rounds: plan.rounds };
        rsAgain.textContent = '再做一次課表';
    }
    endPlan();
    endStrict();
    planOkSince = null;
    if (demo) {
        demo = null;
        showClipTag();
        showTestBar();
    }
    shadowPanel.giveBack();   // 首頁「影子跟練」只開這一次
    hideAutoNote();
    library.hide();
    allowScreenOff();
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    placing.stop();
    placeGuide.hide();
    tilt.stop();
    showStage(false);
    setStatus('鏡頭已關閉');
    // 做完先看到成績單（12/22）：這次開鏡頭有做出成績才打開（一下都沒有就回首頁）
    askAdvice(resultReady ? advice : null);
    // 剛做完（不是示範影片、不是實測：實測那天每一組做什麼由主持人排）：問還能再做幾下
    const tested = resultReady && savedStrict(shownSummary.s);
    againTest = !!tested;
    if (tested) rsAgain.textContent = '再考一次';
    if (resultReady && asking && !tested) nextSetRow.show({ s: shownSummary.s, plan: runSessions.length > 1, goal: ownGoal(shownSummary.s.workout), ended: Date.now() });
    if (checked) showCheck(checked, true);
    else if (resultReady) resultScreen.open();
    else if (why) notice.show(why, pose ? retryCamera : null);
}

// 把所有鏡頭放進下拉選單，並選到目前使用的那一顆；只有一顆鏡頭時沒得選，隱藏選單
async function fillCameraSelect() {
    const cameras = await listCameras();
    const activeId = currentStream ? activeDeviceId(currentStream) : '';
    cameraSelect.innerHTML = '';
    cameras.forEach(camera => {
        const option = document.createElement('option');
        option.value = camera.deviceId;
        option.textContent = camera.label;
        if (camera.deviceId === activeId) option.selected = true;
        cameraSelect.appendChild(option);
    });
    cameraSelect.hidden = cameras.length <= 1;
}

// ---------- 數據面板與錄製 ----------

// 錄製中時按鈕加上紅點提醒（面板收起來也看得到）
function updateDataBtn() {
    setBtnText(dataBtn, dataPanel.hidden ? '' : '隱藏', '數據' + (recorder.recording ? (recorder.paused ? ' ❚❚' : ' ●') : ''));
    dataBtn.setAttribute('aria-pressed', String(!dataPanel.hidden));
    toolbar.classList.toggle('recording', recorder.recording);   // 手機上「數據」收在「更多」裡，紅點放在「更多」上
}

// 錄製中顯示「已錄／上限」，人走回來看一眼就知道還剩多久
function showRecordInfo() {
    recordInfo.textContent = recorder.recording
        ? (recorder.paused ? '暫停中 ' : '錄製中 ') + clock(recorder.seconds) + '／' + clock(recorder.maxSeconds) + ' · ' + recorder.frameCount + ' 格'
        : '已錄 ' + clock(recorder.seconds) + ' · ' + recorder.frameCount + ' 格'
            + (recLimitHit ? '（已錄滿 ' + recorder.maxSeconds / 60 + ' 分鐘，自動停止）' : '');
    if (testSet && recorder.recording) testBar.tick(clock(recorder.seconds) + (workout.kind === 'reps' ? ' · 網站數到 ' + setReps(testSet) + ' 下' : ''));
    if (recorder.recording) recBar.tick(clock(recorder.seconds));
}

// 秒數 → 「4:05」（四捨五入：錄滿時最後一格約 299.97 秒，顯示 5:00）
function clock(seconds) {
    const s = Math.round(seconds);
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

// ---------- 錄製快結束、錄滿時的提醒 ----------
// 錄製上限是使用者選的 5～20 分鐘（下面的「錄製上限」）。以前錄滿只有數據面板的小字改變，
// 人在 2～3 公尺外運動時看不到也聽不到，後面的動作沒錄到也不知道（真實錄影：棒式、伏地挺身被截掉）
// 所以剩 30 秒、錄滿時都在畫面中間顯示大字並唸出來（不講話時嗶一聲），和錄製前倒數一樣站遠也知道
const WARN_BEFORE_END = 30;
let recWarned = false;     // 這次錄製已經提醒過「剩 30 秒」
let recLimitHit = false;   // 這次錄製是錄滿自動停止的
let recNoticeTimer = 0;

function showRecNotice(text, final) {
    clearTimeout(recNoticeTimer);
    recNoticeEl.textContent = text;
    recNoticeEl.classList.toggle('final', final);
    recNoticeEl.hidden = false;
    cueRecording(text, final);
    recNoticeTimer = setTimeout(hideRecNotice, final ? 6000 : 3000);
}

function hideRecNotice() {
    clearTimeout(recNoticeTimer);
    recNoticeEl.hidden = true;
}

// ---------- 錄製前倒數（js/ui/rec-countdown.js，10/25 搬出去） ----------
// 倒數完了開始錄；倒數中錄製按鈕寫「✕ 取消倒數（3）」；停了（取消或倒數完）按鈕、選單恢復
const recCountdown = new RecCountdown(countdownEl, {
    cue: cueRecording,
    onLeft: left => { recordBtn.textContent = '✕ 取消倒數（' + left + '）'; },
    onStop: starting => {
        recordBtn.classList.remove('counting');
        countdownSelect.disabled = false;
        recordBtn.textContent = nextRecordLabel();
        // 實測的一組在倒數中被取消：回到選組，不打勾
        if (testSet && !starting) {
            setTest(null);
            testBar.cancel('已取消。選這組要做的，選了就倒數、開始錄');
        }
        if (!starting) showRecState();
    },
    onGo: () => startRecording()
});

try {
    const saved = localStorage.getItem('recordCountdown');
    if (saved !== null && [...countdownSelect.options].some(o => o.value === saved)) countdownSelect.value = saved;
} catch (err) { /* 不能存就用預設 */ }
countdownSelect.addEventListener('change', () => {
    try { localStorage.setItem('recordCountdown', countdownSelect.value); } catch (err) { /* 不能存就不記 */ }
});

// ---------- 實測模式（10/20，js/data/test-mode.js、js/ui/test-bar.js） ----------
// 實測那天主持人用：每一組在鏡頭畫面選「這組要做的」（做對，或故意做哪一種錯）→ 倒數 → 自動錄製 →「這組做完」→ 自動下載 JSON
// 檔名和檔案裡都記下受測者代號、動作、這組要做的，之後算準確率不用另外標記；錄製、倒數和數據面板的「開始錄製」共用

const testBar = new TestBar(document.getElementById('testBar'), {
    onPick: startTestSet,
    // 倒數中按「取消」、錄製中按「這組做完」：和數據面板的錄製按鈕一樣
    onAction: () => {
        if (recorder.recording) stopRecording();
        else if (recCountdown.counting) cancelCountdown();
    },
    onPause: () => togglePause(),
    // 兩組中間休息夠了（提示有沒有用）：講一聲，不講話時嗶一聲；鏡頭關了就不講
    //   站的方向要和前面一樣（12/27）：手機左右歪 1°，轉過來站，量到的大腿就差 2°
    onRested: n => { if (currentStream) cueRecording('休息好了，準備第 ' + n + ' 組，站的方向和剛才一樣', false); },
    onNext: code => testCard.setSubject(code)
});

// 開關實測模式、換代號、換動作、換考法時重畫（自由模式沒有可以選的組，整列藏起來）
function showTestBar() {
    if (testSet) return;   // 倒數、錄製中不重畫（錄製中不能換動作；換動作前會先取消倒數）
    // 示範影片不是受測者本人，不能錄實測的一組
    const note = workout.kind ? examWorkoutNote(testMode.exam, workout.id) : '';
    testBar.setPlan(testMode.on && !demo ? testMode.subject : null, workout, testSets(), { exam: testMode.exam, note });
    setTest(null);
    showRecBar();
}

function startTestSet(condition) {
    if (speedOn) {
        testBar.idle('正在測 AI 速度：等測完（約 1 分鐘）再選這一組');
        return;
    }
    if (recorder.recording || (recCountdown.counting)) {
        // 用數據面板自己在錄（不是實測的一組）：先停掉那一段
        testBar.idle('正在錄製（不是實測的一組）：先按「錄影」的結束鈕或「數據」→「停止錄製」');
        return;
    }
    // 有提示的那一組要聽得到、看得到提示：語音關著錄了也沒有用，先請主持人打開
    if (condition.coach && !canSpeak('form')) {
        testBar.idle('這一組要有提示，但是現在不會講話：先把「語音提示」和音量打開，再按一次');
        return;
    }
    cancelCountdown();   // 上一組一開始錄就按了做完：畫面上的「開始」還沒收，先收掉
    // startReps：開始錄時已經做了幾下；skipReps：暫停時做的不算；pauseReps：這次暫停時已經做了幾下
    setTest({ condition, startReps: 0, skipReps: 0, pauseReps: 0, watch: new SetWatch() });
    // 上一位受測者被提醒過幾次不算：每個人都從第一種說法開始聽
    if (condition.coach) [errorStreak, depthStreak, lastingError].forEach(s => s.reset());
    testBar.counting(condition);
    startCountdown();
}

// 首頁「實測模式」卡片（js/ui/test-card.js）：改了設定就重畫鏡頭畫面上的實測列
const testCard = setupTestCard(testMode, mode => {
    testMode = mode;
    showTestBar();
    showPlanBlock();
    if (startPick) startPick.refresh();      // 實測模式不用 AI 全自動
});

// ---------- 錄影（10/20 使用者要求：像手機相機一樣開始、暫停、結束；每一段自動存進錄製檔） ----------
// 工具列「錄影」打開下方的錄影控制列（js/ui/rec-bar.js）；數據面板的錄製按鈕照舊可以用，兩邊是同一個錄製
// 每一段停止後存進這支手機的「錄製檔」（js/data/library.js），像相簿一樣最後再下載；不上傳雲端也留得住

const recModeBtn = document.getElementById('recModeBtn');
const recBarEl = document.getElementById('recBar');
const pauseBtn = document.getElementById('pauseBtn');
const recordSaved = document.getElementById('recordSaved');
const recTimer = document.getElementById('recTimer');
const galleryOpen = document.getElementById('galleryOpen');
const REC_KEY = 'recBarOpen';

const recBar = new RecBar(recBarEl, {
    // 大圓鈕：還沒錄就開始（照倒數設定），倒數中取消，錄製中結束
    onMain: () => {
        if (recorder.recording) stopRecording();
        else if (recCountdown.counting) cancelCountdown();
        else if (!testSet) startCountdown();
    },
    onPause: () => togglePause(),
    onGallery: () => library.open(true, document.getElementById('galleryBtn'))
});
// 錄製檔（js/ui/library-panel.js，10/25 搬出去）：首頁那一列、鏡頭畫面的清單、每一段停止後存進錄製檔
const library = setupLibraryPanel({
    recBar, testBar, recordSaved, clock,
    onAvailable: () => { if (!recorder.recording) recordBtn.textContent = nextRecordLabel(); }
});

// 錄製的狀態（還沒錄、倒數中、錄製中、暫停中）改變時：數據面板、錄影控制列、實測控制列一起更新
function showRecState() {
    const state = recorder.recording ? (recorder.paused ? 'paused' : 'recording') : recCountdown.counting ? 'counting' : 'idle';
    pauseBtn.hidden = !recorder.recording;
    pauseBtn.textContent = recorder.paused ? '▶ 繼續' : '❚❚ 暫停';
    recBar.show(state, recorder.recording ? clock(recorder.seconds) : '');
    recTimer.disabled = state !== 'idle';
    galleryOpen.disabled = state !== 'idle';   // 和錄影控制列的「錄製檔」一樣：錄的時候不能打開清單
    if (testSet && recorder.recording) testBar.paused(testSet.condition, recorder.paused);
    updateDataBtn();
    if (recorder.recording) showRecordInfo();
}

// 暫停、繼續：暫停的時間不錄（js/data/recorder.js）；實測的一組，暫停時做的次數不算進這一組
function togglePause() {
    if (!recorder.recording) return;
    const now = performance.now();
    if (recorder.paused) {
        recorder.resume(now);
        if (testSet) testSet.skipReps += tracker.items.length - testSet.pauseReps;
    } else {
        recorder.pause(now);
        if (testSet) testSet.pauseReps = tracker.items.length;
    }
    showRecState();
}
pauseBtn.addEventListener('click', togglePause);

// 停止後錄製按鈕的字：存得進錄製檔就是「錄下一段」（上一段留著）；存不了才是「重新錄製」（會蓋掉，要先下載）
function nextRecordLabel() {
    return recorder.frameCount ? (library.ok ? '● 錄下一段' : '● 重新錄製') : '● 開始錄製';
}

// 工具列「錄影」：打開、收起錄影控制列（會記住）；實測模式時用實測控制列，這顆藏起來
// 數據面板打開時控制列藏起來（css/style.css：直拿時兩個在同一個位置）：按鈕的綠框只在控制列真的看得到時才亮
function showRecBar() {
    const testing = testSets().length > 0;
    let open = false;
    try { open = localStorage.getItem(REC_KEY) === '1'; } catch (err) { /* 不能讀就收起來 */ }
    recModeBtn.hidden = testing;
    recBarEl.hidden = testing || !open;
    const shown = !recBarEl.hidden && dataPanel.hidden;
    stage.classList.toggle('rec-open', shown);
    recModeBtn.setAttribute('aria-pressed', String(shown));
}
// 10/20 使用者回報「按了沒反應」：數據面板開著時按「錄影」，按鈕變綠框、控制列卻被藏著
// 現在數據面板開著時按「錄影」，先收起數據面板，控制列馬上出現
recModeBtn.addEventListener('click', () => {
    const shown = recModeBtn.getAttribute('aria-pressed') === 'true';
    if (!shown && !dataPanel.hidden) toggleDataPanel();
    try { localStorage.setItem(REC_KEY, shown ? '0' : '1'); } catch (err) { /* 不能存就這次有效 */ }
    showRecBar();
});

// 倒數設定：錄影控制列和數據面板是同一個設定
recTimer.value = countdownSelect.value;
recTimer.addEventListener('change', () => {
    countdownSelect.value = recTimer.value;
    countdownSelect.dispatchEvent(new Event('change'));
});
countdownSelect.addEventListener('change', () => { recTimer.value = countdownSelect.value; });

// ---------- 錄製上限（js/ui/rec-limit.js，10/25 搬出去） ----------
// 鏡頭實際設定的每秒格數（選 60 但鏡頭只給 30，就照 30 算）；還沒開鏡頭時用選的格數
const recLimit = setupRecLimit(limitSelect, limitNote, {
    recording: () => recorder.recording,
    frameRate: () => (currentStream && cameraFrameRate(currentStream)) || getFrameRate()
});

// ---------- 每秒格數 ----------
// 老師 10/12：每秒 30 格感覺很低。讓使用者依自己手機的能力選 30、60、90、120（js/platform/camera.js 會記住）
// 首頁「畫面流暢度」和鏡頭畫面（點開運算標籤）兩個選單都能選；開著鏡頭時換了就用新的格數重開同一顆鏡頭
// 鏡頭有回報上限時，做不到的選項變灰（例如「每秒 120 格（鏡頭最多 60）」）；
// 沒回報（舊的 Safari）就都能選，做不到時鏡頭自動用做得到的，運算標籤會顯示實際每秒幾格
let cameraMaxFps = 0;   // 最近開的鏡頭最多每秒幾格（0：不知道）

function fillFpsOptions(select) {
    const current = getFpsChoice();
    const auto = document.createElement('option');
    auto.value = 'auto';
    auto.textContent = '自動（30～60 格，實驗）';
    select.replaceChildren(...FPS_CHOICES.map(rate => {
        const option = document.createElement('option');
        const over = rate > 30 && cameraMaxFps > 0 && rate > cameraMaxFps;
        option.value = String(rate);
        option.textContent = '每秒 ' + rate + ' 格' + (rate === 30 ? '（建議）' : over ? '（鏡頭最多 ' + cameraMaxFps + '）' : '（實驗）');
        // 目前選的不鎖住（不然選單會顯示空白），只寫出鏡頭最多幾格
        option.disabled = over && rate !== current;
        return option;
    }), auto);
    select.value = String(current);
}

function showFpsChoice() {
    fillFpsOptions(fpsSelect);
    fillFpsOptions(fpsLive);
    showAdvancedTitle();
    // 有選項變灰時說明原因（同學 10/13 用筆電測：只看到選不了，以為選單卡死）
    const capped = cameraMaxFps > 0 && FPS_CHOICES.some(rate => rate > 30 && rate > cameraMaxFps);
    const capNote = '這顆鏡頭最多每秒 ' + cameraMaxFps + ' 格，所以灰色的選不了；'
        + '要更多格需要支援的手機或外接鏡頭（換鏡頭後會重新判斷）';
    const choice = getFpsChoice();
    fpsHint.hidden = choice === 30 && !capped;
    fpsHint.textContent = choice === 'auto'
        ? '實驗中：開鏡頭、站進畫面後，網站會依 AI 實際的速度在每秒 30～60 格之間自動調整（錄製中不會變）。'
            + '開鏡頭後點運算標籤，可以看目前幾格' + (capped ? '。' + capNote : '')
        : choice > 30
        ? '實驗中：要鏡頭支援、AI 算得夠快，手機會比較耗電、發燙；做不到時會自動用做得到的。'
            + '開鏡頭後點運算標籤，可以看實際每秒幾格，也可以直接切換' + (capped ? '。' + capNote : '')
        : capNote;
}

function chooseFps(select) {
    applyFps(select.value === 'auto' ? 'auto' : Number(select.value));
}
function applyFps(rate) {
    setFrameRate(rate);
    showFpsChoice();
    recLimit.show();
    updatePerfInfo();
    // 開著鏡頭：用新的每秒格數重開同一顆鏡頭（錄製中選單會鎖住，不會走到這裡）；示範影片的格數是固定的，不重開（會從頭播）
    if (currentStream && !demo) startCamera(activeDeviceId(currentStream));
}
fpsSelect.addEventListener('change', () => chooseFps(fpsSelect));
fpsLive.addEventListener('change', () => chooseFps(fpsLive));
showFpsChoice();

// ---------- 進階設定（首頁收起來的一張卡片：畫面流暢度、AI 模型） ----------
// 預設（每秒 30 格、lite 模型）最穩，一般不用改；改過的設定寫在標題上（例如「進階設定（每秒 60 格、full 模型）」），收起來也知道現在用什麼
// 實測模式 10/21 拿到外面，有自己的卡片和提醒，這裡不再寫
function showAdvancedTitle() {
    const changed = [];
    const fpsChoice = getFpsChoice();
    if (fpsChoice === 'auto') changed.push('每秒格數自動');
    else if (fpsChoice !== 30) changed.push('每秒 ' + fpsChoice + ' 格');
    const model = getModelChoice();
    if (model !== 'lite') changed.push(model === 'auto' ? 'AI 模型自動' : shortName(model) + ' 模型');
    advancedNote.textContent = '（' + (changed.length ? changed.join('、') : '畫面流暢度、AI 模型，一般不用改') + '）';
}

// ---------- 首頁的常用開關：語音提示、雲端同步（10/19 從進階設定拿出來；10/22 搬到 js/ui/voice-pick.js、js/ui/cloud-panel.js） ----------
setupVoicePick(voiceMode, voice.supported, mode => {
    voiceMode = mode;
    if (mode === 'off') resetSpeech();
});
// 每個動作的目標（10/25）：改了馬上用（鏡頭關著時改；次數框的字下次開鏡頭就換）
setupGoalPick(next => {
    goals = next;
    showGoal(null);
    planCard.refresh();
}, days => {
    weekGoal = days;
    showHistory();
});
const cloudPanel = setupCloudPanel();
// 教練建議（10/31，js/ui/coach-view.js）：完整語音、有中文的聲音時唸出來（關鏡頭了，前面沒講完的先停掉）
// 用英文的聲音唸中文會亂唸，不如不唸（畫面上照樣有字）
const coach = setupCoach({
    speak(text) {
        if (!text || !canSpeak('count') || !voice.chinese) return;
        voice.stop();
        voice.speak('教練建議：' + text);
    }
});

// ---------- AI 模型（自動調整的第 3 步） ----------
// 首頁「AI 模型」和鏡頭畫面（點開運算標籤）兩個選單都能選：lite、full 或自動（js/ai/model-choice.js 會記住）
// 換模型不用重新載入網頁：先下載新的模型檔（下載過的有存，很快），再重新建立偵測器，畫面停 1～2 秒
// 11/21 起分兩組：MediaPipe（Google）、YOLO（Ultralytics，實驗）；換一家時先載入新的，成功才關掉舊的（js/ai/pose-source.js）
const MODEL_TEXT = {
    lite: 'lite（較快，建議）', full: 'full（較準、較慢）', auto: '自動（先用 full，太慢改 lite，實驗）',
    'yolo-n': 'YOLO26n（實驗，沒有腳跟腳尖）', 'yolo-s': 'YOLO26s（實驗，較準、很慢）'
};
const MODEL_GROUPS = [['MediaPipe（Google）', ['lite', 'full', 'auto']], ['YOLO（Ultralytics，實驗）', ['yolo-n', 'yolo-s']]];
let switchingModel = false;   // 正在換模型

// 現在用的模型（AI 還沒載入時是要載入的那個）
function currentModel() {
    return pose ? pose.model : modelToLoad();
}
function modelLabel() {
    return (getModelChoice() === 'auto' ? '自動：' : '') + shortName(currentModel()) + ' 模型';
}

function fillModelOptions(select) {
    select.replaceChildren(...MODEL_GROUPS.map(([label, keys]) => {
        const group = document.createElement('optgroup');
        group.label = label;
        group.append(...keys.filter(key => MODEL_CHOICES.includes(key)).map(key => {
            const option = document.createElement('option');
            option.value = key;
            option.textContent = MODEL_TEXT[key];
            return option;
        }));
        return group;
    }));
    select.value = getModelChoice();
}

// 用的模型判斷不了的錯誤（例如 YOLO 沒有腳跟：深蹲的「腳跟離地」）：鏡頭畫面上一直寫著，不能默默當作做對
function unjudgedText(workoutId, key) {
    const list = unjudgedRules(workoutId, hasFeet(key));
    return list.length ? shortName(key) + ' 沒有腳跟、腳尖的點：不判斷「' + list.join('」「') + '」' : '';
}
function showModelNote() {
    const text = unjudgedText(workout.id, currentModel());
    modelNote.textContent = text;
    modelNote.hidden = !text;
}

// 選好動作之後的轉場畫面裡「用哪一個 AI」（11/24，js/ui/model-pick.js）：和「進階設定」的 AI 模型是同一個選擇（chooseModel），
// 換一家時用那一家上次選的大小（js/ai/model-choice.js 的 choiceForFamily）
const renderModelPick = setupModelPick({
    box: document.getElementById('modelPick'),
    onChoose: family => {
        const key = choiceForFamily(family);
        // 換了 AI：最下面那一行改回寫 AI 的狀態（看得到 YOLO 的下載進度），不再是上一次開鏡頭失敗的原因
        screenCamera = false;
        if (key && key !== getModelChoice()) chooseModel(key);
        showScreenStatus();
    }
});
function showModelPick() {
    const yolo = choiceForFamily('yolo');
    renderModelPick({
        workoutId: getWorkout().id,
        current: getModelChoice(),
        variants: { mediapipe: choiceForFamily('mediapipe'), yolo },
        mb: firstDownloadBytes(yolo) / 1e6,
        disabled: switchingModel || speedOn
    });
}

function showModelChoice() {
    showModelPick();
    // 首頁的「開始深蹲 · MediaPipe lite」跟著換
    if (startPick) startPick.refresh();
    fillModelOptions(modelSelect);
    fillModelOptions(modelLive);
    showAdvancedTitle();
    modelSelect.disabled = switchingModel || speedOn;
    modelLive.disabled = switchingModel || recorder.recording || speedOn;
    const choice = getModelChoice();
    modelPickHint.hidden = choice === 'lite';
    modelPickHint.textContent = choice === 'full'
        ? '比較準、鬼點比較少，但運算約慢 1.5 倍、第一次多下載 3.6 MB；開鏡頭後點運算標籤可以看 AI 每格幾毫秒'
        : choice === 'yolo-n' || choice === 'yolo-s'
        ? 'YOLO 是另一家（Ultralytics）的模型，只有 17 個點：沒有腳跟、腳尖、手指和 3D 座標，所以深蹲的「腳跟離地」、弓箭步的「前膝超過腳尖」不判斷。'
            + (choice === 'yolo-s' ? '26s 比 26n 準一點，但每格約慢 1.6 倍，建議用電腦。' : '')
            + '第一次使用需下載約 ' + Math.round(firstDownloadBytes(choice) / 1e6) + ' MB（授權：AGPL-3.0，見使用說明）'
        : autoRemembered()
        ? '自動：這台裝置之前量到 full 跟不上，所以用 lite（再選一次「自動」會重新判斷）'
        : '實驗中：先用比較準的 full；開鏡頭、站進畫面後量到這台裝置跟不上，會自動改用 lite 並記住';
    modelHint.textContent = '第一次約 ' + Math.round(firstDownloadBytes(modelToLoad()) / 1e6) + ' MB';
    showModelNote();
}

function chooseModel(value) {
    setModelChoice(value);
    // 網址的 ?model= 只在這次有效：使用者自己選了之後拿掉，重新整理才不會又換回去
    const url = new URL(location.href);
    if (url.searchParams.has('model')) {
        url.searchParams.delete('model');
        history.replaceState(null, '', url.href);
    }
    showModelChoice();
    updatePerfInfo();
    // 一開始選的模型載入失敗（例如 YOLO 這個瀏覽器跑不了）、改選別的：用新選的重新載入（11/21）
    if (!pose && !loadingPose) {
        modelProgress.hidden = false;
        modelHint.hidden = false;
        modelProgress.classList.remove('done', 'hide');
        initPose();
        return;
    }
    checkModel();
}
modelSelect.addEventListener('change', () => chooseModel(modelSelect.value));
modelLive.addEventListener('change', () => chooseModel(modelLive.value));

// 選的模型和正在用的不一樣：換（AI 還在載入、重新啟動或正在換時，等它好了再換）
function checkModel() {
    if (!pose || switchingModel || restarting || poseBroken || speedOn) return;
    if (pose.model !== modelToLoad()) switchPoseModel(modelToLoad(), '');
}

// 換模型：note 是自動調整時要短暫顯示的說明
// 換好回傳 ''，沒換成回傳原因（測 AI 速度的表格寫出來；其他地方不用看）
async function switchPoseModel(key, note) {
    if (!pose || switchingModel || restarting) return 'AI 正在忙';
    switchingModel = true;
    restarting = true;
    streamGeneration++;
    clearPose();
    resetSpeedMeter();
    showModelChoice();
    if (note) showAutoNote(note);
    const from = shortName(pose.model);
    const to = shortName(key);
    setModelStatus('換成 ' + to + ' 模型中…');
    let failed = '';
    try {
        await pose.useModel(key, fraction => setModelStatus('換成 ' + to + ' 模型：下載 ' + Math.round(fraction * 100) + '%'));
        setModelStatus('AI 模型已就緒（' + to + ' 模型）');
    } catch (err) {
        console.error(err);
        if (!err.recovered) {
            switchingModel = false;
            showModelChoice();
            giveUpPose();
            return 'AI 無法使用';
        }
        setModelStatus('換成 ' + to + ' 模型失敗，繼續用 ' + from + '（請檢查網路）');
        // 這個瀏覽器跑不了（YOLO 要背景畫布）照實寫；其他多半是網路（下載不到、下載停住）
        failed = err.unsupported && typeof err.message === 'string' ? err.message : '下載或啟動失敗（請檢查網路）';
    }
    failures = 0;
    pipeline.reset();
    resetSpeedMeter();
    restarting = false;
    switchingModel = false;
    showModelChoice();
    updatePerfInfo();
    return failed;
}
showModelChoice();

function startCountdown() {
    // 測 AI 速度的時候不錄：測到一半會換模型，錄製檔記的模型就不對了（js/ui/speed-card.js）
    if (speedOn) {
        speedCard.say('測速中不能錄影：等測完（約 1 分鐘），或按「停止」');
        return;
    }
    const seconds = Number(countdownSelect.value) || 0;
    if (!seconds) {
        startRecording();
        return;
    }
    recordBtn.classList.add('counting');
    countdownSelect.disabled = true;
    recCountdown.start(seconds);
    showRecState();
}

// 取消倒數（按取消、關鏡頭、換鏡頭）；已經開始錄的「開始」字樣也一起收掉
function cancelCountdown() {
    recCountdown.cancel();
}

function startRecording() {
    recWarned = false;
    recLimitHit = false;
    hideRecNotice();
    recorder.start({
        app: 'AI 智慧運動分析系統',
        // 錄製檔記的模型名字（js/ai/models.js 的 file）：MediaPipe 的和以前一樣（pose_landmarker_lite…），YOLO 是 yolo26n-pose…
        model: profileOf(currentModel()).file,
        // 使用者選的模型：'lite'、'full' 或 'auto'（自動；錄製中不會換）
        modelChoice: getModelChoice(),
        computeMode: pose ? pose.computeMode : '',
        videoWidth: video.videoWidth,
        videoHeight: video.videoHeight,
        // 鏡頭設定的每秒格數（選了 60 格以上時，看鏡頭到底有沒有給那麼多格）
        cameraFrameRate: cameraFrameRate(currentStream),
        // 選的運動模式：'free'（自由）、'squat'、'pushup'、'plank'、'lunge'
        workout: workout.id,
        // 個人校正：站直時的膝蓋角度、上身和畫面垂直線的夾角（還沒校正時是 null）
        calibration: tracker.baseline,
        // 手機的方向感測器量到擺得多歪（12/24，js/platform/tilt.js）：先記著，和上面用身體量的比；沒有感測器是 null
        phone: tilt.phonePose(video.classList.contains('mirrored')),
        // 使用者選的每秒格數：30、60、90、120 或 'auto'（自動；錄製中不會變）
        fpsChoice: getFpsChoice(),
        // AI 每格算幾毫秒（開始錄製前最近 30 格的中位數）：比較不同手機的速度
        aiMsPerFrame: recentMs.length ? Math.round(median(recentMs)) : null,
        // 畫面只是顯示時鏡像；錄下的座標一律是鏡頭原始畫面（未鏡像）
        displayMirrored: video.classList.contains('mirrored'),
        userAgent: navigator.userAgent,
        // 實測模式的一組（js/data/test-mode.js）：受測者代號、這組要做的、要做幾下（棒式是撐幾秒）；一般錄製沒有這一項
        ...(testSet ? { test: testMeta(testMode.subject, testSet.condition.id, workout.id, testSet.condition.coach) } : {})
    }, recLimit.minutes() * 60);
    // 錄製中不能改上限（改了也不知道算新的還是舊的）、不能換每秒格數（要重開鏡頭，錄製會中斷）、不能換動作
    limitSelect.disabled = true;
    setWorkoutLocked(true);
    fpsLive.disabled = modelLive.disabled = true;
    recLimit.show();
    // 錄製中不跳建議；還沒量完的，停止錄製後重新量
    if (!adviceDone) speedMeter.reset();
    hideAdvice();
    hideAutoNote();
    recordBtn.textContent = '■ 停止錄製';
    recordBtn.classList.add('recording');
    updateDataBtn();
    csvBtn.hidden = true;
    jsonBtn.hidden = true;
    if (testSet) {
        testSet.startReps = tracker.items.length;
        testBar.recording(testSet.condition);
    }
    recordSaved.textContent = '';
    showRecordInfo();
    showRecState();
}

// 實測的一組正在錄：次數框、提示、講的話都從這一組的第 1 下算起（12/24）。以前從開鏡頭算起，第 2 組第一下就說「11 下」，
//   和控制列上「網站數到 1 下」對不起來
const numbered = rep => (testSet && recorder.recording ? { ...rep, n: setReps(testSet) } : checking() ? { ...rep, n: plan.tries(rep.n) } : rep);
// 實測的這一組網站數了幾下：開始錄以前做的、暫停時做的不算
function setReps(set) {
    return Math.max(0, (recorder.paused ? set.pauseReps : tracker.items.length) - set.startReps - set.skipReps);
}

// limitHit：錄滿上限自動停止（其他情況：按停止、關鏡頭、換鏡頭、畫面轉向）
function stopRecording(limitHit = false) {
    // 暫停中按停止：最後這段暫停時做的次數也不算進這一組
    if (testSet && recorder.paused) testSet.skipReps += tracker.items.length - testSet.pauseReps;
    recorder.stop();
    setWorkoutLocked(false);
    recLimitHit = limitHit;
    if (limitHit) showRecNotice('已錄滿 ' + recorder.maxSeconds / 60 + ' 分鐘，自動停止', true);
    limitSelect.disabled = false;
    fpsLive.disabled = false;
    modelLive.disabled = switchingModel;
    recLimit.show();
    recordBtn.textContent = nextRecordLabel();
    recordBtn.classList.remove('recording');
    updateDataBtn();
    showRecordInfo();
    csvBtn.hidden = jsonBtn.hidden = recorder.frameCount === 0;
    // 每一段都存進錄製檔；實測的一組（按「這組做完」、數據面板的停止、錄滿、關鏡頭、換鏡頭、手機轉向都一樣）照設定也下載
    // 網站算了幾下寫在實測控制列上，主持人當場就知道有沒有漏算（暫停時做的不算）
    const set = testSet;
    setTest(null);
    // 「手機怎麼擺」不看拍得好不好：拍不好的擺法也要考（那正是要知道的）
    if (set) set.note = set.condition.exam === 'place' ? '' : setNote(set.watch, spokenHint, !!set.condition.facing);
    const count = set && workout.kind === 'reps' ? setReps(set) : null;
    library.keep(recorder, set, count, testMode.autoDownload);
    showRecState();
}

// 數據面板：數值表格（原始或平滑後），以及動作判斷用的資訊
function updatePanel() {
    updateDataPanel(dataRows, lastPose && (panelSmooth ? lastPose.landmarks : lastPose.raw));
    updateViewInfo(viewInfo, lastPose, video.classList.contains('mirrored'), video.videoWidth, video.videoHeight, BALANCE.workouts.includes(workout.id));
}

// 數據面板是近距離分析用的，打開時收起大字儀表板，兩者不會疊在一起
function toggleDataPanel() {
    dataPanel.hidden = !dataPanel.hidden;
    hudRoot.hidden = !dataPanel.hidden;
    if (!dataPanel.hidden) repToast.hidden = true;
    updateDataBtn();
    showRecBar();   // 數據面板打開時錄影控制列藏起來，「錄影」按鈕的綠框跟著熄掉
    if (!dataPanel.hidden) updatePanel();
}

// ---------- 按鈕 ----------

// 全螢幕會連瀏覽器網址列一起隱藏；瀏覽器規定必須由使用者按鈕觸發
function toggleFullscreen() {
    if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
    } else {
        stage.requestFullscreen().catch(err => console.warn('無法進入全螢幕：', err));
    }
}

// 工具列按鈕：只換文字，保留前面的圖示
// 按鈕文字：verb（顯示、隱藏、離開）＋ noun（編號、數據、全螢幕）
// 手機上只顯示 noun（style.css 的 .btn-verb），多了音量按鈕後工具列一行才放得下；開啟中的按鈕有綠色外框（aria-pressed）
function setBtnText(button, verb, noun) {
    const span = button.querySelector('.btn-text');
    if (span.textContent === verb + noun) return;
    span.replaceChildren();
    if (verb) {
        const v = document.createElement('span');
        v.className = 'btn-verb';
        v.textContent = verb;
        span.append(v);
    }
    span.append(noun);
}

function updateLabelBtn() {
    setBtnText(labelBtn, showLabels ? '隱藏' : '顯示', '編號');
    labelBtn.setAttribute('aria-pressed', String(showLabels));
}

// 按「開啟鏡頭」的當下喚醒聲音：瀏覽器規定要使用者按過按鈕才能出聲，之後的提示音才響得出來
startBtn.addEventListener('click', () => {
    sound.unlock();
    voice.unlock();
    coach.prepare();   // AI 教練打開時先拿 App Check 的通行證（11/17），運動完問 Gemini 不用等
    aiAutoDone = [];
    aiAutoTold.clear();
    runSessions = [];
    // 不是按「開始課表」開的鏡頭（四個大按鈕、自由模式、示範影片）：就算之前有沒走完的課表也不算
    if (!planStarting) endPlan();
    if (!strictStarting) endStrict();
    startCamera(cameraSelect.value);
});
stopBtn.addEventListener('click', () => closeCamera());
const toolMenu = setupToolMenu(document.getElementById('moreBtn'), document.getElementById('toolMenu'), toolbar);
cameraSelect.addEventListener('change', () => startCamera(cameraSelect.value));
fullscreenBtn.addEventListener('click', toggleFullscreen);
// 切到別的 App 再回來時，瀏覽器會自動解除螢幕常亮，這裡重新開啟
// iPhone 切回來時影像可能停在最後一格，主動繼續播放
document.addEventListener('visibilitychange', () => {
    // 切到背景時 AI 會停下來，回來後的頭幾秒不準：還沒量完的重新量
    if (document.hidden && !adviceDone) speedMeter.reset();
    if (document.visibilityState !== 'visible' || !currentStream) return;
    measureFrom = performance.now();
    resetFrozenWatch();
    autoFps.clear();
    keepScreenOn(updatePerfInfo);
    if (video.paused) video.play().catch(() => {});
});
document.addEventListener('fullscreenchange', () => {
    const on = !!document.fullscreenElement;
    setBtnText(fullscreenBtn, on ? '離開' : '', '全螢幕');
    fullscreenBtn.setAttribute('aria-pressed', String(on));
});
labelBtn.addEventListener('click', () => {
    showLabels = !showLabels;
    saveLabelSetting(showLabels);
    updateLabelBtn();
    showPoseLabels();
});
stage.addEventListener('click', pickPoint);
dataBtn.addEventListener('click', toggleDataPanel);
// 音量：點一下換一段（關 → 小 → 中 → 大），試聽一聲；人站遠時手機上的拉桿很難拉準，所以分四段
// 圖示：喇叭旁邊的聲波 0～3 條，「關」是一個叉
const SOUND_WAVES = { off: 'M16 9l5 6M21 9l-5 6', low: 'M15.5 10a3 3 0 0 1 0 4', mid: 'M15.5 10a3 3 0 0 1 0 4M18 7.5a6.5 6.5 0 0 1 0 9', high: 'M15.5 10a3 3 0 0 1 0 4M18 7.5a6.5 6.5 0 0 1 0 9M20.5 5a10 10 0 0 1 0 14' };
function updateSoundBtn() {
    const name = LEVEL_NAMES[sound.level];
    const level = soundBtn.querySelector('.sound-level');
    if (level.textContent !== name) level.textContent = name;
    soundBtn.querySelector('.sound-waves').setAttribute('d', SOUND_WAVES[sound.level]);
    soundBtn.setAttribute('aria-label', '提示音音量：' + name + '（點一下切換）');
    soundBtn.classList.toggle('muted', sound.level === 'off');
}
soundBtn.addEventListener('click', () => {
    sound.next();
    updateSoundBtn();
});
updateSoundBtn();
// 數據面板的表格可以收合，只留錄製列；選擇會記在瀏覽器裡
const PANEL_KEY = 'panelCollapsed';
function setPanelCollapsed(collapsed) {
    panelBody.hidden = collapsed;
    dataPanel.classList.toggle('collapsed', collapsed);
    panelToggle.setAttribute('aria-expanded', String(!collapsed));
    panelToggle.textContent = collapsed ? '展開表格' : '收合表格';
    try {
        localStorage.setItem(PANEL_KEY, collapsed ? '1' : '0');
    } catch (err) {
        // 無法儲存也不影響使用
    }
}
panelToggle.addEventListener('click', () => setPanelCollapsed(!panelBody.hidden));
// 表格的數字：原始（AI 直接輸出，驗證實驗用）或平滑後（和畫面上的骨架相同，比較不會跳）；選擇會記在瀏覽器裡
// 錄製、下載的檔案不受影響：兩種都會存
const SMOOTH_KEY = 'panelSmooth';
let panelSmooth = false;
function setPanelSmooth(on) {
    panelSmooth = on;
    rawModeBtn.setAttribute('aria-pressed', String(!on));
    smoothModeBtn.setAttribute('aria-pressed', String(on));
    panelModeNote.textContent = on
        ? '平滑後的數字（和畫面上的骨架相同；x、y、z 都經過平滑，淡色是被擋掉的鬼點）。'
        : '原始資料（AI 直接輸出，未經平滑）。';
    try {
        localStorage.setItem(SMOOTH_KEY, on ? '1' : '0');
    } catch (err) {
        // 無法儲存也不影響使用
    }
    if (!dataPanel.hidden) updatePanel();
}
rawModeBtn.addEventListener('click', () => setPanelSmooth(false));
smoothModeBtn.addEventListener('click', () => setPanelSmooth(true));
try {
    if (localStorage.getItem(SMOOTH_KEY) === '1') setPanelSmooth(true);
} catch (err) {
    // 無痕模式等情況可能無法讀取，就用預設的原始資料
}
try {
    if (localStorage.getItem(PANEL_KEY) === '1') setPanelCollapsed(true);
} catch (err) {
    // 無痕模式等情況可能無法讀取，就用預設的展開
}
recordBtn.addEventListener('click', () => {
    if (recorder.recording) stopRecording();
    else if (recCountdown.counting) cancelCountdown();
    else startCountdown();
});
// 匯出：一段一段產生，不會讓畫面停住；產生中按鈕顯示「產生中…」，重複按不會再產生一份
// 不用 disabled 停用按鈕：停用會讓鍵盤焦點跑掉，用鍵盤操作的人產生完要重新找按鈕
let exporting = false;
function setExporting(on) {
    exporting = on;
    for (const b of [csvBtn, jsonBtn]) b.setAttribute('aria-disabled', on ? 'true' : 'false');
}
async function exportRecording(button, ext, chunks, mimeType) {
    if (exporting) return;
    const label = button.textContent;
    const name = (testFileName(recorder.meta) || recordingName(recorder.meta)) + ext;
    setExporting(true);
    button.textContent = '產生中…';
    try {
        downloadBlob(name, await buildFile(chunks, mimeType));
    } catch (err) {
        console.error(err);
        alert('檔案產生失敗（可能是手機記憶體不夠），請改錄短一點再試');
    } finally {
        button.textContent = label;
        setExporting(false);
    }
}
csvBtn.addEventListener('click', () => { if (!exporting) exportRecording(csvBtn, '.csv', recorder.csvChunks(), 'text/csv'); });
jsonBtn.addEventListener('click', () => { if (!exporting) exportRecording(jsonBtn, '.json', recorder.jsonChunks(), 'application/json'); });
perfBtn.addEventListener('click', () => {
    perfExpanded = !perfExpanded;
    updatePerfInfo();
});

// ---------- 啟動 ----------

updateLabelBtn();

// iPhone 等不支援網頁全螢幕的裝置，隱藏全螢幕按鈕（畫面仍會佔滿視窗）
if (!document.fullscreenEnabled) {
    fullscreenBtn.hidden = true;
}

// 首頁「今天要做什麼運動？」的四個大按鈕（js/ui/start-pick.js）：按了選好動作，那顆按鈕放大成選 AI 的畫面（11/24，js/ui/model-screen.js）
// 畫面裡：這個動作的示範動畫、「用哪一個 AI 看你做深蹲？」兩張卡片、「開始深蹲」（按 #startBtn：和以前一樣的開鏡頭流程）
const msFigure = new DemoFigure(document.getElementById('msFigure'), 'squat');
msTest.addEventListener('click', () => {
    screenCamera = true;
    startStrict();
});
const modelScreen = setupModelScreen({
    root: modelScreenEl,
    back: document.getElementById('msBack'),
    go: msGo,
    onGo: () => {
        screenCamera = true;
        startBtn.click();
    },
    // 焦點放在選了的那張卡片的圓點：螢幕閱讀器先念「用哪一個 AI 看你做深蹲？」和選了哪一個，方向鍵直接換；換模型中（圓點不能按）放在「開始」
    focusTarget: () => {
        const checked = modelScreenEl.querySelector('#modelPick input:checked');
        return checked && !checked.disabled ? checked : msGo;
    },
    // 打開時首頁和導覽列不能按（鏡頭畫面開著時本來就不能按）
    setInert: coverPage,
    backStack: backStack(),
    onOpen: () => {
        const w = getWorkout(), withShadow = shadowPanel.borrowed;
        msTitle.textContent = withShadow ? '影子跟練：' + w.name : w.name;
        msGo.textContent = withShadow ? '跟著影子做' + w.name : '開始' + w.name;
        msTest.hidden = !canTest(w.id) || withShadow || testMode.on;
        msFigure.setExercise(w.id);
        msFigure.start();
        screenCamera = false;
        showScreenStatus();
    },
    // 收起來就停掉示範動畫（看不到時不畫，省電）；沒有開始就回首頁：影子還回去
    onClose: () => {
        msFigure.stop();
        if (stage.hidden) shadowPanel.giveBack();
    }
});
// 首頁「影子跟練」（12/22）：用目前選的動作（沒選過就深蹲），影子只開這一次；一樣先選 AI 再開始
document.getElementById('playShadow').addEventListener('click', event => {
    if (!hasShadow(getWorkout().id)) setWorkout('squat');
    shadowPanel.borrow();
    modelScreen.open(event.currentTarget);
});
// 設定（12/22，js/ui/settings-screen.js）：導覽列的「設定」打開
setupSettingsScreen({
    root: document.getElementById('settingsScreen'),
    title: document.getElementById('settingsTitle'),
    done: document.getElementById('settingsDone'),
    opener: document.getElementById('navSettings'),
    setInert: coverPage,
    back: backStack()
});
// 成績單（第二輪打磨 1，12/22）：打開時才量得到寬度，圖重畫一次、播進場（圓環一段一段出現、數字數上來）
resultScreen = setupResultScreen({
    root: resultRoot,
    title: document.getElementById('rsName'),
    buttons: [document.getElementById('rsClose'), document.getElementById('rsDone')],
    again: rsAgain,
    status: document.getElementById('rsStatus'),
    setInert: coverPage,
    backStack: backStack(),
    onOpen: () => {
        resultAgain = false;
        drawCharts();
        scoreCard.play();
    },
    // 收起來時焦點回到首頁「上次的成績」（再按就打開同一張）；沒有紀錄（示範影片）回到開始的按鈕
    onClose: refocus => {
        scoreCard.settle();
        nextSetRow.hide();
        if (!refocus) return;
        setGoal = null;
        if (lastCardEl.hidden) focusHome();
        else lastCardEl.focus({ preventScroll: true });
    },
    onAgain: () => {
        resultAgain = true;
        if (againPlan) {
            startPlan(againPlan.steps, againPlan.rounds);
            return;
        }
        // 做成績單上這個動作：課表做到一半結束、點開以前的紀錄時，現在選的可能是別的動作（12/24）
        const next = nextSetRow.target(), id = shownSummary ? shownSummary.s.workout : workout.id;
        if (id !== workout.id) setWorkout(id);
        // 剛考完的那張成績單：再考一次
        if (againTest) return startStrict();
        setGoal = next;
        showGoal(null);
        startBtn.click();
    }
});
startPick = setupStartPick({
    grid: document.getElementById('workoutGrid'),
    quick: document.getElementById('quickLine'),
    freeLine: document.getElementById('freeLine'),
    startBtn,
    freeBtn: document.getElementById('freeBtn'),
    modelText: () => choiceLabel(getModelChoice()),
    auto: () => aiAutoAllowed(),
    history: loadHistory,
    onPick: button => modelScreen.open(button)
});
if (!isCameraSupported()) {
    setStatus('此瀏覽器不支援鏡頭功能，請改用新版 Chrome、Safari 或 Edge');
    startPick.setDisabled(true);
}
// 首頁的「智慧課表」卡片（11/14）：照運動紀錄和目標排一套；不能開鏡頭、實測模式開著（每一組由主持人選）時不能按
planCard = setupPlanCard({
    line: document.getElementById('planLine'),
    list: document.getElementById('planSteps'),
    warm: document.getElementById('planWarm'),
    rounds: document.getElementById('planRounds'),
    start: document.getElementById('planStart'),
    hint: document.getElementById('planHint')
}, { getHistory: loadHistory, getGoals: () => goals, getChecked: id => checkFocus(loadChecks(), id), onStart: startPlan });
// 2 分鐘動作體檢（12/24，js/analysis/checkup.js、js/ui/check-card.js）：一項接一項量完，自動看四項結果；量到的弱點，課表會提醒
const startCheck = () => runPlan(new CheckRun());
checkRow = setupCheckRow({ title: byId('checkTitle'), text: byId('checkText'), start: byId('checkStart'), see: byId('checkSee') }, {
    onStart: startCheck,
    onSee: () => { const list = loadChecks(); if (list.length) showCheck(list[list.length - 1], false); }
});
checkScreen = setupResultScreen({
    root: byId('checkScreen'),
    title: byId('ckTitle'),
    buttons: [byId('ckClose'), byId('ckDone')],
    again: byId('ckAgain'),
    status: byId('ckStatus'),
    setInert: coverPage,
    backStack: backStack(),
    onClose: refocus => { if (refocus) byId('checkStart').focus({ preventScroll: true }); },
    // 四項都量到了（或沒量到的是因為蹲得太淺，要先練）：接著做今天的課表；有的沒量到：再測一次
    onAgain: () => (checkFull ? byId('planStart').click() : startCheck())
});
const checkResult = setupCheckResult({ when: byId('ckWhen'), rows: byId('ckRows'), fix: byId('ckFix'), fixTitle: byId('ckFixTitle'), fixWhy: byId('ckFixWhy'), more: byId('ckMore'), again: byId('ckAgain') },
    { drillRow: setupDrillRow({ row: byId('ckDrill'), box: byId('ckDrillBox'), jump: byId('ckHow') }) });
let checkFull = false;
// check：{ date, rows }；fresh：剛量完的（存起來，課表跟著換）
function showCheck(check, fresh) {
    const list = loadChecks(), before = [...list].reverse().find(c => c.date < check.date) || null;
    if (fresh) {
        saveCheck(check);
        checkRow.refresh();
        planCard.refresh();
    }
    checkFull = canPlan(check.rows);
    checkResult.show(check, before);
    checkScreen.open();
}
function showPlanBlock() {
    checkRow.setDisabled(!isCameraSupported() || testMode.on);
    if (!isCameraSupported()) planCard.setDisabled(true, '此瀏覽器不支援鏡頭功能');
    else planCard.setDisabled(testMode.on, '實測模式開著時不能用課表（每一組由主持人選）');
}
showPlanBlock();

// ---------- 示範模式（10/26 提案，js/platform/video-source.js）：選一段影片當鏡頭 ----------
// 報告時不用現場運動；網路教練影片下載下來也能直接看網站的判斷。用目前選的動作（鏡頭畫面右上角也能換）
const clipLine = document.getElementById('clipLine');
const clipBtn = document.getElementById('clipBtn');
const clipFile = document.getElementById('clipFile');
const clipTag = document.getElementById('clipTag');
clipLine.hidden = !videoFileSupported();
clipBtn.addEventListener('click', () => {
    // 按按鈕的當下喚醒聲音和語音（選完檔案時已經不算「使用者剛按過」，瀏覽器可能不讓講話）
    sound.unlock();
    voice.unlock();
    clipFile.value = '';
    clipFile.click();
});
clipFile.addEventListener('change', () => {
    const file = clipFile.files && clipFile.files[0];
    if (!file) return;
    if (!looksLikeVideo(file)) {
        setStatus('請選影片檔（mp4、webm）');
        return;
    }
    demo = { file, source: null };
    showTestBar();
    startCamera();
});
// 播完：回到首頁看總結
function demoEnded(source) {
    if (!demo || demo.source !== source) return;
    closeCamera();
    setStatus('示範影片播完了');
}
// 鏡頭畫面左上角的「示範影片：檔名」：看的人知道這不是現場的鏡頭
function showClipTag() {
    clipTag.hidden = !demo;
    clipTag.textContent = demo ? '示範影片：' + demo.file.name : '';
}

showWorkout();

initPose();

// 把 AI 檔案存在手機裡：第二次打開不用再下載，沒有網路也能用
setupOffline();
// 加到主畫面（10/29）：瀏覽器說可以安裝時，頁尾出現按鈕
setupInstall(document.getElementById('installBtn'));
