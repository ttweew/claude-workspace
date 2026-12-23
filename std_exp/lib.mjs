// 共用：用網站平滑過的點，算每一下大腿最低時和水平線差幾度（正的＝屁股比膝蓋低）；三份有標深度的資料一起讀
import { readFileSync, readdirSync } from 'node:fs';
export const W = process.argv[2], S = process.argv[3];
export const { analyzeRecording, parseRecording } = await import(W + '/js/data/replay-core.js');
const { P, poseSide } = await import(W + '/js/skeleton/landmarks.js');
export const alex = await import(W + '/tools/alexgym.mjs'), zen = await import(W + '/tools/zenodo-squat.mjs'), ec = await import(W + '/tools/ec3d-convert.mjs'), men = await import(W + '/tools/mendeley.mjs');
const { readXlsx } = await import(W + '/tools/xlsx.mjs');
const D = 180 / Math.PI;
// 這一格平滑過的 33 點（和 pose.landmarks 一樣的樣子）
export const pose = (r, i) => (r.present[i] ? Array.from({ length: 33 }, (_, j) => ({ x: r.smooth[(i * 33 + j) * 2], y: r.smooth[(i * 33 + j) * 2 + 1], visibility: r.smoothVis[i * 33 + j] })) : null);
export function thigh(r, it, w, h) {
    let side = 'LEFT', best = -Infinity, at = null;
    for (let i = 0; i < r.n; i++) {
        const lm = pose(r, i);
        if (!lm) continue;
        side = poseSide({ landmarks: lm }, side) || side;
        if (r.t[i] < it.start - 1e-6 || r.t[i] > it.end + 1e-6) continue;
        const hip = lm[P[side + '_HIP']], knee = lm[P[side + '_KNEE']];
        if (!hip.visibility || !knee.visibility) continue;
        const v = Math.atan2((hip.y - knee.y) * h, Math.abs(hip.x - knee.x) * w) * D;
        if (v > best) { best = v; at = r.t[i]; }
    }
    return at === null ? null : { v: best, t: at };
}
export async function labelled() {
    const all = [];
    const one = async (rec, w, h, info) => {
        const r = await analyzeRecording(rec, w, h, { workout: 'squat' });
        if (r.reps.length !== 1 || r.reps[0].front) return;
        const it = r.reps[0], th = thigh(r, it, w, h);
        if (th) all.push({ ...info, min: it.min, thigh: th.v, view: zen.mainView(r) });
    };
    const ex = alex.EXERCISES[0], dir = S + '/datasets/alexgym/', rows = readXlsx(readFileSync(dir + ex.labels)), ps = alex.parsePose(readFileSync(dir + ex.own, 'utf8'));
    const data = rows.slice(1).filter(r => r.some(c => c !== '')), col = alex.columnOf(rows[0], ex.depth.column), vid = alex.columnOf(rows[0], 'Num Video Lateral');
    for (let k = 0; k < data.length; k++) { const d = data[k][col]; if (!ps.samples[k] || (d !== '1' && d !== '0')) continue; const rec = alex.toRecording(ps.samples[k], { workout: 'squat', seconds: 2 }); if (rec) await one(rec, 1080, 1920, { set: 'ALEX', who: data[k][vid], deep: d === '1' }); }
    const base = S + '/datasets/zenodo_squat_18859797/data/', z = zen.frameSize();
    for (const [folder, deep] of [['00_Standard', true], ['01_Err_Shallow', false]]) for (const f of readdirSync(base + folder).sort()) { const p = zen.parseCsv(readFileSync(base + folder + '/' + f, 'utf8')); if (!p.why) await one(zen.toRecording(p.frames), z.width, z.height, { set: 'Zenodo', who: f.slice(0, 3), deep }); }
    for (const s of JSON.parse(readFileSync(S + '/ec3d-data2/ec3d.json', 'utf8')).sequences) { if (s.exercise !== 'SQUAT' || ![1, 4].includes(s.label) || ec.checkSequence(s)) continue; await one(ec.toRecording(s, { mirror: false }), ec.VIEW.width, ec.VIEW.height, { set: 'EC3D', who: s.subject, deep: s.label === 1 }); }
    return all;
}
export const auc = (a, b) => { let c = 0; for (const x of a) for (const y of b) c += x > y ? 1 : x === y ? .5 : 0; return c / (a.length * b.length); };
export const q = (a, p) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))] : NaN; };
