// 標好答案的錄製檔（12/5，模型對照頁「下載標好的錄製檔」）：示範影片（教練、組員自己拍的，或公開資料集附的；
// 網路上別人的影片不要下載來用）每一下標好做對還是哪一種錯，變成 AI 模型的訓練資料
// （tools/dataset.mjs、tools/train.mjs 讀得懂，和實測檔同一套資料表）
// 為什麼要：12/5 EC3D 的比較（docs/ec3d.md）：AI 要每一種錯都有真人的例子才不會學歪；實測模式一組只能做一種，
//   示範影片常常同一段裡做對、做錯都有（「這樣是錯的、這樣才對」），要一下一下標
// 錄製檔的 meta.labels：{ subject: 代號, reps: [{ start, end（秒：這一下在影片裡從幾秒到幾秒）, condition（做對 good 或錯誤代號） }] }
// 外面來的檔案可能被改過：全部比對清單（代號照實測模式的規則、標記要在這個動作的清單裡、時間要是數字），任何一處對不上整份不算
import { subjectCode, conditionsFor } from './test-mode.js';
import { isWorkout } from '../analysis/workouts.js';
import { matchReps } from '../analysis/model-compare.js';

// 一份最多標幾下：一段影片幾百下就很多了；被改過的檔案不會讓工具跑很久
export const LABEL_MAX = 1000;

// 這個錄製檔有沒有標答案（有 meta.labels 這一欄；內容對不對另外用 labelInfo 檢查）
// 有標的照標的算，就算也有實測模式的資訊（tools/dataset.mjs）
export function hasLabels(meta) {
    return !!meta && typeof meta === 'object' && Object.prototype.hasOwnProperty.call(meta, 'labels');
}

// meta → { subject, workout, reps: [{ start, end, condition, name（標記的中文） }] }；不是標好的錄製檔、或任何一處對不上時回傳 null
export function labelInfo(meta) {
    const l = meta && typeof meta === 'object' ? meta.labels : null;
    if (!l || typeof l !== 'object' || Array.isArray(l)) return null;
    const workout = meta.workout;
    if (!isWorkout(workout)) return null;
    const options = conditionsFor(workout);
    if (!options.length) return null;
    const subject = subjectCode(l.subject);
    if (!subject || subject !== l.subject) return null;
    if (!Array.isArray(l.reps) || !l.reps.length || l.reps.length > LABEL_MAX) return null;
    const reps = [];
    for (const r of l.reps) {
        if (!r || typeof r !== 'object') return null;
        const c = options.find(o => o.id === r.condition);
        const { start, end } = r;
        if (!c || typeof start !== 'number' || typeof end !== 'number' || !Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end < start) return null;
        reps.push({ start, end, condition: c.id, name: c.name });
    }
    return { subject, workout, reps };
}

// 網站算到的每一下（重播的算法，tracker 的 item）配到標好的每一下：照時間重疊配，和模型對照同一個配法
// （js/analysis/model-compare.js 的 matchReps：重疊超過短的那一下的一半才算同一下）
// 回傳 [{ item, condition, name }]，照時間順序；沒配到的（標了但網站沒數到、網站數到但沒標）不算
export function labeledItems(info, items) {
    const list = Array.isArray(items) ? items : [];
    return matchReps(info.reps, list).filter(row => row.a !== null && row.b !== null)
        .map(row => ({ item: list[row.b], condition: info.reps[row.a].condition, name: info.reps[row.a].name }));
}

// 模型對照頁：照時間配好的每一列（compareResults 的 pairs）、每一列的標準答案（truths）、兩個模型算到的每一下
// → meta.labels 的 reps（這一下的時間用 side 那個模型的；那個模型沒數到這一下時用另一個的）
export function labelReps(pairs, truths, reps, side = 'a') {
    const other = side === 'a' ? 'b' : 'a';
    const out = [];
    (Array.isArray(pairs) ? pairs : []).forEach((row, i) => {
        const condition = Array.isArray(truths) ? truths[i] : null;
        if (!condition) return;
        const pick = row[side] !== null && row[side] !== undefined ? reps[side][row[side]] : row[other] !== null && row[other] !== undefined ? reps[other][row[other]] : null;
        if (!pick || !Number.isFinite(pick.start) || !Number.isFinite(pick.end)) return;
        out.push({ start: pick.start, end: pick.end, condition });
    });
    return out;
}
