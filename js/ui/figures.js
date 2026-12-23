// 「怎麼練」（js/analysis/drills.js）和課表暖身（js/analysis/warmup.js）的會動的圖：和四個動作的示範（demo.js）同一個火柴人、同一套座標
//   椅子、牆、門框、桌子是不會動的線（props）；高度照人的比例畫：椅面約在膝蓋高，桌面約在大腿一半
// 鍵的名字就是練習、暖身的代號；每一個有哪些可以設的，見 demo.js 的「每個示範」
import { POSES, FLOOR, L, add, joint, lerp } from './demo.js';

const rad = d => d * Math.PI / 180;
const line = (...pts) => 'M' + pts.map(p => p.map(v => v.toFixed(1)).join(' ')).join('L');
// 椅子：seat 是椅面的高度，椅背在左邊（人坐下去的那一側）；x 是椅面右邊的邊
const chair = (x, seat, back = 40) => line([x - 42, seat - back], [x - 42, FLOOR]) + line([x - 42, seat], [x, seat], [x, FLOOR]);
const SLOW = { down: 5, low: 0.3, up: 1, top: 0.7 };
const STAY = { down: 1.3, low: 3, up: 1.3, top: 0.6 };      // 最低點停 3 秒

// 椅子深蹲：蹲到屁股碰到椅面
const SIT = 0.9;
const sitting = d => {
    const pose = POSES.squat(d * SIT);
    return { ...pose, angle: undefined };
};
const seat = sitting(1).lines[0][1];
const CHAIR = chair(seat[0] + 14, seat[1] + 5);

// 扶門框：手固定在門框上，把上身拉直
const FRAME_X = 148;
function framed(d) {
    const { lines: [[, hip, knee, ankle, toe]] } = POSES.squat(d);
    const lean = lerp(4, 14, d), shoulder = add(hip, L.torso, lean), head = add(hip, L.torso + L.head, lean);
    const hand = [FRAME_X, lerp(66, 92, d)], elbow = joint(shoulder, hand, L.upper, L.fore, false);
    return { lines: [[shoulder, hip, knee, ankle, toe], [shoulder, elbow, hand]], joints: [shoulder, hip, knee, ankle, elbow, hand], head };
}

// 拉小腿：後腳腳跟踩住、膝蓋打直，前腳彎，手扶牆
function stretch() {
    const hip = [112, 83], back = [70, FLOOR - 4], front = [140, FLOOR - 4], wall = 184;
    const kneeB = joint(hip, back, L.thigh, L.shank, true), kneeF = joint(hip, front, L.thigh, L.shank, true);
    const shoulder = add(hip, L.torso, 14), head = add(hip, L.torso + L.head, 14), hand = [wall - 2, 56];
    const elbow = joint(shoulder, hand, L.upper, L.fore, false);
    return {
        lines: [[shoulder, hip, kneeB, back, [back[0] + 16, back[1]]], [hip, kneeF, front, [front[0] + 16, front[1]]], [shoulder, elbow, hand]],
        joints: [shoulder, hip, kneeB, back, kneeF, front, elbow, hand], head
    };
}

// 站寬一點蹲：從正面看，膝蓋跟著腳尖往外
function wide(d) {
    const x = 120, feet = 40, foot = FLOOR - 4, hipY = lerp(78, 112, d), kneeY = lerp(118, 122, d), kneeX = lerp(27, 46, d);
    const neck = [x, hipY - L.torso], hand = lerp(4, 22, d);
    const side = s => ({
        leg: [[x, hipY], [x + s * 10, hipY + 2], [x + s * kneeX, kneeY], [x + s * feet, foot], [x + s * (feet + 11), foot + 2]],
        arm: [neck, [x + s * 19, neck[1] + 4], [x + s * 24, neck[1] + 32 - hand / 3], [x, neck[1] + 42 - hand]]
    });
    const l = side(-1), r = side(1);
    return {
        lines: [[neck, [x, hipY]], l.leg, r.leg, l.arm, r.arm],
        joints: [l.leg[2], r.leg[2], l.leg[3], r.leg[3], l.arm[1], r.arm[1]], head: [x, neck[1] - L.head]
    };
}

// 手撐桌子：腳在地上、身體一直線，胸口往桌子靠
const DESK = { x: 172, y: 97 };
function desk(d) {
    const ankle = [42, FLOOR - 9], tilt = lerp(48, 39, d);
    const along = len => [ankle[0] + len * Math.cos(rad(tilt)), ankle[1] - len * Math.sin(rad(tilt))];
    const knee = along(L.shank), hip = along(L.shank + L.thigh), shoulder = along(L.shank + L.thigh + L.torso);
    const hand = [DESK.x, DESK.y - 2], elbow = joint(shoulder, hand, L.upper, L.fore, false);
    return {
        lines: [[[ankle[0] - 5, FLOOR - 2], ankle, knee, hip, shoulder], [shoulder, elbow, hand]],
        joints: [ankle, knee, hip, shoulder, elbow, hand], head: along(L.shank + L.thigh + L.torso + L.head)
    };
}

// 膝蓋著地：從頭到膝蓋一直線，小腿放在後面
function kneeling(knee, shoulderAt, hand, elbowAt) {
    const tilt = Math.atan2(knee[1] - shoulderAt[1], shoulderAt[0] - knee[0]);
    const along = len => [knee[0] + len * Math.cos(tilt), knee[1] - len * Math.sin(tilt)];
    const hip = along(L.thigh), shoulder = along(L.thigh + L.torso), foot = [knee[0] - 38, knee[1] - 16];
    const elbow = elbowAt || joint(shoulder, hand, L.upper, L.fore, false);
    return {
        lines: [[foot, knee, hip, shoulder], [shoulder, elbow, hand]],
        joints: [knee, hip, shoulder, elbow, hand], head: along(L.thigh + L.torso + L.head)
    };
}
function kneePushup(d) {
    const knee = [76, FLOOR - 5], tilt = rad(lerp(38, 20, d)), len = L.thigh + L.torso;
    return kneeling(knee, [knee[0] + len * Math.cos(tilt), knee[1] - len * Math.sin(tilt)], [152, FLOOR - 4]);
}
const kneePlank = () => kneeling([68, FLOOR - 5], [150, FLOOR - 36], [182, FLOOR - 4], [152, FLOOR - 4]);

// 扶椅子原地蹲：弓箭步，靠近鏡頭的手扶著椅背（椅背約在屁股高）
const RAIL = { x: 128, y: 86 };
function railed(d) {
    const pose = POSES.lunge(d), shoulder = pose.lines[2][0], hand = [RAIL.x, RAIL.y];
    const elbow = joint(shoulder, hand, L.upper, L.fore, false);
    return { lines: [pose.lines[0], pose.lines[1], [shoulder, elbow, hand]], joints: [...pose.joints.slice(0, 6), elbow, hand], head: pose.head };
}

// 往後跨的弓箭步：從站直，一腳往後跨一大步再蹲下去；前面的小腿一直是直的
function backStep(d) {
    const step = Math.min(1, d * 1.6), down = Math.max(0, d * 1.6 - 0.6);       // 先跨出去，再往下蹲
    const front = [150, FLOOR - 4], back = [lerp(146, 58, step), FLOOR - lerp(4, 14, step) - 12 * Math.sin(Math.PI * Math.min(1, step)) * (step < 1 ? 1 : 0)];
    const hip = [lerp(146, 108, step), lerp(74, lerp(86, 113, down), step)];
    const kneeF = joint(hip, front, L.thigh, L.shank, true), kneeB = joint(hip, back, L.thigh, L.shank, true);
    const shoulder = add(hip, L.torso, 2), head = add(hip, L.torso + L.head, 2);
    const wrist = [hip[0] + 3, hip[1] - 6], elbow = joint(shoulder, wrist, L.upper, L.fore, false);
    const toe = [back[0] + lerp(16, -10, step), back[1] + lerp(0, 12, step)];
    return {
        lines: [[shoulder, hip, kneeF, front, [front[0] + 16, front[1]]], [hip, kneeB, back, toe], [shoulder, elbow, wrist]],
        joints: [shoulder, hip, kneeF, front, kneeB, back, elbow, wrist], head
    };
}

// ---------- 暖身：站在原地就能做，一直重複（p 是一圈的幾分之幾） ----------
// 站直的人加上頭剛好頂到圖的上緣，踮腳尖、手舉高就跑出去了：整個人縮小一點，腳還是踩在地上
const small = (pose, size = 0.92) => d => {
    const at = p => [116 + (p[0] - 116) * size, FLOOR + (p[1] - FLOOR) * size], p = pose(d);
    return { lines: p.lines.map(l => l.map(at)), joints: p.joints.map(at), head: at(p.head) };
};
// 站著：腳踝在 x，身體直的；往上提 up（踮腳尖）
const standing = (x = 116, up = 0) => {
    const ankle = [x, FLOOR - 4 - up], knee = add(ankle, L.shank, 3), hip = add(knee, L.thigh, -3);
    return { ankle, knee, hip, shoulder: add(hip, L.torso, 2), head: add(hip, L.torso + L.head, 2), toe: [x + 16, FLOOR - 4] };
};
const arm = (shoulder, up, fore) => { const elbow = add(shoulder, L.upper, up); return [shoulder, elbow, add(elbow, L.fore, fore)]; };

// 原地踏步：膝蓋輪流抬高，手跟著擺
function march(p) {
    const s = standing(), swing = Math.sin(2 * Math.PI * p), up = Math.abs(swing);
    const knee = add(s.hip, L.thigh, lerp(177, 95, up)), ankle = add(knee, L.shank, lerp(183, 176, up));
    const a = arm(s.shoulder, 180 - 45 * swing, 120 - 45 * swing), b = arm(s.shoulder, 180 + 45 * swing, 120 + 45 * swing);
    return {
        lines: [[s.shoulder, s.hip, s.knee, s.ankle, s.toe], [s.hip, knee, ankle, [ankle[0] + 15, ankle[1] + 3]], a, b],
        joints: [s.shoulder, s.hip, s.knee, s.ankle, knee, ankle, a[1], a[2], b[1], b[2]], head: s.head
    };
}
// 手繞大圈：手伸直，從前面往上、往後繞
function circles(p) {
    const s = standing(), a = arm(s.shoulder, 180 - 360 * p, 180 - 360 * p);
    return { lines: [[s.shoulder, s.hip, s.knee, s.ankle, s.toe], a], joints: [s.shoulder, s.hip, s.knee, s.ankle, a[1], a[2]], head: s.head };
}
// 踮腳尖：腳跟抬高再放下
function heels(d) {
    const s = standing(116, 13 * d), a = arm(s.shoulder, 172, 168);
    return { lines: [[s.shoulder, s.hip, s.knee, s.ankle, s.toe], a], joints: [s.shoulder, s.hip, s.knee, s.ankle, a[1], a[2]], head: s.head };
}
// 前後擺腿：一腳站穩，另一腳前後擺
function swings(p) {
    const s = standing(), t = Math.sin(2 * Math.PI * p), knee = add(s.hip, L.thigh, 180 - 38 * t), ankle = add(knee, L.shank, 180 - 38 * t + (t < 0 ? 18 * t : 0));
    const a = arm(s.shoulder, 180 + 30 * t, 165 + 30 * t);
    return {
        lines: [[s.shoulder, s.hip, s.knee, s.ankle, s.toe], [s.hip, knee, ankle, add(ankle, 15, 90 - 38 * t)], a],
        joints: [s.shoulder, s.hip, s.knee, s.ankle, knee, ankle, a[1], a[2]], head: s.head
    };
}
const plain = pose => ({ ...pose, angle: undefined });      // 不寫角度：練習、暖身要看的是怎麼動，不是幾度

export const FIGURES = {
    chair: { pose: sitting, props: CHAIR },
    frame: { pose: framed, props: line([FRAME_X, 8], [FRAME_X, FLOOR]), pace: STAY },
    calf: { pose: stretch, props: line([184, 8], [184, FLOOR]), hold: 20, word: '停' },
    wide: { pose: wide },
    slow: { pose: sitting, props: CHAIR, pace: SLOW, count: true },
    plank: { pose: POSES.plank, hold: 10 },
    desk: { pose: desk, props: line([DESK.x - 6, DESK.y + 3], [236, DESK.y + 3]) + line([DESK.x + 10, DESK.y + 3], [DESK.x + 10, FLOOR]) + line([226, DESK.y + 3], [226, FLOOR]) },
    lower: { pose: d => plain(POSES.pushup(d)), pace: SLOW, count: true },
    kneePushup: { pose: kneePushup },
    kneePlank: { pose: kneePlank, hold: 10 },
    chairLunge: { pose: railed, props: chair(RAIL.x + 42, 122, 36) },
    backLunge: { pose: backStep, pace: { down: 1.8, low: 0.4, up: 1.6, top: 0.5 } },
    // 暖身
    march: { pose: small(march), loop: 1.3 },
    circles: { pose: small(circles, 0.78), loop: 2, still: 0.3 },
    heels: { pose: small(heels), pace: { down: 0.8, low: 0.4, up: 0.8, top: 0.3 } },
    swings: { pose: small(swings), loop: 1.8 },
    half: { pose: d => plain(POSES.squat(d * 0.55)) }
};
