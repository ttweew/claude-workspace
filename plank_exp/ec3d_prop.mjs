// 真人的棒式（EC3D 的 3D 骨架，4 位、103 段）：肩膀比手肘高多少（公尺，身高當 1.7 公尺）、用虛擬鏡頭從各種方向拍的比值。node ec3d_prop.mjs <專案> <ec3d.json>
import { readFile } from 'node:fs/promises'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [W, FILE] = process.argv.slice(2), imp = p => import(pathToFileURL(join(W, p)).href);
const { restore, BODY25: B, TO_MP } = await imp('tools/ec3d-convert.mjs'), { subjectCodes } = await imp('tools/ec3d.mjs'), S = await imp('tests/person.mjs');
const j = JSON.parse(await readFile(FILE, 'utf8')), seqs = (Array.isArray(j) ? j : j.sequences).filter(s => s.exercise === 'Plank'), M = 1.7 / 0.56;
const q = (a, p) => [...a].sort((x, y) => x - y)[Math.round((a.length - 1) * p)], f2 = v => v.toFixed(2);
const codes = new Map(); const by = {};
for (const s of seqs) {
    if (!codes.has(s.subject)) codes.set(s.subject, 'E' + (codes.size + 1));
    const w = restore(s.frames, 'Plank'), mid = w[w.length >> 1], P = i => mid[i].map(x => x * M);
    const ls = P(B.lSh), rs = P(B.rSh), le = P(B.lEl), re = P(B.rEl), lw = P(B.lWr), rw = P(B.rWr), hip = P(B.mHip), an = P(B.lAn);
    const sw = Math.hypot(...ls.map((x, i) => x - rs[i])), torso = Math.hypot(...[0, 1, 2].map(i => (ls[i] + rs[i]) / 2 - hip[i]));
    const e = (ls[2] + rs[2]) / 2 - (le[2] + re[2]) / 2, k = codes.get(s.subject) + ' ' + s.label;
    (by[k] ||= []).push({ e, eb: e / Math.max(torso, 0), sw, torso, sh: (ls[2] + rs[2]) / 2, el: (le[2] + re[2]) / 2, wr: (lw[2] + rw[2]) / 2, hip: hip[2], fwd: (le[1] + re[1]) / 2 - (ls[1] + rs[1]) / 2, wide: Math.abs(le[0] - re[0]) });
}
for (const [k, v] of Object.entries(by).sort()) { const g = key => f2(q(v.map(x => x[key]), 0.1)) + '/' + f2(q(v.map(x => x[key]), 0.5)) + '/' + f2(q(v.map(x => x[key]), 0.9)); console.log(k, 'n', v.length, '肩-肘高', g('e'), '÷身長', g('eb'), '肩寬', g('sw'), '身長', g('torso'), '肩高', g('sh'), '肘高', g('el'), '腕高', g('wr'), '髖高', g('hip'), '肘在肩前', g('fwd'), '兩肘寬', g('wide')); }
