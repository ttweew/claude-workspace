// 事後：正面、斜側面漏掉的那幾下，FrontCounter 為什麼沒有數（哪一個條件擋掉）
import { pathToFileURL } from 'node:url'; import { readFile } from 'node:fs/promises'; import { join } from 'node:path';
const [, , P, D, NAME, w = 'squat', from = 0, to = 1e9] = process.argv, im = f => import(pathToFileURL(P + '/' + f).href);
const { parseRecording } = await im('js/data/replay-core.js'), { PosePipeline } = await im('js/skeleton/pipeline.js'), { WORKOUTS } = await im('js/analysis/workouts.js');
const s = JSON.parse(await readFile(join(D, 'sets.json'), 'utf8')).find(x => x.name === NAME), p = parseRecording(await readFile(join(D, 'rec', NAME + '.json'), 'utf8'));
const pipe = new PosePipeline(), c = WORKOUTS[w].create(), F = c.front, n2 = v => (v == null ? '—' : v.toFixed(2));
const moved = F.moved.bind(F), standing = F.standing.bind(F); let note = [];
F.moved = row => { const low = F.low, top = F.top, from = F.track.find(x => x.t >= low.start), torso = row.torso / from.torso, wide = row.wide / from.wide, r = moved(row); const drop = low.seen ? low.seen.y - top.y : 0;
  note.push(`回來：${r ? '不算' : '算'} 往下 ${n2((low.y - top.y) / F.leg)} 軀幹 ${n2(torso)} 肩 ${n2(wide)} 最低時軀幹 ${n2(low.torso / from.torso)} 看得到腳踝那格往下 ${n2(drop / F.leg)} 腿短了 ${low.seen ? n2((top.leg - low.seen.leg) / F.leg) : '—'} 要 ${n2(F.rule.legs * drop / F.leg)}`); return r; };
F.standing = row => { const had = !!F.low, y = had ? (F.low.y - F.top.y) / F.leg : 0, r = standing(row); if (r && had) { const low = F.low; note.push(`站好了：往下 ${n2(y)} 看得到腳踝那格的腿 ${low.seen ? n2(low.seen.leg / Math.min(F.top.leg, row.leg)) : '—'}`); } return r; };
let reps = 0; p.frames.forEach((f, i) => { note = []; const q = pipe.process(f.raw, f.t, p.meta.videoWidth, p.meta.videoHeight), r = c.update(q, f.t), row = F.track[F.track.length - 1]; const fr = i + s.from; if (fr < +from || fr > +to) return; const lab = s.reps.findIndex(x => fr >= x.first && fr <= x.last);
  if (note.length || r.rep || i % 15 === 0) console.log(fr, '第' + (lab + 1) + '下', q ? q.view.view : '沒人', 'hip', row && n2(row.hip), 'leg', row && n2(row.leg), '記的腿', n2(F.leg), 'torso', row && n2(row.torso), 'wide', row && n2(row.wide), 'top', F.top && n2(F.top.y), 'tall', F.tall && `${n2(F.tall.leg)}/${n2(F.tall.torso)}/${n2(F.tall.wide)}`, row && row.still ? '不動' : '', F.low ? '低' : '', r.rep ? '★' + (r.rep.front ? '只數次數' : '角度') : '', note.join('；')); });
