// Mendeley 深蹲：三支手機各數到幾下（同一次動作），哪幾段變了
import { pathToFileURL } from 'node:url'; import { readdir, readFile, writeFile } from 'node:fs/promises'; import { join } from 'node:path';
const [, , P, OUT] = process.argv, S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad', D = S + '/datasets/mendeley/rec', im = f => import(pathToFileURL(P + '/' + f).href);
const { parseName, misfiled } = await im('tools/mendeley.mjs'), { parseRecording, analyzeRecording } = await im('js/data/replay-core.js'), out = {};
for (const f of (await readdir(D)).sort()) { const i = parseName(f); if (!i || i.exercise !== 'squat' || misfiled(i)) continue; const p = parseRecording(await readFile(join(D, f), 'utf8')), r = await analyzeRecording(p, p.meta.videoWidth, p.meta.videoHeight, { workout: 'squat' }); out[f] = { n: r.reps.length, front: r.reps.filter(x => x.front).length, at: r.reps.map(x => [+x.start.toFixed(1), +x.end.toFixed(1), x.front ? +(1 - x.minRatio).toFixed(2) : 'a' + Math.round(x.min)]) }; }
await writeFile(OUT, JSON.stringify(out));
