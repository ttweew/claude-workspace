// 試算「正面也數」（12/9，網站沒有改）：看屁股離腳踝多高，數深蹲、弓箭步；tools/mmfit.mjs、tools/zenodo-squat.mjs 共用
// 為什麼：網站用膝蓋的角度數，正面拍時大腿朝著鏡頭、畫面上的角度被壓扁，所以照設計不數（js/analysis/reps.js）；
//   蹲下去時屁股會往下，這個從正面也看得清楚
// 做法和門檻是先用 MM-Fit w00～w08 選好、記下來，才看其他資料（docs/mmfit.md「試算：正面也數」）：
//   MM-Fit w09～w20、Zenodo 深蹲（17 人，docs/zenodo-squat.md）選的時候都沒看過
// 捷徑：站直的高度用這一組（Zenodo 是這一下，前後補了站直）全部的格子算（第 95 百分位）；網站邊做邊數時要改成先站直量一次、或一路更新
// 捷徑：兩邊的屁股、腳踝都要看得清楚；斜著拍時常常一隻腳踝被另一隻腳擋住（Zenodo 有 25 個檔因此量不到），只看一邊還沒試
import { MIN_VISIBILITY } from '../js/skeleton/landmarks.js';

// 門檻（站直的高度當作 1）：低於 down 算蹲下，回到 up 以上算一下；鍵是網站的動作代號
//   12/9 在 MM-Fit w00～w08 各試了 4 組門檻：深蹲 27 組，兩個模型（MediaPipe lite、YOLO26n）都 26 組剛好；
//   弓箭步 26 組，MediaPipe 25 組、YOLO 26 組剛好。弓箭步蹲得比較淺（後腳膝蓋往下，屁股降得少），門檻比較高
export const HIP_RULES = { squat: { down: 0.75, up: 0.9 }, lunge: { down: 0.8, up: 0.92 } };
const SMOOTH = 5;        // 前後 5 格平均（中間那格沒有就不算）：去掉偵測跳動
const MIN_FRAMES = 30;   // 量得到的格子少於 1 秒（每秒 30 格）：不數

// 每一格（{ raw: 33 點 { x, y, visibility } } 或 raw 是 null）→ 屁股離腳踝多高（兩邊腳踝的 y 平均 − 兩邊屁股的 y 平均，畫面高度的比例）
// 四個點的可信度都要 MIN_VISIBILITY 以上（和網站畫骨架、算角度一樣），不然這一格是 null
export function hipHeights(frames) {
    return frames.map(f => {
        const p = f && f.raw;
        if (!Array.isArray(p)) return null;
        const pts = [p[23], p[24], p[27], p[28]];
        if (pts.some(q => !q || !(q.visibility >= MIN_VISIBILITY) || !Number.isFinite(q.y))) return null;
        return (p[27].y + p[28].y) / 2 - (p[23].y + p[24].y) / 2;
    });
}

// h：每一格的高度（hipHeights）→ 數到幾下；量得到的格子太少、站直的高度不是正的（例如躺著）是 null
// 站直的高度取第 95 百分位，不用最大值：偶爾一格跳太高不會影響；兩個門檻中間不算，和網站的角度計次一樣不會因為抖動多算
export function hipCount(h, { down, up }) {
    const half = SMOOTH >> 1;
    const s = h.map((v, i) => {
        if (v === null) return null;
        const w = h.slice(Math.max(0, i - half), i + half + 1).filter(x => x !== null);
        return w.reduce((a, b) => a + b, 0) / w.length;
    });
    const sorted = s.filter(x => x !== null).sort((a, b) => a - b);
    if (sorted.length < MIN_FRAMES) return null;
    const h0 = sorted[Math.floor(sorted.length * 0.95)];
    if (!(h0 > 0)) return null;
    let n = 0, low = false;
    for (const v of s) {
        if (v === null) continue;
        if (!low && v / h0 < down) low = true;
        else if (low && v / h0 > up) {
            low = false;
            n++;
        }
    }
    return n;
}
