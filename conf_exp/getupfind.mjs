// 從地上爬起來那一下：新的計次自己還會不會算（哪些方向、手機高度）。node getupfind.mjs <專案>
import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const W = process.argv[2], imp = p => import(pathToFileURL(join(W, p)).href), P = await imp('tests/person.mjs'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js');
const { plank, pushup, crouch, squat, between, ease, shoot, lyingAt, FRAME, PHONES, kneel, lunge } = P, FPS = 30, stay = (p, s) => [s, () => p], mv = (a, b, s) => [s, u => between(a, b, ease(u))];
const UPS = { 蹲著起來: [mv(plank(), crouch(), 0.8), mv(crouch(), squat(), 0.8)], 慢慢蹲著起來: [mv(plank(), crouch(), 0.8), stay(crouch(), 1.2), mv(crouch(), squat(), 1.2)], 單膝跪起來: [mv(plank(), kneel({}), 1), mv(kneel({}), kneel({ front: 'LEFT', lean: 20 }), 0.8), mv(kneel({ front: 'LEFT', lean: 20 }), lunge({ step: 0.7, split: 0.6 }), 0.9), mv(lunge({ step: 0.7, split: 0.6 }), squat(), 0.5)] };
for (const w of ['squat', 'lunge']) for (const [how, up] of Object.entries(UPS)) { const out = []; for (const [cam, phone] of Object.entries(PHONES)) for (const yaw of [0, 30, 60, 90, 180, 270]) for (const d of [2.4, 3]) {
    const tracker = new WorkoutTracker(w), pipe = new PosePipeline(), script = [stay(plank(), 1.4), ...up, stay(squat(), 1.5)], total = script.reduce((a, [s]) => a + s, 0); let begin = 0, k = 0;
    for (let i = 0; i < total * FPS; i++) { const t = i / FPS; while (k < script.length - 1 && t >= begin + script[k][0]) begin += script[k++][0]; const seen = shoot(script[k][1]((t - begin) / script[k][0]), lyingAt(d, yaw), phone).map(([x, y, z, visibility]) => ({ x, y, z, visibility })); tracker.update(pipe.process(seen, t * 1000, FRAME.w, FRAME.h), t * 1000); }
    if (tracker.items.length) out.push(`${cam}${yaw}°${d}m:${tracker.items.length}`);
} console.log(w, how, out.length + '/48', out.slice(0, 12).join(' ')); }
