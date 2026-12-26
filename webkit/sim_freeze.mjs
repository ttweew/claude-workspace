// 「運動完的總結」那個測試的骨架：畫面在第幾秒停住多久，會少數一下（停住的時間那幾格網站都沒看到）
const R = process.argv[2];
const { script, rep } = await import(R + '/tests/browser/harness.mjs');
const { PosePipeline } = await import(R + '/js/skeleton/pipeline.js');
const { WorkoutTracker } = await import(R + '/js/analysis/tracker.js');
const F = script([{ id: 'squat', depth: 0, frames: 60 }, ...[1, 2, 3, 4, 5, 6].flatMap(() => rep('squat', { rest: 30 }))]);
const run = (from, hold, dt = 34) => { const pipe = new PosePipeline(), tr = new WorkoutTracker('squat'); let n = 0;
    for (let t = 0; ; ) { const f = F[Math.floor(t / (1000 / 30))]; if (!f) break;
        const r = tr.update(pipe.process(f.map(([x, y, z, visibility]) => ({ x, y, z, visibility })), Math.round(t), 640, 480), Math.round(t)); if (r.done) n++;
        t += dt; if (t >= from && t - dt < from) t += hold; }
    return n; };
console.log('一開始就停：', [500, 1000, 1500, 2000, 2500, 3000, 3500].map(h => h + 'ms→' + run(1, h)).join('  '));
for (const h of [500, 800, 1000, 1500, 2000]) { const bad = []; for (let s = 1000; s < 20000; s += 250) if (run(s, h) < 6) bad.push((s / 1000).toFixed(2)); console.log('中間停', h, 'ms，會少數的開始時間：', bad.length, '/ 76', bad.slice(0, 14).join(' ')); }
console.log('每秒幾格：', [100, 150, 200, 250, 300, 400].map(d => Math.round(1000 / d) + '格→' + run(1e9, 0, d)).join('  '));
