// 真人錄製檔 → 每 0.5 秒一段（最近 3 秒的特徵、網站現在猜什麼）；node windows.mjs <專案> <輸出 json> <第幾份> <共幾份>
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad', D = S + '/datasets';
const [, , W, OUT, PART, PARTS] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js');
const { ActivityMeter, guessActivity } = await imp('js/analysis/activity.js');
const ec = await imp('tools/ec3d-convert.mjs');
const jobs = [];
const EX = { pushups: 'pushup', squats: 'squat', lunges: 'lunge', push_up: 'pushup', squat: 'squat' };
for (const dir of ['mmfit/rec', 'mmfit/rec2']) for (const f of readdirSync(join(D, dir)).sort()) {
    const m = /^(w\d\d)_(pushups|squats|lunges)_(\d+)_([AB])\.json$/.exec(f); if (!m) continue;
    jobs.push({ src: 'mmfit', path: join(D, dir, f), who: m[1], label: EX[m[2]], side: m[4], pad: [2, 2], name: f });
}
const clips = new Map(JSON.parse(readFileSync(S + '/rest_run/clips.json', 'utf8')).map(c => [c.name, c]));
for (const f of readdirSync(D + '/mmfit_rest/rec').sort()) {
    const m = /^((w\d\d)_(pushups|squats)_(\w+)_\d+)_([AB])\.json$/.exec(f); if (!m) continue;
    const c = clips.get(m[1]); if (!c) continue;
    jobs.push({ src: 'rest', path: D + '/mmfit_rest/rec/' + f, who: m[2], label: 'rest', ex: EX[m[3]], kind: c.kind, side: m[5], span: [c.rest[0] - c.a, c.rest[1] - c.a], name: f });
}
for (const f of readdirSync(D + '/mendeley/rec').sort()) {
    const m = /^subject_(\d+)_(push_up|squat)_(good|bad)_(front|side|diagonal)_([AB])\.json$/.exec(f); if (!m) continue;
    jobs.push({ src: 'mendeley', path: D + '/mendeley/rec/' + f, who: 's' + m[1], label: EX[m[2]], side: m[5], cam: m[4], pad: [0, 0], name: f });
}
const seqs = JSON.parse(readFileSync(S + '/ec3d-data2/ec3d.json', 'utf8')); const list = Array.isArray(seqs) ? seqs : seqs.sequences;
list.forEach((seq, i) => { if (!ec.checkSequence(seq)) jobs.push({ src: 'ec3d', seq, who: String(seq.subject).slice(0, 12), label: ec.WORKOUT_OF.get(seq.exercise), side: 'A', pad: [1.5, 1.5], name: 'ec3d_' + i + '_' + seq.label }); });
const out = [];
for (const [i, j] of jobs.entries()) {
    if (i % PARTS !== Number(PART)) continue;
    let p; try { p = j.seq ? ec.toRecording(j.seq) : parseRecording(readFileSync(j.path, 'utf8')); } catch (e) { console.log('skip', j.name, e.message); continue; }
    const w = p.meta?.videoWidth || ec.VIEW.width, h = p.meta?.videoHeight || ec.VIEW.height, pipe = new PosePipeline(), meter = new ActivityMeter(null), rows = [], views = {};
    const end = p.frames.length ? p.frames[p.frames.length - 1].t / 1000 : 0, span = j.span || [j.pad[0], end - j.pad[1]];
    let seen = 0;
    for (const f of p.frames) {
        const r = pipe.process(f.raw, f.t, w, h), ft = meter.features(r, f.t);
        if (r) { seen++; if (r.view) views[r.view.view] = (views[r.view.view] || 0) + 1; }
        if (ft === undefined) continue;
        const g = ft ? guessActivity(ft) : null, t = f.t / 1000;
        rows.push({ t: +t.toFixed(2), in: t - 3 >= span[0] - 0.25 && t <= span[1] + 0.25, x: ft, g: g ? g.label : null, c: g ? +g.confidence.toFixed(3) : null });
    }
    const view = Object.entries(views).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    out.push({ src: j.src, who: j.who, label: j.label, ex: j.ex, kind: j.kind, side: j.side, cam: j.cam, name: j.name, span, end, view, seen: +(seen / Math.max(1, p.frames.length)).toFixed(3), rows });
}
writeFileSync(OUT, JSON.stringify(out)); console.log(PART, out.length, 'recordings', out.reduce((n, o) => n + o.rows.length, 0), 'windows');
