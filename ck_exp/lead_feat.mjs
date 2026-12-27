// 每一下弓箭步的線索存成 JSON，之後試規則不用重算。node lead_feat.mjs <專案> <骨架資料夾> <檔名規則> <輸出.json>
import { pathToFileURL } from 'node:url'; import { join } from 'node:path'; import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
const [W, dir, re, out] = process.argv.slice(2), imp = p => import(pathToFileURL(join(W, p)).href);
const { seesOcclusion, keyOfFile } = await imp('js/ai/models.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { parseRecording } = await imp('js/data/replay-core.js'), { leadLeg } = await imp('js/analysis/sides.js'), { hipPoints } = await imp('js/analysis/front-count.js'), { P } = await imp('js/skeleton/landmarks.js');
const sets = [];
for (const f of readdirSync(dir).filter(n => new RegExp(re).test(n)).sort()) {
    const rec = parseRecording(readFileSync(join(dir, f), 'utf8')), pipe = new PosePipeline(), t = new WorkoutTracker('lunge'), poses = [];
    pipe.nearByFacing = !seesOcclusion(keyOfFile(rec.meta.model));
    for (const g of rec.frames) {
        const p = pipe.process(g.raw, g.t, rec.meta.videoWidth, rec.meta.videoHeight); t.update(p, g.t);
        const h = p && hipPoints(p.landmarks), leg = t.counter.front.leg; if (!h || !(leg > 0)) continue;
        const at = k => p.landmarks[P[k]], ar = p.width / p.height, l = leadLeg(p, leg);
        poses.push({ t: g.t, y: h.hip, leg, view: p.view.view, ratio: p.view.ratio, facing: p.view.facing || 0, back: at('LEFT_SHOULDER').x >= at('RIGHT_SHOULDER').x ? 1 : -1, now: l === 'LEFT' ? 1 : l === 'RIGHT' ? -1 : 0,
            kneeY: (at('RIGHT_KNEE').y - at('LEFT_KNEE').y) / leg, ankY: (at('LEFT_ANKLE').y - at('RIGHT_ANKLE').y) / leg, ankX: (at('LEFT_ANKLE').x - at('RIGHT_ANKLE').x) * ar / leg, kneeX: (at('LEFT_KNEE').x - at('RIGHT_KNEE').x) * ar / leg,
            shX: Math.abs(at('LEFT_SHOULDER').x - at('RIGHT_SHOULDER').x) * ar / leg, vis: Math.min(...['LEFT_KNEE', 'RIGHT_KNEE', 'LEFT_ANKLE', 'RIGHT_ANKLE'].map(k => at(k).visibility ?? 1)) });
    }
    const reps = t.items.map(r => {
        const own = poses.filter(q => q.t >= r.start * 1000 && q.t <= r.end * 1000), before = poses.filter(q => q.t >= r.start * 1000 - 800 && q.t <= r.start * 1000 + 150);
        if (!own.length || !before.length) return null;
        const top = Math.min(...before.map(q => q.y)), low = Math.max(...own.map(q => q.y));
        return { start: r.start, end: r.end, lead: r.lead, front: !!r.front, drop: r.drop, stand: before.map(q => ({ ...q })).slice(0, 6), deep: own.filter(q => q.y > top + (low - top) * 0.6) };
    }).filter(Boolean);
    sets.push({ f, person: f.slice(0, 3), reps });
}
writeFileSync(out, JSON.stringify(sets)); console.log(re, sets.length, '組', sets.reduce((a, s) => a + s.reps.length, 0), '下');
