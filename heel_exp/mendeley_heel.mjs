// ③ Mendeley 做對的深蹲（側面、MediaPipe）：腳跟離地報出來的那幾格，腳跟的可信度、腳尖、腳踝怎麼動
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
const [dir, R, kind = 'good'] = process.argv.slice(2);
const { parseRecording } = await import(R + '/js/data/replay-core.js');
const { PosePipeline } = await import(R + '/js/skeleton/pipeline.js');
const { WorkoutTracker } = await import(R + '/js/analysis/tracker.js');
const { P } = await import(R + '/js/skeleton/landmarks.js');
const files = (await readdir(dir)).filter(f => new RegExp('^subject_\\d+_squat_' + kind + '_side_A\\.json$').test(f)).sort();
const alarm = [], quiet = [];
let reps = 0, flagged = 0;
for (const f of files) {
    const parsed = parseRecording(await readFile(join(dir, f), 'utf8'));
    const W = parsed.meta.videoWidth, H = parsed.meta.videoHeight;
    const pipe = new PosePipeline(), tr = new WorkoutTracker('squat');
    for (const fr of parsed.frames) {
        const p = pipe.process(fr.raw, fr.t, W, H);
        const r = tr.update(p, fr.t);
        if (!p || !r.form || !r.form.m) continue;
        const s = r.form.m.side, raw = fr.raw && fr.raw[P[s + '_HEEL']];
        const knee = p.angles[s + '_KNEE'];
        if (knee == null || knee > 120 || !raw) continue;
        const row = { f, t: fr.t, vis: raw.visibility, visToe: fr.raw[P[s + '_FOOT_INDEX']].visibility, visAnkle: fr.raw[P[s + '_ANKLE']].visibility, heel: r.form.m.heel, knee };
        (r.form.errors.some(e => e.id === 'heel') ? alarm : quiet).push(row);
    }
    reps += tr.items.length;
    flagged += tr.items.filter(i => i.errors.includes('heel')).length;
}
const q = (arr, k) => { const v = arr.map(r => r[k]).filter(Number.isFinite).sort((a, b) => a - b); return v.length ? [0.1, 0.25, 0.5, 0.75, 0.9].map(p => v[Math.floor(p * (v.length - 1))].toFixed(2)).join('/') : '-'; };
console.log(kind, 'files', files.length, 'reps', reps, 'heel-flagged reps', flagged);
console.log('alarm frames', alarm.length, 'heel vis p10/25/50/75/90', q(alarm, 'vis'), 'toe vis', q(alarm, 'visToe'), 'ankle vis', q(alarm, 'visAnkle'), 'knee', q(alarm, 'knee'), 'heel', q(alarm, 'heel'));
console.log('quiet frames', quiet.length, 'heel vis', q(quiet, 'vis'), 'toe vis', q(quiet, 'visToe'), 'ankle vis', q(quiet, 'visAnkle'), 'knee', q(quiet, 'knee'), 'heel', q(quiet, 'heel'));
console.log('alarm files', [...new Set(alarm.map(r => r.f.replace(/^subject_(\d+).*/, 's$1')))].join(' '));
