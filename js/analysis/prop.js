// 撐起來了嗎（棒式，12/23）：肩膀比手肘高多少
//
// 為什麼：棒式以前只看身體直不直，整個人趴平在地上也是一直線：撐了 10 秒、累了趴下來休息 10 秒，網站算成 22 秒
// 做法：撐著的時候上臂是直的，肩膀比手肘高一截（手肘撐地、手撐直都一樣，差一個上臂）；趴平的時候差不多高
//   高度 =（手肘的 y − 肩膀的 y）÷ 身長。身長用肩膀到屁股，或肩寬的 WIDE 倍，取大的：面對手機時身體在畫面上只剩一點點長（和 activity.js 一樣）
//   手機放高、斜著拍，趴平又把手往前伸時，手肘比較靠近手機，在畫面上也會比肩膀低一截：所以再照地板的方向（腳到手肘的線）比一次，兩個都要夠高
//   照時間平滑 SMOOTH_MS：偵測跳一格不會讓計時停一下
// 門檻（側面 SIDE，越偏正面越高，正面是 FRONT）怎麼來的：
//   真人：公開資料的伏地挺身，撐在上面當「撐著」、最低點當「趴低」（MM-Fit 65 組、Mendeley，兩個模型；數字在 docs/mmfit.md「棒式：撐起來了嗎」）
//   模擬的人：手機地上到櫃子上、1.8～3.2 公尺，手肘在肩膀前面 18 公分到後面 8 公分。側面撐著 0.40 以上、趴平 0.25 以下；
//     斜 45° 撐著 0.53 以上、趴平大多 0.32 以下；面對手機時手比肩膀靠近手機，趴平也會有 0.36，所以門檻要高一點
// 捷徑：手機放高（桌上、櫃子上）又正對著手機時，趴平、兩隻手往前伸，在畫面上和撐著很像，分不出來，會繼續計時；側面、斜的都不會

import { P, isVisible } from '../skeleton/landmarks.js';

export const PROP = { SIDE: 0.32, FRONT: 0.42 };
const WIDE = 1.25;
const RATIO = [0.2, 0.5];          // 拍攝方向的比值（view.js）：0.2 以內是側面，0.5 以上當正面
const LOOSE = 0.5;                 // 手肘的可信度放寬：只看大概多高
const ACROSS = 0.5;                // 腳到手肘的線，橫的部分佔這麼多以上才算得出地板的方向（正對著手機時是直的）
const SMOOTH_MS = 300;
const RESET_AFTER_MS = 500;        // 這麼久沒看到（或時間倒退）就重新平滑

const mean = list => list.reduce((a, b) => a + b, 0) / list.length;

const loose = q => !!q && Number.isFinite(q.x) && Number.isFinite(q.y) && q.visibility >= LOOSE;

const SIDES = ['LEFT_', 'RIGHT_'];

// 這一格撐多高；看不到肩膀、屁股或手肘時是 null
export function propHeight(pose) {
    const { landmarks, width: w, height: h } = pose, at = (side, part) => landmarks[P[side + part]];
    const middle = list => ({ x: mean(list.map(q => q.x)) * w, y: mean(list.map(q => q.y)) * h });
    const shoulders = SIDES.map(side => at(side, 'SHOULDER')).filter(isVisible), hips = SIDES.map(side => at(side, 'HIP')).filter(isVisible);
    // 肩膀和手肘比同一邊的：靠近手機的那隻手肘常常在畫面外，兩邊混著比會差很多
    const arms = SIDES.filter(side => isVisible(at(side, 'SHOULDER')) && loose(at(side, 'ELBOW')));
    if (!arms.length || !hips.length) return null;
    const s = middle(shoulders), b = middle(hips);
    const body = Math.max(Math.hypot(s.x - b.x, s.y - b.y), shoulders.length === 2 ? WIDE * Math.abs(shoulders[0].x - shoulders[1].x) * w : 0);
    if (!(body > 0)) return null;
    const up = mean(arms.map(side => at(side, 'ELBOW').y - at(side, 'SHOULDER').y)) * h;
    // 直接比、照地板的方向比，兩個都要夠高
    return (up + Math.min(0, floorFix(arms))) / body;

    // 地板的方向（腳到手肘的線）從手肘到肩膀那裡差多少；看不到腳看膝蓋，都看不到或線太直就不管
    // 左右都看得到就看兩邊的中間（手肘張多開、腳併不併攏會互相抵掉）；只剩一邊又是面對手機時，線是歪的，不管
    function floorFix(sides) {
        const foot = side => [at(side, 'ANKLE'), at(side, 'KNEE')].find(loose), use = sides.filter(foot);
        if (!use.length || (use.length === 1 && pose.view && pose.view.ratio >= RATIO[1])) return 0;
        const f = middle(use.map(foot)), e = middle(use.map(side => at(side, 'ELBOW'))), sh = middle(use.map(side => at(side, 'SHOULDER')));
        const dx = e.x - f.x, dy = e.y - f.y;
        return Math.abs(dx) >= ACROSS * Math.hypot(dx, dy) ? (sh.x - e.x) * dy / dx : 0;
    }
}

// ratio：拍攝方向的比值（view.js，側面 0、正面約 0.6 以上）；不知道時當側面
export const propLimit = ratio => PROP.SIDE + (PROP.FRONT - PROP.SIDE) * Math.min(1, Math.max(0, ((ratio ?? 0) - RATIO[0]) / (RATIO[1] - RATIO[0])));

// 每一格更新：true 撐著、false 趴平在地上、null 看不到手肘，不知道
export class PropMeter {
    constructor() {
        this.reset();
    }

    reset() {
        this.value = null;
        this.last = null;
    }

    update(pose, timeMs) {
        const now = pose ? propHeight(pose) : null;
        if (now === null) return null;
        const dt = this.last === null ? Infinity : timeMs - this.last;
        this.last = timeMs;
        this.value = this.value === null || !(dt >= 0 && dt <= RESET_AFTER_MS) ? now : this.value + (1 - Math.exp(-dt / SMOOTH_MS)) * (now - this.value);
        return this.value >= propLimit(pose.view ? pose.view.ratio : 0);
    }
}
