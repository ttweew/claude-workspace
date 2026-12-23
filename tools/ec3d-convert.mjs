// EC3D（公開資料集，12/5）：4 位真人的 3D 骨架 → 網站的錄製檔（側面拍的 MediaPipe 33 點），網站的算法才能算第一次真人準確率
// 資料：Zhao et al., "3D Pose Based Feedback for Physical Exercises", ACCV 2022（深蹲、弓箭步、棒式，每一下都標了做對或哪一種錯）
// 資料沒有授權條款：只在自己的電腦用，不放進 repo（.gitignore 的 datasets/）；怎麼下載、轉檔、結果見 docs/ec3d.md
// tools/ec3d-export.py 先把作者的 pickle 安全地轉成 JSON，這裡讀那個 JSON；tools/ec3d.mjs 算準確率
//
// 作者把每一格都轉成「髖部中心在原點、脊椎朝正上方」（12/5 量過：脊椎沒有前後的分量、高度固定 0.195）：
// 真的前傾、地板在哪裡都看不出來，直接拍成側面，深蹲蹲下去時腳會往上飄（網站以為腳跟離地，41 下全部報錯）、
// 棒式會像站著。這裡用踩在地上的點把地板找回來：轉平、放回高度 0、腳釘在原地

// OpenPose BODY_25 的 25 個點（左右是人自己的左右）
export const BODY25 = {
    nose: 0, neck: 1, rSh: 2, rEl: 3, rWr: 4, lSh: 5, lEl: 6, lWr: 7, mHip: 8, rHip: 9, rKn: 10, rAn: 11, lHip: 12, lKn: 13, lAn: 14,
    rEye: 15, lEye: 16, rEar: 17, lEar: 18, lBig: 19, lSmall: 20, lHeel: 21, rBig: 22, rSmall: 23, rHeel: 24
};
const B = BODY25;
// MediaPipe 的 33 點（js/skeleton/landmarks.js 的順序）各用 BODY_25 的哪一點；沒有的（眼睛內外角、嘴角、手指）用最近的點
// 腳尖（31、32）用大拇趾：MediaPipe 的 FOOT_INDEX 也在腳趾前端
export const TO_MP = [B.nose, B.lEye, B.lEye, B.lEye, B.rEye, B.rEye, B.rEye, B.lEar, B.rEar, B.nose, B.nose,
    B.lSh, B.rSh, B.lEl, B.rEl, B.lWr, B.rWr, B.lWr, B.rWr, B.lWr, B.rWr, B.lWr, B.rWr,
    B.lHip, B.rHip, B.lKn, B.rKn, B.lAn, B.rAn, B.lHeel, B.rHeel, B.lBig, B.rBig];

// 資料檔裡的動作名稱 → 網站的動作
export const EXERCISES = ['SQUAT', 'Lunges', 'Plank'];
export const WORKOUT_OF = new Map([['SQUAT', 'squat'], ['Lunges', 'lunge'], ['Plank', 'plank']]);

// 每個動作的標籤（資料檔裡只有數字）：論文寫的錯誤種類，數字對哪一種是 12/5 照量到的樣子對的（docs/ec3d.md「標籤」）
//   truth：網站的說法（'good'，或 js/analysis/form.js 的錯誤代號）；depth：「不夠低」，看網站每一下的深度（到位、再低一點、太淺）
//   兩個都沒有：網站沒有這條規則，只看會不會誤報（why 寫為什麼對不上）
export const LABELS = new Map([
    ['SQUAT', new Map([
        [1, { name: '正確', truth: 'good' }],
        [2, { name: '兩腳太寬（feet too wide）', why: '要正面拍才看得出來，網站只有側面的規則' }],
        [3, { name: '膝蓋內夾（knees inward）', why: '要正對手機才看得到，這裡是側面；正面的在 tools/knees.mjs' }],
        [4, { name: '蹲不夠低（not low enough）', depth: true }],
        [5, { name: '往前彎（front bent）', why: '量起來上身反而比正確的直、膝蓋比較前面，對不上網站的「上身前傾」' }],
        [10, { name: '論文沒有寫', why: '只有一位受測者有，論文沒有這個標籤' }]
    ])],
    ['Lunges', new Map([
        [1, { name: '正確', truth: 'good' }],
        [4, { name: '不夠低（not low enough）', depth: true }],
        [6, { name: '前膝超過腳尖（knee passes toe）', truth: 'knee' }]
    ])],
    ['Plank', new Map([
        [1, { name: '正確', truth: 'good' }],
        [7, { name: '腰往下凹（arched back）', truth: 'sag' }],
        [8, { name: '拱背、屁股太高（hunch back）', truth: 'pike' }]
    ])]
]);

// 一段（一下）的資料：外面來的檔案可能被改過，全部比對清單、檢查形狀；不對回傳原因（字串），對的回傳 null
export function checkSequence(seq) {
    if (!seq || typeof seq !== 'object') return '不是一段資料';
    if (!EXERCISES.includes(seq.exercise)) return '不認得的動作';
    if (!Number.isInteger(seq.label) || !LABELS.get(seq.exercise).has(seq.label)) return '不認得的標籤';
    if (typeof seq.subject !== 'string' || !/^[A-Za-z0-9_-]{1,32}$/.test(seq.subject)) return '受測者的名字不對';
    const f = seq.frames;
    if (!Array.isArray(f) || f.length < 10 || f.length > 3000) return '格數不對（10～3000 格）';
    const ok = f.every(fr => Array.isArray(fr) && fr.length === 25
        && fr.every(p => Array.isArray(p) && p.length === 3 && p.every(v => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 10)));
    return ok ? null : '每一格要有 25 個點、每個點 3 個數字';
}

const mid = (f, a, b) => f[a].map((v, k) => (v + f[b][k]) / 2);
const sub = (a, b) => a.map((v, k) => v - b[k]);
const norm = a => Math.hypot(...a);
const median = list => [...list].sort((a, b) => a - b)[list.length >> 1];
function angle3(a, b, c) {
    const u = sub(a, b), v = sub(c, b);
    const d = norm(u) * norm(v);
    return d ? Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / d))) * 180 / Math.PI : null;
}
// a → b 在「前後、上下」平面上的角度（弧度；往前上是正的）
const pitch = (a, b) => Math.atan2(b[2] - a[2], b[1] - a[1]);

// 弓箭步跨出去的是哪一腳（'L'、'R'）：兩腳前後分開的格子裡，哪一腳的腳踝在前面的次數多
export function frontFoot(frames) {
    let left = 0, right = 0;
    for (const f of frames) {
        const dy = f[B.lAn][1] - f[B.rAn][1];
        if (dy > 0.1) left++;
        else if (dy < -0.1) right++;
    }
    return left >= right ? 'L' : 'R';
}

// 每一格的地板往前上斜幾度（弧度）：轉回去就是真的樣子
// 長度的單位是作者的（12/5 量：站直時頭到腳約 0.56）
export function floorPitch(frames, exercise) {
    if (exercise === 'Plank') {
        // 棒式（直手臂，手掌撐地）：腳尖和手都在地上，腳尖 → 手腕的連線就是地板
        return frames.map(f => pitch(mid(f, B.lBig, B.rBig), mid(f, B.lWr, B.rWr)));
    }
    if (exercise === 'Lunges') {
        // 弓箭步（往前跨一步再退回來）：跨出去之後兩腳腳尖都在地上，後腳尖 → 前腳尖就是地板
        //   12/5 先試前腳的腳跟 → 腳尖：太短（約 0.08），一格一格差到 ±20°，把上身轉歪，前膝超過腳尖 41 下一下都沒抓到
        // 兩腳還沒分開（站著、跨步中）時看不出來，當作地板是平的（脊椎朝正上方 ≈ 站直）；前後分開 0.1～0.2 之間慢慢換過去
        const front = frontFoot(frames);
        return frames.map(f => {
            const [ft, bt] = front === 'L' ? [f[B.lBig], f[B.rBig]] : [f[B.rBig], f[B.lBig]];
            const w = Math.max(0, Math.min(1, (ft[1] - bt[1] - 0.1) / 0.1));
            return w * pitch(bt, ft);
        });
    }
    // 深蹲：兩腳腳跟 → 腳尖的平均，減掉站得最直時的（OpenPose 的腳跟點比腳尖點高一點，站直時本來就差幾度）
    //   站得最直：兩膝比較彎的那一腳和整段最直的差 5° 以內的格子。12/5 先用「膝蓋 > 160°」：剛開始蹲、已經前傾幾度的格子也算進去，
    //   測試的火柴人整段前傾少算約 1.5°
    // 捷徑：假設腳掌一直平貼地面。腳跟真的離地時會被轉回平的（看不出腳跟離地）；EC3D 的深蹲沒有腳跟離地的標籤，
    //   所以「腳跟離地」在 EC3D 只看得出會不會誤報、量不出抓不抓得到。之後有腳跟離地的公開資料再改
    const raw = frames.map(f => (pitch(f[B.lHeel], f[B.lBig]) + pitch(f[B.rHeel], f[B.rBig])) / 2);
    const knee = frames.map(f => Math.min(angle3(f[B.lHip], f[B.lKn], f[B.lAn]) ?? 0, angle3(f[B.rHip], f[B.rKn], f[B.rAn]) ?? 0));
    const top = Math.max(...knee);
    const base = median(raw.filter((_, i) => knee[i] >= top - 5));
    return raw.map(v => v - base);
}

// 前後各 half 格平均（30 格／秒，±3 格約 0.2 秒）：一格一格算的角度會抖
export function smooth(list, half = 3) {
    return list.map((_, i) => {
        let s = 0, n = 0;
        for (let k = Math.max(0, i - half); k <= Math.min(list.length - 1, i + half); k++) { s += list[k]; n++; }
        return s / n;
    });
}

// 還原：每一格繞左右的軸轉，地板轉平；最低的著地點放在高度 0；腳釘在原地
//   （作者每一格都把髖部放在原點：蹲下去時腳會往上、往前後跑）
//   釘哪裡：深蹲、棒式是兩腳腳尖中間；弓箭步是不動的那隻後腳的腳尖（前腳會跨出去）
// 回傳每一格 25 個點 [左右, 前後, 高度]
export function restore(frames, exercise) {
    const th = smooth(floorPitch(frames, exercise));
    const front = exercise === 'Lunges' ? frontFoot(frames) : null;
    const contact = exercise === 'Plank' ? [B.lBig, B.rBig, B.lWr, B.rWr] : [B.lHeel, B.rHeel, B.lBig, B.rBig];
    return frames.map((f, i) => {
        const c = Math.cos(th[i]), s = Math.sin(th[i]);
        // 轉 −th：往前上斜的地板轉回水平
        const r = f.map(([x, y, z]) => [x, c * y + s * z, c * z - s * y]);
        const floor = Math.min(...contact.map(j => r[j][2]));
        const anchor = front === 'L' ? r[B.rBig][1] : front === 'R' ? r[B.lBig][1] : (r[B.lBig][1] + r[B.rBig][1]) / 2;
        return r.map(([x, y, z]) => [x, y - anchor, z - floor]);
    });
}

// 側面拍成 640×480 的畫面：人面向畫面右邊（mirror 時面向左邊）；站直時頭到腳約 0.56，拍成畫面高的 75%；地板在畫面 90% 高的地方
// 捷徑：每個點的可信度都是 0.99、深度（z）都是 0。真的 MediaPipe 側面拍時，遠的那一側常被擋住、可信度比較低、點會抖；
//   這裡的骨架是三角測量後濾波過的（作者用好幾台相機），比手機的 MediaPipe 穩。算出來的準確率是「骨架很準時，網站的規則準不準」
export const VIEW = { width: 640, height: 480, scale: 0.75 * 480 / 0.56, floor: 0.9 };
export function sideView(world, { mirror = false } = {}) {
    const { width: W, height: H, scale: s, floor } = VIEW;
    // 整段的頭、髖部、腳尖前後位置的中位數：最前到最後的中間放在畫面正中間
    const at = j => median(world.map(f => f[j][1]));
    const xs = [at(B.nose), (at(B.lHip) + at(B.rHip)) / 2, (at(B.lBig) + at(B.rBig)) / 2];
    const center = (Math.min(...xs) + Math.max(...xs)) / 2;
    const dir = mirror ? -1 : 1;
    return world.map(f => TO_MP.map(j => ({ x: 0.5 + dir * s * (f[j][1] - center) / W, y: floor - s * f[j][2] / H, z: 0, visibility: 0.99 })));
}

// 一段（一下）→ 錄製檔（js/data/replay-core.js 的 analyzeRecording 讀的格式）
// 前後各補 pad 秒的第一格、最後一格（站直或趴好不動）：
//   腳跟離地要用「蹲下去前站直的 1 秒」當基準（js/analysis/form.js 的 HEEL_BASE）；棒式要趴滿 3 秒才算一次
//   （js/analysis/reps.js 的 HOLD_DEFAULTS.minHoldMs；EC3D 的棒式一段只有 1.8～3 秒，12/5 只補 0.67 秒時 103 段有 51 段沒算到）
export const PAD_S = 1.5;
export function toRecording(seq, { fps = 30, pad = PAD_S, mirror = false } = {}) {
    const raws = sideView(restore(seq.frames, seq.exercise), { mirror });
    const n = Math.round(pad * fps);
    const all = [...Array(n).fill(raws[0]), ...raws, ...Array(n).fill(raws[raws.length - 1])];
    return {
        meta: { workout: WORKOUT_OF.get(seq.exercise), videoWidth: VIEW.width, videoHeight: VIEW.height },
        frames: all.map((raw, i) => ({ t: Math.round(i * 1000 / fps), raw, world: null }))
    };
}
