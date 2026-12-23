// 深度計（第二輪打磨 2，12/22）：次數外面那一圈填多少、什麼顏色、下面寫哪幾個字
//   站在 2～3 公尺外、動作做到一半時，看不了一堆角度；這一圈只回答一個問題：「還差多少？」
//   往下蹲，圈跟著填滿；到「再低一點」變黃、到位變綠（綠色留到站起來為止，不會一起身就不見）；站起來圈跟著退回去
//   用的尺就是判斷深度的那一把（reps.js 的 depthScale：深蹲看大腿離水平幾度，其他動作看計次的角度），圈滿＝這一下會被判到位，不會兩邊不一樣
//   只是把計次的結果畫出來，不影響計次；純計算，畫面在 js/ui/gauge.js
// 字（每個動作自己的說法在 workouts.js 的 gauge）：
//   往下蹲 → 再低 45°（這一下到目前最低的時候還差幾度，深蹲是離大腿平行幾度，起身時不會倒著跳回去）→ 到位 → 站直
//   「站直」：起身過了一半才寫。真人連續做時常常沒有完全站直就再蹲下去，網站不算那一下（12/9 MM-Fit）；寫出來他才知道差這一步

import { HIP_RULES } from './front-count.js';
import { depthScale, toGo } from './reps.js';

const RISING = 0.5;     // 從最低點往伸直走了這麼多，才改寫「站直」：在底部晃一下不會換字
const QUIET = 0.04;     // 圈填不到這麼多就當作 0：站著時膝蓋角度會小晃動，圈的開頭不會一直冒出一小點
const LAP = 60;         // 棒式沒設目標：一分鐘轉一圈，像碼錶

// 正面拍、看不出有沒有撐好（例如手肘沒拍到）：和狀態列的「請側身對著鏡頭」同一件事
const TURN = { fill: 0, tone: 'close', word: '請側身' };
const DONE = { fill: 1, tone: 'good', word: '完成目標' };
const clamp = x => Math.min(1, Math.max(0, x));
const quiet = x => (x < QUIET ? 0 : x);

// 計次的動作。out：RepCounter.update 的結果；config：計次用的門檻（counter.config，含個人校正過的）；words：這個動作的說法
// done：做到目標了：站著時整圈是綠的、寫「完成目標」；再往下蹲就照常量
// 回傳 { fill（0～1）, tone（'' 白、'close' 黃、'good' 綠、'front' 藍）, word }；null：暫時看不到，維持上一格的樣子
export function repGauge(out, config, words, done = false) {
    const idle = done ? DONE : { fill: 0, tone: '', word: words.down };
    // 正面拍（只數次數）：圈跟著屁股往下多少，藍色（和成績單「正面數的」同一個顏色），不寫到不到位
    if (out.hip && out.low === null) {
        if (out.hip.ratio === null) return null;
        const { down, up } = config.front || HIP_RULES.squat;
        const fill = quiet(clamp((up - out.hip.ratio) / (up - down)));
        return !out.hip.low && !fill ? idle : { fill, tone: 'front', word: out.hip.low ? words.up : words.down };
    }
    if (out.promptKind === 'warn') return TURN;
    if (out.off) return { fill: 0, tone: '', word: words.off };
    if (out.state === 'wait') return { fill: 0, tone: '', word: words.ready };
    if (out.level === null) return null;
    if (out.low === null) return idle;
    const scale = depthScale(config), { top, good, close } = scale;
    const tone = out.low <= good ? 'good' : out.low <= close ? 'close' : '';
    const fill = quiet(clamp((top - out.level) / (top - good)));
    if (!fill && out.state === 'down') return idle;   // 站著的時候膝蓋小晃動
    let word;
    if (out.state === 'down') word = words.down;   // 才剛開始彎，還沒到「有蹲下去」
    else if (out.level - out.low >= (top - out.low) * RISING) word = words.up;
    else if (tone === 'good') word = '到位';
    else word = '再低 ' + toGo(out.low, scale) + '°';
    return { fill, tone, word };
}

// 棒式。out：HoldTimer.update 的結果；goal：目標幾秒（沒設是 null）。面對手機計時（out.front）是藍色，和計次的「只數次數」一樣
// 設了目標：圈＝撐到目標的幾分之幾，字寫還剩幾秒（和中間的時間一樣無條件捨去，兩個數字加起來剛好是目標）
// 趴下去（out.flat）馬上換：holding 會多留 1 秒（偵測跳一下不會閃），但是趴平是平滑過才算的，這時候時間已經停了
export function holdGauge(out, goal, words) {
    if (out.promptKind === 'warn') return TURN;
    if (!out.lying) return { fill: 0, tone: '', word: out.flat ? words.flat : words.off };
    const s = Math.floor(out.seconds);
    const fill = goal === null ? (out.seconds % LAP) / LAP : clamp(out.seconds / goal);
    const up = out.holding && !out.flat;
    const tone = up ? (out.front ? 'front' : 'good') : s > 0 ? 'close' : '';
    if (goal !== null && s >= goal) return DONE;
    if (!up) return { fill, tone, word: out.flat ? words.flat : words.up };
    return { fill, tone, word: goal === null ? words.down : '剩 ' + (goal - s) + ' 秒' };
}
