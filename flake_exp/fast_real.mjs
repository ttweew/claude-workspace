// 真人（每秒 30 格，和抽成 10 格）「下去太快」舊的和新的算法各報幾下、幾組：node fast_real.mjs <專案> <輸出> <第幾份/共幾份>
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
const [root, out, part] = process.argv.slice(2), [mine, of] = part.split('/').map(Number), at = p => import(pathToFileURL(root + '/' + p).href);
const { parseRecording } = await at('js/data/replay-core.js'), { PosePipeline } = await at('js/skeleton/pipeline.js'), { WorkoutTracker } = await at('js/analysis/tracker.js'), { seesOcclusion, keyOfFile } = await at('js/ai/models.js');
const D = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/datasets', DROP = { squat: 0.35, lunge: 0.35, pushup: 0.25 }, files = [];
for (const [set, dir] of [['mendeley', D + '/mendeley/rec'], ['mmfit', D + '/mmfit/rec'], ['mmfit', D + '/mmfit/rec2']]) if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir)) if (/_[AB]\.json$/.test(f)) files.push([set, dir + '/' + f]);
const rows = [];
for (const [set, file] of files.filter((_, i) => i % of === mine)) {
    const p = parseRecording(fs.readFileSync(file, 'utf8')), m = p.meta; if (!DROP[m.workout]) continue;
    for (const fps of [30, 10]) { let next = -Infinity; const pipe = new PosePipeline(), tr = new WorkoutTracker(m.workout); pipe.nearByFacing = !seesOcclusion(keyOfFile(m.model));
        for (const f of p.frames) { if (fps < 30) { if (f.t < next) continue; next = f.t + 1000 / fps - 12; } tr.update(pipe.process(f.raw, f.t, m.videoWidth, m.videoHeight), f.t); }
        const its = tr.items.filter(i => !i.front && i.phases && Number.isFinite(i.phases.down)); if (its.length) rows.push({ set, f: file.split('/').at(-1), w: m.workout, fps, d: its.map(i => +i.phases.down.toFixed(3)), c: its.map(i => (i.phases.drop == null ? null : +i.phases.drop.toFixed(3))) }); }
}
fs.writeFileSync(out, rows.map(r => JSON.stringify(r)).join('\n') + '\n');
