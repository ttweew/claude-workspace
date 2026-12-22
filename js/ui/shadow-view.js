// 影子跟練（12/1，js/analysis/shadow.js）：把示範動畫的標準姿勢（js/ui/demo.js）疊在鏡頭畫面上你的身上
// 對齊的方法和「你這一下 vs 標準動作」（js/ui/pose-compare.js）反過來：那邊把你的骨架縮放到示範動畫的大小，這裡把示範動畫放大到你的大小
//   大小：示範動畫的大腿（42）放大成你看得比較清楚那一側的大腿長（每個人、站多遠都不一樣）
//   位置：示範動畫的腳踝放在你的腳踝上（弓箭步是前腳）；腳在動作中不會動，影子才會一直站在你腳上
//   方向：你面向左邊時左右翻過來（看鼻子和耳朵、腳尖和腳跟，js/analysis/view.js）
// 畫在骨架下面、半透明的淡藍色（骨架的白、綠、做錯的紅、重心的金色都沒用到這個顏色），你的骨架永遠看得清楚
import { POSES } from './demo.js';
import { P } from '../skeleton/landmarks.js';

const THIGH = 42;   // 示範動畫的大腿長（demo.js 的 L.thigh）
// 示範動畫腳踝的位置（弓箭步是前腳；棒式、伏地挺身是撐地那隻腳的腳踝，demo.js 的 FLOOR 是 162）
const ANCHOR = { squat: [104, 158], lunge: [150, 158], pushup: [44, 152], plank: [30, 152] };
const MIN_VIS = 0.5;
export const GHOST_COLOR = 'rgba(110, 215, 255, 0.55)';
const GLOW_COLOR = 'rgba(110, 215, 255, 0.18)';

// points：33 點 [{ x, y（0～1 的比例）, visibility }]；width、height：畫布的像素（和鏡頭畫面同一個比例）；facing：1 面向右、-1 面向左、0 看不出來
// depth：影子的深度（0～1）；回傳 { lines（每一條是 [x, y] 像素的點）, head（[x, y]）, headR（頭的半徑）, unit（示範動畫 1 單位幾像素）}，點不夠時 null
export function ghostFigure(workoutId, depth, points, width, height, facing) {
    if (!Object.prototype.hasOwnProperty.call(ANCHOR, workoutId) || !Array.isArray(points) || points.length < 33 || !(width > 0) || !(height > 0)) return null;
    const seen = i => points[i] && Number.isFinite(points[i].x) && Number.isFinite(points[i].y) && (points[i].visibility === undefined || points[i].visibility >= MIN_VIS);
    const px = i => [points[i].x * width, points[i].y * height];
    const id = (s, k) => P[s + '_' + k];
    const sideScore = s => ['HIP', 'KNEE', 'ANKLE'].filter(k => seen(id(s, k))).length;
    const side = sideScore('LEFT') >= sideScore('RIGHT') ? 'LEFT' : 'RIGHT';
    if (sideScore(side) < 3) return null;
    const hip = px(id(side, 'HIP')), knee = px(id(side, 'KNEE'));
    const thigh = Math.hypot(hip[0] - knee[0], hip[1] - knee[1]);
    if (!(thigh > 2)) return null;
    const unit = thigh / THIGH;
    const flip = facing === -1 ? -1 : 1;
    // 弓箭步：前腳（面向的那一邊比較前面的腳踝）當作位置的基準
    let anchor = px(id(side, 'ANKLE'));
    if (workoutId === 'lunge') {
        const other = side === 'LEFT' ? 'RIGHT' : 'LEFT';
        if (seen(id(other, 'ANKLE')) && flip * px(id(other, 'ANKLE'))[0] > flip * anchor[0]) anchor = px(id(other, 'ANKLE'));
    }
    const pose = POSES[workoutId](Math.min(1, Math.max(0, Number.isFinite(depth) ? depth : 0)));
    const target = ANCHOR[workoutId];
    const map = q => [anchor[0] + flip * (q[0] - target[0]) * unit, anchor[1] + (q[1] - target[1]) * unit];
    return { lines: pose.lines.map(line => line.map(map)), head: pose.head ? map(pose.head) : null, headR: 9 * unit, unit };
}

// 畫影子：粗、圓頭、半透明，外面一圈淡淡的光（寬一點、更透明的線先畫一次）
// 不用畫布的 shadowBlur 做光暈：每一格整張畫布模糊一次，便宜的手機會掉格數；多畫一條寬線幾乎不花時間
export function drawGhost(ctx, figure, dpr = 1) {
    if (!figure) return;
    const width = Math.max(4 * dpr, figure.unit * 5);
    const path = () => {
        ctx.beginPath();
        for (const line of figure.lines) line.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    };
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = GLOW_COLOR;
    ctx.lineWidth = width * 2.2;
    path();
    ctx.stroke();
    ctx.strokeStyle = GHOST_COLOR;
    ctx.lineWidth = width;
    path();
    ctx.stroke();
    if (figure.head) {
        ctx.fillStyle = GHOST_COLOR;
        ctx.beginPath();
        ctx.arc(figure.head[0], figure.head[1], Math.max(6 * dpr, figure.headR), 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();
}
