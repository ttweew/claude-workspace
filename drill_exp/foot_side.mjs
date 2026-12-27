// 腳踝在「膝蓋到手」這條線的上面（跪著）還是下面（用腳尖撐）：真人的分布。node foot_side.mjs <專案> <資料夾> <名字裡有> <A|B> [列幾段]
import { readFile, readdir } from 'node:fs/promises'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [W, REC, KEY, SIDE = 'A', LIST = '0'] = process.argv.slice(2), imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js'), { measure, bendDegrees } = await imp('js/analysis/form.js'), { P } = await imp('js/skeleton/landmarks.js');
export function side(pose, k) {
    const at = part => { const q = pose.landmarks[P[k + '_' + part]]; return q && q.visibility >= 0.5 ? { x: q.x * pose.width, y: q.y * pose.height } : null; };
    const h = at('HIP'), n = at('KNEE'), a = at('ANKLE'), w = at('WRIST'); if (!h || !n || !a || !w) return null;
    const dx = w.x - n.x, dy = w.y - n.y, L = Math.hypot(dx, dy), cross = q => (dx * (q.y - n.y) - dy * (q.x - n.x)) / L, up = Math.sign(cross(h)) || 1, shank = Math.hypot(a.x - n.x, a.y - n.y);
    return shank > 1 && L > shank ? { s: up * cross(a) / shank, knee: pose.angles[k + '_KNEE'] } : null;
}
const q = (a, p) => (a.length ? [...a].sort((x, y) => x - y)[Math.round((a.length - 1) * p)] : NaN), rows = [];
for (const n of (await readdir(REC)).filter(n => new RegExp(KEY).test(n) && n.endsWith('_' + SIDE + '.json')).sort()) {
    const p = parseRecording(await readFile(join(REC, n), 'utf8')), m = p.meta, pipe = new PosePipeline(), tr = new WorkoutTracker('pushup'), fr = [];
    for (const f of p.frames) { const pose = pipe.process(f.raw, f.t, m.videoWidth, m.videoHeight); tr.update(pose, f.t); if (!pose) continue; const x = measure(pose); if (!x.lying || x.sag === null) continue;
        const o = x.side === 'LEFT' ? 'RIGHT' : 'LEFT', near = side(pose, x.side), far = side(pose, o); if (!near) continue; fr.push({ t: f.t / 1000, near, far, k: x.sagKnee === null ? null : bendDegrees(x.sagKnee) }); }
    const on = fr.filter(x => tr.items.some(r => x.t >= r.start && x.t <= r.end)); if (on.length < 20) continue;
    const is = (v, T, L) => v && v.knee !== null && v.knee < T && v.s > L, pct = f => 100 * on.filter(f).length / on.length;
    rows.push({ n: n.replace('.json', ''), s: [.05, .5, .95].map(z => q(on.map(x => x.near.s), z)), knee: q(on.map(x => x.near.knee).filter(Number.isFinite), .5),
        a: pct(x => is(x.near, 165, -0.05)), b: pct(x => is(x.near, 165, -0.05) && (!x.far || is(x.far, 165, -0.05))), c: pct(x => is(x.near, 165, 0)), d: pct(x => is(x.near, 165, -0.05) && x.k !== null && x.k > -12), kneel: tr.items.filter(r => r.kneel).length, reps: tr.items.length });
}
console.log(`${KEY} ${SIDE}：${rows.length} 段。腳踝的位置（中位數）：${[0, .1, .5, .9, 1].map(z => q(rows.map(r => r.s[1]), z).toFixed(2)).join(' / ')}`);
for (const [k, name] of [['a', '近的那隻腳：膝蓋<165、線上面(-0.05)'], ['b', '兩隻腳都要'], ['c', '線上面(0)'], ['d', '再加上肩膝線沒有翹超過 12°']]) console.log(`  ${name}：每段佔幾 % 時間 中位 ${q(rows.map(r => r[k]), .5).toFixed(0)}、九成 ${q(rows.map(r => r[k]), .9).toFixed(0)}、最多 ${q(rows.map(r => r[k]), 1).toFixed(0)}；超過一半時間的 ${rows.filter(r => r[k] > 50).length} 段`);
for (const r of rows.sort((x, y) => y.a - x.a).slice(0, +LIST)) console.log(`  ${r.n} ${r.reps} 下 膝${r.knee?.toFixed(0)} 腳踝 ${r.s.map(v => v.toFixed(2)).join('/')} a${r.a.toFixed(0)} b${r.b.toFixed(0)} c${r.c.toFixed(0)} d${r.d.toFixed(0)} 跪${r.kneel}`);
