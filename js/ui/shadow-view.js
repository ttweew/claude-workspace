// 影子跟練（12/1，js/analysis/shadow.js）：把示範動畫的標準姿勢（js/ui/demo.js）疊在鏡頭畫面上你的身上
// 對齊的方法和「你這一下 vs 標準動作」（js/ui/pose-compare.js）反過來：那邊把你的骨架縮放到示範動畫的大小，這裡把示範動畫放大到你的大小
//   大小：示範動畫的大腿（42）放大成你看得比較清楚那一側的大腿長（每個人、站多遠都不一樣）
//   位置：示範動畫的腳踝放在你的腳踝上（弓箭步是前腳）；腳在動作中不會動，影子才會一直站在你腳上
//   方向：你面向左邊時左右翻過來（看鼻子和耳朵、腳尖和腳跟，js/analysis/view.js）
// 面對手機時（12/23，frontGhost）：側面的火柴人疊在正面的你身上對不起來，改成「你自己站著的樣子，屁股往下」：
//   站好時記下你的肩膀、屁股、膝蓋、腳（standingBase），影子往下多少就把屁股、上身、頭往下移多少，腳不動
// 畫在骨架下面、半透明的淡藍色（骨架的白、綠、做錯的紅、重心的金色都沒用到這個顏色），你的骨架永遠看得清楚
import { POSES } from './demo.js';
import { ghostRatio } from '../analysis/shadow.js';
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

// ---------- 面對手機 ----------

const HEAD = 9;                    // 頭的半徑（示範動畫的單位）
const LEG = 84, ARM = 57;          // 示範動畫站直時的腿長（腳踝到屁股）、撐直時肩膀離手多高：算 1 單位是幾像素
// 深蹲：蹲到底時膝蓋往外多少（腿長的比例），從正面看膝蓋朝腳尖方向打開
//   12/24 從 0.16 改成真人的樣子：Mendeley 正對手機、標「做對」的 568 下，中間值 MediaPipe 0.12、YOLO 0.09
const KNEES_OUT = 0.1;
const LEAN = 0.13;                 // 深蹲：蹲到底時上身往前傾，從正面看短了這麼多（示範動畫也是）
const ELBOWS_OUT = 0.35;           // 伏地挺身：最低點手肘往外多少（肩膀高度的比例）

// 你站好（伏地挺身是撐好）時的樣子，畫布的像素；肩膀、屁股、腳踝（伏地挺身是肩膀、手腕）看不到就沒有
export function standingBase(workoutId, points, width, height) {
    if (!Array.isArray(points) || points.length < 33 || !(width > 0) || !(height > 0)) return null;
    const at = k => {
        const q = points[P[k]];
        return q && Number.isFinite(q.x) && Number.isFinite(q.y) && (q.visibility === undefined || q.visibility >= MIN_VIS) ? [q.x * width, q.y * height] : null;
    };
    const pair = k => [at('LEFT_' + k), at('RIGHT_' + k)];
    const base = { head: at('NOSE'), shoulders: pair('SHOULDER'), hips: pair('HIP'), knees: pair('KNEE'), ankles: pair('ANKLE'), elbows: pair('ELBOW'), wrists: pair('WRIST') };
    const need = workoutId === 'pushup' ? [base.shoulders, base.wrists] : [base.shoulders, base.hips, base.ankles];
    return need.every(two => two[0] && two[1]) ? base : null;
}

const midY = two => (two[0][1] + two[1][1]) / 2;
// 兩邊各一點，左邊那點往左、右邊那點往右推開 dx
const spread = (two, dx) => { const s = two[0][0] <= two[1][0] ? -1 : 1; return [two[0][0] + s * dx, two[1][0] - s * dx]; };

// 影子在深度 depth 時，面對手機的樣子；base 是 standingBase 的結果。回傳和 ghostFigure 一樣的 { lines, head, headR, unit }
export function frontGhost(workoutId, depth, base) {
    if (!base || !['squat', 'lunge', 'pushup'].includes(workoutId)) return null;
    const d = Math.min(1, Math.max(0, Number.isFinite(depth) ? depth : 0)), [sl, sr] = base.shoulders, top = midY(base.shoulders);
    if (workoutId === 'pushup') {
        const tall = midY(base.wrists) - top;
        if (!(tall > 2)) return null;
        const drop = tall * (1 - ghostRatio('pushup', d)), unit = tall / ARM;
        const elbows = base.elbows.every(Boolean) ? base.elbows : base.shoulders, [xl, xr] = spread(elbows, ELBOWS_OUT * tall * d);
        const down = q => [q[0], q[1] + drop], elbowY = (top + drop + midY(base.wrists)) / 2;
        return { lines: [[down(sl), down(sr)], [down(sl), [xl, elbowY], base.wrists[0]], [down(sr), [xr, elbowY], base.wrists[1]]],
            head: base.head ? down(base.head) : null, headR: HEAD * unit, unit };
    }
    const hip = midY(base.hips), floor = midY(base.ankles), leg = floor - hip, torso = hip - top;
    if (!(leg > 2) || !(torso > 2)) return null;
    const drop = leg * (1 - ghostRatio(workoutId, d)), squat = workoutId === 'squat', upper = drop + (squat ? torso * LEAN * d : 0), unit = leg / LEG;
    const knees = base.knees.every(Boolean) ? base.knees : base.ankles.map((q, i) => [(q[0] + base.hips[i][0]) / 2, (floor + hip) / 2]);
    // 深蹲：膝蓋往外、差不多的高度；弓箭步：從正面看兩條腿都朝著鏡頭，畫直的
    const [xl, xr] = spread(knees, squat ? KNEES_OUT * leg * d : 0), kneeY = i => (squat ? knees[i][1] : (base.hips[i][1] + drop + base.ankles[i][1]) / 2);
    const leg2 = i => [[base.shoulders[i][0], base.shoulders[i][1] + upper], [base.hips[i][0], base.hips[i][1] + drop], [i ? xr : xl, kneeY(i)], base.ankles[i]];
    const left = leg2(0), right = leg2(1);
    return { lines: [left, right, [left[0], right[0]], [left[1], right[1]]], head: base.head ? [base.head[0], base.head[1] + upper] : null, headR: HEAD * unit, unit };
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
