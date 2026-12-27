// 跪姿棒式：小腿翹幾度，10 秒計到幾秒、有幾格寫塌腰／屁股太高
import { pathToFileURL } from 'node:url';
import { film, PHONES, FRAME, kneelPlank } from './person_x.mjs';
const wt = process.argv[2], at = p => import(pathToFileURL(`${wt}/${p}`)), rad = d => d * Math.PI / 180, D = 2.6;
const { PosePipeline } = await at('js/skeleton/pipeline.js'), { WorkoutTracker } = await at('js/analysis/tracker.js'), { parseRecording } = await at('js/data/replay-core.js');
let seed = 40;
for (const [view, yaws] of Object.entries({ 側面: [0, 180], 斜: [45, 135], 正面: [90] })) {
    const row = [];
    for (const shin of [4, 10, 15, 20, 25, 30, 40, 60, 90]) {
        const secs = []; let red = 0;
        for (const phone of Object.values(PHONES)) for (const yaw of yaws) {
            const pose = kneelPlank({ shin }), script = [[10, () => ({ pose, x: -Math.cos(rad(yaw)) * 0.65, z: D + Math.sin(rad(yaw)) * 0.65, yaw })]];
            const rec = parseRecording(JSON.stringify(film(script, phone, { seed: seed++, workout: 'plank' }))), pipe = new PosePipeline(), tr = new WorkoutTracker('plank');
            let last = null;
            for (const fr of rec.frames) { const q = tr.update(pipe.process(fr.raw, fr.t, FRAME.w, FRAME.h), fr.t); if (q && q.form && q.form.errors && q.form.errors.length) red++; last = q; }
            const c = tr.counter; secs.push(c.current ? c.current.ms / 1000 : tr.items.reduce((a, x) => a + x.seconds, 0));
        }
        row.push(`${shin}°: ${secs.map(v => v.toFixed(0)).join(' ')} 秒${red ? '，紅字 ' + red + ' 格' : ''}`);
    }
    console.log(view + '\n   ' + row.join('\n   '));
}
