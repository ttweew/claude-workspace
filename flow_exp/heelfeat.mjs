// ALEX 深蹲：每一格量腳跟、腳踝、腳尖比站直時往上移多少（小腿長 = 1），還有膝蓋角度；存成每一下的曲線，之後試各種規則
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readFile, writeFile } from 'node:fs/promises';
const W = process.argv[2], OUT = process.argv[3], DIR = process.argv[4], imp = p => import(pathToFileURL(join(W, p)).href);
const A = await imp('tools/alexgym.mjs'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js'), { readXlsx } = await imp('tools/xlsx.mjs'), { P } = await imp('js/skeleton/landmarks.js');
const ex = A.EXERCISES[0], rows = readXlsx(await readFile(join(DIR, ex.labels))), pose = A.parsePose(await readFile(join(DIR, ex.pose), 'utf8')), header = rows[0], data = rows.slice(1).filter(r => r.some(c => c !== '')), col = A.columnOf(header, ex.checks[0].column), vc = A.columnOf(header, 'Num Video Lateral'), out = [];
const med = v => [...v].sort((a, b) => a - b)[v.length >> 1];
for (let k = 0; k < data.length; k++) {
    const sample = pose.samples[k]; if (!sample) continue; const rec = A.toRecording(sample, { workout: 'squat', seconds: ex.seconds }); if (!rec) continue;
    const pipe = new PosePipeline(), tr = new WorkoutTracker('squat'), series = []; let done = [];
    for (const f of rec.frames) { const p = pipe.process(f.raw, f.t, 1080, 1920), o = tr.update(p, f.t); if (o.done) done.push(o.done); if (!p) continue; const s = o.form.m ? o.form.m.side : 'LEFT', y = n => p.landmarks[P[s + n]].y * 1920, x = n => p.landmarks[P[s + n]].x * 1080;
        series.push({ t: f.t, side: s, knee: p.angles[s + '_KNEE'], heel: [x('_HEEL'), y('_HEEL')], ankle: [x('_ANKLE'), y('_ANKLE')], toe: [x('_FOOT_INDEX'), y('_FOOT_INDEX')], kn: [x('_KNEE'), y('_KNEE')], hip: [x('_HIP'), y('_HIP')], up: o.form.m ? o.form.m.heel : null, view: p.view.view }); }
    const st = series.filter(q => q.t > 1000 && q.t < 2400); if (st.length < 10) continue; const base = { heel: med(st.map(q => q.heel[1])), ankle: med(st.map(q => q.ankle[1])), toe: med(st.map(q => q.toe[1])), shank: med(st.map(q => Math.hypot(q.kn[0] - q.ankle[0], q.kn[1] - q.ankle[1]))), foot: med(st.map(q => Math.hypot(q.toe[0] - q.heel[0], q.toe[1] - q.heel[1]))) };
    out.push({ k, video: data[k][vc], label: data[k][col], flagged: done.some(d => !d.front && d.errors.includes('heel')), judged: done.some(d => !d.front), base, s: series.filter(q => q.t >= 2400).map(q => ({ t: q.t, knee: Math.round(q.knee), h: +((base.heel - q.heel[1]) / base.shank).toFixed(3), a: +((base.ankle - q.ankle[1]) / base.shank).toFixed(3), f: +((base.toe - q.toe[1]) / base.shank).toFixed(3), hx: +((q.heel[0] - q.ankle[0]) / base.shank).toFixed(3), fx: +((q.toe[0] - q.ankle[0]) / base.shank).toFixed(3), up: q.up === null ? null : +q.up.toFixed(3), side: q.side, view: q.view })) });
}
await writeFile(OUT, JSON.stringify(out)); console.log(out.length);
