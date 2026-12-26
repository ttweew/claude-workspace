// AI 全自動「深蹲 5 下 → 弓箭步 6 下」（tests/browser/auto.test.mjs 那一項）：不開瀏覽器，照網站自己的程式跑，電腦慢的時候會不會少數
//   node sim.mjs <專案> [幾次]；每一格的骨架照真的時間拿（假的 AI：第一格開始，每 1000/30 毫秒換下一格）
import { pathToFileURL } from 'node:url'; import { join } from 'node:path';
const W = process.argv[2], N = +(process.argv[3] || 60), imp = p => import(pathToFileURL(join(W, p)).href);
const { script, rep } = await imp('tests/browser/harness.mjs'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { AutoSegmenter } = await imp('js/analysis/auto-segments.js');
const stand = (id, frames) => ({ id, depth: 0, frames });
const F = script([stand('squat', 120), ...[1, 2, 3, 4, 5].flatMap(() => rep('squat', { hold: 10, rest: 20 })), stand('squat', 30), ...[1, 2, 3, 4, 5, 6].flatMap(() => rep('lunge', { hold: 10, rest: 20 })), stand('lunge', 60)])
    .map(f => f.map(([x, y, z, visibility]) => ({ x, y, z, visibility }))), world = f => f.map(p => ({ x: p.x - 0.5, y: p.y - 0.5, z: 0 }));
let seed = 11; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const show = process.env.SHOW;
for (const fps of [30, 25, 20, 16, 13, 10, 8, 6, 5]) {
    const tally = {};
    for (let k = 0; k < N; k++) {
        const pipe = new PosePipeline(), seg = new AutoSegmenter(); let t = 0, sw = [], cur = seg.current;
        while (true) {
            const i = Math.floor(t / (1000 / 30)); if (i >= F.length) break;
            const lm = F[i], r = pipe.process(lm, t, 640, 480) ?? null;
            seg.update(r, t); if (seg.current !== cur) { cur = seg.current; sw.push((t / 1000).toFixed(1) + cur); }
            t += 1000 / fps * (0.75 + 0.5 * rnd());
        }
        const got = seg.done().map(s => s.workout + s.items.length).join('→'); tally[got] = (tally[got] || 0) + 1;
        if (show && +show === fps && k < 3) console.log(got, sw.join(' '));
    }
    console.log(String(fps).padStart(2), '格', Object.entries(tally).sort((a, b) => b[1] - a[1]).map(([a, b]) => a + ' ×' + b).join('   '));
}
