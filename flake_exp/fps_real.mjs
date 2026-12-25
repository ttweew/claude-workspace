// 真人的錄影抽成每秒幾格，「下去幾秒」和每秒 30 格差多少：node fps_real.mjs <專案> <輸出> <第幾份/共幾份> [每幾個檔案取一個]
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
const [root, out, part, every = '1'] = process.argv.slice(2), [mine, of] = part.split('/').map(Number);
const at = p => import(pathToFileURL(root + '/' + p).href);
const { parseRecording } = await at('js/data/replay-core.js'), { PosePipeline } = await at('js/skeleton/pipeline.js'), { WorkoutTracker } = await at('js/analysis/tracker.js'), { PhaseMeter } = await at('js/analysis/phases.js');
const { seesOcclusion, keyOfFile } = await at('js/ai/models.js');
const D = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/datasets', files = [];
for (const [set, dir] of [['mendeley', D + '/mendeley/rec'], ['mmfit', D + '/mmfit/rec']]) for (const f of fs.readdirSync(dir)) if (/_[AB]\.json$/.test(f) && /(squat|lunge|push_?up)/.test(f)) files.push([set, dir + '/' + f]);
const med = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; };
// 中間那一段（掉了 20% 到 80%）花多久，換成整段：0.426 是慢慢開始、慢慢停的動作（3u²−2u³）
function core(track, from, bottom) {
    const pts = track.filter(p => p.t >= from - 1 && p.t <= bottom + 1); if (pts.length < 2) return NaN;
    const top = pts[0].v, low = Math.min(...pts.map(p => p.v)), A = top - low; if (!(A > 0)) return NaN;
    const cross = k => { const v = top - k * A; for (let i = pts.length - 1; i > 0; i--) if (pts[i - 1].v >= v && pts[i].v < v) return pts[i - 1].t + (pts[i - 1].v - v) / (pts[i - 1].v - pts[i].v) * (pts[i].t - pts[i - 1].t); return NaN; };
    return (cross(0.8) - cross(0.2)) / 0.426 / 1000;
}
function run(p, frames) {
    const m = p.meta, pipe = new PosePipeline(), tr = new WorkoutTracker(m.workout), track = []; pipe.nearByFacing = !seesOcclusion(keyOfFile(m.model));
    for (const f of frames) { const r = tr.update(pipe.process(f.raw, f.t, m.videoWidth, m.videoHeight), f.t); if (r.count && Number.isFinite(r.count.value)) track.push({ t: f.t, v: r.count.value }); }
    return tr.items.filter(it => !it.front && it.phases && Number.isFinite(it.phases.down)).map(it => { const seg = track.filter(q => q.t >= it.phases.from * 1000 - 200 && q.t <= it.bottom * 1000 + 200), gaps = seg.slice(1).map((q, i) => q.t - seg[i].t);
        return { b: it.bottom, d: it.phases.down, gap: med(gaps) / 1000, max: Math.max(...gaps) / 1000, c: core(track, it.phases.from * 1000, it.bottom * 1000) }; });
}
const rows = [];
for (const [set, file] of files.filter((_, i) => i % Number(every) === 0).filter((_, i) => i % of === mine)) {
    const p = parseRecording(fs.readFileSync(file, 'utf8')); if (!['squat', 'pushup', 'lunge'].includes(p.meta.workout)) continue;
    const full = run(p, p.frames); let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (const fps of [15, 10, 8, 6]) { let next = -Infinity; const some = p.frames.filter(f => { if (f.t < next) return false; next = f.t + 1000 / fps * (0.7 + 0.6 * rnd()) - 8; return true; });
        for (const x of run(p, some)) { const y = full.find(q => Math.abs(q.b - x.b) < 0.35); if (y) rows.push({ set, w: p.meta.workout, fps, d30: y.d, c30: y.c, d: x.d, c: x.c, gap: x.gap, max: x.max }); } }
}
fs.writeFileSync(out, rows.map(r => JSON.stringify(r)).join('\n') + '\n'); console.log(rows.length);
