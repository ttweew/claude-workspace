// 面對手機要蹲到膝蓋幾度才數得到：手機四種高度（模擬的人）
import { pathToFileURL } from 'node:url'; const P = process.argv[2], im = f => import(pathToFileURL(P + '/' + f).href);
const { WorkoutTracker } = await im('js/analysis/tracker.js'), { PosePipeline } = await im('js/skeleton/pipeline.js'), { parseRecording } = await im('js/data/replay-core.js'), { squat, film, hump, PHONES, FRAME } = await im('tests/person.mjs');
for (const [where, phone] of Object.entries(PHONES)) { const line = [];
    for (const knee of [90, 95, 100, 105, 108, 110, 112, 115, 118, 120, 125, 130]) { let n = 0; for (const z of [2.2, 2.6, 3]) for (const seed of [1, 2]) { const A = { x: 0, z, yaw: 90 }, s = [[1.5, () => ({ pose: squat({ knee: 174 }), ...A })]]; for (let i = 0; i < 5; i++) s.push([1.8, u => ({ pose: squat({ knee: 174 - (174 - knee) * hump(u) }), ...A })], [0.5, () => ({ pose: squat({ knee: 174 }), ...A })]); s.push([1, () => ({ pose: squat({ knee: 174 }), ...A })]);
        const rec = parseRecording(JSON.stringify(film(s, phone, { seed }))), pipe = new PosePipeline(), t = new WorkoutTracker('squat'); for (const f of rec.frames) t.update(pipe.process(f.raw, f.t, FRAME.w, FRAME.h), f.t); n += t.items.length; } line.push(knee + '°:' + n + '/30'); }
    console.log(where, line.join('  ')); }
