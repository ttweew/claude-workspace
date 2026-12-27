// 語音對話教練（12/1，大跳躍第 4 彈）：運動中用講的問「教練，幾下了？」、說「教練，開始錄影」「教練，換伏地挺身」
// 為什麼：人站在 2～3 公尺外運動，走回手機按按鈕很麻煩（手勢控制錄影只能開始、結束錄影）；講一句話就好
// 這裡只把一句話（瀏覽器語音辨識出來的文字）變成要做的事（node 測試：tests/voice-intent.test.mjs）；
// 聽在 js/ui/voice-chat.js，做、回答在 js/pages/main.js
//
// 要先叫「教練」才算：運動時旁邊的人講話、自己數「一、二、三」、手機自己講的「深蹲 8 下」都不會被當成指令
// 一句話裡找關鍵字，不用一字不差（「教練現在幾下了」「教練我做了幾下」都是問次數）；找不到就是 unknown

// 「教練」的寫法：語音辨識偶爾寫成同音的字，或給簡體字
export const WAKE_WORDS = ['教練', '教练', '叫練', '叫练', '教鍊'];

// 動作的說法（第一個是網站的名字）；語音辨識常見的寫法也算
const WORKOUT_WORDS = [
    ['squat', ['深蹲']],
    ['pushup', ['伏地挺身', '俯地挺身', '伏地挺生', '俯臥撐', '伏地']],
    ['plank', ['棒式', '平板支撐', '平板']],
    ['lunge', ['弓箭步', '弓步']],
    ['free', ['自由模式', '自由']]
];

// 每一種要做的事：[type, 關鍵字（正規表示式）, 其他欄位]；由上往下找第一個符合的
// 順序有關係：「結束錄影」是停錄影，不是結束運動，所以錄影放在結束前面；「關掉影子」也一樣
const RULES = [
    ['record', /(停止|結束|停|關掉|關閉|不要)(錄影|錄製|錄)|錄好了/, { on: false }],
    ['record', /(開始|開|打開)?(錄影|錄製)|開錄|錄起來/, { on: true }],
    ['shadow', /(關掉|關閉|關|不要|收起來)(影子)|影子(關掉|關|不要)/, { on: false }],
    ['shadow', /(打開|開啟|開|要)(影子)|影子(打開|開)|跟著影子/, { on: true }],
    ['time', /幾秒|多少秒|多久|撐了/],
    ['count', /幾下|多少下|幾次|多少次|做了幾|數到|次數/],
    // 問表現：要問到「做得、動作、姿勢、我」怎樣（「今天天氣好嗎」不算）
    ['report', /(做得|動作|姿勢|我)(怎麼樣|怎樣|如何|好不好|好嗎|對不對|對嗎)|表現|評分|分數|哪裡(不好|不對|錯)/],
    // 智慧課表輪和輪中間的休息（12/24）：「不休息了」不是要結束，所以放在「結束」前面
    //   rest：講到休息的只跳過休息；只說「跳過」的，不在休息時是跳過這一項（12/27）
    ['skip', /跳過.*休息|不(用|要)?休息|開始下一輪/, { rest: true }],
    ['skip', /跳過/, { rest: false }],
    ['repeat', /再說一次|再講一次|再說一遍|沒聽到|沒聽清楚/],
    ['help', /會什麼|會做什麼|可以說什麼|能做什麼|怎麼用|說明|指令|幫助/],
    ['finish', /結束|做完了|做完|不做了|收工|休息了/]
];

// 這句話有沒有叫「教練」；有的話回傳叫了之後的那一段（「教練，幾下了？」→「幾下了」），沒有回傳 null
export function afterWake(text) {
    if (typeof text !== 'string') return null;
    let best = -1, word = '';
    for (const w of WAKE_WORDS) {
        const i = text.indexOf(w);
        if (i >= 0 && (best < 0 || i < best)) {
            best = i;
            word = w;
        }
    }
    return best < 0 ? null : text.slice(best + word.length).replace(/^[\s,，、。.！!？?]+/, '');
}

// 一句話裡說的是哪個動作；沒說回傳 null
export function workoutIn(text) {
    for (const [id, words] of WORKOUT_WORDS) if (words.some(w => text.includes(w))) return id;
    return null;
}

// 一句話 → 要做的事 { type, ... }；沒叫「教練」回傳 null（不理它）
//   type：'wake'（只叫了教練）、'count'、'time'、'record'（on）、'shadow'（on）、'workout'（id）、'report'、'skip'（rest）、'repeat'、'help'、'finish'、'unknown'
export function parseIntent(text) {
    const rest = afterWake(text);
    if (rest === null) return null;
    const said = rest.replace(/\s+/g, '');
    if (!said) return { type: 'wake' };
    // 換動作：「換伏地挺身」「改做棒式」「做弓箭步」「我要做深蹲」；問次數時也可能講到動作（「深蹲幾下了」），所以要有「換、改、做、切」
    const workout = workoutIn(said);
    if (workout && /換|改|切|做|來|要/.test(said) && !/幾下|多少|幾次|幾秒|多久/.test(said)) return { type: 'workout', id: workout };
    for (const [type, pattern, extra] of RULES) {
        if (pattern.test(said)) return { type, ...(extra || {}) };
    }
    return { type: 'unknown' };
}

// 「你會什麼」的回答（main.js 唸出來）：不講「教練」兩個字，免得手機自己講的被自己聽到又當成指令（main.js 講話時也不聽）
export const HELP_TEXT = '先叫我，再說：幾下了、開始錄影、停止錄影、換伏地挺身、打開影子、跳過、我做得怎樣、結束';
