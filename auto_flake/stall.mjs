// AI 全自動「深蹲 5 下 → 弓箭步 6 下」（tests/browser/auto.test.mjs 那一項）：不開瀏覽器，照網站自己的程式跑，電腦慢的時候會不會少數
//   node sim.mjs <專案> [幾次]；每一格的骨架照真的時間拿（假的 AI：第一格開始，每 1000/30 毫秒換下一格）
import { pathToFileURL } from 'node:url'; import { join } from 'node:path';
const W = process.argv[2], N = +(process.argv[3] || 60), imp = p => import(pathToFileURL(join(W, p)).href);
const { script, rep } = await imp('tests/browser/harness.mjs'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { AutoSegmenter } = await imp('js/analysis/auto-segments.js');
const stand = (id, frames) => ({ id, depth: 0, frames });
const F = script([stand('squat', 120), ...[1, 2, 3, 4, 5].flatMap(() => rep('squat', { hold: 10, rest: 20 })), stand('squat', 30), ...[1, 2, 3, 4, 5, 6].flatMap(() => rep('lunge', { hold: 10, rest: 20 })), stand('lunge', 60)])
    .map(f => f.map(([x, y, z, visibility]) => ({ x, y, z, visibility }))), world = f => f.map(p => ({ x: p.x - 0.5, y: p.y - 0.5, z: 0 }));
let seed = 11; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
// 每秒 20 格，弓箭步做到一半電腦整個停住一次（停多久 × 隨機的時間點）：最後數到幾下
const LUNGE_FROM = (120 + 5 * 92 + 30) / 30 * 1000, LUNGE_TO = LUNGE_FROM + 6 * 92 / 30 * 1000;
for (const ms of [300, 600, 900, 1200, 1400, 1600, 2000, 3000]) {
    const tally = {};
    for (let k = 0; k < N; k++) {
        const pipe = new PosePipeline(), seg = new AutoSegmenter(), at = LUNGE_FROM + rnd() * (LUNGE_TO - LUNGE_FROM); let t = 0, done = false;
        while (true) {
            const i = Math.floor(t / (1000 / 30)); if (i >= F.length) break;
            const lm = F[i]; seg.update(pipe.process(lm, t, 640, 480) ?? null, t);
            t += 50 * (0.75 + 0.5 * rnd()); if (!done && t >= at) { t += ms; done = true; }
        }
        const got = seg.done().map(s => s.workout + s.items.length).join('→'); tally[got] = (tally[got] || 0) + 1;
    }
    console.log('停 ' + String(ms).padStart(4) + ' 毫秒', Object.entries(tally).sort((a, b) => b[1] - a[1]).map(([a, b]) => a + ' ×' + b).join('   '));
}
