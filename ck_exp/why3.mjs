import { pathToFileURL } from 'node:url'; import { join } from 'node:path';
const W = process.argv[2], imp = p => import(pathToFileURL(join(W, p)).href);
const { checkScript } = await imp('tests/checkup.mjs'), { film, PHONES, FRAME } = await imp('tests/person.mjs'), { WorkoutTracker } = await imp('js/analysis/tracker.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js');
for (const deep of [130, 134, 138]) { const pipe = new PosePipeline(); let t = new WorkoutTracker('squat'), n = 0;
    for (const f of film(checkScript({ deep }), PHONES.桌上).frames) { if (f.t < 19000 || f.t > 36000) { t.update(pipe.process(f.landmarks.map(([x, y, z, visibility]) => ({ x, y, z, visibility })), f.t, FRAME.w, FRAME.h), f.t); continue; }
        const pose = pipe.process(f.landmarks.map(([x, y, z, visibility]) => ({ x, y, z, visibility })), f.t, FRAME.w, FRAME.h), tr = t.update(pose, f.t), c = tr.count, m = c.missed || tr.done;
        if (m) { const own = t.counter.views.filter(v => v.t >= m.start * 1000 && v.t <= m.end * 1000); console.log(deep, c.missed ? '太淺' : '算', JSON.stringify(m.level ?? null), m.front, m.start.toFixed(2) + '-' + m.end.toFixed(2), '正面', own.filter(v => v.front).length + '／' + own.length); } } }
