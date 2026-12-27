// 模擬的人照首頁的做法一格一格跑：卡片什麼時候會寫「還認不出來」：node simstuck.mjs <專案>
import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const W = process.argv[2], imp = p => import(pathToFileURL(join(W, p)).href);
const { ActivityMeter, ActivityDisplay } = await imp('js/analysis/activity.js'), { AutoSwitch, StuckMeter, stuckHint } = await imp('js/analysis/auto-mode.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { parseRecording } = await imp('js/data/replay-core.js');
const { film, between, ease, hump, lunge, pushup, squat, raise, FRAME, PHONES } = await imp('tests/person.mjs');
const stand = squat({ knee: 176, hands: '垂著' }), stay = (pose, sec) => [sec, () => pose], move = (a, b, sec) => [sec, u => between(a, b, ease(u))];
const reps = (n, sec, pose) => Array.from({ length: n }, () => [sec, u => pose(hump(u))]);
const SCRIPTS = {
    分腿蹲: () => [stay(stand, 1.5), move(stand, lunge({ u: 0, step: 1 }), 1), ...reps(8, 3, u => lunge({ u, step: 1 })), stay(lunge({ u: 0, step: 1 }), 1)],
    '手撐桌子 0.72': () => [stay(stand, 1.5), move(stand, pushup({ desk: 0.72 }), 1.2), ...reps(9, 2.6, bend => pushup({ desk: 0.72, bend }))],
    '手撐桌子 0.45': () => [stay(stand, 1.5), move(stand, pushup({ desk: 0.45 }), 1.2), ...reps(9, 2.6, bend => pushup({ desk: 0.45, bend }))],
    深蹲: () => [stay(stand, 1.5), ...reps(8, 3, u => squat({ knee: 176 - 116 * u }))],
    '深蹲很淺': () => [stay(stand, 1.5), ...reps(8, 3, u => squat({ knee: 176 - 40 * u }))],
    站著: () => [stay(stand, 26)],
    抬腿: () => [stay(stand, 1.5), ...reps(9, 2.6, u => raise({ u, way: '旁' }))]
};
let seed = 500;
for (const [what, make] of Object.entries(SCRIPTS)) for (const yaw of [0, 45, 90, 270]) {
    const out = [];
    for (const [name, phone] of Object.entries(PHONES)) {
        const rec = parseRecording(JSON.stringify(film(make().map(([sec, pose]) => [sec, u => ({ pose: pose(u), x: 0, z: 2.6, yaw })]), phone, { seed: seed++, workout: 'free' })));
        const pipeline = new PosePipeline(), meter = new ActivityMeter(), display = new ActivityDisplay(), auto = new AutoSwitch(), stuck = new StuckMeter();
        let r = null, first = null;
        for (const f of rec.frames) {
            const p = pipeline.process(f.raw, f.t, FRAME.w, FRAME.h), shown = display.update(meter.update(p, f.t));
            const change = auto.update(p, f.t, shown, 'free', true);
            if (change) { r = `${(f.t / 1000).toFixed(0)}s→${change.workout}`; break; }
            if (first === null && stuck.update(shown, f.t, true, !!p && p.view.view === 'side')) first = `${(f.t / 1000).toFixed(0)}s說${p.view.view === 'side' ? '選動作' : '側身'}`;
        }
        out.push(`${name} ${first ? first + ' ' : ''}${r ?? '沒開始'}`);
    }
    console.log(what.padEnd(10), String(yaw).padStart(3), out.join('｜'));
}
