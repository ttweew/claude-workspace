// 事後：膝蓋內夾的誤報。每一下量到的數字（兩膝比兩腳窄幾 %）、站直時兩腳多寬、兩膝多寬，照人、照方向
import { pathToFileURL } from 'node:url'; import { readFile } from 'node:fs/promises'; import { join } from 'node:path';
const [, , P, D] = process.argv, im = f => import(pathToFileURL(P + '/' + f).href), R = await im('tools/rehab26.mjs'), { readNpy } = await im('tools/npy.mjs');
const sets = R.setsOf(R.parseSegments(await readFile(join(D, 'Segmentation.csv'), 'utf8'))).filter(s => s.exercise === 6 && s.v <= 20), files = new Map(), rows = [];
const med = l => { const s = l.filter(Number.isFinite).sort((a, b) => a - b); return s.length ? s[s.length >> 1] : NaN; }, W = 1080, H = 1920;
for (const s of sets) {
    const f = join(D, 'mediapipe/ex6', s.video + '_cam' + s.camera + '_2d.npy'); if (!files.has(f)) files.set(f, await readNpy(f)); const n = files.get(f), sc = await R.scoreSet(s, n);
    const pt = (fr, j) => ({ x: n.data[(fr * 33 + j) * 4] * W, y: n.data[(fr * 33 + j) * 4 + 1] * H });
    const wide = (fr, a, b) => Math.abs(pt(fr, a).x - pt(fr, b).x), leg = fr => (pt(fr, 27).y + pt(fr, 28).y - pt(fr, 23).y - pt(fr, 24).y) / 2;
    s.reps.forEach((r, i) => { let low = r.first, top = r.first; for (let q = r.first; q <= Math.min(r.last, n.shape[0] - 1); q++) { if (pt(q, 23).y + pt(q, 24).y > pt(low, 23).y + pt(low, 24).y) low = q; if (pt(q, 23).y + pt(q, 24).y < pt(top, 23).y + pt(top, 24).y) top = q; }
        const L = leg(top); rows.push({ p: s.person, v: s.v, err: r.error, cave: (sc.items[i]?.errors || []).includes('cave'), knees: sc.items[i]?.knees, seen: !!sc.items[i], feetTop: wide(top, 27, 28) / L, kneeTop: wide(top, 25, 26) / L, hipTop: wide(top, 23, 24) / L, feetLow: wide(low, 27, 28) / L, kneeLow: wide(low, 25, 26) / L }); });
}
const kinds = [[null, '做對'], ['ERR_KNEES_INSIDE', '內夾'], ['ERR_LIFTED_HEELS', '腳跟'], ['ERR_KNEES_FORWARD', '膝前'], ['ERR_TORSO_TO_SIDE', '歪'], ['ERR_SHALLOW_SQUAT', '淺']], f2 = x => (Number.isFinite(x) ? x.toFixed(2) : '—');
console.log('（都除以站直的腿長）人 | 種類 | 下數 | 說內夾 | 量到的 knees 中位 | 站直：腳寬 膝寬 髖寬 | 最低：腳寬 膝寬 | 最低 膝÷腳 | 站直 膝÷腳');
for (const p of [1, 2, 3, 4, 5]) for (const [k, name] of kinds) { const l = rows.filter(r => r.p === p && r.err === k); console.log([p, name, l.length, l.filter(r => r.cave).length, f2(med(l.map(r => r.knees))), ['feetTop', 'kneeTop', 'hipTop'].map(q => f2(med(l.map(r => r[q])))).join(' '), ['feetLow', 'kneeLow'].map(q => f2(med(l.map(r => r[q])))).join(' '), f2(med(l.map(r => r.kneeLow / r.feetLow))), f2(med(l.map(r => r.kneeTop / r.feetTop)))].join(' | ')); }
console.log('第 1 個人做對的：照方向'); for (const v of [0, 5, 10, 15, 20]) { const l = rows.filter(r => r.p === 1 && r.v === v && !r.err); console.log(v, l.length, '說內夾', l.filter(r => r.cave).length, 'knees', l.map(r => f2(r.knees)).join(' ')); }
