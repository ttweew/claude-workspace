// 真人的伏地挺身：做的時候（每一下的開始到結束）膝蓋幾度、兩條線各歪幾度。node real_knee.mjs <專案> <資料夾> <名字裡有> <A|B> [列出每段]
import { readFile, readdir } from 'node:fs/promises'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [W, REC, KEY, SIDE = 'A', LIST = ''] = process.argv.slice(2), imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js'), { measure, bendDegrees } = await imp('js/analysis/form.js');
const re = new RegExp(KEY), q = (a, p) => (a.length ? [...a].sort((x, y) => x - y)[Math.round((a.length - 1) * p)] : NaN), f0 = v => (Number.isFinite(v) ? v.toFixed(0) : '-');
const rows = [];
for (const n of (await readdir(REC)).filter(n => re.test(n) && n.endsWith('_' + SIDE + '.json')).sort()) {
    const p = parseRecording(await readFile(join(REC, n), 'utf8')), m = p.meta, pipe = new PosePipeline(), tr = new WorkoutTracker('pushup'), fr = [];
    for (const f of p.frames) { const pose = pipe.process(f.raw, f.t, m.videoWidth, m.videoHeight); tr.update(pose, f.t); if (!pose) continue; const x = measure(pose); if (!x.lying || x.sag === null) continue; fr.push({ t: f.t / 1000, knee: x.knee, a: bendDegrees(x.sag), k: x.sagKnee === null ? null : bendDegrees(x.sagKnee) }); }
    const on = fr.filter(x => tr.items.some(r => x.t >= r.start && x.t <= r.end));
    if (on.length < 20) continue;
    const kn = on.map(x => x.knee).filter(v => v !== null), under = d => 100 * kn.filter(v => v < d).length / kn.length;
    rows.push({ n: n.replace('.json', ''), reps: tr.items.length, k50: q(kn, .5), k10: q(kn, .1), u: [120, 130, 140, 150, 155, 160, 165, 170].map(under), a: [.1, .5, .9].map(p => q(on.map(x => x.a), p)), kk: [.1, .5, .9].map(p => q(on.map(x => x.k).filter(v => v !== null), p)), sag: tr.items.filter(r => (r.errors || []).includes('sag')).length, pike: tr.items.filter(r => (r.errors || []).includes('pike')).length, kneel: tr.items.filter(r => r.kneel).length });
}
console.log(`${KEY} ${SIDE}：${rows.length} 段；每段「膝蓋小於幾度的時間佔幾 %」的分布（中位數／最多）`);
[120, 130, 140, 150, 155, 160, 165, 170].forEach((d, i) => console.log(`  <${d}°：${f0(q(rows.map(r => r.u[i]), .5))}／${f0(q(rows.map(r => r.u[i]), .9))}（九成）／${f0(q(rows.map(r => r.u[i]), 1))}；一半以上的時間都這樣的：${rows.filter(r => r.u[i] > 50).length} 段`));
if (LIST) for (const r of rows.sort((a, b) => a.k50 - b.k50).slice(0, +LIST)) console.log(`  ${r.n} ${r.reps} 下｜膝蓋中位 ${f0(r.k50)}、最彎的一成 ${f0(r.k10)}｜<150 ${f0(r.u[3])}% <160 ${f0(r.u[5])}%｜肩腳踝 ${r.a.map(f0).join('/')}｜肩膝 ${r.kk.map(f0).join('/')}｜塌${r.sag} 高${r.pike} 跪${r.kneel}`);
