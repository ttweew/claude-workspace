// 站好時「肩膀寬 ÷ 腿長」在每一下開始前是多少：網站真的用的值（FrontCounter.wide），和同一段影片裡幾種量法比
import { readFileSync } from 'node:fs'; import { pathToFileURL } from 'node:url';
const [repo, ...src] = process.argv.slice(2), imp = p => import(pathToFileURL(repo + '/' + p).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { FrontCounter, HIP_RULES } = await imp('js/analysis/front-count.js');
const { PosePipeline } = await imp('js/skeleton/pipeline.js');
for (const f of src) {
    let p; try { p = parseRecording(readFileSync(f, 'utf8')); } catch { continue; }
    const W = p.meta.videoWidth, H = p.meta.videoHeight, fc = new FrontCounter(HIP_RULES.squat), at = [], all = [];
    for (const fr of p.frames) {
        const lm = fr.raw ? fr.raw.map(q => q && (Array.isArray(q) ? { x: q[0], y: q[1], z: q[2], visibility: q[3] } : q)) : null;
        const o = fc.update(lm, fr.t);
        if (fc.track.length && !fc.low && fc.settled) { const r = fc.track.at(-1); if (r.leg) all.push(r.wide / r.leg * W / H); }
        if (o.rep) at.push(+(fc.wide * W / H).toFixed(3));
    }
    all.sort((a, b) => a - b);
    const q = k => all.length ? +all[Math.floor(all.length * k)].toFixed(3) : null;
    console.log(JSON.stringify({ f: f.split('/').pop().replace('.json', ''), reps: at.length, at: [Math.min(...at), at.sort((a, b) => a - b)[at.length >> 1], Math.max(...at)], q: [q(.1), q(.5), q(.9)] }));
}
