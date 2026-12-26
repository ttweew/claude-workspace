// REHAB26 面對手機（v ≤ 50°）數到幾下、多數幾下，照人分；門檻用環境變數 DROP（wt_drop）
import { pathToFileURL } from 'node:url'; import { readFile } from 'node:fs/promises'; import { join } from 'node:path';
const [, , P, D] = process.argv, im = f => import(pathToFileURL(P + '/' + f).href), R = await im('tools/rehab26.mjs'), { readNpy } = await im('tools/npy.mjs');
const sets = R.setsOf(R.parseSegments(await readFile(join(D, 'Segmentation.csv'), 'utf8'))).filter(s => s.exercise === 6), files = new Map(), scored = [];
for (const s of sets) { const f = join(D, 'mediapipe/ex6', s.video + '_cam' + s.camera + '_2d.npy'); if (!files.has(f)) files.set(f, await readNpy(f)); scored.push(await R.scoreSet(s, files.get(f))); }
const at = (l, on) => l.filter(s => on(s.set.v)), sum = l => { const c = l.flatMap(s => s.counts); return `${c.filter(x => x === 1).length}/${c.length} 兩下${c.filter(x => x > 1).length} 多${l.reduce((n, s) => n + s.extra.length, 0)}`; };
console.log('REHAB26 面對手機', sum(at(scored, v => v <= 50)), '｜人', [1, 2, 3, 4, 5].map(p => sum(at(scored, v => v <= 50).filter(s => s.set.person === p))).join('，'), '｜60°', sum(at(scored, v => v === 60)), '｜側面', sum(at(scored, v => v >= 65)));
