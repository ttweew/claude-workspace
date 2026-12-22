// 面對手機、斜著拍的伏地挺身看不到手肘角度：肩膀下去幾成，能不能代替手肘彎幾度？
// 1. 同一支影片（側面看得到手肘）：每一下的手肘最低角度 vs 肩膀最低剩幾成  2. Mendeley 三支手機同時拍：側面的手肘 vs 正面、斜側面的肩膀
import { readFileSync, readdirSync } from 'node:fs'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad', D = S + '/datasets', W = process.argv[2], imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js'), { PressCounter } = await imp('js/analysis/press-count.js');
function run(path) {
    const p = parseRecording(readFileSync(path, 'utf8')), w = p.meta.videoWidth, h = p.meta.videoHeight, pipe = new PosePipeline(), t = new WorkoutTracker('pushup'), pc = new PressCounter(), rows = [];
    for (const f of p.frames) { const r = pipe.process(f.raw, f.t, w, h), o = pc.update(r && r.landmarks, f.t, w / h); t.update(r, f.t); if (o.ratio !== null) rows.push([f.t, o.ratio]); }
    return t.items.map(x => { const v = rows.filter(q => q[0] >= x.start * 1000 && q[0] <= x.end * 1000).map(q => q[1]); return { front: !!x.front, min: x.min, depth: x.depth, ratio: v.length ? Math.min(...v) : null, errs: x.errors || [] }; });
}
const corr = P => { const n = P.length, mx = P.reduce((a, p) => a + p[0], 0) / n, my = P.reduce((a, p) => a + p[1], 0) / n; let xy = 0, xx = 0, yy = 0; for (const [x, y] of P) { xy += (x - mx) * (y - my); xx += (x - mx) ** 2; yy += (y - my) ** 2; } const b = xy / xx; return { n, r: +(xy / Math.sqrt(xx * yy)).toFixed(2), slope: +b.toFixed(1), at: k => Math.round(my + b * (k - mx)) }; };
const same = [];
for (const f of readdirSync(D + '/mmfit/rec').filter(f => /_pushups_\d+_A\.json$/.test(f))) for (const x of run(join(D, 'mmfit/rec', f))) if (!x.front && x.ratio !== null && Number.isFinite(x.min)) same.push([x.ratio, x.min]);
const m = []; const cross = { front: [], diagonal: [] };
for (let s = 1; s <= 25; s++) for (const c of ['good', 'bad']) {
    const id = 'subject_' + String(s).padStart(3, '0') + '_push_up_' + c, load = v => { try { return run(D + '/mendeley/rec/' + id + '_' + v + '_A.json'); } catch (e) { return null; } };
    const side = load('side'); if (!side) continue; for (const x of side) if (!x.front && x.ratio !== null && Number.isFinite(x.min)) m.push([x.ratio, x.min]);
    for (const v of ['front', 'diagonal']) { const o = load(v); if (o && o.length === side.length && o.length >= 4) o.forEach((x, k) => { if (!side[k].front && Number.isFinite(side[k].min) && x.ratio !== null) cross[v].push([x.ratio, side[k].min, s]); }); }
}
for (const [name, P] of [['同一支影片 MM-Fit', same], ['同一支影片 Mendeley', m], ['側面手肘 vs 正面肩膀', cross.front], ['側面手肘 vs 斜側面肩膀', cross.diagonal]]) { if (P.length < 5) { console.log(name, P.length); continue; } const q = corr(P); console.log(name, '下', q.n, '相關', q.r, '剩 0.3／0.4／0.5／0.6／0.7 成 →', [.3, .4, .5, .6, .7].map(q.at).join('／'), '度'); }
const hist = P => { const b = {}; for (const [r, a] of P) { const k = Math.floor(r * 10) / 10; (b[k] ||= []).push(a); } return Object.keys(b).sort().map(k => { const v = b[k].sort((x, y) => x - y); return k + ':' + v[v.length >> 1] + '°(' + v[Math.floor(v.length * .1)] + '～' + v[Math.floor(v.length * .9)] + ',' + v.length + ')'; }).join(' '); };
console.log('MM-Fit', hist(same)); console.log('Mendeley', hist(m)); console.log('正面', hist(cross.front)); console.log('斜側面', hist(cross.diagonal));
