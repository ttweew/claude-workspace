// 正面也數（12/14）：深蹲、弓箭步面對鏡頭時，看屁股離腳踝多高數次數
//
// 為什麼：網站用膝蓋的角度數，正面拍時大腿朝著鏡頭，畫面上的角度被壓扁，照設計不數（reps.js）；
//   但蹲下去時屁股會往下，這個從正面也看得清楚。很多人會很自然地面對手機做（MM-Fit 的深蹲全部、Mendeley 的斜側面幾乎都是）
// 做法：屁股離腳踝的高度（畫面高度的比例）÷ 站直時的高度 = 比例；低於 down 算蹲下去，回到 up 以上算一下
//   門檻是 12/9 先用 MM-Fit w00～w08 選好、記下來，才看其他資料（tools/hip-count.mjs、docs/mmfit.md「試算：正面也數」）：
//   沒看過的 MM-Fit w09～w20 深蹲 37 組 36 組剛好、Zenodo 深蹲 197／226 下剛好 1 下，都沒有多數
// 和試算（tools/hip-count.mjs，整組算完才數）的差別：網站邊做邊數，不知道後面的畫面
//   - 平滑：試算取前後各 2 格的平均；這裡取最近 SMOOTH 格（晚 2 格，每秒 30 格時約 0.07 秒）
//   - 站直的高度：試算用整組的第 95 百分位；這裡用最近 STAND_WINDOW_MS 的第 95 百分位，一路更新（人往前、往後走時高度會變）
//   - 量得到的格子還不到 MIN_SAMPLES：先不數（試算是整組不到 30 格不數）
//   這三個改法是 12/14 寫的，用 MM-Fit、Zenodo、Mendeley 的正面錄製檔和試算比過（docs/devlog.md 12/14）
// 捷徑：兩邊的屁股、腳踝都要看得清楚（和試算一樣）；斜著拍時常常一隻腳踝被另一隻腳擋住，只看一邊的備案還沒做

import { P, MIN_VISIBILITY } from '../skeleton/landmarks.js';

// 門檻（站直的高度當作 1）；鍵是網站的動作代號
//   12/9 在 MM-Fit w00～w08 各試了 4 組：深蹲 27 組，兩個模型（MediaPipe lite、YOLO26n）都 26 組剛好；
//   弓箭步 26 組，MediaPipe 25 組、YOLO 26 組剛好。弓箭步蹲得比較淺（後腳膝蓋往下，屁股降得少），門檻比較高
// foot：屁股的高度從哪裡量起。'low' 是比較低的那隻腳踝（踩在地上的），'mean' 是兩隻的平均
//   深蹲 12/22 改成 'low'：休息時踢腿、把腳往後拉，抬起來的那隻腳踝往上，平均的高度就變短，被當成蹲下去
//   MM-Fit 休息的片段（29 分鐘）多數的 MediaPipe 14 → 4 下、YOLO 15 → 2 下（剩下的是真的蹲下去撿東西）；深蹲 64 組數對 62 → 63 組
//   弓箭步照舊看平均：前後腳本來就一高一低，只看低的那隻，62 組數對的 MediaPipe 51 → 45 組、YOLO 55 → 50 組
export const HIP_RULES = { squat: { down: 0.75, up: 0.9, foot: 'low' }, lunge: { down: 0.8, up: 0.92, foot: 'mean' } };

// 正面數的時候畫面上的說明（不是警告：使用者不用改，只是告訴他正面看不到姿勢）
//   12/22 起不寫「正面」：伏地挺身斜前面拍也是只數次數
export const FRONT_INFO = '這個方向只數次數，側身才看得到姿勢';
// 記最近幾秒每一格是不是正面拍（js/analysis/reps.js 的 frontFrames）：一下最多約 8 秒，留 20 秒夠用（和 STAND_WINDOW_MS 一樣）
export const VIEW_KEEP_MS = 20000;

// 正面也數的動作（重播分析的說明用）：深蹲、弓箭步看屁股的高度，伏地挺身看肩膀的高度（12/22，press-count.js）
export const FRONT_WORKOUTS = [...Object.keys(HIP_RULES), 'pushup'];
// 只數次數的那一下（rep.front）：提示、重播的表寫這個，和總結「只數次數的 N 下」同一個說法
//   12/22 以前寫「正面（只數次數）」：伏地挺身側面拍、手臂沒拍清楚時也只數次數，寫「正面」就不對了
export const FRONT_REP_TEXT = '只數次數';

export const SMOOTH = 5;                // 最近幾格平均：去掉偵測跳動
export const STAND_WINDOW_MS = 20000;   // 站直的高度看最近 20 秒：兩下之間都會站直，20 秒內一定有站直的格子
export const MIN_SAMPLES = 15;          // 量得到的格子至少這麼多才開始數（每秒 30 格約 0.5 秒）
const MIN_REP_MS = 500;                 // 一下至少要這麼久（和角度計次的 minRepMs 一樣），太快的通常是偵測跳動

// 這個點量得到：可信度 MIN_VISIBILITY 以上、在畫面裡（和試算一樣看可信度）
// 不用畫骨架的 isVisible：畫面上的點還要過擋鬼點（ghost.js），可信度要連續高於 0.75 才畫出來；
//   12/14 Zenodo 深蹲有一隻腳踝一直在 0.72～0.76，畫面上不畫，用它就幾乎每一段都量不到（201 段只有 22 段剛好 1 下，試算 197 段）
//   鏡頭太近時模型腦補的腳常常在畫面外（y > 1），要在畫面裡才算，擋掉這種
function seen(q) {
    return !!q && q.visibility >= MIN_VISIBILITY && Number.isFinite(q.x) && Number.isFinite(q.y)
        && q.x >= 0 && q.x <= 1 && q.y >= 0 && q.y <= 1;
}

// 一格的點（33 點，網站的 pose.landmarks 或錄製檔的原始點）→ 屁股離腳踝多高（腳踝的 y − 兩邊屁股的 y 平均，
// 畫面高度的比例；腳踝看 foot：兩隻的平均，或比較低的那隻）；四個點都要量得到（seen），不然是 null
export function hipHeight(landmarks, foot = 'mean') {
    if (!Array.isArray(landmarks)) return null;
    const pts = [landmarks[P.LEFT_HIP], landmarks[P.RIGHT_HIP], landmarks[P.LEFT_ANKLE], landmarks[P.RIGHT_ANKLE]];
    if (!pts.every(seen)) return null;
    const ankle = foot === 'low' ? Math.max(pts[2].y, pts[3].y) : (pts[2].y + pts[3].y) / 2;   // 畫面座標往下是正的
    return ankle - (pts[0].y + pts[1].y) / 2;
}

// 第 p 百分位（已排序的陣列，和試算一樣取 floor(n × p)）
function percentile(sorted, p) {
    return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
}

// rule：HIP_RULES 的一組 { down, up }
// update(landmarks, timeMs) 每一格呼叫（看不到人時 landmarks 是 null），回傳 { ratio（這一格的比例，量不到是 null）, rep（剛數到的一下） }
//   rep：{ start（離開站直的時間）, bottom（最低的時間）, end（回到站直的時間），都是毫秒；minRatio（最低的比例） }
export class FrontCounter {
    constructor(rule) {
        this.rule = rule;
        this.reset();
    }

    reset() {
        this.recent = [];       // 最近 SMOOTH 格量到的高度（平滑用）
        this.history = [];      // 最近 STAND_WINDOW_MS 平滑後的高度 { t, h }（站直的高度用）
        this.low = null;        // 蹲下去中：{ start, bottom, minRatio }
        this.lastUp = null;     // 最近一次在站直門檻以上的時間
        this.waitUp = false;    // clearLow 以後：要先回到站直才數下一下
    }

    // 角度計次已經數了這一下（側面拍時蹲下去、轉成正面才站起來）：這一下不要再數一次，要重新站直才開始下一下
    // 只清掉 low 不夠：還蹲著的話下一格又會變成蹲下去中，站起來又數一次（12/14 測試抓到）
    clearLow() {
        this.low = null;
        this.waitUp = true;
    }

    // 現在站直的高度：最近 STAND_WINDOW_MS 的第 95 百分位；量得到的格子不夠時是 null
    standHeight() {
        if (this.history.length < MIN_SAMPLES) return null;
        const h0 = percentile(this.history.map(x => x.h).sort((a, b) => a - b), 0.95);
        return h0 > 0 ? h0 : null;
    }

    update(landmarks, timeMs) {
        const out = { ratio: null, rep: null };
        const h = landmarks ? hipHeight(landmarks, this.rule.foot) : null;
        if (h === null) return out;
        this.recent.push(h);
        if (this.recent.length > SMOOTH) this.recent.shift();
        const s = this.recent.reduce((a, b) => a + b, 0) / this.recent.length;
        this.history.push({ t: timeMs, h: s });
        while (this.history.length && this.history[0].t < timeMs - STAND_WINDOW_MS) this.history.shift();
        const h0 = this.standHeight();
        if (h0 === null) return out;
        const ratio = s / h0;
        out.ratio = ratio;
        const { down, up } = this.rule;
        if (this.low) {
            if (ratio < this.low.minRatio) {
                this.low.minRatio = ratio;
                this.low.bottom = timeMs;
            }
            if (ratio > up) {
                const low = this.low;
                this.low = null;
                this.lastUp = timeMs;
                if (timeMs - low.start >= MIN_REP_MS) out.rep = { start: low.start, bottom: low.bottom, end: timeMs, minRatio: low.minRatio };
            }
        } else if (this.waitUp) {
            if (ratio > up) {
                this.waitUp = false;
                this.lastUp = timeMs;
            }
        } else if (ratio < down) {
            // 兩個門檻中間不算（和角度計次一樣不會因為抖動多算）；開始的時間是最後一次站直的時候
            this.low = { start: this.lastUp ?? timeMs, bottom: timeMs, minRatio: ratio };
        } else if (ratio > up) {
            this.lastUp = timeMs;
        }
        return out;
    }
}
