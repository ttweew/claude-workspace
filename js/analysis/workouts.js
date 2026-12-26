// 運動模式：使用者選要做哪個動作，網站就顯示那個動作需要的角度，並計算次數（棒式計時）
//   自由：只顯示膝、髖角度，不計次數（和以前一樣）
//   深蹲：膝蓋角度；蹲多深看大腿，和地面平行算到位（squat.js）
//   弓箭步：兩腳膝蓋角度（取彎得比較少的那一腳：前後腳都要彎到約 90°）
//   伏地挺身：手肘角度，彎到約 90° 算到位；身體要趴著才計算
//   棒式：肩、髖、膝一直線、身體趴著時計時
// 都要從側面拍：這些都是「前後彎」的動作，正面拍的角度不準（js/analysis/view.js）
// 門檻從哪裡來（專業的標準、真人的資料）：docs/standards.md

import { RepCounter, HoldTimer, REP_DEFAULTS, SHALLOW_QUICK_MS, bodyTilt, clearerAngle, toGo } from './reps.js';
import { SquatCounter, SQUAT_CONFIG, DEPTH_TEXT as SQUAT_DEPTH } from './squat.js';
import { PushupCounter } from './pushup.js';
import { P, isVisible, poseSide } from '../skeleton/landmarks.js';
import { hipSag, SAG, PIKE, LINE_WIDE, KneelState, kneelingNow } from './form.js';
import { HIP_RULES, FRONT_INFO, FRONT_HOLD_TEXT, frontText, hasKnees } from './front-count.js';
import { PRESS, pressPoints, onFloor } from './press-count.js';
import { PropMeter } from './prop.js';
import { leaning } from './incline.js';

// 趴著：身體和地面的夾角在這個以內（伏地挺身最高點約 25°，棒式約 10°；站著約 90°）
const LYING = 45;
const lying = pose => {
    const tilt = bodyTilt(pose.landmarks, pose.width, pose.height, poseSide(pose));
    return tilt !== null && tilt <= LYING;
};

// 正面拍時人還站著嗎（棒式用）：肩膀比屁股高出一個肩寬以上。站著約 1.4 倍；面對手機趴著時身體朝著鏡頭，撐直也只有約 0.5 倍
//   不看腳踝：走回手機時腳常常在畫面外。肩膀、屁股有一個看不到時不知道（null）
const UPRIGHT = 1;
const upright = pose => {
    const [ls, rs, lh, rh] = ['LEFT_SHOULDER', 'RIGHT_SHOULDER', 'LEFT_HIP', 'RIGHT_HIP'].map(key => pose.landmarks[P[key]]);
    if (![ls, rs, lh, rh].every(isVisible)) return null;
    return (lh.y + rh.y - ls.y - rs.y) / 2 * pose.height >= UPRIGHT * Math.abs(ls.x - rs.x) * pose.width;
};

// 弓箭步看兩腳的膝蓋，取彎得比較少（角度比較大）的那一腳：
//   站起來時前腳伸直、後腳常常還彎著（示範動畫 160° 和 122°），取大的才看得出「站起來了」；
//   蹲到底時兩腳都要彎到約 90°，取大的才不會只彎一腳就算到位
// 只看得到一腳時用那一腳
function lungeKnee(pose) {
    const a = pose.angles.LEFT_KNEE, b = pose.angles.RIGHT_KNEE;
    if (a === null || a === undefined) return b ?? null;
    if (b === null || b === undefined) return a;
    return Math.max(a, b);
}

export const LUNGE_CONFIG = {
    up: 150, down: 130, good: 100, close: 115,
    shallowMs: SHALLOW_QUICK_MS,   // 太淺又不到 0.8 秒的一下不算：換姿勢、兩下之間很快的小蹲（10/20 實測，見 reps.js）
    metric: pose => lungeKnee(pose),
    frontPrompt: '請側身對著鏡頭，正面拍膝蓋角度不準',
    // 正面也數（12/14，front-count.js）：面對鏡頭時看屁股往下多少數次數，不判斷深度和姿勢
    front: HIP_RULES.lunge, anyView: true,
    frontInfo: FRONT_INFO
};

// 伸直 12/22 從 150° 放寬到 140°：真人撐起來時，側面拍的手肘在畫面上常常只有 135～148°
//   MM-Fit 側面、斜側面拍的組，MediaPipe 數到 184 → 280 下（標註 419 下）、YOLO 275 → 354 下（459 下），一組都沒有多數；
//   135° 再多一點點，但是離「有彎下去」的 120° 太近，手肘抖一下就容易多算
export const PUSHUP_CONFIG = {
    up: 140, down: 120, good: 95, close: 110,
    metric: (pose, counter) => clearerAngle(pose, counter, 'ELBOW'),
    // 手撐在桌子、椅子上（12/27，incline.js）：身體是斜的，也算撐好了
    position: pose => (lying(pose) || leaning(pose.landmarks, pose.width / pose.height) ? null : '伏地挺身：趴下撐好、側面對著鏡頭就開始計算'),
    frontPrompt: '請側身對著鏡頭，正面拍手肘角度不準',
    // 任何方向都數（12/22，press-count.js、pushup.js）：看不到手肘時看肩膀離手的高度，只數次數；這兩個數字只給深度計畫圈用
    front: { down: 1 - PRESS.DROP, up: 1 - PRESS.TOP },
    frontInfo: FRONT_INFO
};

// 棒式：趴著，而且肩、髖、膝一直線（髖部角度 ≥ 160°）、腳伸直（膝蓋 ≥ 150°）
// 跪姿（12/23 起也計時）：教練最推薦初學先做跪姿棒式（docs/coach-notes.md），以前一直是 0:00。跪著 1.5 秒確定是跪姿（form.js 的 KneelState）之後，
//   不看膝蓋，只看肩、髖、膝一直線；提示寫「（跪姿）」
// 趴平在地上不算（12/23，prop.js）：身體也是一直線，以前撐完趴下來休息，時間會一直跑
// 面對手機（12/23）：看不出身體直不直，撐起來了就計時（hold.front，只計時、不判斷姿勢）
// 用 YOLO 時（pose.near 有值）改看肩、髖、腳踝，和塌腰、屁股太高同一個量法、同樣的門檻：YOLO 常把趴著的人的膝蓋放到地板上（form.js 的 KNEEL），
//   看膝蓋的話撐得很直也不計時。公開資料沒有棒式，拿伏地挺身撐在上面的時候來量（12/23，MM-Fit 標準姿勢、側面拍的 17 組，docs/mmfit.md）：
//   被當成一直線的時間，一半的組不到 34% → 四分之三的組 100%
// WIDE：肩寬＋髖寬是軀幹的這麼多以內都計時（側面約 45° 以內），不必等到 view.js 說的「斜側面」。
//   直線從哪個方向拍都是直線；MediaPipe 真人伏地挺身 0.3～0.45 的 16 組，撐在上面被當成一直線的時間也是 100%。
//   YOLO 斜著拍時屁股的點偏高，不放寬
export const PLANK = { HIP: 160, KNEE: 150, WIDE: LINE_WIDE };
// 面對手機撐著時，手比腳靠近手機，在畫面上會比腳踝低一截（肩膀到手腕的這麼多以上；看不到腳踝就不管）
//   坐著往前彎、手碰到腳邊時手和腳一樣低：MM-Fit w15 深蹲的組間這樣休息，沒有這一條會算成撐了 11 秒
//   真的撐著：MM-Fit 的伏地挺身低 17% 以上（press-count.js 的 ANKLE 那一段）
const FEET = 0.15;
export const PLANK_CONFIG = {
    position: pose => (lying(pose) ? null : '棒式：趴下撐好、側面對著鏡頭就開始計時'),
    createProp: () => new PropMeter(),
    flatPrompt: '撐起來就開始計時',
    createKneel: () => new KneelState(),
    kneeling: kneelingNow,
    front: pose => pose.view.view === 'front' && !(pose.view.ratio <= PLANK.WIDE && !pose.near && lying(pose)),
    // kneel：現在是跪姿（看肩到膝蓋，不管膝蓋彎幾度）
    good: (pose, kneel = false) => {
        const side = poseSide(pose), other = side === 'LEFT' ? 'RIGHT' : 'LEFT', end = kneel ? 'KNEE' : 'ANKLE';
        if (pose.near) {
            const sag = hipSag(pose, side, end);
            return sag !== null && sag >= -PIKE && sag <= SAG;
        }
        // 靠近鏡頭的那一側算不出來（跪著斜斜拍，膝蓋常被擋住）就用另一側
        const at = (pose.angles[side + '_HIP'] ?? null) === null ? other : side;
        const hip = pose.angles[at + '_HIP'] ?? null, knee = pose.angles[at + '_KNEE'] ?? null;
        return hip !== null && hip >= PLANK.HIP && (kneel || knee === null || knee >= PLANK.KNEE);
    },
    // 面對手機、手撐在地上（和伏地挺身同一個看法，press-count.js）；還站著、坐著、跪直的不算
    faced: pose => {
        if (upright(pose)) return false;
        const now = pressPoints(pose.landmarks, pose.width / pose.height);
        if (!now || !(now.height > 0) || !onFloor([{ ...now, t: 0 }], now.height)) return false;
        // 腿在畫面上是平的（斜後面拍，腳比較靠近手機）：不可能是坐著，手本來就會比腳高
        return now.flat === true || now.legs.ANKLE === null || now.wrist - now.legs.ANKLE >= FEET * now.height;
    },
    frontInfo: '面對手機只計時，側身才看得到姿勢',
    // 還站著（剛走到定位、撐完起身在轉身）：先說怎麼開始，不要說「請側身」（12/23，語音也會跟著唸）
    upright,
    frontPrompt: '請側身對著鏡頭，正面拍看不出身體有沒有一直線'
};

const DEPTH = { good: '到位', close: '再低一點', shallow: '太淺' };
// 只數次數的那一下（12/14 正面也數、12/22 伏地挺身）沒有角度：「第 3 下 · 只數次數」
//   看了膝蓋的（12/24）：「第 3 下 · 膝蓋沒有內夾」；內夾的只寫「第 3 下」，下一行會寫「膝蓋內夾」
const frontToast = (rep, angled) => (!rep.front ? angled(rep) : '第 ' + rep.n + ' 下' + (hasKnees(rep) && rep.errors && rep.errors.length ? '' : ' · ' + frontText(rep)));

// 每個模式：
//   name：名稱；hud：大字儀表板每一側顯示的兩個關節；labels：骨架旁一直顯示角度的關節
//   kind：'reps' 計次、'hold' 計時、null 不計；create()：建立計算的物件
//   toast(rep)：完成一下時的短提示
//   gauge：深度計下面的字（12/22，depth-gauge.js）：off 還沒擺好姿勢、ready 還沒伸直過、down 往下、up 起身要伸直；
//     棒式：off 還沒趴好、flat 趴平在地上還沒撐起來、up 撐著但是沒一直線、down 撐著
const STANDING = { ready: '先站直', down: '往下蹲', up: '站直' };
export const WORKOUTS = {
    free: {
        id: 'free', name: '自由', kind: null, hud: ['KNEE', 'HIP'], labels: ['KNEE', 'HIP'],
        hint: '只顯示膝、髖角度，不計次數'
    },
    squat: {
        id: 'squat', name: '深蹲', kind: 'reps', hud: ['KNEE', 'HIP'], labels: ['KNEE', 'HIP'],
        hint: '大腿蹲到和地面平行，算到位',
        gauge: STANDING,
        create: () => new SquatCounter(),
        // 沒到位的寫還差幾度（和深度計的「再低 N°」同一個數字）；不寫膝蓋幾度：判斷深度看的是大腿
        toast: rep => frontToast(rep, r => '第 ' + r.n + ' 下 · ' + (r.depth === 'good' ? SQUAT_DEPTH.good
            : (r.depth === 'close' ? '' : SQUAT_DEPTH[r.depth] + '，') + '再低 ' + toGo(r.level, SQUAT_CONFIG.level) + '°'))
    },
    pushup: {
        id: 'pushup', name: '伏地挺身', kind: 'reps', hud: ['ELBOW', 'HIP'], labels: ['ELBOW', 'HIP'],
        hint: '手肘彎到 ' + PUSHUP_CONFIG.good + '° 以下算到位',
        gauge: { off: '先趴下', ready: '先撐直', down: '往下', up: '撐直' },
        create: () => new PushupCounter(PUSHUP_CONFIG),
        // 跪姿（12/14）：提示寫出來，使用者知道網站看的是肩、髖、膝這條線
        toast: rep => frontToast(rep, r => '第 ' + r.n + ' 下 · 手肘 ' + Math.round(r.min) + '° ' + DEPTH[r.depth] + (r.kneel ? '（跪姿）' : ''))
    },
    plank: {
        id: 'plank', name: '棒式', kind: 'hold', hud: ['HIP', 'KNEE'], labels: ['HIP', 'KNEE'],
        hint: '肩、髖、膝一直線時計時',
        gauge: { off: '先趴下', flat: '撐起來', up: '身體打直', down: '撐住' },
        create: () => new HoldTimer(PLANK_CONFIG),
        toast: hold => '第 ' + hold.n + ' 次 · 撐了 ' + formatSeconds(hold.seconds) + (hold.kneel ? '（跪姿）' : '') + (hold.front ? ' · ' + FRONT_HOLD_TEXT : '')
    },
    lunge: {
        id: 'lunge', name: '弓箭步', kind: 'reps', hud: ['KNEE', 'HIP'], labels: ['KNEE', 'HIP'],
        hint: '前後腳膝蓋都彎到 ' + LUNGE_CONFIG.good + '° 以下算到位',
        gauge: STANDING,
        create: () => new RepCounter(LUNGE_CONFIG),
        toast: rep => frontToast(rep, r => '第 ' + r.n + ' 下 · 膝蓋 ' + Math.round(r.min) + '° ' + DEPTH[r.depth])
    }
};
export const WORKOUT_IDS = Object.keys(WORKOUTS);
// 是不是認得的動作代號：網址、錄製檔、這台裝置存的資料都可能被改過，
// 不能直接拿去查 WORKOUTS（例如 'constructor'、'toString' 這種 JavaScript 內建的名字查得到東西，網頁會壞掉）
export const isWorkout = id => WORKOUT_IDS.includes(id);

// 秒數 → 「0:23」
export function formatSeconds(seconds) {
    const s = Math.floor(seconds);
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

// 共同的預設值也匯出，測試和說明文件用
export { REP_DEFAULTS };

// ---------- 使用者選的模式（網站會記住；網址 ?workout= 優先但不記住；以前的 ?lab=squat 當作深蹲） ----------
const KEY = 'workout';
let current = null;
const listeners = new Set();

function initial() {
    const params = new URLSearchParams(typeof location !== 'undefined' ? location.search : '');
    const fromUrl = params.get('workout') || (params.get('lab') === 'squat' ? 'squat' : '');
    if (isWorkout(fromUrl)) return fromUrl;
    try {
        const saved = localStorage.getItem(KEY);
        if (isWorkout(saved)) return saved;
    } catch (err) { /* 不能讀就用預設 */ }
    return 'free';
}

export function getWorkout() {
    if (current === null) current = initial();
    return WORKOUTS[current];
}
// 錄製中不能換動作：錄製檔記的是開始錄的時候選的動作（meta.workout），重播分析用它算整段，中途換了會用錯的動作算
let locked = false;
const lockListeners = new Set();
export function setWorkoutLocked(on) {
    locked = on;
    lockListeners.forEach(fn => fn(on));
}
export function onWorkoutLock(fn) {
    lockListeners.add(fn);
}

export function setWorkout(id) {
    if (!isWorkout(id) || locked) return;
    current = id;
    try { localStorage.setItem(KEY, id); } catch (err) { /* 不能存就不記 */ }
    listeners.forEach(fn => fn(WORKOUTS[id]));
}
// 模式改變時通知（首頁卡片、鏡頭畫面的選單、main.js 都會換）
export function onWorkoutChange(fn) {
    listeners.add(fn);
}
