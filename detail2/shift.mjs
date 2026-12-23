// 正對手機的深蹲：蹲下去時屁股往左右偏多少（腿長的 %，正的是偏自己的左邊）。用法：node shift.mjs <專案> <輸出.jsonl>
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
const [root, out] = process.argv.slice(2);
const at = p => import(pathToFileURL(root + '/' + p).href);
const { parseRecording } = await at('js/data/replay-core.js');
const { PosePipeline } = await at('js/skeleton/pipeline.js');
const { WorkoutTracker } = await at('js/analysis/tracker.js');
const { seesOcclusion, keyOfFile } = await at('js/ai/models.js');
const { hipPoints } = await at('js/analysis/front-count.js');
const { P } = await at('js/skeleton/landmarks.js');
const D = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/datasets';
const files = [...fs.readdirSync(D + '/mendeley/rec').filter(f => /_squat_.*_[AB]\.json$/.test(f)).map(f => ['mendeley', D + '/mendeley/rec/' + f]), ...fs.readdirSync(D + '/mmfit/rec2').filter(f => /squats.*_[AB]\.json$/.test(f)).map(f => ['mmfit', D + '/mmfit/rec2/' + f])];
const rows = [];
for (const [set, file] of files) {
    const p = parseRecording(fs.readFileSync(file, 'utf8')), m = p.meta, pipe = new PosePipeline(), tr = new WorkoutTracker('squat'), W = m.videoWidth / m.videoHeight;
    pipe.nearByFacing = !seesOcclusion(keyOfFile(m.model));
    const tk = [];
    for (const g of p.frames) {
        const pose = pipe.process(g.raw, g.t, m.videoWidth, m.videoHeight); tr.update(pose, g.t);
        if (!pose || !hipPoints(pose.landmarks)) continue;
        const q = k => pose.landmarks[P[k]], pts = ['LEFT_HIP', 'RIGHT_HIP', 'LEFT_ANKLE', 'RIGHT_ANKLE', 'LEFT_SHOULDER', 'RIGHT_SHOULDER'].map(q);
        if (pts.some(a => !(a.visibility > 0.5))) continue;
        const [lh, rh, la, ra, ls, rs] = pts, dir = Math.sign(ls.x - rs.x) || 1;
        tk.push({ t: g.t / 1000, leg: (la.y + ra.y - lh.y - rh.y) / 2, hipY: (lh.y + rh.y) / 2, off: dir * ((lh.x + rh.x) / 2 - (la.x + ra.x) / 2) * W, sho: dir * ((ls.x + rs.x) / 2 - (la.x + ra.x) / 2) * W, tilt: Math.atan2(ls.y - rs.y, Math.abs(ls.x - rs.x) * W) * 180 / Math.PI });
    }
    const legs = tk.map(x => x.leg).sort((a, b) => a - b), leg = legs[Math.floor(legs.length * 0.95)];
    for (const it of tr.items) {
        if (!it.front || !Number.isFinite(it.knees)) continue;
        const pre = tk.filter(x => x.t >= it.start - 0.5 && x.t <= it.start + 0.1), mid = tk.filter(x => x.t >= it.start && x.t <= it.end);
        if (!pre.length || mid.length < 3) continue;
        const ymax = Math.max(...mid.map(x => x.hipY)), y0 = Math.min(...pre.map(x => x.hipY)), low = mid.filter(x => x.hipY > y0 + (ymax - y0) * 0.7), avg = (a, k) => a.reduce((s, x) => s + x[k], 0) / a.length;
        rows.push({ set, f: file.split('/').at(-1), n: it.n, model: /yolo/.test(m.model) ? 'yolo' : 'mp', errors: it.errors, off: +(avg(low, 'off') / leg * 100).toFixed(1), stand: +(avg(pre, 'off') / leg * 100).toFixed(1), sho: +(avg(low, 'sho') / leg * 100).toFixed(1), tilt: +avg(low, 'tilt').toFixed(1) });
    }
}
fs.writeFileSync(out, rows.map(r => JSON.stringify(r)).join('\n')); console.log(rows.length);
