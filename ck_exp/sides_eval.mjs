// 用網站真正的程式：弓箭步左右看得出幾下、幾組比得出來、最少幾 %。node sides_eval.mjs <專案> <資料夾>
import { pathToFileURL } from 'node:url'; import { join } from 'node:path'; import { readdirSync, readFileSync } from 'node:fs';
const [W, dir] = process.argv.slice(2), imp = p => import(pathToFileURL(join(W, p)).href);
const { seesOcclusion, keyOfFile } = await imp('js/ai/models.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { parseRecording } = await imp('js/data/replay-core.js'), { sidesOf, compareSides } = await imp('js/analysis/sides.js');
const kind = { 側面: [], 正面: [], 都有: [] }; let none = 0, all = 0;
for (const e of ['_A.json', '_B.json']) { let ok = 0, bad = 0, no = 0, six = 0, two = 0, n = 0;
  for (const f of readdirSync(dir).filter(x => /lunge/.test(x) && x.endsWith(e)).sort()) {
    const rec = parseRecording(readFileSync(join(dir, f), 'utf8')), pipe = new PosePipeline(), t = new WorkoutTracker('lunge'); pipe.nearByFacing = !seesOcclusion(keyOfFile(rec.meta.model));
    for (const g of rec.frames) t.update(pipe.process(g.raw, g.t, rec.meta.videoWidth, rec.meta.videoHeight), g.t);
    const q = t.items.map(r => (r.lead === 'LEFT' ? 1 : r.lead === 'RIGHT' ? -1 : 0)), c = [1, -1].map(k => q.filter((v, i) => v && v === (i % 2 ? -k : k)).length), k = c[0] >= c[1] ? 1 : -1;
    q.forEach((v, i) => { if (!v) no++; else if (v === (i % 2 ? -k : k)) ok++; else bad++; }); n++; all++;
    if (sidesOf(t.items.slice(0, 6))) six++; const l = t.items.slice(0, 6).filter(r => r.lead === 'LEFT').length, r6 = t.items.slice(0, 6).filter(r => r.lead === 'RIGHT').length; if (l >= 2 && r6 >= 2) two++;
    const x = sidesOf(t.items), fr = t.items.filter(r => r.front).length; if (!x) { none++; continue; }
    kind[!fr ? '側面' : fr === t.items.length ? '正面' : '都有'].push(compareSides(x).ratio);
  }
  console.log(e, '照輪流', ok, '不照', bad, '看不出', no, '共', ok + bad + no, (ok / (ok + bad + no) * 100).toFixed(1) + '%｜前 6 下左右各 3 下', six + '／' + n, '各 2 下', two); }
for (const [k, v] of Object.entries(kind)) console.log(k, v.length, '組，最少', Math.min(...v) + '%', '不到 80 的', v.filter(x => x < 80).length); console.log('比不了', none, '／', all);
