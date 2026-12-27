// 跪姿伏地挺身：小腿翹幾度 × 做多快（側面、四種手機高度）：幾下、被說塌腰幾下、寫「（跪姿）」幾下
import { pathToFileURL } from 'node:url';
import { film, PHONES, FRAME, ease } from './person_x.mjs';
import { kneePushup } from './moves.mjs';
const wt = process.argv[2], at = p => import(pathToFileURL(`${wt}/${p}`)), rad = d => d * Math.PI / 180, D = 2.6;
const { PosePipeline } = await at('js/skeleton/pipeline.js'), { WorkoutTracker } = await at('js/analysis/tracker.js'), { parseRecording } = await at('js/data/replay-core.js');
const place = (pose, yaw) => ({ pose, x: -Math.cos(rad(yaw)) * 0.35, z: D + Math.sin(rad(yaw)) * 0.35, yaw });
const PACE = { 快: [0.7, 0, 0.7], 一般: [1.1, 0.1, 1], 慢: [2, 0.3, 2], '下去 5 秒': [5, 0.3, 1.2] };
let seed = 40;
for (const [pn, [d, s, u]] of Object.entries(PACE)) {
    const row = [];
    for (const shin of [4, 10, 15, 20, 25, 30, 40, 60, 90]) {
        let n = 0, sag = 0, pike = 0, kneel = 0, want = 0, live = 0;
        for (const phone of Object.values(PHONES)) for (const yaw of [0, 180]) {
            const all = d + s + u, f = v => { const t = v * all; return t < d ? ease(t / d) : t < d + s ? 1 : 1 - ease((t - d - s) / u); };
            const reps = pn.startsWith('下去') ? 4 : 5, top = [0.5, () => place(kneePushup({ shin }), yaw)];
            const script = [[1.8, top[1]], ...Array.from({ length: reps }, () => [[all, v => place(kneePushup({ bend: f(v), shin }), yaw)], top]).flat(), [0.8, top[1]]];
            const rec = parseRecording(JSON.stringify(film(script, phone, { seed: seed++, workout: 'pushup' }))), pipe = new PosePipeline(), tr = new WorkoutTracker('pushup');
            for (const fr of rec.frames) { const q = tr.update(pipe.process(fr.raw, fr.t, FRAME.w, FRAME.h), fr.t); if (q && q.form && q.form.errors && q.form.errors.some(e => (e.id || e) === 'sag')) live++; }
            want += reps; n += tr.items.length;
            for (const it of tr.items) { if ((it.errors || []).includes('sag')) sag++; if ((it.errors || []).includes('pike')) pike++; if (it.kneel) kneel++; }
        }
        row.push(`${shin}°: ${n}/${want} 塌腰${sag} 太高${pike} 跪姿${kneel}`);
    }
    console.log(pn + '\n   ' + row.join('\n   '));
}
