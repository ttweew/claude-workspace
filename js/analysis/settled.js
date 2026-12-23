// 人停下來了嗎（12/23）：最近 0.8 秒屁股移動、上身長短的變化都很小
// 為什麼：在手機旁邊按開始，走到定位才做。還在走就當作準備好，雙人對戰會太早開始比、影子跟練的影子會自己先動
// 朝著手機走的時候位置幾乎不動，但是人會變大變小，所以兩樣都看（走路 0.8 秒會差 30% 以上）
import { P, isVisible } from '../skeleton/landmarks.js';

export const SETTLED = {
    ms: 800,
    moved: 0.12,   // 屁股移動不到上身長的這麼多
    grown: 0.1     // 上身長的變化不到這麼多
};

const middle = (lm, ids) => {
    const pts = ids.map(i => lm[i]).filter(q => q && isVisible(q));
    return pts.length ? { x: pts.reduce((s, q) => s + q.x, 0) / pts.length, y: pts.reduce((s, q) => s + q.y, 0) / pts.length } : null;
};
// 看得到的屁股、肩膀的中間（畫面的比例），看不到是 null
export const hipsOf = lm => middle(lm, [P.LEFT_HIP, P.RIGHT_HIP]);
export const chestOf = lm => middle(lm, [P.LEFT_SHOULDER, P.RIGHT_SHOULDER]);

export class Settled {
    constructor() {
        this.trail = [];      // 最近每一格屁股的位置（像素）、上身長
    }

    reset() {
        this.trail.length = 0;
    }

    // pose：骨架處理的結果（js/skeleton/pipeline.js），沒有人是 null。回傳有沒有停下來；屁股或肩膀看不到就重新算
    update(pose, nowMs) {
        const hips = pose && hipsOf(pose.landmarks), chest = pose && chestOf(pose.landmarks), trail = this.trail;
        if (!hips || !chest) {
            this.reset();
            return false;
        }
        const w = pose.width, h = pose.height, at = { t: nowMs, x: hips.x * w, y: hips.y * h, len: Math.hypot((chest.x - hips.x) * w, (chest.y - hips.y) * h) };
        while (trail.length && nowMs - trail[0].t > SETTLED.ms + 400) trail.shift();
        trail.push(at);
        const long = Math.max(1, at.len);
        return nowMs - trail[0].t >= SETTLED.ms && trail.filter(q => nowMs - q.t <= SETTLED.ms)
            .every(q => Math.hypot(q.x - at.x, q.y - at.y) <= SETTLED.moved * long && Math.abs(q.len - at.len) <= SETTLED.grown * long);
    }
}
