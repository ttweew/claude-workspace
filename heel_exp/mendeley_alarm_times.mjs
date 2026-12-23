// 做對的深蹲裡，腳跟離地報出來的那幾下：哪一段、第幾秒，腳跟比站直時高多少
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
const [dir, R] = process.argv.slice(2);
const { parseRecording } = await import(R + '/js/data/replay-core.js');
const { PosePipeline } = await import(R + '/js/skeleton/pipeline.js');
const { WorkoutTracker } = await import(R + '/js/analysis/tracker.js');
for (const f of (await readdir(dir)).filter(f => /^subject_\d+_squat_good_side_A\.json$/.test(f)).sort()) {
    const parsed = parseRecording(await readFile(join(dir, f), 'utf8'));
    const pipe = new PosePipeline(), tr = new WorkoutTracker('squat');
    let first = null, peak = 0;
    for (const fr of parsed.frames) {
        const p = pipe.process(fr.raw, fr.t, parsed.meta.videoWidth, parsed.meta.videoHeight);
        const r = tr.update(p, fr.t);
        if (r.form && r.form.errors.some(e => e.id === 'heel')) {
            if (first === null) first = fr.t;
            peak = Math.max(peak, r.form.m.heel || 0);
        }
    }
    const hits = tr.items.filter(i => i.errors.includes('heel'));
    if (hits.length) console.log(f.replace(/_A\.json$/, ''), 'reps', tr.items.length, 'heel reps', hits.map(i => i.n + '@' + i.start.toFixed(1) + '-' + i.end.toFixed(1) + 's').join(' '), 'first alarm', (first / 1000).toFixed(2) + 's', 'peak', peak.toFixed(2), 'size', parsed.meta.videoWidth + 'x' + parsed.meta.videoHeight);
}
