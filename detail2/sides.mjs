// 弓箭步：左腳在前、右腳在前，屁股往下多少（腿長的幾 %）、膝蓋角度、秒數，差多少。一般人（MM-Fit）的自然差別
// 用法：node sides.mjs <專案> <輸出.jsonl>
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
const [root, out] = process.argv.slice(2);
const at = p => import(pathToFileURL(root + '/' + p).href);
const { parseRecording } = await at('js/data/replay-core.js');
const { PosePipeline } = await at('js/skeleton/pipeline.js');
const { WorkoutTracker } = await at('js/analysis/tracker.js');
const { seesOcclusion, keyOfFile } = await at('js/ai/models.js');
const { hipPoints } = await at('js/analysis/front-count.js');
const { frontLeg } = await at('js/analysis/form.js');
const { P } = await at('js/skeleton/landmarks.js');
const dir = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/datasets/mmfit/rec2';
const rows = [];
for (const f of fs.readdirSync(dir).filter(f => /lunges.*_[AB]\.json$/.test(f)).sort()) {
    const p = parseRecording(fs.readFileSync(dir + '/' + f, 'utf8')), m = p.meta, pipe = new PosePipeline(), tr = new WorkoutTracker('lunge');
    pipe.nearByFacing = !seesOcclusion(keyOfFile(m.model));
    const tk = [];
    for (const g of p.frames) {
        const pose = pipe.process(g.raw, g.t, m.videoWidth, m.videoHeight); tr.update(pose, g.t);
        const h = pose ? hipPoints(pose.landmarks) : null;
        if (!h) continue;
        const L = pose.landmarks[P.LEFT_ANKLE], R = pose.landmarks[P.RIGHT_ANKLE], ok = L.visibility > 0.5 && R.visibility > 0.5;
        tk.push({ t: g.t / 1000, hip: h.hip, leg: h.leg, wide: h.wide * m.videoWidth / m.videoHeight, view: pose.view.view, side: pose.view.view === 'front' ? null : frontLeg(pose, pose.view.facing), low: ok ? (L.y > R.y ? 'LEFT' : 'RIGHT') : null, dy: ok ? L.y - R.y : null });
    }
    const legs = tk.map(x => x.leg).filter(v => v > 0).sort((a, b) => a - b), leg = legs[Math.floor(legs.length * 0.95)];
    if (!leg) continue;
    const sm = tk.map((x, i) => { const w = tk.slice(Math.max(0, i - 1), i + 2); return w.reduce((s, y) => s + y.hip, 0) / w.length; });
    tr.items.forEach(it => {
        const pre = tk.map((x, i) => [x, sm[i]]).filter(([x]) => x.t >= it.start - 0.8 && x.t <= it.start + 0.15), mid = tk.map((x, i) => [x, sm[i]]).filter(([x]) => x.t >= it.start && x.t <= it.end);
        if (!pre.length || mid.length < 3) return;
        const top = Math.min(...pre.map(q => q[1])), bot = Math.max(...mid.map(q => q[1])), low = mid.filter(q => q[1] > top + (bot - top) * 0.6).map(q => q[0]);
        const vote = key => { const l = low.filter(x => x[key] === 'LEFT').length, r = low.filter(x => x[key] === 'RIGHT').length; return l + r ? { leg: l > r ? 'L' : 'R', sure: Math.max(l, r) / (l + r) } : null; };
        rows.push({ f, n: it.n, front: !!it.front, views: [...new Set(low.map(x => x.view))].join(), drop: +((bot - top) / leg * 100).toFixed(1), min: it.min && Math.round(it.min), sec: +(it.end - it.start).toFixed(2), side: vote('side'), low: vote('low'), dy: low.length ? +(low.reduce((s, x) => s + (x.dy ?? 0), 0) / low.length / leg * 100).toFixed(1) : null });
    });
}
fs.writeFileSync(out, rows.map(r => JSON.stringify(r)).join('\n')); console.log(rows.length);
