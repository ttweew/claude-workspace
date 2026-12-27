// 棒式做完：哪幾段算這一次（12/28）。規則記的錯（tracker.js）和 AI 看的數字（features.js）看同樣的幾段、同一個量法
//
// 趴下去準備、做完起身時屁股本來就會翹高，不算做錯（10/20 實測，A、B 做對的那組以前被記成「屁股太高」）
// 從地上撐起來、放下去一定會「經過」一直線，那不是撐好：連續一直線 steadyMs 以上才算撐好。所以看的是：
//   1. 第一次撐好到最後一次撐好（中間跑掉又回來的也算）：錯了 0.4 秒就算
//   2. 沒有一直線、最久的那一段，如果比準備、起身久（readyMs）、也比一直線的時間加起來還久：那才是他真正做的樣子。
//      一直錯了 readyMs 才算：和畫面上的紅字一樣（棒式沒有在計時的時候，錯了這麼久才說，form.js 的 HOLD_WAIT_MS）
//   3. 兩種都沒有（一下直、一下歪）：第一次一直線到最後一次一直線
// 以前只有第 3 種，只要有一格一直線就算撐好（12/28 用模擬的人排練錄影日抓到）：
//   故意翹高、塌腰 10 秒的人，有的只看了經過的那 0.1 秒，後面全部沒看，錯得越誇張越抓不到；
//   做對的人先經過一直線、再調整屁股，調整的那 1 秒反而被記成「屁股太高」
import { FORM_HOLD, HOLD_WAIT_MS } from './form.js';

export const HOLD_PARTS = {
    steadyMs: 1000,
    blipMs: FORM_HOLD.showMs,   // 一直線的中間跑掉不到這麼久不算斷（不到這麼久的不算做錯）
    readyMs: HOLD_WAIT_MS,      // 真人準備、起身時屁股翹高，一半超過 1.2 秒、最長 2.5 秒
    maxStepMs: 200              // 兩格之間最多算這麼久（中間漏掉的畫面不算）
};

// frames：這一次的每一格 { t（毫秒）, up（撐著：趴好、撐起來了）, straight（一直線、有計時） }
// 回傳 [{ from（從第幾格）, to（到第幾格，包括）, holdMs（錯了多久才算） }]
export function holdParts(frames) {
    const { steadyMs, blipMs, readyMs, maxStepMs } = HOLD_PARTS, last = frames.length - 1, parts = [];
    // 一直線的每一段：中間不是一直線的格子有 blipMs 以上才算斷（手機慢、兩格差很久的不算）
    const runs = [];
    let straight = 0;
    frames.forEach((f, i) => {
        const run = runs[runs.length - 1];
        if (f.straight) {
            if (run && !run.closed) run.to = i;
            else runs.push({ from: i, to: i, closed: false });
            if (i) straight += Math.min(f.t - frames[i - 1].t, maxStepMs);
        } else if (run && f.t - frames[run.to].t >= blipMs) run.closed = true;
    });
    const span = list => ({ from: list[0].from, to: list[list.length - 1].to, holdMs: blipMs });
    const steady = runs.filter(r => frames[r.to].t - frames[r.from].t >= steadyMs);
    if (steady.length) parts.push(span(steady));
    // 沒有一直線的每一段（頭、尾、一直線的中間）撐了多久，只看最久的：塌腰 10 秒、起身時屁股翹 3 秒的，只有塌腰是他做的樣子
    let long = { ms: 0 };
    for (let k = 0; k <= runs.length; k++) {
        const part = { ms: 0, from: k ? runs[k - 1].to + 1 : 0, to: k < runs.length ? runs[k].from - 1 : last };
        for (let i = Math.max(1, part.from); i <= part.to; i++) if (frames[i].up) part.ms += Math.min(frames[i].t - frames[i - 1].t, maxStepMs);
        if (part.ms > long.ms) long = part;
    }
    if (long.ms >= readyMs && long.ms > straight) parts.push({ from: long.from, to: long.to, holdMs: readyMs });
    if (parts.length || !frames.length) return parts;
    return [runs.length ? span(runs) : { from: 0, to: last, holdMs: blipMs }];
}
