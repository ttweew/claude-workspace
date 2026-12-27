// 練習卡（js/analysis/drills.js）教的每一種做法，做成模擬的人的一下一下（12/27，docs/drills-check.md）
//   為什麼要有：手撐桌子（107 下只數到 41 下）、腳放低的跪姿（每一下被說塌腰、棒式 0 秒），都是網站自己教的做法，照著做的人卻被說錯；
//     公開資料的真人都做標準的，看不出來
//   練習卡多一張、簡單版改了，這裡要跟著加：tests/drills-count.test.mjs 會檢查
import { BONE, PHONES, between, body, both, ease, joint, kneelPlank, lunge, lyingAt, plank, pushup, squat } from './person.mjs';

const rad = d => d * Math.PI / 180, lerp = (a, b, u) => a + (b - a) * u, D = 2.6;   // 站在 2.6 公尺外
export const PHONE = Object.entries(PHONES);

// ---------- 姿勢 ----------
// 手扶著東西：where(左 1 右 -1, 姿勢, 'LEFT'／'RIGHT') 是手的位置（公尺），沒回傳就照原本的
function hold(pose, where) {
    for (const [k, s] of [['LEFT', 1], ['RIGHT', -1]]) {
        const w = where(s, pose, k), sh = pose[k + '_SHOULDER'];
        if (!w) continue;
        const slack = Math.max(0, BONE.upper + BONE.fore - Math.hypot(...w.map((x, i) => x - sh[i])));
        pose[k + '_WRIST'] = w;
        pose[k + '_ELBOW'] = [(sh[0] + w[0]) / 2 - slack * 0.3, (sh[1] + w[1]) / 2 - slack * 0.5, (sh[2] + w[2]) / 2 + s * slack * 0.4];
        for (const [name, l] of [['_PINKY', 0.03], ['_INDEX', -0.01], ['_THUMB', -0.03]]) pose[k + name] = [w[0] + 0.06, w[1], w[2] + s * l];
    }
    return pose;
}
const FRAME_HANDS = s => [0.45, 1, s * 0.16], CHAIR_BACK = s => (s > 0 ? [0.1, 0.9, 0.35] : null);
const ON_THIGH = (s, p, k) => p[k + '_HIP'].map((x, i) => x + (p[k + '_KNEE'][i] - x) * 0.75 + (i === 1 ? 0.07 : 0));
// 站寬：腳離中間 0.27 公尺、腳尖朝外 30°，膝蓋對著腳尖；drop 屁股往下幾公尺；cave 膝蓋各往內幾公尺
function wide({ drop = 0, lean = 3, cave = 0 } = {}) {
    const stance = 0.27, out = rad(30), side = stance - BONE.hip, hip = [-0.33 * drop, BONE.ankle + Math.sqrt((BONE.thigh + BONE.shank - 0.003) ** 2 - side ** 2) - drop, 0];
    const ankles = both(s => [0, BONE.ankle, s * stance]), neck = [hip[0] + Math.sin(rad(lean)) * BONE.torso, hip[1] + Math.cos(rad(lean)) * BONE.torso];
    const knees = both((s, k) => { const q = joint([hip[0], hip[1], s * BONE.hip], ankles[k], BONE.thigh, BONE.shank, [Math.cos(out), 0, s * Math.sin(out)]); return [q[0], q[1], q[2] - s * cave]; });
    return body({ hip, lean, ankles, knees, wrists: both(s => [neck[0] + 0.35, neck[1] - 0.15, s * 0.05]), feet: both(s => [[-0.05, 0.03, s * (stance - 0.02)], [0.12, 0.02, s * (stance + 0.07)]]) });
}
// 跪姿伏地挺身：以膝蓋為軸；shin 小腿離地幾度（腳背貼地約 4°、腳尖踩地約 10°、翹起來 30～90°）；bend 0（撐直）～1（最低）；sag 屁股往下幾公尺
export function kneePushup({ bend = 0, shin = 60, sag = 0 } = {}) {
    const high = 0.6, low = 0.32, len = BONE.torso + BONE.thigh, at = h => Math.asin((h - 0.06) / len), a = at(lerp(high, low, bend)), b = rad(shin);
    const hip = [Math.cos(a) * BONE.thigh, 0.06 + Math.sin(a) * BONE.thigh - sag, 0], neck = [Math.cos(a) * len, 0.06 + Math.sin(a) * len], hand = Math.cos(at(high)) * len + 0.03;
    const ankles = both(s => [-Math.cos(b) * BONE.shank, 0.06 + Math.sin(b) * BONE.shank, s * 0.1]);
    return body({ hip, lean: 90 - Math.atan2(neck[1] - hip[1], neck[0] - hip[0]) * 180 / Math.PI, ankles, knees: both(s => [0, 0.06, s * 0.1]), wrists: both(s => [hand, 0.05, s * 0.26]), elbow: [-0.75, 0.1, 0.65],
        feet: both((s, k) => [[ankles[k][0] - 0.03, ankles[k][1] + 0.05, s * 0.1], [ankles[k][0] - 0.12, Math.max(0.02, ankles[k][1] - 0.02), s * 0.1]]) });
}
// 膝蓋在腳尖前面約一條小腿：腳尖撐著換成膝蓋著地時，手不動
const kneesAhead = pose => { for (const k of Object.keys(pose)) pose[k] = [pose[k][0] + 0.42, pose[k][1], pose[k][2]]; return pose; };

// ---------- 一下、一段 ----------
// 往下 down 秒、停 stay 秒、回來 up 秒 → [幾秒, u => 彎幾成]
const pace = (down, stay, up) => { const all = down + stay + up; return [all, u => { const t = u * all; return t < down ? ease(t / down) : t < down + stay ? 1 : 1 - ease((t - down - stay) / up); }]; };
// 站（撐）在哪裡：back 是人的原點（兩腳中間、腳尖、膝蓋）往後移幾公尺，身體中間才會在畫面中間
const at = (pose, yaw, back = 0) => ({ pose, x: -Math.cos(rad(yaw)) * back, z: D + Math.sin(rad(yaw)) * back, yaw });
const lying = (pose, yaw) => ({ pose, ...lyingAt(D, yaw) });
// n 下一樣的：pose(彎幾成)、時間、往後移多少
const same = (workout, name, n, pose, [sec, bend], back = 0) => ({ workout, name, reps: n, script: yaw => [[1.5, () => at(pose(0), yaw, back)], ...Array.from({ length: n }, () => [sec, u => at(pose(bend(u)), yaw, back)]), [0.8, () => at(pose(0), yaw, back)]] });
const down = (knee, lean, more = {}) => h => squat({ knee: lerp(176, knee, h), lean: lerp(2, lean, h), ...more });
const SHINS = [4, 10, 20, 30, 45, 60, 90];

// 練習卡的代號 → 照著做的幾種樣子：reps（幾下）或 sec（撐幾秒）；views 沒寫是側面（0°、180°）
export const DRILL_MOVES = {
    chair: [
        same('squat', '坐到 45 公分的椅子', 4, down(75, 40, { hands: '往前' }), pace(1.4, 0.4, 1.2)),
        same('squat', '高一點的椅子，手扶大腿', 4, h => hold(down(90, 40)(h), ON_THIGH), pace(1.3, 0.4, 1.1))
    ],
    frame: [
        same('squat', '扶門框，停 3 秒', 3, h => hold(down(65, 12)(h), FRAME_HANDS), pace(1.3, 3, 1.2)),
        same('squat', '扶門框，先蹲一半', 4, h => hold(down(112, 10)(h), FRAME_HANDS), pace(1.1, 0.3, 1))
    ],
    calf: [same('squat', '腳跟墊兩本書', 4, down(60, 22, { heel: 0.05 }), pace(1.3, 0.2, 1.1))],
    wide: [
        { ...same('squat', '站寬一點', 4, h => wide({ drop: 0.4 * h, lean: lerp(3, 25, h) }), pace(1.3, 0.2, 1.1)), views: [0, 180, 90] },
        { ...same('squat', '站寬一點，膝蓋往內', 4, h => wide({ drop: 0.38 * h, lean: lerp(3, 25, h), cave: 0.24 * h }), pace(1.3, 0.2, 1.1)), views: [90], wrong: ['cave'] }
    ],
    slow: [same('squat', '數到 5 才坐下', 3, down(75, 38, { hands: '往前' }), pace(5, 0.3, 1.2))],
    plank: [{ workout: 'plank', name: '棒式', sec: 8, script: yaw => [[8, () => lying(plank(), yaw)]] }],
    desk: [0.72, 0.45].map(desk => same('pushup', `手撐 ${desk} 公尺`, 4, bend => pushup({ desk, bend }), pace(1.1, 0.1, 1), 0.55)),
    lower: [{ workout: 'pushup', name: '慢慢下去，膝蓋著地推起來', reps: 3, script: yaw => {
        const full = bend => pushup({ bend }), knee = bend => kneesAhead(kneePushup({ bend, shin: 10 })), p = f => u => lying(f(u), yaw);
        return [[1.5, p(() => full(0))], ...Array.from({ length: 3 }, () => [[5, p(u => full(ease(u)))], [0.5, p(u => between(full(1), knee(1), u))], [1.3, p(u => knee(1 - ease(u)))], [0.8, p(u => between(knee(0), full(0), u))]]).flat(), [0.8, p(() => full(0))]];
    } }],
    kneePushup: [
        ...SHINS.map(shin => same('pushup', `跪著，小腿離地 ${shin}°`, 3, bend => kneePushup({ bend, shin }), pace(1.1, 0.1, 1), 0.35)),
        { workout: 'pushup', name: '標準的 2 下，做不動再跪著 2 下', reps: 4, script: yaw => {
            const [sec, bend] = pace(1.1, 0.1, 1), p = f => u => lying(f(u), yaw), knee = b => kneesAhead(kneePushup({ bend: b, shin: 20 })), twice = f => Array.from({ length: 2 }, () => [sec, p(u => f(bend(u)))]);
            return [[1.5, p(() => pushup())], ...twice(b => pushup({ bend: b })), [1.2, p(u => between(pushup(), knee(0), ease(u)))], ...twice(knee), [0.8, p(() => knee(0))]];
        } }
    ],
    kneePlank: [
        ...SHINS.map(shin => ({ workout: 'plank', name: `跪著撐，小腿離地 ${shin}°`, sec: 8, script: yaw => [[8, () => lying(kneelPlank({ shin }), yaw)]] })),
        { workout: 'plank', name: '撐不住，膝蓋著地繼續撐', sec: 11, script: yaw => [[5, () => lying(plank(), yaw)], [1, u => lying(between(plank(), kneelPlank({ shin: 20 }), ease(u)), yaw)], [5, () => lying(kneelPlank({ shin: 20 }), yaw)]] }
    ],
    chairLunge: [
        same('lunge', '扶椅背原地蹲', 4, u => hold(lunge({ u }), CHAIR_BACK), pace(1.3, 0.2, 1.1)),
        same('lunge', '扶椅背，先蹲一半', 4, u => hold(lunge({ u, drop: 0.19 }), CHAIR_BACK), pace(1.1, 0.2, 1))
    ],
    // 前腳不動，後腳往後跨 0.75 公尺、往下、再收回來（lunge 的兩腳對著中間，整個人往後移半步）
    backLunge: [{ workout: 'lunge', name: '往後跨', reps: 4, script: yaw => [[1.5, () => at(lunge({ step: 0 }), yaw)], ...Array.from({ length: 4 }, (_, i) => [3, u => {
        const step = u < 0.38 ? ease(u / 0.38) : u < 0.68 ? 1 : 1 - ease((u - 0.68) / 0.32), low = u < 0.2 || u > 0.86 ? 0 : u < 0.52 ? ease((u - 0.2) / 0.32) : 1 - ease((u - 0.52) / 0.34);
        return at(lunge({ u: low, step, front: i % 2 ? 'LEFT' : 'RIGHT', drop: 0.31 }), yaw, 0.75 * step / 2);
    }]), [0.8, () => at(lunge({ step: 0 }), yaw)]] }]
};
