// 每秒幾格、真的下去幾秒 → 網站量到「下去幾秒」：node fast_sim.mjs <專案> <動作,…>（模擬的人，和網站同一套平滑、計次、分段）
import { join } from 'node:path';
const root = process.argv[2], up = p => import('file://' + join(root, p));
const { film, FRAME, lunge, squat, pushup, PHONES } = await up('tests/person.mjs'), { PosePipeline } = await up('js/skeleton/pipeline.js'), { WorkoutTracker } = await up('js/analysis/tracker.js');
const { dropped } = await up('js/analysis/phases.js');
const ease = u => u * u * (3 - 2 * u);
const POSE = { lunge: u => lunge({ u, front: 'LEFT', drop: 0.34 }), squat: u => squat({ knee: 174 - 110 * u }) };
const make = (id, down) => { const at = u => ({ pose: POSE[id](u), x: 0, z: 2.8, yaw: 0 });
    return film([[2.5, () => at(0)], ...Array.from({ length: 4 }, () => [[down, u => at(ease(u))], [0.3, () => at(1)], [0.9, u => at(1 - ease(u))], [0.9, () => at(0)]]).flat(), [2.5, () => at(0)]], PHONES.桌上, { workout: id }).frames; };
const q = (a, p) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))] : NaN; };
for (const id of (process.argv[3] || 'lunge,squat').split(',')) {
    console.log('== ' + id + '：量到的下去幾秒（中位，最少～最多）｜說太快的比例');
    for (const down of [0.2, 0.3, 0.4, 0.5, 0.7]) {
        const frames = make(id, down), out = [];
        for (const fps of [30, 20, 15, 12, 10, 8, 6]) {
            const got = [], fast = [];
            for (let phase = 0; phase < 5; phase++) for (const jitter of [0, 0.25]) {
                const pipeline = new PosePipeline(), tracker = new WorkoutTracker(id); let next = phase / 5 * 1000 / fps, seed = 7 + phase; const items = [];
                const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
                for (const f of frames) { if (f.t < next - 1e-6) continue; next = Math.max(next + 1000 / fps * (1 + jitter * (rnd() * 2 - 1)), f.t + 1);
                    const r = tracker.update(pipeline.process(f.landmarks && f.landmarks.map(([x, y, z, visibility]) => ({ x, y, z, visibility })), f.t, FRAME.w, FRAME.h), f.t); if (r.done) items.push(r.done); }
                for (const x of items) if (x.phases && Number.isFinite(x.phases.down)) { got.push(x.phases.drop ?? x.phases.down); fast.push(dropped(id, x)); }
            }
            out.push(fps + '格 ' + q(got, 0.5).toFixed(2) + '（' + q(got, 0).toFixed(2) + '～' + q(got, 1).toFixed(2) + '）' + Math.round(100 * fast.filter(Boolean).length / (fast.length || 1)) + '%/' + got.length);
        }
        console.log('真的 ' + down + ' 秒：' + out.join('｜'));
    }
}
