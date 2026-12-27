// 兩個版本數到幾下：node cmp.mjs <甲> <乙> <資料夾> <檔名規則> <動作>
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readFileSync, readdirSync } from 'node:fs';
const [, , A, B, DIR, RE, ID = 'squat'] = process.argv, re = new RegExp(RE), SHOW = +(process.env.SHOW || 0);
const load = async W => { const imp = p => import(pathToFileURL(join(W, p)).href); return { ...(await imp('js/data/replay-core.js')), ...(await imp('js/skeleton/pipeline.js')), ...(await imp('js/analysis/tracker.js')), ...(await imp('js/ai/models.js')) }; };
const L = [await load(A), await load(B)]; let files = 0; const sum = [0, 0], list = [];
for (const f of readdirSync(DIR).sort()) { if (!re.test(f)) continue; files++; const text = readFileSync(join(DIR, f), 'utf8');
  const got = L.map(M => { const r = M.parseRecording(text), pipe = new M.PosePipeline(), t = new M.WorkoutTracker(ID); pipe.nearByFacing = !M.seesOcclusion(M.keyOfFile(r.meta.model)); for (const q of r.frames) t.update(pipe.process(q.raw, q.t, r.meta.videoWidth, r.meta.videoHeight), q.t); return t.items; });
  got.forEach((x, i) => { sum[i] += x.length; }); if (got[0].length !== got[1].length) list.push(f + ' ' + got.map(x => x.length).join('→') + ' ' + got[1].filter(r => !got[0].some(q => Math.abs(q.end - r.end) < 0.3)).map(r => r.start.toFixed(1) + '-' + r.end.toFixed(1) + (r.front ? '正' : '')).join(' ')); }
console.log(DIR.split('/').slice(-2).join('/'), RE, ID, '檔', files, '數到', sum.join(' → '), '不一樣的', list.length, '段'); if (SHOW) console.log(list.slice(0, SHOW).join('\n'));
