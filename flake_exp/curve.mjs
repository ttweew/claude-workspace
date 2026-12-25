import { pathToFileURL } from 'node:url'; import fs from 'node:fs';
const root = process.argv[2], at = p => import(pathToFileURL(root + '/' + p).href), D = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/datasets', T = { squat: 0.35, lunge: 0.35, pushup: 0.25 };
const { parseRecording } = await at('js/data/replay-core.js'), { PosePipeline } = await at('js/skeleton/pipeline.js'), { WorkoutTracker } = await at('js/analysis/tracker.js'), { seesOcclusion, keyOfFile } = await at('js/ai/models.js');
const rows = process.argv.slice(3).flatMap(f => fs.readFileSync(f, 'utf8').trim().split('\n').map(JSON.parse)).filter(r => r.fps === 30); const pick = [];
for (const r of rows) r.d.forEach((d, i) => { if (d > 0.5 && r.c[i] < 0.24) pick.push([r, i]); });
console.log('舊的超過 0.5 秒、新的不到 0.24 秒：' + pick.length + ' 下');
for (const [r, i] of pick.filter((_, k) => k % Math.ceil(pick.length / 7) === 0)) {
    const file = [D + '/mendeley/rec/', D + '/mmfit/rec/', D + '/mmfit/rec2/'].map(d => d + r.f).find(f => fs.existsSync(f)), p = parseRecording(fs.readFileSync(file, 'utf8')), m = p.meta, pipe = new PosePipeline(), tr = new WorkoutTracker(m.workout), track = []; pipe.nearByFacing = !seesOcclusion(keyOfFile(m.model));
    for (const f of p.frames) { const x = tr.update(pipe.process(f.raw, f.t, m.videoWidth, m.videoHeight), f.t); if (x.count && Number.isFinite(x.count.value)) track.push([f.t, x.count.value]); }
    const it = tr.items.filter(x => !x.front && x.phases && Number.isFinite(x.phases.down))[i];
    console.log(r.w, r.f.slice(0, 34), '第' + (i + 1) + '下 舊 ' + r.d[i] + ' 新 ' + r.c[i] + '：' + track.filter(([t]) => t >= it.phases.from * 1000 - 70 && t <= it.bottom * 1000 + 40).map(([, v]) => Math.round(v)).join(' '));
}
