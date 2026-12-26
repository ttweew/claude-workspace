// 考題：REHAB24-6 正面、標「做對」的深蹲會不會被說膝蓋內夾；看了膝蓋的幾下
import { pathToFileURL } from 'node:url'; import { readFile } from 'node:fs/promises'; import { join } from 'node:path';
const [, , P, D] = process.argv, im = f => import(pathToFileURL(P + '/' + f).href), R = await im('tools/rehab24.mjs'), sets = JSON.parse(await readFile(join(D, 'sets.json'), 'utf8')).filter(s => s.exercise === 6 && s.view !== 'side');
const n = {}; const { analyzeRecording, parseRecording } = await im('js/data/replay-core.js');
for (const s of sets) { const p = parseRecording(await readFile(join(D, 'rec', s.name + '.json'), 'utf8')), r = await analyzeRecording(p, p.meta.videoWidth, p.meta.videoHeight, { workout: 'squat' }); for (const x of r.reps) { const at = R.labelOf(x, s), l = s.reps[at]; if (!l) continue; const k = s.view + (l.correct ? ' 做對' : ' 做錯'); n[k] = n[k] || { reps: 0, looked: 0, cave: 0, who: {} }; n[k].reps++; if (Number.isFinite(x.knees)) n[k].looked++; if (x.errors.includes('cave')) { n[k].cave++; n[k].who[s.person] = (n[k].who[s.person] || 0) + 1; } } }
console.log(JSON.stringify(n));
