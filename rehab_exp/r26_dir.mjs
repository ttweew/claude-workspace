// 事後：同一個人做對的深蹲，每個方向量到的（2D 網站的算法、MediaPipe 的 3D 座標）和正側面差幾度
import { pathToFileURL } from 'node:url'; import { readFile } from 'node:fs/promises'; import { join } from 'node:path';
const [, , P, D] = process.argv, im = f => import(pathToFileURL(P + '/' + f).href), R = await im('tools/rehab26.mjs'), { readNpy } = await im('tools/npy.mjs'), { angleAt } = await im('js/analysis/angles.js');
const sets = R.setsOf(R.parseSegments(await readFile(join(D, 'Segmentation.csv'), 'utf8'))).filter(s => s.exercise === 6), files = new Map(), rows = [];
const load = async f => { if (!files.has(f)) files.set(f, await readNpy(f)); return files.get(f); }, med = l => { const s = [...l].sort((a, b) => a - b); return s.length ? (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 : NaN; };
for (const s of sets) {
    const base = join(D, 'mediapipe/ex6', s.video + '_cam' + s.camera), sc = await R.scoreSet(s, await load(base + '_2d.npy')), w = await load(base + '_3d.npy');
    const pt = (f, j) => { const i = (f * 33 + j) * 4; return { x: w.data[i], y: w.data[i + 1], z: w.data[i + 2] }; };
    s.reps.forEach((r, i) => { if (!r.correct) return; const near = sc.near[i], low = sc.lowest[i]; if (!low.LEFT || !low.RIGHT) return; let k3 = 180; for (let f = r.first; f <= Math.min(r.last, w.shape[0] - 1); f++) { const a = (angleAt(pt(f, 23), pt(f, 25), pt(f, 27)) + angleAt(pt(f, 24), pt(f, 26), pt(f, 28))) / 2; if (a < k3) k3 = a; }
        rows.push({ p: s.person, v: s.v, key: s.video + r.first, thigh: low[near].thigh, knee: low[near].knee, knee3: k3 }); });
}
const at90 = p => { const l = rows.filter(r => r.p === p && r.v >= 85); return { thigh: med(l.map(r => r.thigh)), knee: med(l.map(r => r.knee)) }; }, ref = Object.fromEntries([1, 2, 3, 4, 5].map(p => [p, at90(p)])), f1 = x => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(1);
console.log('方向 | 下數 | 大腿：差的中位數（每個人的中位數） | 膝蓋 2D | 膝蓋 3D（世界座標）');
for (const v of [...new Set(rows.map(r => r.v))].sort((a, b) => b - a)) { const l = rows.filter(r => r.v === v), d = k => l.map(r => r[k === 'knee3' ? 'knee3' : k] - ref[r.p][k === 'knee3' ? 'knee' : k]), each = k => [1, 2, 3, 4, 5].map(p => f1(med(l.filter(r => r.p === p).map(r => r[k] - ref[p][k === 'knee3' ? 'knee' : k])))).join(' ');
    console.log(v, '|', l.length, '|', f1(med(d('thigh'))), '（' + each('thigh') + '）|', f1(med(d('knee'))), '（' + each('knee') + '）|', f1(med(d('knee3'))), '（' + each('knee3') + '）'); }
