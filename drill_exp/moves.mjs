// 練習卡（js/analysis/drills.js）教的每一種做法，做成模擬的人的一下一下（12/27）
import { BONE, body, both, hump, ease, joint, squat, lunge, pushup, plank, kneelPlank, lyingAt, between } from './person_x.mjs';
const rad = d => d * Math.PI / 180, lerp = (a, b, u) => a + (b - a) * u;
const SIDES = [['LEFT', 1], ['RIGHT', -1]];
// 手放到固定的地方：[往前, 往上, 往左]；手肘往下往外彎一點
export function hold(pose, where) {
    for (const [k, s] of SIDES) {
        const w = where(s, pose, k); if (!w) continue;
        const sh = pose[k + '_SHOULDER'], d = Math.hypot(...w.map((x, i) => x - sh[i])), slack = Math.max(0, 0.56 - d);
        pose[k + '_WRIST'] = w;
        pose[k + '_ELBOW'] = [(sh[0] + w[0]) / 2 - slack * 0.3, (sh[1] + w[1]) / 2 - slack * 0.5, (sh[2] + w[2]) / 2 + s * slack * 0.4];
        for (const [name, l] of [['_PINKY', 0.03], ['_INDEX', -0.01], ['_THUMB', -0.03]]) pose[k + name] = [w[0] + 0.06, w[1], w[2] + s * l];
    }
    return pose;
}
const two = (x, y, l) => s => [x, y, s * l], left = (x, y, l) => s => (s > 0 ? [x, y, l] : null);
const thigh = (s, pose, k) => { const a = pose[k + '_HIP'], b = pose[k + '_KNEE']; return a.map((x, i) => x + (b[i] - x) * 0.75 + (i === 1 ? 0.07 : 0)); };

// 站寬：腳離中間 0.27 公尺、腳尖朝外 30°，膝蓋對著腳尖（腿在朝外 30° 的平面裡彎）；drop：屁股往下幾公尺；cave：膝蓋往內幾公尺
export function wide({ drop = 0, stance = 0.27, out = 30, lean = 5, cave = 0 } = {}) {
    const legs = BONE.thigh + BONE.shank - 0.003, side = stance - BONE.hip, top = BONE.ankle + Math.sqrt(legs ** 2 - side ** 2), y = top - drop;
    // 屁股往後坐：讓小腿往前倒的角度和一般深蹲差不多
    const back = -0.55 * drop + 0.02 * (drop > 0 ? 1 : 0), hip = [Math.min(0, back) * 0.6, y, 0];
    const ankles = both(s => [0, BONE.ankle, s * stance]);
    const knees = both((s, k) => { const q = joint([hip[0], hip[1], s * BONE.hip], ankles[k], BONE.thigh, BONE.shank, [Math.cos(rad(out)), 0, s * Math.sin(rad(out))]); return [q[0], q[1], q[2] - s * cave]; });
    const neck = [hip[0] + Math.sin(rad(lean)) * BONE.torso, hip[1] + Math.cos(rad(lean)) * BONE.torso];
    return body({ hip, lean, ankles, knees, wrists: both(s => [neck[0] + 0.35, neck[1] - 0.15, s * 0.05]),
        feet: both(s => [[-0.05, 0.03, s * (stance - 0.02)], [0.14 * Math.cos(rad(out)), 0.02, s * (stance + 0.14 * Math.sin(rad(out)))]]) });
}
// 往後跨：前腳不動，後腳往後 0.75 公尺再收回來；u 0（站好）→ 0.4（跨出去）→ 0.55（最低）→ 1（站好）
export function backLunge(u, front = 'LEFT') {
    const step = u < 0.38 ? ease(u / 0.38) : u < 0.68 ? 1 : 1 - ease((u - 0.68) / 0.32);
    const low = u < 0.2 ? 0 : u < 0.52 ? ease((u - 0.2) / 0.32) : u < 0.86 ? 1 - ease((u - 0.52) / 0.34) : 0;
    const p = lunge({ u: low, step, front, drop: 0.31 });
    // lunge 的兩腳對著中間往前往後；往後跨時前腳的位置不動：整個人往後移半步
    return { pose: p, shift: -0.75 * step / 2 };
}
// 跪姿伏地挺身：以膝蓋為軸；shin 小腿翹起幾度；bend 0（撐直）～1（最低）
export function kneePushup({ bend = 0, shin = 60, sag = 0, high = 0.6, low = 0.32 } = {}) {
    const len = BONE.torso + BONE.thigh, at = h => Math.asin((h - 0.06) / len), a = at(lerp(high, low, bend)), hx = Math.cos(at(high)) * len + 0.03, b = rad(shin);
    const hip = [Math.cos(a) * BONE.thigh, 0.06 + Math.sin(a) * BONE.thigh - sag, 0], neck = [Math.cos(a) * len, 0.06 + Math.sin(a) * len];
    const lean = 90 - Math.atan2(neck[1] - hip[1], neck[0] - hip[0]) * 180 / Math.PI;
    const ankles = both(s => [-Math.cos(b) * BONE.shank, 0.06 + Math.sin(b) * BONE.shank, s * 0.1]);
    return body({ hip, lean, ankles, knees: both(s => [0, 0.06, s * 0.1]), wrists: both(s => [hx, 0.05, s * 0.26]), elbow: [-0.75, 0.1, 0.65],
        feet: both((s, k) => [[ankles[k][0] - 0.03, ankles[k][1] + 0.05, s * 0.1], [ankles[k][0] - 0.12, Math.max(0.02, ankles[k][1] - 0.02), s * 0.1]]) });
}
// 推牆壁：腳離牆 far 公尺，身體斜著；手在肩膀的高度
export function wall({ bend = 0, far = 0.75 } = {}) {
    const len = BONE.shank + BONE.thigh + BONE.torso, handY = 1.28, foot = 0.08;
    const tilt = t => [Math.sin(t) * len, foot + Math.cos(t) * len];
    let lo = 0, hi = 0.7; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2, q = tilt(m); if (Math.hypot(far - q[0], handY - q[1]) > BONE.upper + BONE.fore) lo = m; else hi = m; }
    const max = Math.asin((far - 0.12) / len), t = lerp(hi, max, bend), at = d => [Math.sin(t) * d, foot + Math.cos(t) * d], hip = at(BONE.shank + BONE.thigh), knee = at(BONE.shank);
    return body({ hip: [hip[0], hip[1], 0], lean: t * 180 / Math.PI, ankles: both(s => [0, foot, s * 0.1]), knees: both(s => [knee[0], knee[1], s * 0.1]), wrists: both(s => [far, handY, s * 0.24]), elbow: [-0.3, -1, 0.5] });
}
// 手肘撐在椅子上的棒式：腳踩地，身體斜著
export function chairPlank({ seat = 0.45, sag = 0 } = {}) {
    const len = BONE.shank + BONE.thigh + BONE.torso, a = Math.asin((seat + 0.03 + BONE.upper - 0.1) / len), at = d => [Math.cos(a) * d, 0.1 + Math.sin(a) * d], hip = at(BONE.shank + BONE.thigh), knee = at(BONE.shank), neck = at(len);
    const p = body({ hip: [hip[0], hip[1] - sag, 0], lean: 90 - Math.atan2(neck[1] - hip[1] + sag, neck[0] - hip[0]) * 180 / Math.PI, ankles: both(s => [0, 0.1, s * 0.09]), knees: both(s => [knee[0], knee[1], s * 0.09]), wrists: both(s => [neck[0] + 0.26, seat + 0.03, s * 0.12]) });
    for (const [k, s] of SIDES) { p[k + '_ELBOW'] = [neck[0], seat + 0.03, s * BONE.shoulder]; for (const n of ['_PINKY', '_INDEX', '_THUMB']) p[k + n] = [neck[0] + 0.33, seat + 0.03, s * 0.11]; }
    return p;
}
// 一下：往下 down 秒、停 stay 秒、回來 up 秒 → u（0～1）換成彎幾成
const pace = (down, stay, up) => { const all = down + stay + up; return [all, u => { const t = u * all; return t < down ? ease(t / down) : t < down + stay ? 1 : 1 - ease((t - down - stay) / up); }]; };
const D = 2.6;
// 每一種：workout（選哪個動作）、n 下、rep(place, i) → [秒, u => { pose, x, z, yaw }]、top 站好（撐好）的樣子、before／after：開始前、做完後
const standing = (pose, yaw, shift = 0) => ({ pose, x: Math.cos(rad(yaw)) * shift, z: D - Math.sin(rad(yaw)) * shift, yaw });
const reps = (workout, n, fn, time, top, extra = {}) => ({ workout, n, script: yaw => { const [sec, f] = time; return [[1.5, () => top(yaw)], ...Array.from({ length: n }, (_, i) => [sec, u => fn(f(u), yaw, i, u)]), [0.8, () => top(yaw)]]; }, ...extra });
const sq = (knee, lean, more = {}) => (h, yaw) => standing(squat({ knee: lerp(176, knee, h), lean: lerp(2, lean, h), ...more }), yaw);
const up = more => yaw => standing(squat({ knee: 176, ...more }), yaw);
const lying = (pose, yaw) => ({ pose, ...lyingAt(D, yaw) });
// 斜著撐（桌子、椅子、牆壁）：腳往後移 back 公尺，身體中間在畫面中間
const tilted = (pose, yaw, back) => standing(pose, yaw, -back);
// 跪著的人比較短：身體中間在畫面中間
const kneeling = (pose, yaw) => ({ pose, x: -Math.cos(rad(yaw)) * 0.35, z: D + Math.sin(rad(yaw)) * 0.35, yaw });
export const MOVES = {
    '椅子深蹲（45 公分）': reps('squat', 6, sq(75, 40, { hands: '往前' }), pace(1.4, 0.4, 1.2), up({ hands: '往前' })),
    '椅子深蹲（高椅子 55 公分）': reps('squat', 6, sq(90, 38, { hands: '往前' }), pace(1.3, 0.4, 1.1), up({ hands: '往前' })),
    '椅子深蹲，手扶大腿': reps('squat', 6, (h, yaw) => standing(hold(squat({ knee: lerp(176, 80, h), lean: lerp(2, 42, h) }), thigh), yaw), pace(1.4, 0.4, 1.2), yaw => standing(hold(squat({ knee: 176 }), thigh), yaw)),
    '扶門框深蹲，停 3 秒': reps('squat', 5, (h, yaw) => standing(hold(squat({ knee: lerp(176, 65, h), lean: lerp(2, 12, h) }), two(0.45, 1.0, 0.16)), yaw), pace(1.3, 3, 1.2), yaw => standing(hold(squat({ knee: 176 }), two(0.45, 1.0, 0.16)), yaw)),
    '扶門框深蹲，先蹲一半': reps('squat', 6, (h, yaw) => standing(hold(squat({ knee: lerp(176, 112, h), lean: lerp(2, 10, h) }), two(0.45, 1.0, 0.16)), yaw), pace(1.1, 0.3, 1), yaw => standing(hold(squat({ knee: 176 }), two(0.45, 1.0, 0.16)), yaw)),
    '站寬一點蹲': reps('squat', 6, (h, yaw) => standing(wide({ drop: 0.4 * h, lean: lerp(3, 25, h) }), yaw), pace(1.3, 0.2, 1.1), yaw => standing(wide(), yaw)),
    '站寬一點，先蹲一半': reps('squat', 6, (h, yaw) => standing(wide({ drop: 0.22 * h, lean: lerp(3, 15, h) }), yaw), pace(1.1, 0.2, 1), yaw => standing(wide(), yaw)),
    '站寬一點，膝蓋內夾': reps('squat', 6, (h, yaw) => standing(wide({ drop: 0.38 * h, lean: lerp(3, 25, h), cave: 0.24 * h }), yaw), pace(1.3, 0.2, 1.1), yaw => standing(wide(), yaw), { wrong: ['cave'] }),
    '數到 5 再坐下': reps('squat', 6, sq(75, 38, { hands: '往前' }), pace(5, 0.3, 1.2), up({ hands: '往前' })),
    '腳跟墊兩本書': reps('squat', 6, sq(60, 22, { heel: 0.05 }), pace(1.3, 0.2, 1.1), up({ heel: 0.05 })),
    '手撐桌子（72 公分）': reps('pushup', 6, (h, yaw) => tilted(pushup({ desk: 0.72, bend: h }), yaw, 0.5), pace(1.1, 0.1, 1), yaw => tilted(pushup({ desk: 0.72 }), yaw, 0.5)),
    '手撐椅子（45 公分）': reps('pushup', 6, (h, yaw) => tilted(pushup({ desk: 0.45, bend: h }), yaw, 0.6), pace(1.1, 0.1, 1), yaw => tilted(pushup({ desk: 0.45 }), yaw, 0.6)),
    '推牆壁': reps('pushup', 6, (h, yaw) => tilted(wall({ bend: h }), yaw, 0.35), pace(1.1, 0.1, 1), yaw => tilted(wall(), yaw, 0.35)),
    '跪姿伏地挺身（小腿翹起來）': reps('pushup', 6, (h, yaw) => kneeling(kneePushup({ bend: h }), yaw), pace(1.1, 0.1, 1), yaw => kneeling(kneePushup(), yaw)),
    '跪姿伏地挺身（腳背貼地）': reps('pushup', 6, (h, yaw) => kneeling(kneePushup({ bend: h, shin: 4 }), yaw), pace(1.1, 0.1, 1), yaw => kneeling(kneePushup({ shin: 4 }), yaw)),
    '慢慢下去 5 秒，膝蓋著地推起來': { workout: 'pushup', n: 5, script: yaw => {
        const flat = h => pushup({ bend: h }), knee = h => kneePushup({ bend: h, shin: 30 });
        // 腳尖撐著和膝蓋著地：手的位置一樣（膝蓋在腳尖前面約 0.42 公尺）
        const move = p => { for (const k of Object.keys(p)) p[k] = [p[k][0] + 0.42, p[k][1], p[k][2]]; return p; };
        const one = [[5, u => lying(flat(ease(u)), yaw)], [0.5, u => lying(between(flat(1), move(knee(1)), u), yaw)], [1.3, u => lying(move(knee(1 - ease(u))), yaw)], [0.8, u => lying(between(move(knee(0)), flat(0), u), yaw)]];
        return [[1.5, () => lying(flat(0), yaw)], ...Array.from({ length: 5 }, () => one).flat(), [0.8, () => lying(flat(0), yaw)]];
    } },
    '先做 4 下標準的，再跪著做 4 下': { workout: 'pushup', n: 8, script: yaw => {
        const [sec, f] = pace(1.1, 0.1, 1), move = p => { for (const k of Object.keys(p)) p[k] = [p[k][0] + 0.42, p[k][1], p[k][2]]; return p; };
        return [[1.5, () => lying(pushup(), yaw)], ...Array.from({ length: 4 }, () => [sec, u => lying(pushup({ bend: f(u) }), yaw)]), [1.2, u => lying(between(pushup(), move(kneePushup()), ease(u)), yaw)],
            ...Array.from({ length: 4 }, () => [sec, u => lying(move(kneePushup({ bend: f(u) })), yaw)]), [0.8, () => lying(move(kneePushup()), yaw)]];
    } },
    '扶椅子原地蹲': reps('lunge', 6, (h, yaw) => standing(hold(lunge({ u: h }), left(0.1, 0.9, 0.35)), yaw), pace(1.3, 0.2, 1.1), yaw => standing(hold(lunge(), left(0.1, 0.9, 0.35)), yaw)),
    '扶椅子原地蹲，先蹲一半': reps('lunge', 6, (h, yaw) => standing(hold(lunge({ u: h, drop: 0.19 }), left(0.1, 0.9, 0.35)), yaw), pace(1.1, 0.2, 1), yaw => standing(hold(lunge(), left(0.1, 0.9, 0.35)), yaw)),
    '往後跨的弓箭步': { workout: 'lunge', n: 6, script: yaw => [[1.5, () => standing(lunge({ step: 0 }), yaw)], ...Array.from({ length: 6 }, (_, i) => [3, u => { const b = backLunge(u, i % 2 ? 'LEFT' : 'RIGHT'); return standing(b.pose, yaw, b.shift); }]), [0.8, () => standing(lunge({ step: 0 }), yaw)]] }
};
// 計時的：秒數要對
export const HOLDS = {
    '棒式 10 秒 × 3': { workout: 'plank', script: yaw => [[1, () => lying(plank(), yaw)], [9, () => lying(plank(), yaw)]] , sec: 10 },
    '跪姿棒式': { workout: 'plank', script: yaw => [[10, () => lying(kneelPlank(), yaw)]], sec: 10 },
    '跪姿棒式（腳背貼地）': { workout: 'plank', script: yaw => [[10, () => lying(kneelPlank({ shin: 4 }), yaw)]], sec: 10 },
    '手肘撐在椅子上': { workout: 'plank', script: yaw => [[10, () => tilted(chairPlank(), yaw, 0.7)]], sec: 10 },
    '先撐 8 秒，膝蓋著地再撐 8 秒': { workout: 'plank', script: yaw => {
        const move = p => { for (const k of Object.keys(p)) p[k] = [p[k][0] + 0.42, p[k][1], p[k][2]]; return p; };
        return [[8, () => lying(plank(), yaw)], [1, u => lying(between(plank(), move(kneelPlank()), ease(u)), yaw)], [8, () => lying(move(kneelPlank()), yaw)]];
    }, sec: 17 }
};
