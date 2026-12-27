// 背對手機、手撐椅子做到提示出現，照著提示轉成側面繼續做：多久開始數、數幾下：node turn.mjs <專案>
import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const W = process.argv[2], imp = p => import(pathToFileURL(join(W, p)).href);
const { ActivityMeter, ActivityDisplay } = await imp('js/analysis/activity.js'), { AutoSwitch, StuckMeter } = await imp('js/analysis/auto-mode.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { parseRecording } = await imp('js/data/replay-core.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js');
const { film, between, ease, hump, pushup, squat, walk, lunge, FRAME, PHONES } = await imp('tests/person.mjs');
const stand = squat({ knee: 176, hands: '垂著' });
let seed = 900;
for (const [what, low, rep] of [['手撐椅子', u => pushup({ desk: 0.45, bend: u }), 2.6], ['手撐桌子', u => pushup({ desk: 0.72, bend: u }), 2.6]]) for (const [from, to] of [[270, 180], [270, 0], [90, 180], [90, 0]]) {
    const out = [];
    for (const [name, phone] of Object.entries(PHONES)) {
        const at = yaw => ({ x: 0, z: 2.6, yaw }), s = [[1.5, () => ({ pose: stand, ...at(from) })], [1.2, u => ({ pose: between(stand, low(0), ease(u)), ...at(from) })]];
        for (let i = 0; i < 6; i++) s.push([rep, u => ({ pose: low(hump(u)), ...at(from) })]);
        s.push([1, u => ({ pose: between(low(0), stand, ease(u)), ...at(from) })], [1.5, u => ({ pose: walk(u * 8, 0.4), ...at(from + (((to - from + 540) % 360) - 180) * u) })], [1.2, u => ({ pose: between(stand, low(0), ease(u)), ...at(to) })]);
        const t0 = s.reduce((a, [x]) => a + x, 0);
        for (let i = 0; i < 6; i++) s.push([rep, u => ({ pose: low(hump(u)), ...at(to) })]);
        const rec = parseRecording(JSON.stringify(film(s, phone, { seed: seed++, workout: 'free' })));
        const pipeline = new PosePipeline(), meter = new ActivityMeter(), display = new ActivityDisplay(), auto = new AutoSwitch(), stuck = new StuckMeter();
        let cur = 'free', tracker = null, told = null, started = null;
        for (const f of rec.frames) {
            const p = pipeline.process(f.raw, f.t, FRAME.w, FRAME.h);
            if (tracker) tracker.update(p, f.t);
            const shown = display.update(meter.update(p, f.t)), change = auto.update(p, f.t, shown, cur, true);
            if (change) { cur = change.workout; tracker = new WorkoutTracker(cur); for (const x of change.frames) tracker.update(x.processed, x.now); meter.reset(); display.reset(); started ??= `${(f.t / 1000 - t0).toFixed(1)}s→${cur}`; }
            if (told === null && cur === 'free' && stuck.update(shown, f.t, true, !!p && p.view.view === 'side')) told = (f.t / 1000).toFixed(0);
        }
        out.push(`${name} 提示${told ?? '沒有'}｜${started ?? '沒開始'} ${tracker ? tracker.items.length + ' 下' : ''}`);
    }
    console.log(what, from, '→', to, out.join('　'));
}
