// 實測的一組錄得好不好（12/23）：按「這組做完」的當下就告訴主持人要不要重錄
// 為什麼：實測那天大家都在，當場重錄只要 1 分鐘；回去分析才發現腳沒拍到、人是正面，那一組就不能用了
//   只看拍得好不好，不看網站算幾下：算錯正是實測要找的，不用重錄
// 用一下都沒數到時的那一份紀錄（empty-set.js 的 SetWatch）：這一組錄的每一格看到什麼，暫停的時間不算

export const SET_CHECK = {
    part: 0.2,      // 兩成以上的時間有問題才說（趴下準備、做完起身的幾秒本來就會拍不好）
    minMs: 3000     // 錄不到 3 秒：按錯，不用說
};

// watch：SetWatch；short(提示)：短一點的寫法（js/ui/speech-plan.js 的 spokenHint）。拍得好回傳空字串
// facing：這組要面對手機做（12/24，故意膝蓋內夾）：看的是有沒有正對手機，不是有沒有側身
export function setNote(watch, short = text => text, facing = false) {
    const { total, seen, body, posed, angled, square } = watch.ms;
    if (total < SET_CHECK.minMs) return '';
    // 照「看不看得到人 → 有沒有拍到全身 → 是不是側面」的順序說第一個
    const problems = [
        [seen, total, '看不到人'],
        [body, seen, short(watch.topHint) || '沒有拍到全身'],
        facing ? [square, posed, '沒有正對手機，看不到膝蓋'] : [angled, posed, '不是側面，看不到姿勢']
    ];
    for (const [good, all, what] of problems) {
        const bad = all > 0 ? 1 - good / all : 0;
        if (bad >= SET_CHECK.part) return '有 ' + Math.floor(bad * 100) + '% 的時間' + what + '。調整好，按同一組再錄一次';
    }
    return '';
}
