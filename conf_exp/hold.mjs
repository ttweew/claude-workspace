// 扶著東西蹲（12/27）：椅背、門框、桌邊、大腿；新規則「手大多撐著就不算」會不會把他們也擋掉
// 用法：node hold.mjs <工作資料夾>（人用 wt_next 的 person.mjs，網站的程式用參數那一份）
import { pathToFileURL } from 'node:url';
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad', wt = process.argv[2];
const at = p => import(pathToFileURL(`${wt}/${p}`));
const { film, hump, lunge, squat, FRAME, PHONES } = await import(pathToFileURL(`${S}/wt_next/tests/person.mjs`));
const { PosePipeline } = await at('js/skeleton/pipeline.js'), { WorkoutTracker } = await at('js/analysis/tracker.js'), { parseRecording } = await at('js/data/replay-core.js');
let seed = 900;
function count(workout, script, phone) {
    const rec = parseRecording(JSON.stringify(film(script, phone, { seed: seed++, workout }))), pipe = new PosePipeline(), tr = new WorkoutTracker(workout);
    let floor = 0, n = 0;
    for (const f of rec.frames) { const p = pipe.process(f.raw, f.t, FRAME.w, FRAME.h); tr.update(p, f.t); }
    return tr.items.length;
}
// 手放到固定的地方：where(side) → [往前, 往上, 往左]；手肘在肩膀和手腕中間，往下往外彎一點
function hold(pose, where) {
    for (const [k, s] of [['LEFT', 1], ['RIGHT', -1]]) {
        const w = where(s, pose, k); if (!w) continue;
        const sh = pose[k + '_SHOULDER'], d = Math.hypot(...w.map((x, i) => x - sh[i])), slack = Math.max(0, 0.56 - d);
        pose[k + '_WRIST'] = w;
        pose[k + '_ELBOW'] = [(sh[0] + w[0]) / 2 - slack * 0.3, (sh[1] + w[1]) / 2 - slack * 0.5, (sh[2] + w[2]) / 2 + s * slack * 0.4];
        for (const [name, l] of [['_PINKY', 0.03], ['_INDEX', -0.01], ['_THUMB', -0.03]]) pose[k + name] = [w[0] + 0.06, w[1], w[2] + s * l];
    }
    return pose;
}
const both = (x, y, l) => s => [x, y, s * l], one = (x, y, l) => s => (s > 0 ? [x, y, l] : null);
const thigh = (s, pose, k) => { const a = pose[k + '_HIP'], b = pose[k + '_KNEE']; return a.map((x, i) => x + (b[i] - x) * 0.75 + (i === 1 ? 0.07 : 0)); };
const SQ = { 椅背: both(0.5, 0.9, 0.2), 門框: both(0.5, 1.05, 0.15), 桌邊: both(0.5, 0.75, 0.25), 矮桌: both(0.5, 0.45, 0.25), 椅墊旁: both(-0.2, 0.47, 0.28), 大腿: thigh };
const LU = { 椅背在旁: one(0.1, 0.9, 0.35), 椅背在前: both(0.55, 0.9, 0.2), 桌邊: one(0.1, 0.72, 0.35), 大腿: thigh, 前腳膝蓋: (s, p) => { const k = p.LEFT_KNEE; return [k[0], k[1] + 0.08, s * 0.05 + k[2]]; } };
const out = {};
for (const [workout, places] of [['squat', SQ], ['lunge', LU]]) for (const [place, where] of Object.entries(places)) {
    let ok = 0, n = 0, reps = 0; const bad = [];
    for (const [name, phone] of Object.entries(PHONES)) for (const yaw of [0, 45, 90, 135, 180, 270]) {
        const p = pose => ({ pose: hold(pose, where), x: 0, z: 2.6, yaw });
        const one = workout === 'squat' ? u => p(squat({ knee: 176 - 91 * hump(u), lean: 25 * hump(u) })) : u => p(lunge({ u: hump(u) }));
        const top = workout === 'squat' ? () => p(squat({ knee: 176 })) : () => p(lunge({ u: 0 }));
        const c = count(workout, [[1.5, top], ...Array.from({ length: 5 }, () => [2.6, one]), [0.6, top]], phone);
        n++; reps += c; if (c === 5) ok++; else bad.push(`${name}${yaw}°:${c}`);
    }
    console.log(`${workout} 扶${place}\t剛好 5 下 ${ok}/${n}\t共 ${reps}\t${bad.join(' ')}`);
}
