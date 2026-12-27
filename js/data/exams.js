// 實測模式考什麼（12/24，docs/benchmark.md「證據：三種考法」）：除了本來的「做對、故意做錯」，再加兩種
//   trial 提示有沒有用：每人三組深蹲，不提示 → 有提示 → 不提示；一半的人第 2 組也不提示，當對照
//     照哥倫比亞大學的研究（Luna 等人 2021，docs/final-report.md 的 [15]）：每組 10 下、中間休息 1 分鐘，看第 3 組有沒有比第 1 組好
//   place 手機怎麼擺：照論文的 12 種擺法各做 5 下，直接和論文的表比（Oliosi 等人 2026，[16]；js/data/place-report.js）
//   tired 做到累（12/27）：一組伏地挺身或深蹲做到做不動，看疲勞分析說不說得出來（js/data/tired-report.js）
// 這裡只有「有哪幾組」；鏡頭畫面在 js/ui/test-bar.js，錄製檔的實測資訊在 test-mode.js

export const EXAMS = { basic: '做對、故意做錯', trial: '提示有沒有用', place: '手機怎麼擺', tired: '做到累' };
export const isExam = v => typeof v === 'string' && Object.prototype.hasOwnProperty.call(EXAMS, v);

// ---------- 提示有沒有用 ----------
export const TRIAL_REPS = 10;
export const TRIAL_REST = 60;   // 兩組中間休息幾秒（和那篇研究一樣）
// 第 2 組給不給提示照代號排好，主持人不用決定：自己挑的話，會忍不住把做得差的排到有提示那一組，比起來就不公平
//   A 有、B 沒有、C 沒有、D 有，每 4 個人一輪：做到第幾個人停下來，兩邊的人數都差不多
//   代號不是一個字母的（例如 B2）：每個字的編號加起來一樣排
export function coachedCode(code) {
    const n = /^[A-Z]$/.test(code) ? code.charCodeAt(0) - 65 : [...String(code)].reduce((a, c) => a + c.charCodeAt(0), 0);
    return n % 4 === 0 || n % 4 === 3;
}
// 下一位的代號：A → B…Y → Z；不是一個字母的、已經到 Z 的回傳空字串（自己到「設定」改）
export const nextCode = code => (/^[A-Y]$/.test(code) ? String.fromCharCode(code.charCodeAt(0) + 1) : '');
// coach：這一組網站會提示（次數、紅線、講話都和平常一樣）；其他組不講話，畫面上的次數、角度、骨架也蓋起來（看得到就等於有提示）
const trialSet = (n, coach) => ({ id: 'try' + n, name: '第 ' + n + ' 組（' + (coach ? '有提示' : '不提示') + '）', amount: TRIAL_REPS, unit: '下', exam: 'trial', trial: n, coach });
const trialSets = coach => [trialSet(1, false), trialSet(2, coach), trialSet(3, false)];

// ---------- 手機怎麼擺 ----------
// 論文的擺法：手機橫放在地上，三個方向、四種距離；深蹲、伏地挺身各做 5 下
export const PLACE_ANGLES = { side: '側面', diag: '斜 45°', front: '正面' };
export const PLACE_CM = [90, 180, 200, 360];
export const PLACE_REPS = 5;
export const PLACE_WORKOUTS = ['squat', 'pushup'];
export const metres = cm => String(cm / 100);
const PLACE_SETS = Object.keys(PLACE_ANGLES).flatMap(angle => PLACE_CM.map(cm => ({
    id: angle + cm, name: PLACE_ANGLES[angle] + ' ' + metres(cm) + ' 公尺', amount: PLACE_REPS, unit: '下', exam: 'place', angle, cm
})));

// ---------- 做到累 ----------
// 伏地挺身最好：一兩分鐘就做不動，停下來也安全；深蹲給不方便做伏地挺身的人。做幾下不一定，沒有「應該幾下」（amount 是 null）
export const TIRED_WORKOUTS = ['pushup', 'squat'];
const TIRED_SETS = [{ id: 'tired', name: '做到做不動', amount: null, unit: '下', exam: 'tired' }];

// 這種考法在這個動作有哪幾組；coach：這位受測者第 2 組有沒有提示
export function examSets(exam, workoutId, coach = false) {
    if (exam === 'trial') return workoutId === 'squat' ? trialSets(coach === true) : [];
    if (exam === 'place') return PLACE_WORKOUTS.includes(workoutId) ? PLACE_SETS : [];
    if (exam === 'tired') return TIRED_WORKOUTS.includes(workoutId) ? TIRED_SETS : [];
    return [];
}

// 報表排順序：做對、故意做錯的在前面，再來「提示有沒有用」照第幾組、「手機怎麼擺」照論文的表、「做到累」最後。r：testInfo 或報表的一組
export function examOrder(r) {
    if (r.exam === 'trial') return r.trial;
    if (r.exam === 'place') return 10 + PLACE_SETS.findIndex(s => s.id === r.condition);
    if (r.exam === 'tired') return 30;
    return 0;
}

// 選了這種考法、現在的動作卻不考：要換成哪個動作（鏡頭畫面上寫出來，不然主持人找不到按鈕）；不用換是空字串
export function examWorkoutNote(exam, workoutId) {
    if (exam === 'trial' && workoutId !== 'squat') return '「提示有沒有用」只做深蹲：先把動作換成深蹲';
    if (exam === 'place' && !PLACE_WORKOUTS.includes(workoutId)) return '「手機怎麼擺」只做深蹲、伏地挺身：先換動作';
    if (exam === 'tired' && !TIRED_WORKOUTS.includes(workoutId)) return '「做到累」只做伏地挺身、深蹲：先換動作';
    return '';
}

// 「設定」裡這種考法的一句說明；code：受測者代號
export function examHint(exam, code) {
    if (exam === 'trial') return '每人 3 組深蹲，每組 10 下，中間休息 1 分鐘。受測者 ' + code + ' 第 2 組' + (coachedCode(code) ? '有提示' : '也不提示（對照）') + '，照代號排好的';
    if (exam === 'place') return '手機橫放在地上，三個方向、四種距離，每一種做 5 下。深蹲、伏地挺身都做';
    if (exam === 'tired') return '一組伏地挺身，照平常的速度做到撐不起來（跪著做也可以；不方便的人改做深蹲）。頭暈、哪裡痛就停';
    return '每個動作做對一組，再故意做錯，看網站抓不抓得到';
}
