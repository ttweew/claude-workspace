// 面對手機的棒式為什麼不計時：每個條件各成立幾成
import { pathToFileURL } from 'node:url';
import { film, PHONES, FRAME, kneelPlank, plank, lyingAt } from './person_x.mjs';
const wt = process.argv[2], at = p => import(pathToFileURL(`${wt}/${p}`)), rad = d => d * Math.PI / 180, D = 2.6;
const { PosePipeline } = await at('js/skeleton/pipeline.js'), { PLANK_CONFIG: C } = await at('js/analysis/workouts.js'), { propHeight, propLimit } = await at('js/analysis/prop.js'), { pressPoints, onFloor } = await at('js/analysis/press-count.js');
for (const [name, pose, back] of [['標準', plank(), 0.65], ['跪姿 60°', kneelPlank({ shin: 60 }), 0.35], ['跪姿 4°', kneelPlank({ shin: 4 }), 0.35]]) for (const [pn, phone] of Object.entries(PHONES)) {
    const yaw = 90, rec = film([[4, () => ({ pose, x: -Math.cos(rad(yaw)) * back, z: D + Math.sin(rad(yaw)) * back, yaw })]], phone, { seed: 9, workout: 'plank' }), pipe = new PosePipeline(), n = { front: 0, upright: 0, floor: 0, feet: 0, faced: 0, prop: 0, all: 0 }; let ex = null;
    const { parseRecording } = await at('js/data/replay-core.js');
    for (const f of parseRecording(JSON.stringify(rec)).frames) { const p = pipe.process(f.raw, f.t, FRAME.w, FRAME.h); if (!p) continue; n.all++; const now = pressPoints(p.landmarks, p.width / p.height);
        if (C.front(p)) n.front++; if (C.upright(p)) n.upright++; if (now && now.height > 0 && onFloor([{ ...now, t: 0 }], now.height)) n.floor++; if (now && (now.flat === true || now.legs.ANKLE === null || now.wrist - now.legs.ANKLE >= 0.15 * now.height)) n.feet++; if (C.faced(p)) n.faced++; if (propHeight(p) >= propLimit(p.view.ratio)) n.prop++;
        ex = { ratio: p.view.ratio === null ? null : +p.view.ratio.toFixed(2), prop: propHeight(p) && +propHeight(p).toFixed(2), h: now && +now.height.toFixed(3), ankle: now && now.legs.ANKLE && +((now.wrist - now.legs.ANKLE) / now.height).toFixed(2), kneeY: now && now.legs.KNEE && +((now.wrist - now.legs.KNEE) / now.height).toFixed(2), hipY: now && now.legs.HIP && +((now.wrist - now.legs.HIP) / now.height).toFixed(2), flat: now && now.flat }; }
    console.log(name, pn, Object.entries(n).map(([k, v]) => k + v).join(' '), JSON.stringify(ex));
}
