// 深蹲多做一下 vs 真的弓箭步：最低點時兩腳的位置，和剛換動作時比，差上身長的幾成。node feet.mjs <專案> <squat|lunge> <資料夾> <檔名包含> <第幾份> <共幾份>
import { readFileSync, readdirSync } from 'node:fs'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [, , W, WK, DIR, HAS, K = '0', N = '1'] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js'), { P } = await imp('js/skeleton/landmarks.js');
const files = readdirSync(DIR).filter(f => f.includes(HAS) && f.endsWith('.json')).filter((x, i) => i % +N === +K), out = [];
const med = v => { const s = [...v].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : null; };
for (const f of files) {
    const r = parseRecording(readFileSync(join(DIR, f), 'utf8')), pipe = new PosePipeline(), w = r.meta?.videoWidth || 1280, h = r.meta?.videoHeight || 720, tr = new WorkoutTracker(WK);
    const rows = r.frames.map(fr => { const p = pipe.process(fr.raw, fr.t, w, h); tr.update(p, fr.t); if (!p) return { t: fr.t };
        const g = i => p.landmarks[i], a = g(P.LEFT_ANKLE), b = g(P.RIGHT_ANKLE), s = [g(P.LEFT_SHOULDER), g(P.RIGHT_SHOULDER)], q = [g(P.LEFT_HIP), g(P.RIGHT_HIP)];
        const torso = Math.max(Math.hypot((s[0].x + s[1].x - q[0].x - q[1].x) / 2 * w, (s[0].y + s[1].y - q[0].y - q[1].y) / 2 * h), Math.abs(s[0].x - s[1].x) * w);
        return { t: fr.t, x: (a.x - b.x) * w, y: (a.y - b.y) * h, torso, vis: Math.min(a.visibility, b.visibility) }; });
    const at = (a, b) => { const l = rows.filter(q => q.t >= a && q.t <= b && q.torso); return l.length ? { x: med(l.map(q => q.x)), y: med(l.map(q => q.y)), torso: med(l.map(q => q.torso)), vis: med(l.map(q => q.vis)) } : null; };
    const reps = tr.items; for (let k = 0; k < reps.length; k++) {
        // 深蹲：上一下做完那一刻的腳；弓箭步：這一下開始前（站著）的腳
        const from = WK === 'squat' ? (k ? reps[k - 1].end * 1000 : null) : reps[k].start * 1000 - 500; if (from === null) continue;
        const a = at(from, from + 250), b = at(reps[k].bottom * 1000 - 100, reps[k].bottom * 1000 + 100); if (!a || !b) continue;
        out.push([+(Math.hypot(b.x - a.x, b.y - a.y) / a.torso).toFixed(3), +Math.min(a.vis, b.vis).toFixed(2), k]);
    }
}
console.log(JSON.stringify(out));
