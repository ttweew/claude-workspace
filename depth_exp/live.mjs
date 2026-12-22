// 只數次數的伏地挺身：當下畫面說的錯、總結記下來的錯：node live.mjs <專案>
import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const W = process.argv[2], imp = p => import(pathToFileURL(join(W, p)).href), P = await imp('tests/person.mjs'), { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js');
for (const mistake of [null, 'sag', 'pike']) for (const phone of ['地上', '椅子上', '桌上']) { const row = [];
    for (const yaw of [0, 15, 345, 30, 330, 45, 315, 60, 90]) { const rec = parseRecording(JSON.stringify(P.film(P.session('pushup', { d: 2.5, yaw, n: 3, mistake }), P.PHONES[phone], { workout: 'pushup', fps: 15 }))), pipe = new PosePipeline(), tr = new WorkoutTracker('pushup');
        const live = {}; for (const f of rec.frames) { const p = pipe.process(f.raw, f.t, rec.meta.videoWidth, rec.meta.videoHeight), o = tr.update(p, f.t); for (const e of o.form ? o.form.started || [] : o.started || []) live[e.id] = (live[e.id] || 0) + 1; }
        const got = {}; for (const r of tr.items) for (const e of r.errors) got[e] = (got[e] || 0) + 1; row.push(`${yaw}°:${tr.items.length}下/只數${tr.items.filter(r => r.front).length} 說${Object.entries(live).map(([k, v]) => k + v).join('+') || '-'} 記${Object.entries(got).map(([k, v]) => k + v).join('+') || '-'}`); }
    console.log((mistake || '做對').padEnd(5), phone.padEnd(4), row.join(' │ ')); }
