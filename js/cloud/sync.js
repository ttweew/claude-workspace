// 雲端同步的規則（不碰 Firebase，可以直接測試）：每一筆的代號、上傳哪些欄位、哪幾筆還沒上傳
// 上傳的只有運動總結的數字（下面的白名單），沒有影像、沒有關鍵點座標
// 欄位的範圍和雲端的安全規則（firestore.rules）是同一套：這裡送得出去的，雲端一定收；改其中一邊要一起改另一邊

import { WORKOUTS, WORKOUT_IDS } from '../analysis/workouts.js';
import { FORM_RULES } from '../analysis/form.js';
import { validSession, frontCount } from '../analysis/session.js';

// 雲端資料的格式版本（欄位改了就加 1，舊的資料看得出來是哪一版）；雲端兩版都收（手機上舊版的網站還會送 1）
//   2（12/14）：計次多了 front（正面也數的下數，有才送）；全部是正面數的沒有 best、average（沒有角度）
//     12/23 起棒式也有 front（面對手機、只計時的次數，有才送）
// 只有用到 front 的那幾筆送 2，其他照舊送 1（格式和以前一模一樣）：雲端的安全規則要組員在 Firebase 主控台重新發布
//   （docs/firebase-setup.md）才收第 2 版，發布之前沒有正面數的照常上傳，有的那幾筆上傳不了、留著下次再傳
export const SCHEMA = 2;

// 雲端收哪些動作（自由模式沒有總結）、哪些是計時的（棒式）、有哪些錯誤代號
export const CLOUD_WORKOUTS = WORKOUT_IDS.filter(id => WORKOUTS[id].kind);
export const HOLD_WORKOUTS = CLOUD_WORKOUTS.filter(id => WORKOUTS[id].kind === 'hold');
export const ERROR_IDS = [...new Set(Object.values(FORM_RULES).flat().map(r => r.id))];

// 每一筆的代號：動作＋開始時間（同一台裝置不會在同一毫秒開始同一個動作）
// 同一筆重傳會蓋掉自己，不會變成兩筆，所以斷線重傳、重複按都沒關係
export const sessionId = s => s.workout + '-' + s.date;

const isInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const isNum = (v, lo, hi) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;

// 一筆本機紀錄 → 要上傳的內容；格式不對（舊版存的、被改過的）回傳 null，不上傳
export function cloudSession(s) {
    if (!validSession(s) || !CLOUD_WORKOUTS.includes(s.workout)) return null;
    if (!isInt(s.date, 1600000000000, 4100000000000) || s.count > 100000) return null;
    const out = { v: 1, workout: s.workout, date: s.date, count: s.count, clean: s.clean };
    if (isNum(s.minutes, 0, 100000)) out.minutes = s.minutes;
    // 錯誤次數：只收認得的錯誤代號（舊版的代號不收，其他照樣上傳）；每一種最多和次數一樣多
    const errors = {};
    for (const [id, n] of Object.entries(s.errors)) {
        if (!ERROR_IDS.includes(id)) continue;
        if (n > s.count) return null;
        errors[id] = n;
    }
    out.errors = errors;
    if (HOLD_WORKOUTS.includes(s.workout)) {
        // 棒式：最久、總共幾秒；每一次的秒數（數量要和次數一樣）
        if (!isNum(s.best, 0, 86400) || !isNum(s.total, 0, 864000) || s.best > s.total) return null;
        Object.assign(out, { best: s.best, total: s.total });
        if (frontCount(s)) Object.assign(out, { v: SCHEMA, front: frontCount(s) });
        if (Array.isArray(s.seconds) && s.seconds.length === s.count && s.seconds.every(v => isInt(v, 0, 86400))) out.seconds = s.seconds;
        return out;
    }
    // 計次：到位／再低一點／太淺（＋正面數的，12/14）、最低和平均角度、每下幾秒、和示範動作的相似度
    // 全部是正面數的（validSession 已經檢查過 best、average 沒有）：不送角度
    const front = frontCount(s), angled = front < s.count;
    if (!isNum(s.tempo, 0, 3600)) return null;
    if (angled && (!isNum(s.best, 0, 180) || !isNum(s.average, 0, 180) || s.best > s.average)) return null;
    Object.assign(out, { good: s.good, close: s.close, shallow: s.shallow, tempo: s.tempo });
    if (front) Object.assign(out, { v: SCHEMA, front });
    if (angled) Object.assign(out, { best: s.best, average: s.average });
    out.similarity = isNum(s.similarity, 0, 100) ? s.similarity : null;
    return out;
}

// 雲端讀回來的一筆 → 和這台裝置的紀錄一樣的格式（成長曲線用，11/1）；不能用的回傳 null
// 雲端上的資料也當成可能被改過：用上傳的同一套條件（cloudSession）再檢查一次、只留白名單的欄位，
// 送得上去的才算（雲端的安全規則本來就只收這些，這裡是多一層：例如以後規則改鬆了、或模擬器沒套規則）
export function fromCloud(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
    const s = cloudSession(data);
    if (!s) return null;
    delete s.v;
    return s;
}

// ---------- 哪幾筆已經上傳（這台裝置的 localStorage） ----------
// 記的是雲端帳號（uid）和已上傳的代號；換了帳號（例如清掉瀏覽器資料後變成新的匿名帳號）就重新上傳全部
const KEY = 'cloudSynced';
const MAX = 500;   // 要比本機紀錄的上限多（session.js 的 HISTORY_MAX，300 次）：不然記不住的會一直重傳

export function loadSynced(uid) {
    try {
        const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
        if (saved && saved.uid === uid && Array.isArray(saved.ids)) return new Set(saved.ids.filter(id => typeof id === 'string'));
    } catch (err) { /* 壞掉就當作還沒上傳過：重傳會蓋掉自己，不會重複 */ }
    return new Set();
}
export function saveSynced(uid, ids) {
    try {
        localStorage.setItem(KEY, JSON.stringify({ uid, ids: [...ids].slice(-MAX) }));
    } catch (err) { /* 存不了：下次再傳一次，結果一樣 */ }
}
export function forgetSynced() {
    try { localStorage.removeItem(KEY); } catch (err) { /* 不能存取就算了 */ }
}
// 這台裝置有沒有上傳過（「刪除雲端的紀錄」按鈕要不要出現）
export function hasSynced() {
    try {
        const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
        return !!(saved && Array.isArray(saved.ids) && saved.ids.length);
    } catch (err) {
        return false;
    }
}

// 本機紀錄裡還沒上傳的（格式不對的不算：上傳了雲端也不收，留著只會一直重試）
export function pendingSessions(history, synced) {
    return history.filter(s => cloudSession(s) && !synced.has(sessionId(s)));
}
