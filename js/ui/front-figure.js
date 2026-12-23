// 面對手機做的那一下（12/24）：最低點的骨架從正面畫，和標準的樣子疊在一起比（成績單的「每一下膝蓋打開多少」）
//   側面的畫法（pose-compare.js）照大腿的長度縮放；從正面看大腿朝著鏡頭、在畫面上很短，照它放大整個人會變形。正面改照肩膀寬
//   左右像照鏡子一樣：你的左腳畫在左邊
import { frontGhost } from './shadow-view.js';
import { P } from '../skeleton/landmarks.js';

// 和側面的示範動畫（demo.js）同一個大小、同一個地板：站直的腿長 85、上身 46
//   肩膀、屁股、兩腳多寬照真人正對手機時和腿長的比例（Mendeley 標「做對」的 568 下，中間值 0.48、0.3、0.54）；站直時膝蓋在腳踝的正上方（差不到 0.02）
const LEG = 85, TORSO = 46, SHOULDERS = 41, HIPS = 25, FEET = 46;
const MID = 120, GROUND = 158;
const MIN_VIS = 0.5;

// points：33 點 [{ x, y（0～1 的比例）, visibility }]；width、height：鏡頭畫面的像素
// 回傳 { lines, head, legs（兩條腿：屁股、膝蓋、腳踝）, ankles }，座標和 pose-compare.js 的 userFigure 一樣；肩膀、屁股、膝蓋、腳踝有一個看不到就是 null
export function userFront(points, width, height) {
    if (!Array.isArray(points) || points.length < 33 || !(width > 0) || !(height > 0)) return null;
    const at = k => {
        const q = points[P[k]];
        return q && Number.isFinite(q.x) && Number.isFinite(q.y) && (q.visibility === undefined || q.visibility >= MIN_VIS) ? [q.x * width, q.y * height] : null;
    };
    const both = k => [at('LEFT_' + k), at('RIGHT_' + k)];
    const raw = ['SHOULDER', 'HIP', 'KNEE', 'ANKLE'].map(both);
    if (!raw.flat().every(Boolean)) return null;
    const [sh, , , an] = raw, wide = sh[0][0] - sh[1][0];
    if (!(Math.abs(wide) > 2)) return null;
    // 左肩一定畫在左邊：前鏡頭、後鏡頭、背對鏡頭都一樣
    const k = SHOULDERS / Math.abs(wide), flip = wide > 0 ? -1 : 1;
    const x0 = (an[0][0] + an[1][0]) / 2, y0 = (an[0][1] + an[1][1]) / 2;
    const map = q => [MID + flip * (q[0] - x0) * k, GROUND + (q[1] - y0) * k];
    const [shoulders, hips, knees, ankles] = raw.map(two => two.map(map));
    const legs = [0, 1].map(i => [hips[i], knees[i], ankles[i]]), arm = i => ['SHOULDER', 'ELBOW', 'WRIST'].map(j => at((i ? 'RIGHT_' : 'LEFT_') + j));
    const nose = at('NOSE');
    return {
        lines: [...[0, 1].map(i => [shoulders[i], ...legs[i]]), shoulders, hips, ...[0, 1].map(arm).filter(a => a.every(Boolean)).map(a => a.map(map))],
        head: nose ? map(nose) : null, legs, ankles
    };
}

// 標準的樣子：同樣的腳寬，蹲到底、膝蓋朝腳尖打開（影子跟練面對手機的影子，shadow-view.js 的 frontGhost）
// feet：你的兩隻腳踝（userFront 的 ankles）；沒有就用和肩膀差不多寬
export function standardFront(feet = [[MID - FEET / 2, GROUND], [MID + FEET / 2, GROUND]]) {
    const pair = (w, y) => [[MID - w / 2, y], [MID + w / 2, y]], hip = GROUND - LEG, hips = pair(HIPS, hip);
    const ankles = feet.map(q => [q[0], GROUND]);
    return frontGhost('squat', 1, {
        head: [MID, hip - TORSO - 18], shoulders: pair(SHOULDERS, hip - TORSO), hips, ankles,
        knees: ankles.map(q => [q[0], (hip + GROUND) / 2]), elbows: [null, null], wrists: [null, null]
    });
}
