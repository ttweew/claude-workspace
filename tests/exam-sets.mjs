// 「提示有沒有用」「手機怎麼擺」「做到累」的假實測檔（12/24，js/data/exams.js）：模擬的人（person.mjs）照那一組的做法做，用網站的錄製程式存成 JSON
// 給測試用（report 的兩張新卡片）；不是真人，算出來的數字不能當成結果
import { film, FRAME, hump, lyingAt, PHONES, pushup, squat, WIDE } from './person.mjs';
import { PoseRecorder } from '../js/data/recorder.js';
import { conditionOf, testMeta } from '../js/data/test-mode.js';

// 手機橫放在地上，往後仰 16°：站 2 公尺看得到腳和肩膀（仰太多看不到腳、太少看不到肩膀，暫存區的 place_sim.mjs 試過 0～30°）
const FLOOR = { h: 0.1, pitch: 16 };

// subject、condition：同實測模式（try1、side200…）；coach：第 2 組有提示；wrong：前幾下故意上身前傾、shallow：後幾下蹲太淺；reps：做幾下；minute：第幾分鐘錄的
//   low：前幾下蹲得太淺，膝蓋只到 138°，網站不算一下；knee：其他的每一下膝蓋彎到幾度（預設 58°，大腿和地面平行；90° 大約還差 20 幾度）（12/27）
//   turn：轉過來站，面向畫面的另一邊（12/27）
//   fade：最後幾下累了（12/27）：每下 2.4 → 4 秒，停 0.3 → 2.2 秒才做下一下
export function examSet(subject, condition, { workout = 'squat', coach = false, wrong = 0, shallow = 0, low = 0, knee = 58, reps = null, minute = 0, fade = 0, turn = false } = {}) {
    const c = conditionOf(workout, condition, coach), total = reps ?? c.amount;
    const place = c.exam === 'place', frame = place ? WIDE : FRAME, yaw = ({ side: 0, diag: 45, front: 90 }[c.angle] ?? 0) + (turn ? 180 : 0);
    const d = place ? c.cm / 100 : 2.6, at = workout === 'pushup' ? lyingAt(d, yaw) : { x: 0, z: d, yaw };
    const still = sec => [sec, () => ({ pose: workout === 'pushup' ? pushup() : squat(), ...at })];
    const late = i => i >= total - fade, rep = i => [late(i) ? 4 : 2.4, u => {
        const v = hump(u);
        const pose = workout === 'pushup' ? pushup({ bend: v }) : squat({ knee: 174 - (i < low ? 36 : i >= total - shallow ? 78 : 174 - knee) * v, lean: i < wrong ? 72 * v : null });
        return { pose, ...at };
    }];
    const script = [still(2.5), ...Array.from({ length: total }, (_, i) => [rep(i), still(late(i) ? 2.2 : 0.3)]).flat(), still(1.5)];
    const shot = film(script, place ? FLOOR : PHONES.桌上, { frame, seed: 7 + minute });
    const recorder = new PoseRecorder();
    recorder.start({ videoWidth: frame.w, videoHeight: frame.h, workout, test: testMeta(subject, condition, workout, coach), synthetic: true });
    for (const f of shot.frames) recorder.add(f.t, f.landmarks.map(([x, y, z, visibility]) => ({ x, y, z, visibility })), null);
    recorder.stop();
    recorder.meta.startedAt = new Date(Date.UTC(2026, 11, 24, 1, minute)).toISOString();
    return { name: 'synthetic_' + subject + '_' + workout + '_' + condition + '_' + minute + '.json', text: recorder.toJSON() };
}
