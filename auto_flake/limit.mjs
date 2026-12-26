// 停頓不到多久，答案一定還是排好的那幾下？（決定 auto.test.mjs 什麼時候要求「剛好」）
//   node limit.mjs <專案> <哪一套 0 深蹲 8 下｜1 深蹲接伏地挺身｜2 深蹲接弓箭步> <每種停頓試幾次>
import { pathToFileURL } from 'node:url'; import { join } from 'node:path';
const [W, which, N] = [process.argv[2], +process.argv[3], +process.argv[4] || 100], imp = p => import(pathToFileURL(join(W, p)).href);
const { script, rep } = await imp('tests/browser/harness.mjs'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { AutoSegmenter } = await imp('js/analysis/auto-segments.js');
const stand = (id, frames) => ({ id, depth: 0, frames }), n = k => Array.from({ length: k });
const SETS = [
    [stand('squat', 120), ...n(8).flatMap(() => rep('squat', { hold: 10, rest: 20 })), stand('squat', 60)],
    [stand('squat', 120), ...n(4).flatMap(() => rep('squat', { hold: 10, rest: 20 })), stand('squat', 60), ...n(6).flatMap(() => rep('pushup', { hold: 10, rest: 20 })), stand('pushup', 30)],
    [stand('squat', 120), ...n(5).flatMap(() => rep('squat', { hold: 10, rest: 20 })), stand('squat', 30), ...n(6).flatMap(() => rep('lunge', { hold: 10, rest: 20 })), stand('lunge', 60)]
];
const F = script(SETS[which]).map(f => f.map(([x, y, z, visibility]) => ({ x, y, z, visibility })));
let seed = 7 + which; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const want = ['squat8', 'squat4→pushup6', 'squat5→lunge6'][which], step = 1000 / 30;
for (const ms of [0, 100, 150, 200, 250, 300, 400]) {
    let bad = 0; const tally = {};
    for (let k = 0; k < N; k++) {
        const pipe = new PosePipeline(), seg = new AutoSegmenter(), at = rnd() * F.length * step; let t = 0, done = false;
        while (true) {
            const i = Math.floor(t / step); if (i >= F.length) break;
            seg.update(pipe.process(F[i], t, 640, 480), t);
            t += 33 + 17 * rnd(); if (!done && t >= at) { t += ms; done = true; }
        }
        const got = seg.done().map(s => s.workout + s.items.length).join('→'); if (got !== want) { bad++; tally[got] = (tally[got] || 0) + 1; }
    }
    console.log(want, '停', String(ms).padStart(3), '毫秒：不對', bad + '/' + N, JSON.stringify(tally));
}
