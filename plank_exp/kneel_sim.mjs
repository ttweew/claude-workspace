// 模擬的人做跪姿棒式 15 秒：算到幾秒、有沒有寫跪姿、有沒有報錯
import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const W = process.argv[2], imp = p => import(pathToFileURL(join(W, p)).href), S = await imp('tests/person.mjs'), r = Math.PI / 180;
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js');
// 跪姿：膝蓋著地，肩、髖、膝一直線；小腿平貼地面或翹起來
export function kneel({ shin = 0, sag = 0 } = {}) { const o = S.plank(), sh = o.LEFT_SHOULDER, L = 0.5 + 0.42, kx = sh[0] - Math.sqrt(L * L - (sh[1] - 0.06) ** 2); for (const [k, s] of [['LEFT', 1], ['RIGHT', -1]]) { const u = 0.42 / L; o[k + '_KNEE'] = [kx, 0.06, s * 0.1]; o[k + '_HIP'] = [kx + (sh[0] - kx) * u, 0.06 + (sh[1] - 0.06) * u - sag, o[k + '_HIP'][2]]; const a = shin * r; o[k + '_ANKLE'] = [kx - Math.cos(a) * 0.42, 0.06 + Math.sin(a) * 0.42, s * 0.1]; o[k + '_HEEL'] = [o[k + '_ANKLE'][0] - 0.03, o[k + '_ANKLE'][1] + 0.05, s * 0.1]; o[k + '_FOOT_INDEX'] = [o[k + '_ANKLE'][0] - 0.12, o[k + '_ANKLE'][1] - 0.02, s * 0.1]; } return o; }
let seed = 5; for (const yaw of [0, 30, 45, 90]) for (const [cn, cam] of Object.entries(S.PHONES)) { const row = []; for (const o of [{ shin: 0 }, { shin: 60 }, { shin: 0, sag: 0.12 }, { shin: 0, sag: -0.2 }]) {
    const pl = { x: -Math.cos(yaw * r) * 0.65, z: 2.5 + Math.sin(yaw * r) * 0.65, yaw }, rec = parseRecording(JSON.stringify(S.film([[15, () => ({ pose: kneel(o), ...pl })]], cam, { seed: seed++, workout: 'plank' }))), pipe = new PosePipeline(), t = new WorkoutTracker('plank');
    for (const f of rec.frames) t.update(pipe.process(f.raw, f.t, S.FRAME.w, S.FRAME.h), f.t); t.interrupt(); row.push(t.items.map(h => h.seconds.toFixed(1) + (h.kneel ? '跪' : '') + (h.front ? '面對' : '') + (h.errors.length ? '報' + h.errors : '')).join('+') || '沒有'); }
    console.log('方向', yaw, cn, '小腿平', row[0], '小腿翹', row[1], '塌腰', row[2], '屁股翹', row[3]); }
