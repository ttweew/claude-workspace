import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
const [root, dir, pat] = process.argv.slice(2), at = p => import(pathToFileURL(root + '/' + p).href);
const { parseRecording } = await at('js/data/replay-core.js');
const { PosePipeline } = await at('js/skeleton/pipeline.js');
const { WorkoutTracker } = await at('js/analysis/tracker.js');
const { splitRep, PHASES } = await at('js/analysis/phases.js');
const { seesOcclusion, keyOfFile } = await at('js/ai/models.js');
const why = {}; let n = 0, shown = 0;
for (const f of fs.readdirSync(dir).filter(f => new RegExp(pat).test(f))) {
    const p = parseRecording(fs.readFileSync(dir + '/' + f, 'utf8')), m = p.meta, pipe = new PosePipeline(), tr = new WorkoutTracker(m.workout), tk = [];
    pipe.nearByFacing = !seesOcclusion(keyOfFile(m.model));
    for (const g of p.frames) { const r = tr.update(pipe.process(g.raw, g.t, m.videoWidth, m.videoHeight), g.t); if (r.count) tk.push({ t: g.t, v: r.count.value }); }
    const pts = tk.filter(x => Number.isFinite(x.v));
    for (const it of tr.items) {
        if (it.front) continue; n++;
        const rep = { start: it.start * 1000, bottom: it.bottom * 1000, end: it.end * 1000 }; if (splitRep(pts, rep)) continue;
        const a = pts.filter(x => x.t >= rep.start && x.t <= rep.end), gap = Math.max(...a.slice(1).map((x, i) => x.t - a[i].t));
        const r = a.length < 4 ? '點太少' : gap > PHASES.GAP_MS ? '中間看不到' : rep.bottom <= rep.start + 1 ? '最低點＝開始' : rep.bottom >= rep.end - 1 ? '最低點＝結束' : '其他';
        why[r] = (why[r] || 0) + 1; if (r === '其他' && shown++ < 3) console.log(f, it.n, a.map(x => Math.round(x.v)).join(' '));
    }
}
console.log(pat, n, JSON.stringify(why));
