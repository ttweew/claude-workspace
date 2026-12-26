// 手撐在桌子、椅子上嗎（12/27）：伏地挺身撐不下去的人，先把手墊高
//
// 為什麼：練習卡「手撐桌子」是網站自己教的（drills.js），照著做卻常常數不到。以前身體要離水平 45° 以內才算趴好，
//   手撐在桌子上是 36～64°；手在畫面上又比腳高，看肩膀的那一邊（press-count.js）以為是站著
// 做法：人站著，整個身體不可能斜著還不倒。腿和身體是一直線、離垂直 TILT 以上，一定是撐著東西；手比腳高，撐的就不是地上
//   看還踩在地上的那隻腳（離肩膀正下方比較近的）：站著把一隻腳抬到旁邊，兩隻腳的中間也會偏
// 真人（REHAB24-6，docs/rehab24.md）：側面 107 下，剛好數對的 41 → 95 下。門檻只看單數的 5 個人訂（21 → 52／61 下），
//   雙數的 5 個人考一次（20 → 43／46 下）。趴在地上的（MM-Fit、Mendeley）、休息、別的動作，下數都沒有變
// 捷徑：手機要在側面、斜側面。正面拍時身體是朝著鏡頭斜，畫面上看起來是直的，107 下只數到 35 下；推牆壁、流理臺斜著拍也太直

import { P } from '../skeleton/landmarks.js';

export const INCLINE = {
    TILT: 15,          // 離垂直幾度以上
    UP: 0.15,          // 手腕至少比腳踝高這麼多：手撐在地上時，從斜前面拍身體看起來也是斜的，可是手不會比腳高
    HIP: 0.2,          // 屁股離「踩著的腳踝到肩膀」這條線，最多這麼遠（以線長為 1，下面也是）：塌腰、翹屁股也還是撐著，由 form.js 去說
    KNEE: 0.12         // 膝蓋離這條線：腿是直的
};
const LOOSE = 0.5;     // 可信度放寬：只看大概在哪裡（和 press-count.js 一樣）

const ok = q => !!q && Number.isFinite(q.x) && Number.isFinite(q.y) && q.visibility >= LOOSE;

// landmarks：一格的 33 點（比例座標）；aspect：畫面的寬 ÷ 高。回傳 true／false；看不清楚也是 false
export function leaning(landmarks, aspect = 1) {
    if (!Array.isArray(landmarks)) return false;
    const seen = part => [landmarks[P['LEFT_' + part]], landmarks[P['RIGHT_' + part]]].filter(ok).map(q => ({ x: q.x * aspect, y: q.y }));
    const middle = part => {
        const v = seen(part);
        return v.length ? { x: v.reduce((s, q) => s + q.x, 0) / v.length, y: v.reduce((s, q) => s + q.y, 0) / v.length } : null;
    };
    const shoulder = middle('SHOULDER'), hip = middle('HIP'), knee = middle('KNEE'), wrist = middle('WRIST');
    if (!shoulder || !hip || !knee || !wrist) return false;
    // 每一隻看得到的腳：肩膀在它的哪一邊、多斜；取比較直的那一隻
    const lines = seen('ANKLE').map(foot => ({ foot, dx: shoulder.x - foot.x, dy: foot.y - shoulder.y })).filter(v => v.dy > 0);
    // 兩隻腳要在身體的同一邊：跨步（弓箭步、分腿蹲）往下時腿和身體也是一直線，可是一腳在前、一腳在後
    if (!lines.length || !lines.every(v => v.dx * lines[0].dx > 0)) return false;
    const { foot, dx, dy } = lines.reduce((a, b) => (Math.abs(b.dx) / b.dy < Math.abs(a.dx) / a.dy ? b : a)), long = Math.hypot(dx, dy);
    const off = q => Math.abs((q.x - foot.x) * dy + (q.y - foot.y) * dx) / long / long;
    return Math.atan2(Math.abs(dx), dy) * 180 / Math.PI >= INCLINE.TILT && off(hip) <= INCLINE.HIP && off(knee) <= INCLINE.KNEE
        && foot.y - wrist.y >= INCLINE.UP * long;
}
