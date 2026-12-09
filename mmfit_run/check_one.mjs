import { readFile } from 'node:fs/promises';
const repo = '/home/user/claude-workspace';
const { parseRecording, analyzeRecording, needsFrameSize, ANGLE_KEYS } = await import(repo + '/js/data/replay-core.js');
const { keyOfFile } = await import(repo + '/js/ai/models.js');
for (const f of process.argv.slice(2)) {
    const parsed = parseRecording(await readFile(f, 'utf8'));
    const m = parsed.meta;
    const r = await analyzeRecording(parsed, m.videoWidth, m.videoHeight, { workout: 'pushup' });
    const A = ANGLE_KEYS.length, kl = ANGLE_KEYS.indexOf('LEFT_KNEE'), kr = ANGLE_KEYS.indexOf('RIGHT_KNEE');
    const knees = [];
    for (let i = 0; i < r.n; i++) { const a = r.angles[i * A + kl], b = r.angles[i * A + kr]; const v = [a, b].filter(Number.isFinite); if (v.length) knees.push(Math.max(...v)); }
    knees.sort((x, y) => x - y);
    const errs = {}; for (const it of r.reps) for (const e of it.errors) errs[e] = (errs[e] || 0) + 1;
    console.log(f.split('/').pop(), JSON.stringify({ model: m.model, key: keyOfFile(m.model), workout: m.workout, size: [m.videoWidth, m.videoHeight], frames: parsed.frames.length, needsSize: needsFrameSize(m),
        reps: r.reps.length, errs, kneeMedian: Math.round(knees[knees.length >> 1]), mins: r.reps.map(x => Math.round(x.min)) }));
}
