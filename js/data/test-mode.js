// 實測模式（10/20）：實測那天主持人用
// 每一組開始前在鏡頭畫面選「這組要做的」（做對，或故意做哪一種錯），選了就倒數、自動錄製；做完按「這組做完」停止並自動下載 JSON。
// 檔名和檔案裡（meta.test）都記下受測者代號、動作、這組要做的，之後算準確率（10/22 的自動報表）不用另外標記
// 受測者只用代號（A、B、C…），不寫名字：檔案會放到雲端硬碟，報告裡也只寫代號
// 考什麼（12/24）：做對、故意做錯，或「提示有沒有用」「手機怎麼擺」，見 js/data/exams.js

import { FORM_RULES } from '../analysis/form.js';
import { isWorkout, WORKOUTS } from '../analysis/workouts.js';
import { recordingName } from './recorder.js';
import { coachedCode, examSets, isExam } from './exams.js';

const KEY = 'testMode';
export const SUBJECT_MAX = 8;

// 每一組做多少（和使用說明的受測者卡一樣）：做對 10 下（計次準不準，下數多才看得出漏算、多算），
// 每種錯誤故意做 5 下（抓不抓得到）；棒式做對撐 30 秒、錯誤各撐 10 秒
const PLAN = { reps: { good: 10, error: 5, unit: '下' }, hold: { good: 30, error: 10, unit: '秒' } };

// 按鈕上「故意…」的說法：規則的簡稱念起來不順的另外寫（弓箭步的「膝超過腳尖」）
const ACT = new Map([['knee', '前膝超過腳尖']]);

// 受測者代號：只留英文字母和數字（全形也認得），最多 8 個字，英文一律大寫；什麼都沒有時回傳空字串
// 只收文字和數字：存的資料被改成物件時（String 會變成 "[object Object]"）當成沒有
// 12/5 起標好答案的錄製檔（js/data/labels.js）也用同一個規則
export function subjectCode(text) {
    const t = typeof text === 'string' || typeof text === 'number' ? String(text) : '';
    return t.normalize('NFKC').replace(/[^A-Za-z0-9]/g, '').slice(0, SUBJECT_MAX).toUpperCase();
}
// 填的代號整理過後是空的就用 A
export function cleanSubject(text) {
    return subjectCode(text) || 'A';
}

// 這個動作每一組可以選的：做對，或故意做其中一種錯誤；自由模式、不認得的動作沒有
// { id（檔名用的代號：good 或錯誤代號）, name（按鈕上的字）, amount（做幾下或撐幾秒）, unit（下／秒）, facing（要面對手機做，12/24；其他都是側面，沒有這一欄） }
// exam：考什麼（exams.js 的 EXAMS）；subject：受測者代號（「提示有沒有用」照代號決定第 2 組給不給提示）
export function conditionsFor(workoutId, exam = 'basic', subject = 'A') {
    if (!isWorkout(workoutId) || !WORKOUTS[workoutId].kind) return [];
    if (exam !== 'basic') return examSets(exam, workoutId, coachedCode(cleanSubject(subject)));
    const plan = PLAN[WORKOUTS[workoutId].kind];
    return [{ id: 'good', name: '做對', amount: plan.good, unit: plan.unit }]
        .concat(FORM_RULES[workoutId].map(r => ({ id: r.id, name: '故意' + (ACT.get(r.id) || r.short), amount: plan.error, unit: plan.unit, ...(r.front ? { facing: true } : {}) })));
}

// 用代號找是哪一組（每一種考法都找，代號不會重複）；coach：錄的時候第 2 組有沒有提示（檔案裡記的）
export function conditionOf(workoutId, id, coach = false) {
    return [...conditionsFor(workoutId), ...examSets('trial', workoutId, coach), ...examSets('place', workoutId), ...examSets('tired', workoutId)].find(c => c.id === id) || null;
}

// 開關、代號、每組做完要不要馬上下載（10/20：預設先存在「錄製檔」，最後再一起下載）存在這台裝置上；
// 存的值被改壞時用預設（關、A、不馬上下載）
export function loadTestMode() {
    try {
        const v = JSON.parse(localStorage.getItem(KEY) || 'null');
        if (v && typeof v === 'object') return { on: v.on === true, subject: cleanSubject(v.subject), autoDownload: v.autoDownload === true, exam: isExam(v.exam) ? v.exam : 'basic' };
    } catch (err) { /* 壞掉就用預設 */ }
    return { on: false, subject: 'A', autoDownload: false, exam: 'basic' };
}

export function saveTestMode(state) {
    try {
        localStorage.setItem(KEY, JSON.stringify({ on: !!state.on, subject: cleanSubject(state.subject), autoDownload: !!state.autoDownload, exam: isExam(state.exam) ? state.exam : 'basic' }));
    } catch (err) { /* 不能存（無痕模式）就不記，這次照樣能用 */ }
}

// 錄製檔裡的實測資訊（meta.test）：{ subject, condition, reps 或 seconds }。錄製檔可能被改過，全部比對清單；
// 對不上就當成一般錄製檔（回傳 null），不會把來路不明的檔案標成某個受測者
export function testInfo(meta) {
    const t = meta && typeof meta === 'object' ? meta.test : null;
    if (!t || typeof t !== 'object' || typeof t.subject !== 'string') return null;
    const subject = subjectCode(t.subject);
    const c = conditionOf(meta.workout, t.condition, t.coach);
    if (!subject || subject !== t.subject || !c) return null;
    const info = { subject, workout: meta.workout, condition: c.id, name: c.name, amount: c.amount, unit: c.unit };
    // 另外的考法（12/24）：第幾組、有沒有提示；哪個方向、多遠；做到累（12/27）
    if (c.exam === 'trial') Object.assign(info, { exam: 'trial', trial: c.trial, coach: c.coach });
    if (c.exam === 'place') Object.assign(info, { exam: 'place', angle: c.angle, cm: c.cm });
    if (c.exam === 'tired') info.exam = 'tired';
    return info;
}

// 開始錄這一組時寫進 meta.test 的內容
export function testMeta(subject, condition, workoutId, coach = false) {
    const c = conditionOf(workoutId, condition, coach);
    if (!c) return null;
    return { subject: cleanSubject(subject), condition: c.id, ...(c.amount ? { [c.unit === '秒' ? 'seconds' : 'reps']: c.amount } : {}), ...(c.coach ? { coach: true } : {}) };
}

// 檔名：test_A_squat_heel_20261021_153012（只有英文、數字和底線，每支手機都存得下來；時間和一般錄製檔 pose_… 一樣）
// 不是實測的錄製檔回傳 null
export function testFileName(meta) {
    const info = testInfo(meta);
    return info ? recordingName(meta).replace(/^pose_/, 'test_' + info.subject + '_' + info.workout + '_' + info.condition + '_') : null;
}
