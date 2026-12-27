// 實測報表：一個錄製檔 → 這一組的實測資訊＋網站算的每一下（背景執行緒和主畫面共用，結果一樣）
// 不是實測模式錄的、實測資訊被改壞的檔案：丟出錯誤，報表列成「不是實測檔」
// 每一下除了錯誤，也帶 AI 模型的資料要用的數字（js/data/dataset.js：最低角度、秒數、相似度、晃動、卡住、每條規則量到的數字）

import { ANGLE_KEYS, VIEW_CODES, parseRecording, needsFrameSize, analyzeRecording } from './replay-core.js';
import { testInfo } from './test-mode.js';
import { WORKOUTS } from '../analysis/workouts.js';
import { marksOf } from '../analysis/score-card.js';
import { judgeReps, scoreAverage } from '../analysis/ai-judge.js';
import { keyOfFile } from '../ai/models.js';
import { tiredOf } from './tired-report.js';
import { shortOf } from './trial-report.js';

export async function analyzeOne(text) {
    return analyzeParsed(parseRecording(text));
}

// 幾成的時間看得到側面的腿（0～1）：側面或斜側面，而且至少一邊的膝蓋算得出角度
//   「提示有沒有用」用（12/27）：沒數到的是蹲太淺，還是根本沒拍到，要分得出來
const KNEES = ['LEFT_KNEE', 'RIGHT_KNEE'].map(k => ANGLE_KEYS.indexOf(k));
function legsSeen(r) {
    let ok = 0;
    for (let i = 0; i < r.n; i++) if (['side', 'oblique'].includes(VIEW_CODES[r.view[i]]) && KNEES.some(k => Number.isFinite(r.angles[i * ANGLE_KEYS.length + k]))) ok++;
    return r.n ? ok / r.n : 0;
}

// 這一組大部分的時間面向畫面的哪一邊：1 右、-1 左、0 看不出來（12/27）
//   手機左右歪 1°，面向左、面向右量到的大腿會差 2°：三組要站同一個方向，才比得出低了幾度
function facingOf(r) {
    let sum = 0;
    for (let i = 0; i < r.n; i++) if (['side', 'oblique'].includes(VIEW_CODES[r.view[i]])) sum += r.facing[i];
    return Math.sign(sum);
}

// 已經讀好的錄製檔（parseRecording 的結果）：tools/dataset.mjs 先讀一次看是不是標好答案的檔案（12/5），不用再讀第二次
export async function analyzeParsed(parsed) {
    const info = testInfo(parsed.meta);
    if (!info) throw new Error('不是實測模式錄的檔案');
    if (needsFrameSize(parsed.meta)) throw new Error('檔案沒有記錄畫面大小');
    const r = await analyzeRecording(parsed, parsed.meta.videoWidth, parsed.meta.videoHeight, { workout: info.workout });
    const started = Date.parse(parsed.meta.startedAt);
    return {
        info,
        kind: WORKOUTS[info.workout].kind,
        startedAt: Number.isFinite(started) ? started : 0,
        // 合成的實測檔（tests/synthetic-sets.mjs，不是真人）：AI 模型的資料表另外標出來
        synthetic: parsed.meta.synthetic === true,
        // 錄的時候用哪個 AI 模型（meta.model 是模型的檔名，先比對清單；不認得的是空字串，報表當作 MediaPipe）：四個指標分開算
        model: keyOfFile(parsed.meta.model),
        // 「提示有沒有用」（12/24）：每一下做對沒有、AI 評分的平均（和成績單、重播分析同一套算法）、幾成的時間看得到腿、太淺沒有算的在第幾秒、大腿平均還差幾度才平行（12/27）
        ...(info.exam === 'trial' ? {
            more: {
                marks: marksOf(info.workout, r.reps), score: scoreAverage(info.workout, r.reps, judgeReps(info.workout, r.reps)), seen: legsSeen(r),
                shy: r.misses.map(x => x.end), short: shortOf(r.reps, r.misses, info.amount), facing: facingOf(r)
            }
        } : {}),
        // 「做到累」（12/27）和還不累的「做對」那幾組：疲勞分析說不說累
        ...(info.exam === 'tired' || info.condition === 'good' ? { more: { fatigue: tiredOf(info.workout, r.reps) } } : {}),
        // 只留比對、AI 模型的資料要用的（每一下的錯誤、棒式的秒數、上面那些數字）：角度曲線那些大陣列不傳回主畫面
        // front：正面數的那一下（12/14 正面也數）：沒有角度、沒判斷錯誤（報表另外算、AI 模型的資料不放）
        items: r.reps.map(it => ({
            errors: Array.isArray(it.errors) ? it.errors : [], seconds: it.seconds, front: it.front === true,
            start: it.start, end: it.end, min: it.min, similarity: it.similarity, stalls: it.stalls, sway: it.sway, features: it.features,
            ...(it.family ? { family: it.family } : {}),
            // 深蹲判斷深度的大腿角度：AI 評分沒到位要扣分（ai-judge.js 的 repScore），少了它分數會比重播分析高（12/28）
            ...(Number.isFinite(it.level) ? { level: it.level } : {})
        }))
    };
}
