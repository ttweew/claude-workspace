// 日常的動作：打開 AI 全自動（還沒開始數），會不會自己開始數、數到幾下。node daily.mjs <有 kneel 的專案> <模型.json…>
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readFileSync } from 'node:fs';
const [, , W, ...M] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href), P = await imp('tests/person.mjs'), { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { AutoSegmenter } = await imp('js/analysis/auto-segments.js'), { ActivityMeter } = await imp('js/analysis/activity.js');
const stand = P.squat({ knee: 176, hands: '垂著' }), mv = (a, b, s) => [s, u => P.between(a, b, P.ease(u))], st = (p, s) => [s, () => p], walk = s => [s, u => P.walk(u * 6 * s, 0.5)];
const half = (f, lean, hand) => P.kneel({ front: f, lean, hand }), up = f => P.lunge({ u: 0, step: 0.7, split: 0.6, front: f });
const DO = {
  '繫鞋帶': f => [st(stand, 3), mv(stand, up(f), .6), mv(up(f), half(f, 45), .9), st(half(f, 45), 5), mv(half(f, 45), up(f), .9), mv(up(f), stand, .5), st(stand, 4)],
  '一腳往前撿東西 2 次': f => [0, 1].flatMap(() => [st(stand, 2.5), mv(stand, P.lunge({ u: .8, step: 1, split: .7, lean: 45, front: f }), 1), st(P.lunge({ u: .8, step: 1, split: .7, lean: 45, front: f }), .5), mv(P.lunge({ u: .8, step: 1, split: .7, lean: 45, front: f }), stand, 1)]).concat([st(stand, 3)]),
  '蹲下撿東西 2 次': () => [0, 1].flatMap(() => [st(stand, 2.5), mv(stand, P.squat({ knee: 70, lean: 45 }), 1), st(P.squat({ knee: 70, lean: 45 }), .5), mv(P.squat({ knee: 70, lean: 45 }), stand, 1)]).concat([st(stand, 3)]),
  '弓箭步拉筋不動': f => { const s = P.lunge({ u: .4, step: 1, split: .8, hands: '叉腰', front: f }); return [st(stand, 3), mv(stand, s, 1), st(s, 10), mv(s, stand, 1), st(stand, 3)]; },
  '手撐桌子休息': () => { const d = P.pushup({ bend: 0, desk: .72 }); return [st(stand, 3), mv(stand, d, 1.2), st(d, 9), mv(d, stand, 1.2), st(stand, 3)]; },
  '坐下、站起來': () => { const s = P.squat({ knee: 88, lean: 10, hands: '抱胸' }); return [st(stand, 3), mv(stand, s, 1.3), st(s, 6), mv(s, stand, 1.3), st(stand, 4)]; },
  '原地踏步': () => [st(stand, 3), ...Array.from({ length: 12 }, (_, i) => [0.9, u => P.raise({ u: P.hump(u), way: '踏', high: 75, side: i % 2 ? 'LEFT' : 'RIGHT' })]), st(stand, 3)],
  '走來走去': () => [st(stand, 2), walk(12), st(stand, 2)],
  '拉大腿前側': f => [st(stand, 3), mv(stand, P.raise({ u: 1, way: '拉', side: f }), 1), st(P.raise({ u: 1, way: '拉', side: f }), 6), mv(P.raise({ u: 1, way: '拉', side: f }), stand, 1), st(stand, 3)]
};
for (const m of M) { const model = JSON.parse(readFileSync(m, 'utf8')), out = []; let seed = 900;
  for (const [name, make] of Object.entries(DO)) { let n = 0; const sw = {}, reps = {};
    for (const cam of Object.values(P.PHONES)) for (const yaw of [0, 30, 60, 90, 150, 180, 270]) for (const f of ['LEFT', 'RIGHT']) { const rec = parseRecording(JSON.stringify(P.film(make(f).map(([s, p]) => [s, u => ({ pose: p(u), x: 0, z: 2.6, yaw })]), cam, { seed: seed++, workout: 'free' }))), pipe = new PosePipeline(), seg = new AutoSegmenter(); seg.meter = new ActivityMeter(model); let cur = 'free';
      for (const q of rec.frames) { seg.update(pipe.process(q.raw, q.t, P.FRAME.w, P.FRAME.h), q.t); if (seg.current !== cur) { cur = seg.current; sw[cur] = (sw[cur] || 0) + 1; } } n++; for (const s of seg.done()) if (s.items.length) reps[s.workout] = (reps[s.workout] || 0) + s.items.length; }
    out.push(`${name} ${Object.keys(sw).length ? JSON.stringify(sw) : '0'}/${n}${Object.keys(reps).length ? ' 數到' + JSON.stringify(reps) : ''}`); }
  console.log(m.split('/').pop() + '\n   ' + out.join('\n   ')); }
