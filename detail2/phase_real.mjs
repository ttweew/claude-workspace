// 真人的每一下分三段：下去、停、上來（只看側面拍、有角度的）。node phase_real.mjs <專案> <輸出> <第幾份/共幾份>
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
const [root, out, part] = process.argv.slice(2), [mine, of] = part.split('/').map(Number);
const at = p => import(pathToFileURL(root + '/' + p).href);
const { parseRecording } = await at('js/data/replay-core.js');
const { PosePipeline } = await at('js/skeleton/pipeline.js');
const { WorkoutTracker } = await at('js/analysis/tracker.js');
const { PhaseMeter } = await at('js/analysis/phases.js');
const { seesOcclusion, keyOfFile } = await at('js/ai/models.js');
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/datasets';
const files = [];
for (const [set, dir] of [['mendeley', S + '/mendeley/rec'], ['mmfit', S + '/mmfit/rec'], ['mmfit', S + '/mmfit/rec2']]) for (const f of fs.readdirSync(dir)) if (/_[AB]\.json$/.test(f)) files.push([set, dir + '/' + f]);
const rows = [];
for (const [set, file] of files.filter((_, i) => i % of === mine)) {
    const p = parseRecording(fs.readFileSync(file, 'utf8')), m = p.meta;
    if (!['squat', 'pushup', 'lunge'].includes(m.workout)) continue;
    const pipe = new PosePipeline(), tr = new WorkoutTracker(m.workout), meter = new PhaseMeter();
    pipe.nearByFacing = !seesOcclusion(keyOfFile(m.model));
    for (const f of p.frames) { const r = tr.update(pipe.process(f.raw, f.t, m.videoWidth, m.videoHeight), f.t); if (r.count) meter.add(r.count.value, f.t); if (r.done) meter.rep(r.done); }
    tr.items.forEach((it, i) => { if (it.front) return; const next = tr.items[i + 1], q = it.phases; rows.push({ set, f: file.split('/').at(-1), w: m.workout, y: /yolo/.test(m.model), n: it.n, sec: it.end - it.start, total: q ? q.total : null, p: q && q.down !== null ? [q.down, q.hold, q.up, q.total] : null, cycle: next && !next.front ? next.start - it.start : null }); });
}
fs.writeFileSync(out, rows.map(r => JSON.stringify(r)).join('\n') + '\n');
