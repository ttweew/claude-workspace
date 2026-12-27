// 弓箭步哪隻腳在前：幾種看法各看對幾下。MM-Fit 的人左右輪流做，用「輪流」當答案（每一組挑對得比較多的那一種順序）。只拿 MM-Fit 找方法，REHAB24-6 最後才考
// node lead_eval.mjs <專案> <骨架資料夾> <檔名結尾> [列出每一組]
import { pathToFileURL } from 'node:url'; import { join } from 'node:path'; import { readdirSync, readFileSync } from 'node:fs';
const [W, dir, end, show] = process.argv.slice(2), imp = p => import(pathToFileURL(join(W, p)).href);
const { seesOcclusion, keyOfFile } = await imp('js/ai/models.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { parseRecording } = await imp('js/data/replay-core.js'), { leadLeg } = await imp('js/analysis/sides.js'), { hipPoints } = await imp('js/analysis/front-count.js'), { P, isVisible } = await imp('js/skeleton/landmarks.js');
const med = a => { const b = a.filter(Number.isFinite).sort((x, y) => x - y); return b.length ? b[b.length >> 1] : NaN; };
const CUES = {
    '現在的': (p, leg) => { const l = leadLeg(p, leg); return l === 'LEFT' ? 1 : l === 'RIGHT' ? -1 : NaN; },
    '膝蓋高低': (p, leg) => (p.landmarks[P.RIGHT_KNEE].y - p.landmarks[P.LEFT_KNEE].y) / leg,
    '腳踝高低': (p, leg) => { const at = k => p.landmarks[P[k]]; return (at('LEFT_ANKLE').y - at('RIGHT_ANKLE').y) * (at('LEFT_SHOULDER').x >= at('RIGHT_SHOULDER').x ? 1 : -1) / leg; },
    '腳踝前後': (p, leg) => (p.view.facing ? (p.landmarks[P.LEFT_ANKLE].x - p.landmarks[P.RIGHT_ANKLE].x) * p.view.facing * p.width / p.height / leg : NaN),
    '膝蓋前後': (p, leg) => (p.view.facing ? (p.landmarks[P.LEFT_KNEE].x - p.landmarks[P.RIGHT_KNEE].x) * p.view.facing * p.width / p.height / leg : NaN)
};
const names = Object.keys(CUES), sum = {}, bump = (g, k, i) => { ((sum[g] ??= {})[k] ??= [0, 0, 0])[i]++; };
for (const f of readdirSync(dir).filter(n => /lunge/.test(n) && n.endsWith(end)).sort()) {
    const rec = parseRecording(readFileSync(join(dir, f), 'utf8')), pipe = new PosePipeline(), t = new WorkoutTracker('lunge'), poses = [];
    pipe.nearByFacing = !seesOcclusion(keyOfFile(rec.meta.model));
    for (const g of rec.frames) { const p = pipe.process(g.raw, g.t, rec.meta.videoWidth, rec.meta.videoHeight); t.update(p, g.t); const h = p && hipPoints(p.landmarks), leg = t.counter.front.leg; if (h && leg > 0) poses.push({ t: g.t, y: h.hip, leg, p }); }
    const reps = t.items.map(r => {
        const own = poses.filter(q => q.t >= r.start * 1000 && q.t <= r.end * 1000), before = poses.filter(q => q.t >= r.start * 1000 - 800 && q.t <= r.start * 1000 + 150);
        if (!own.length || !before.length) return null;
        const top = Math.min(...before.map(q => q.y)), low = Math.max(...own.map(q => q.y)), deep = own.filter(q => q.y > top + (low - top) * 0.6);
        return Object.fromEntries([['front', deep.filter(q => q.p.view.view === 'front').length * 2 > deep.length], ['lead', r.lead], ...names.map(n => [n, med(deep.map(q => CUES[n](q.p, q.leg)))])]);
    }).filter(Boolean);
    if (reps.length < 4) continue;
    const where = reps.filter(r => r.front).length * 2 > reps.length ? '正面' : '側面';
    // 答案：用每一種看法投票，挑對得比較多的順序
    const vote = reps.map((r, i) => (i % 2 ? -1 : 1) * [r['膝蓋高低'], r['腳踝前後'], r['腳踝高低']].filter(Number.isFinite).reduce((a, v) => a + Math.sign(v), 0)).reduce((a, b) => a + Math.sign(b), 0);
    if (show) console.log(f, where, vote);
    for (const n of [...names, 'lead']) {
        const seq = reps.map(r => (n === 'lead' ? (r.lead === 'LEFT' ? 1 : r.lead === 'RIGHT' ? -1 : 0) : Number.isFinite(r[n]) ? Math.sign(r[n]) : 0));
        const best = [1, -1].map(s => seq.filter((v, i) => v && v === (i % 2 ? -s : s)).length), s = best[0] >= best[1] ? 1 : -1;
        seq.forEach((v, i) => bump(where, n, !v ? 2 : v === (i % 2 ? -s : s) ? 0 : 1));
        if (show) console.log('   ', n.padEnd(5, '　'), seq.map(v => (v > 0 ? 'L' : v < 0 ? 'R' : '－')).join(''), n === 'lead' ? '' : reps.map(r => (Number.isFinite(r[n]) ? r[n].toFixed(2) : '－')).join(' '));
    }
}
for (const g of Object.keys(sum)) for (const n of Object.keys(sum[g])) { const [ok, bad, no] = sum[g][n]; console.log(end, g, n.padEnd(6, '　'), '照輪流', ok, '不照', bad, '看不出', no, (ok / (ok + bad + no) * 100).toFixed(1) + '%'); }
