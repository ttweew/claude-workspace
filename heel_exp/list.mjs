// Mendeley 深蹲（MediaPipe）：每一下的腳跟量法（站直時的位置、當下的位置、高多少），存成 json。node list.mjs <專案> <錄製檔資料夾> <輸出>
import { readFile, readdir, writeFile } from 'node:fs/promises'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [, , W, DIR, OUT] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js'), { P } = await imp('js/skeleton/landmarks.js');
const med = l => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)];
const out = [];
for (const name of (await readdir(DIR)).filter(n => /_squat_.*_A\.json$/.test(n)).sort()) {
    const rec = parseRecording(await readFile(join(DIR, name), 'utf8')), w = rec.meta.videoWidth, h = rec.meta.videoHeight, pipe = new PosePipeline(), tr = new WorkoutTracker('squat');
    const stand = { LEFT: [], RIGHT: [] }; let cur = null; const frames = [];
    for (const f of rec.frames) {
        const p = pipe.process(f.raw, f.t, w, h), r = tr.update(p, f.t), m = r.form ? r.form.m : null;
        if (p) for (const s of ['LEFT', 'RIGHT']) {
            const k = p.angles[s + '_KNEE'], q = p.landmarks[P[s + '_HEEL']], a = p.landmarks[P[s + '_ANKLE']], kn = p.landmarks[P[s + '_KNEE']], toe = p.landmarks[P[s + '_FOOT_INDEX']];
            if (k > 150 && q.visibility >= 0.5) { stand[s].push({ t: f.t, x: q.x * w, y: q.y * h, tx: toe.x * w, ty: toe.y * h, shank: Math.hypot((kn.x - a.x) * w, (kn.y - a.y) * h) }); while (f.t - stand[s][0].t > 1000) stand[s].shift(); }
        }
        const heel = m ? m.heel : null;
        if (heel !== null && heel !== undefined && p) {
            const s = m.side, q = p.landmarks[P[s + '_HEEL']], b = stand[s];
            if (b.length) frames.push({ t: f.t, side: s, up: +heel.toFixed(3), x: +(q.x * w).toFixed(1), y: +(q.y * h).toFixed(1), knee: Math.round(p.angles[s + '_KNEE']), bx: med(b.map(z => z.x)), by: med(b.map(z => z.y)), tx: med(b.map(z => z.tx)), ty: med(b.map(z => z.ty)), shank: med(b.map(z => z.shank)), bt: b.at(-1).t });
        }
        if (r.count && r.count.rep) { const e = r.count.rep; out.push({ clip: name.replace('_A.json', ''), w, h, n: e.n, front: !!e.front, start: e.start, end: e.end, min: e.min ?? null, errors: e.errors || [], frames: frames.splice(0) }); }
    }
}
await writeFile(OUT, JSON.stringify(out)); const heelReps = out.filter(r => r.errors.some(e => (e.id || e) === 'heel' || /腳跟/.test(e.short || e)));
console.log('下數', out.length, '有量到腳跟', out.filter(r => r.frames.length).length, '報腳跟離地', heelReps.length);
for (const r of heelReps) console.log(r.clip, r.n, 'min', r.min, 'up', Math.max(...r.frames.map(f => f.up)), 'n', r.frames.length, JSON.stringify(r.errors).slice(0, 80));
