// 正面計次為什麼不算：印出 FrontCounter 每一次開始、結束、丟掉的原因
import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
import * as M from './sim.mjs'; import { flow } from './flows.mjs';
const [, , W, w, phone, d, yaw, kind = 'good'] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { FrontCounter, HIP_RULES } = await imp('js/analysis/front-count.js');
const id = w === 'split' ? 'lunge' : w, r = M.record(flow(w, { d: +d, yaw: +yaw, n: 4, kind }), M.PHONES[phone], { workout: id });
const parsed = parseRecording(JSON.stringify(r.rec)), pipe = new PosePipeline(), c = new FrontCounter(HIP_RULES[id]);
const f2 = v => v === null || v === undefined || Number.isNaN(v) ? '-' : v.toFixed(3);
for (const m of ['moved', 'finish', 'standing', 'reset']) { const old = c[m].bind(c); c[m] = (...a) => { const low = c.low, before = c.top && { ...c.top }; const v = old(...a); if (m === 'moved' && v) { const row = a[0], from = c.track.find(x => x.t >= low.start); console.log('    ✕ moved', '軀幹', f2(row.torso / from.torso), '肩', f2(row.wide / from.wide), '腿縮', low.seen ? f2(before.leg - low.seen.leg) : '-', '屁股', low.seen ? f2(low.seen.y - before.y) : '-'); } if (m === 'finish' && !v) console.log('    ✕ 太快'); if (m === 'reset') console.log('    重來'); return v; }; }
let wasLow = false, next = 0;
parsed.frames.forEach((f, i) => {
    const p = pipe.process(f.raw, f.t, r.w, r.h), o = c.update(p ? p.landmarks : null, f.t), t = (f.t / 1000).toFixed(2), row = c.track.at(-1);
    if (!!c.low !== wasLow) { wasLow = !!c.low; console.log(t, '段' + r.marks[i].seg, wasLow ? '▼ 開始' : '▲ 結束', 'top', c.top ? f2(c.top.y) : '-', 'hip', row ? f2(row.hip) : '-', 'leg', f2(c.leg)); }
    if (o.rep) console.log(t, '● 算一下', JSON.stringify(o.rep));
    if (f.t >= next) { next = f.t + 500; const tall = c.tall; console.log(t, '段' + r.marks[i].seg, p ? '' : '沒人', row ? `hip ${f2(row.hip)} leg ${f2(row.leg)} torso ${f2(row.torso)} wide ${f2(row.wide)} still ${row.still}` : '', '｜ tall', tall ? `leg ${f2(tall.leg)} torso ${f2(tall.torso)} wide ${f2(tall.wide)}` : '-', 'leg', f2(c.leg), 'top', c.top ? f2(c.top.y) : '-', 'settled', c.settled, 'ratio', f2(o.ratio)); }
});
