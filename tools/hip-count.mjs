// 試算「正面也數」（12/9）：看屁股離腳踝多高，數深蹲、弓箭步；tools/mmfit.mjs、tools/zenodo-squat.mjs、tools/mendeley.mjs 共用
// 為什麼：膝蓋的角度正面拍時量不準（大腿朝著鏡頭、畫面上的角度被壓扁）；蹲下去時屁股會往下，這個從正面也看得清楚
// 12/14 起網站正面拍時也這樣數（js/analysis/front-count.js，邊做邊數）；這裡是整組算完才數的試算，報告拿來和網站比
// 做法和門檻是先用 MM-Fit w00～w08 選好、記下來，才看其他資料（docs/mmfit.md「試算：正面也數」）：
//   MM-Fit w09～w20、Zenodo 深蹲（17 人，docs/zenodo-squat.md）選的時候都沒看過
// 捷徑：站直的高度用這一組（Zenodo 是這一下，前後補了站直）全部的格子算（第 95 百分位）；網站（12/14）改成最近 20 秒一路更新
// 捷徑：兩邊的屁股、腳踝都要看得清楚；斜著拍時常常一隻腳踝被另一隻腳擋住（Zenodo 有 25 個檔因此量不到），只看一邊還沒試
import { MIN_VISIBILITY } from '../js/skeleton/landmarks.js';
import { HIP_RULES } from '../js/analysis/front-count.js';

// 門檻（站直的高度當作 1）：低於 down 算蹲下，回到 up 以上算一下；鍵是網站的動作代號
//   12/14 起放在網站的 js/analysis/front-count.js（網站邊做邊數用同一份），這裡照舊匯出給試算的工具用
export { HIP_RULES };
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
