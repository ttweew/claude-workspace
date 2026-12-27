// 面對手機做 5 下深蹲，蹲到不同深度：數到幾下、說「太淺，沒有算」幾下。先側面做過再轉過來（turn），或一開始就面對手機。node gap.mjs <專案>
import { pathToFileURL } from 'node:url'; import { join } from 'node:path';
const W = process.argv[2], imp = p => import(pathToFileURL(join(W, p)).href);
const { film, squat, hump, ease, PHONES, FRAME } = await imp('tests/person.mjs'), { WorkoutTracker } = await imp('js/analysis/tracker.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js');
const lerp = (a, b, u) => a + (b - a) * u, DEPTHS = [90, 96, 100, 104, 108, 112, 116, 120, 124, 128, 132, 136, 140, 144];
for (const turn of [0, 1]) for (const z of [2.6, 3.4]) for (const phone of Object.keys(PHONES)) {
    const row = DEPTHS.map(deep => {
        const at = (sec, yaw) => [sec, () => ({ pose: squat(), x: 0, z, yaw })], one = yaw => [[2.6, u => ({ pose: squat({ knee: lerp(174, deep, hump(u)) }), x: 0, z, yaw })], at(0.4, yaw)];
        const script = turn ? [at(3, 0), [0.9, u => ({ pose: squat(), x: 0, z, yaw: lerp(0, 90, ease(u)) })], at(0.6, 90), ...Array.from({ length: 5 }, () => one(90)).flat(), at(1, 90)] : [at(3, 90), ...Array.from({ length: 5 }, () => one(90)).flat(), at(1, 90)];
        const pipe = new PosePipeline(), t = new WorkoutTracker('squat');
        for (const f of film(script, PHONES[phone]).frames) t.update(pipe.process(f.landmarks && f.landmarks.map(([x, y, z, visibility]) => ({ x, y, z, visibility })), f.t, FRAME.w, FRAME.h), f.t);
        return t.items.length + '+' + t.counter.misses.length;
    });
    console.log((turn ? '側面轉過來' : '一開始正面').padEnd(6, '　'), z + ' 公尺', phone.padEnd(4, '　'), DEPTHS.map((d, i) => d + '°:' + row[i]).join(' '));
}
