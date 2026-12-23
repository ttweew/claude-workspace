// 站直時上身幾度（往前是正的）、小腿幾度；蹲下去最前傾的那一格；相對站直前傾多少。node stand.mjs <專案> <good|bad> <A|B> <view>
import { readFile, readdir } from 'node:fs/promises'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [, , W, Q = 'good', M = 'A', VIEW = 'side'] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js'), { P } = await imp('js/skeleton/landmarks.js');
const DIR = join(W, '../datasets/mendeley/rec'), files = (await readdir(DIR)).filter(f => new RegExp(`^subject_\\d+_squat_${Q}_${VIEW}_${M}\\.json$`).test(f)).sort(), deg = 180 / Math.PI;
const med = a => { const v = a.filter(Number.isFinite).sort((x, y) => x - y); return v.length ? v[v.length >> 1] : NaN; }, f0 = x => (Number.isFinite(x) ? x.toFixed(0) : '-').padStart(4);
console.log('誰   下數 報前傾 | 站直：格數 上身 小腿 | 前傾中位 → 扣掉站直 | 每一下的前傾（扣掉站直）');
for (const f of files) {
    if (/subject_(005|023)_/.test(f)) continue;
    const rec = parseRecording(await readFile(join(DIR, f), 'utf8')), w = rec.meta.videoWidth, h = rec.meta.videoHeight, pipe = new PosePipeline(), tr = new WorkoutTracker('squat'), up = [], leg = [];
    let face = 0; for (const fr of rec.frames) { const p = pipe.process(fr.raw, fr.t, w, h), r = tr.update(p, fr.t); if (!p) continue; const s = r.form && r.form.m && r.form.m.side; if (!s) continue;
        const q = id => ({ x: p.landmarks[P[s + '_' + id]].x * w, y: p.landmarks[P[s + '_' + id]].y * h }), A = q('ANKLE'), K = q('KNEE'), Hp = q('HIP'), Sh = q('SHOULDER'), d = Math.sign(q('FOOT_INDEX').x - q('HEEL').x);
        if (p.angles[s + '_KNEE'] > 165) { up.push(Math.atan2((Sh.x - Hp.x) * d, Hp.y - Sh.y) * deg); leg.push(Math.atan2((Hp.x - A.x) * d, A.y - Hp.y) * deg); } }
    const L = tr.items.filter(i => !i.front), e = L.filter(i => i.errors.includes('lean')).length, base = med(up), lean = L.map(i => i.features && i.features.lean);
    console.log(f.slice(8, 11), String(L.length).padStart(4), String(e).padStart(5), '  |', String(up.length).padStart(5), f0(base), f0(med(leg)), ' |', f0(med(lean)), '→', f0(med(lean) - base), '|', lean.map(x => f0(x - base)).join(''));
}
