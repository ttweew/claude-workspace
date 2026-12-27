// AI 的骨架整個亂掉、自己好不回來時，叫它放掉、整個畫面重新找一次人（12/27，只有 MediaPipe 要）
// 為什麼：MediaPipe 為了快，找到人以後就不再整個畫面找。下一格的畫面照上一格的骨架裁切、轉正、縮放（BlazePose 論文 2.6 節），
//   所以只要有一格把人畫成上下顛倒，下一格就真的把畫面倒過來看，手和腳對調、縮成一團，好幾秒都好不了
//   Mendeley（健身房拍的）25 段側面深蹲有 4 段這樣，最久大約 17 秒，少數 7 下。MM-Fit 191 組、REHAB24-6 的深蹲和弓箭步 72 段
//   一次都沒有，所以平常很少遇到，這是保險（docs/angle-accuracy.md「骨架亂掉，好幾秒好不了」）
// 怎麼看出來：亂掉的時候，AI 自己說膝蓋、腳踝「看得清楚」的程度只有 0.4～0.6，正常是 0.8～0.9。
//   這個動作要看的那幾個關節，連續 1.5 秒都看不清楚就重找。這時候本來就算不出角度、數不了，重找沒有損失
// 怎麼叫它放掉：先給它一張空白的小圖（js/ai/pose.js、pose-worker.js 的 again），它發現人不見了，下一格就會整個畫面重新找
// 不會一直重找：真的看不到腳的人（站太近、被桌子擋住）重找也一樣，所以越隔越久（3、6、12、24 秒），看清楚了才重新算
export const REFIND = { CLEAR: 0.65, WINDOW_MS: 1000, AFTER_MS: 1500, AGAIN_MS: 3000, LONGEST_MS: 24000 };

const LEGS = [[23, 25, 27], [24, 26, 28]];   // 髖、膝、踝：左、右
const ARMS = [[11, 13, 15], [12, 14, 16]];   // 肩、肘、腕

// 一條腿（手）清不清楚看最不清楚的那個關節；兩邊挑清楚的那一邊（側面時遠的那一側本來就被擋住）
const clearest = (landmarks, sides) => Math.max(...sides.map(ids => Math.min(...ids.map(i => landmarks[i].visibility))));

// 這個動作靠什麼算：深蹲、弓箭步看腿，伏地挺身看手；其他（棒式、還不知道在做什麼）手和腳都看不清楚才算，寧可不重找
export function clearness(landmarks, workout) {
    const legs = clearest(landmarks, LEGS), arms = clearest(landmarks, ARMS);
    if (workout === 'squat' || workout === 'lunge') return legs;
    return workout === 'pushup' ? arms : Math.max(legs, arms);
}

const median = list => list.map(([, v]) => v).sort((a, b) => a - b)[list.length >> 1];

export class Refind {
    constructor() {
        this.reset();
    }
    // 換動作、重開鏡頭：從頭看
    reset() {
        this.recent = [];             // 最近 1 秒，每一格清不清楚 [時間, 0～1]
        this.since = null;            // 從什麼時候開始看不清楚
        this.last = -Infinity;        // 上一次重找的時間
        this.wait = REFIND.AGAIN_MS;  // 下一次至少隔多久
    }
    // 每一格 AI 的結果都交給它（沒有人是 null：AI 本來就會重新找）；回傳 true：下一格先給空白的，叫 AI 重新找
    take(landmarks, timeMs, workout) {
        if (!landmarks) {
            this.recent = [];
            this.since = null;
            return false;
        }
        this.recent.push([timeMs, clearness(landmarks, workout)]);
        while (this.recent[0][0] < timeMs - REFIND.WINDOW_MS) this.recent.shift();
        if (median(this.recent) >= REFIND.CLEAR) {
            this.since = null;
            // 清楚超過上次等的那麼久，才算真的好了
            if (timeMs - this.last > this.wait) this.wait = REFIND.AGAIN_MS;
            return false;
        }
        if (this.since === null) this.since = timeMs;
        if (timeMs - this.since < REFIND.AFTER_MS || timeMs - this.last < this.wait) return false;
        if (this.last !== -Infinity) this.wait = Math.min(REFIND.LONGEST_MS, this.wait * 2);
        this.last = timeMs;
        this.recent = [];
        this.since = null;
        return true;
    }
}
