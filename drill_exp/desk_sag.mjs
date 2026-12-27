// 手撐桌子、椅子的伏地挺身：身體直／塌腰／翹屁股，側面拍，有沒有說、AI 給不給分
import { pathToFileURL } from 'node:url'; import { join } from 'node:path';
import { film, PHONES, FRAME, pushup, ease } from './person_x.mjs';
const W = process.argv[2], imp = p => import(pathToFileURL(join(W, p)).href), rad = d => d * Math.PI / 180, D = 2.6;
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js'), J = await imp('js/analysis/ai-judge.js'), { bodyTilt } = await imp('js/analysis/reps.js');
const f = u => (u < 0.5 ? ease(u * 2) : 1 - ease(u * 2 - 1));
for (const desk of [0.3, 0.45, 0.6, 0.72, 0.9]) for (const [name, sag] of [['直的', 0], ['塌腰 13 公分', 0.13], ['翹 20 公分', -0.2]]) {
    let n = 0, err = {}, sc = [], tl = [];
    for (const ph of Object.values(PHONES)) for (const yaw of [0, 180]) {
        const at = b => ({ pose: pushup({ desk, bend: b, sag }), x: -Math.cos(rad(yaw)) * 0.55, z: D, yaw }), rec = parseRecording(JSON.stringify(film([[1.5, () => at(0)], ...Array.from({ length: 4 }, () => [[2.2, u => at(f(u))], [0.4, () => at(0)]]).flat()], ph, { seed: 21, workout: 'pushup' }))), pipe = new PosePipeline(), tr = new WorkoutTracker('pushup');
        for (const fr of rec.frames) { const p = pipe.process(fr.raw, fr.t, FRAME.w, FRAME.h); tr.update(p, fr.t); if (p) tl.push(bodyTilt(p.landmarks, p.width, p.height)); }
        n += tr.items.length; for (const r of tr.items) { for (const e of r.errors) err[e] = (err[e] || 0) + 1; const j = J.judgeRep('pushup', r); sc.push(j ? J.repScore('pushup', r, j.ai) : null); }
    }
    const has = sc.filter(v => v !== null).sort((a, b) => a - b); tl = tl.filter(Number.isFinite).sort((a, b) => a - b);
    console.log(`手撐 ${desk} 公尺 ${name}：${n}/32 下，說錯的 ${JSON.stringify(err)}｜有分數 ${has.length} 下，中位 ${has[has.length >> 1] ?? '-'}｜身體離水平 ${tl[0]?.toFixed(0)}～${tl.at(-1)?.toFixed(0)}°`);
}
