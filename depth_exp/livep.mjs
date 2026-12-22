// 棒式、深蹲、弓箭步：模擬的人整個流程，當下說了什麼、什麼時候、總結記了什麼：node livep.mjs <專案>
import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const W = process.argv[2], imp = p => import(pathToFileURL(join(W, p)).href), P = await imp('tests/person.mjs'), { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js');
for (const [w, mistakes] of [['plank', [null, 'sag', 'pike']], ['squat', [null, 'lean', 'heel']], ['lunge', [null, 'lean', 'knee']]]) for (const mistake of mistakes) { const row = [];
  for (const phone of ['地上', '桌上']) for (const yaw of [0, 30, 90]) { const rec = parseRecording(JSON.stringify(P.film(P.session(w, { d: 2.5, yaw, n: w === 'plank' ? 1 : 3, mistake }), P.PHONES[phone], { workout: w, fps: 15 }))), pipe = new PosePipeline(), tr = new WorkoutTracker(w), live = [];
      for (const f of rec.frames) { const p = pipe.process(f.raw, f.t, rec.meta.videoWidth, rec.meta.videoHeight), o = tr.update(p, f.t); for (const e of o.form.started) live.push(e.id + '@' + (f.t / 1000).toFixed(1)); }
      const got = {}; for (const r of tr.items) for (const e of r.errors) got[e] = (got[e] || 0) + 1; row.push(`${phone}${yaw}° ${w === 'plank' ? tr.items.map(h => Math.floor(h.seconds) + 's').join() || '-' : tr.items.length + '下'} 說[${live.join(' ')}] 記${JSON.stringify(got)}`); }
  console.log(w, mistake || '做對', row.join(' │ ')); }
