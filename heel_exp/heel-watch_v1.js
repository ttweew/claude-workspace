// 看畫面確認腳跟（12/23）：AI 說腳跟離地時，再看一眼鏡頭畫面，腳跟那一小塊影像有沒有轉
//
// 為什麼：深蹲蹲很深時，MediaPipe 常把腳跟的點放到腳踝、甚至另一隻腳上，腳掌明明踩著卻說「腳跟離地」。
//   教練說腳掌貼地的 205 下，網站報了 58 下（docs/alexgym.md）；只看點的位置試過十幾種量法，都分不開
// 做法：站直時記下腳跟到腳掌下半部的一小塊灰階影像。之後 AI 說腳跟往上移時，在原地附近找最像的位置：
//   腳跟要離地，整隻腳一定會以腳尖為軸轉一個角度，影像就對不起來；找得到幾乎一樣的，就是沒有離地
//   只要找得到，不管它移了多少：手機被碰到、換了位置，腳會整塊平移，也不是離地
//   相似度是 NCC（扣掉平均、除以標準差再相乘），畫面忽明忽暗不影響
// 門檻怎麼來的：Mendeley 側面、斜側面拍的 100 段，網站報腳跟離地的 40 下一下一下看截圖（docs/mendeley.md）：
//   腳掌平的 22 下，21 下 0.82 以上；真的離地的 9 下，最高 0.69。取中間 0.76
//   範圍試過五種：包到腳踝上面的話，蹲下去時褲腳會蓋過來，分不開
// 捷徑：要看得到影像，所以重播分析、舊的錄製檔沒有這一步：錄製時把每一格的答案一起存（f.flat），重播直接用
//   手機拿在手上一直晃、腳被器材擋住、鞋子和地板幾乎同色時看不出來，照 AI 說的

import { P, isVisible, poseSide } from '../skeleton/landmarks.js';
import { HEEL_BASE, HEEL_SPREAD } from './form.js';

export const LOOK = {
    shank: 48,                                   // 縮放：站直時的小腿長變成幾格（一小塊約 26×11 格）
    back: 0.2, toe: 0.35, above: 0.06, below: 0.16,   // 範圍：腳跟往後、往腳尖、往上、往下（小腿長的幾倍）
    search: 0.35,                                // 在原地上下左右多遠以內找
    same: 0.76,                                  // 相似度這麼高以上：腳沒有轉
    texture: 8,                                  // 影像的明暗差（標準差，0～255）不到這樣：看不出來
    from: 0.08,                                  // 腳跟的點往上移這麼多才看（規則是 14%，早一點看，AI 的特徵也用得到）
    everyMs: 200                                 // 站直時每隔這麼久重記一次
};

// 範圍（格）：dir 是腳尖在畫面的哪一邊（1 右、-1 左）
export function lookBox(dir) {
    const [a, b] = dir > 0 ? [-LOOK.back, LOOK.toe] : [-LOOK.toe, LOOK.back];
    return [a, b, -LOOK.above, LOOK.below].map(v => Math.round(v * LOOK.shank));
}

// 小圖 t 在大圖 big 裡的每一個位置（四周多 r 格）算相似度，回傳最高的那一個和它移了幾格；{ w, h, d }：寬、高、灰階
export function bestMatch(t, big, r) {
    const n = t.d.length, z = new Float32Array(n);
    let mean = 0, power = 0;
    for (let i = 0; i < n; i++) mean += t.d[i];
    mean /= n;
    for (let i = 0; i < n; i++) {
        z[i] = t.d[i] - mean;
        power += z[i] * z[i];
    }
    const best = { same: -1, dx: 0, dy: 0, texture: Math.sqrt(power / n) };
    for (let oy = 0; oy <= 2 * r; oy++) {
        for (let ox = 0; ox <= 2 * r; ox++) {
            let sum = 0, square = 0, cross = 0;
            for (let j = 0; j < t.h; j++) {
                const o = (j + oy) * big.w + ox, k = j * t.w;
                for (let i = 0; i < t.w; i++) {
                    const q = big.d[o + i];
                    sum += q;
                    square += q * q;
                    cross += q * z[k + i];
                }
            }
            const same = cross / Math.sqrt(Math.max(1e-6, power * (square - sum * sum / n)));
            if (same > best.same) Object.assign(best, { same, dx: ox - r, dy: oy - r });
        }
    }
    return best;
}

export class HeelWatch {
    constructor() {
        this.reset();
    }

    reset() {
        this.kept = null;   // 站直時記下的 { side, t, x, y（腳跟，像素）, shank, box, patch }
    }

    // pose：pipeline.process 的結果；sight(x, y, k, box)：鏡頭畫面上以 (x, y) 為中心、一個像素變 k 格的一小塊灰階（js/platform/sight.js），拿不到是 null
    // 回傳 true：畫面上腳跟沒有離地；false：看過了，對不起來；null：不用看，或看不出來
    update(pose, sight, timeMs) {
        if (!pose || !sight) return null;
        const side = poseSide(pose), at = part => pose.landmarks[P[side + '_' + part]], knee = pose.angles[side + '_KNEE'];
        if (knee === null || knee === undefined || ![at('HEEL'), at('ANKLE'), at('KNEE')].every(isVisible)
            || (pose.view && (pose.view.view === 'front' || pose.view.spread >= HEEL_SPREAD))) return null;
        const px = q => ({ x: q.x * pose.width, y: q.y * pose.height }), heel = px(at('HEEL'));
        if (knee > HEEL_BASE.standKnee) {
            if (!this.kept || this.kept.side !== side || !(timeMs >= this.kept.t && timeMs - this.kept.t < LOOK.everyMs)) this.keep(pose, sight, timeMs, side, heel, px(at('KNEE')), px(at('ANKLE')), at('FOOT_INDEX'));
            return null;
        }
        const k = this.kept;
        if (!k || k.side !== side || (k.y - heel.y) / k.shank < LOOK.from) return null;
        const r = Math.round(LOOK.search * LOOK.shank), [x0, x1, y0, y1] = k.box;
        const big = sight(k.x, k.y, LOOK.shank / k.shank, [x0 - r, x1 + r, y0 - r, y1 + r]);
        if (!big) return null;
        const m = bestMatch(k.patch, big, r);
        return m.texture < LOOK.texture ? null : m.same >= LOOK.same;
    }

    keep(pose, sight, timeMs, side, heel, knee, ankle, toe) {
        const shank = Math.hypot(knee.x - ankle.x, knee.y - ankle.y);
        this.kept = null;
        if (!(shank >= 1)) return;
        const box = lookBox(Math.sign(toe.x * pose.width - heel.x) || 1), scale = LOOK.shank / shank;
        // 腳跟太靠近畫面邊緣：那一小塊不完整，不比
        if (heel.x + box[0] / scale < 0 || heel.x + box[1] / scale > pose.width - 1 || heel.y + box[2] / scale < 0 || heel.y + box[3] / scale > pose.height - 1) return;
        const patch = sight(heel.x, heel.y, scale, box);
        if (patch) this.kept = { side, t: timeMs, x: heel.x, y: heel.y, shank, box, patch };
    }
}
