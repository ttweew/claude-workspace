// EC3D 棒式塌腰的每一段：每一格看不看得出跪不跪、腰的數字
import { readFile } from 'node:fs/promises';
const R = '/home/user/claude-workspace', S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad', imp = p => import(R + '/' + p);
const { toRecording, LABELS, WORKOUT_OF, VIEW } = await imp('tools/ec3d-convert.mjs');
const { subjectCodes } = await imp('tools/ec3d.mjs');
const F = await imp('js/analysis/form.js');
const { analyzeRecording } = await imp('js/data/replay-core.js');
const ec = JSON.parse(await readFile(S + '/ec3d-data2/ec3d.json', 'utf8')), list = Array.isArray(ec) ? ec : ec.sequences, codes = subjectCodes(list);
const orig = F.FormChecker.prototype.update; let log = null;
F.FormChecker.prototype.update = function (pose, ...a) { const r = orig.call(this, pose, ...a); if (log && pose && r.m) { const q = F.measure(pose, this.tilt); log.push({ kneel: r.m.kneel, now: q.kneelNow, sag: r.m.sag, raw: q.sag, rawKnee: q.sagKnee, lying: q.lying }); } return r; };
for (const seq of list) {
  if (WORKOUT_OF.get(seq.exercise) !== 'plank') continue; const info = LABELS.get(seq.exercise).get(seq.label); if (!['sag', 'good', 'pike'].includes(info.truth)) continue;
  log = []; const r = await analyzeRecording(toRecording(seq, {}), VIEW.width, VIEW.height, { workout: 'plank' }); const L = log; log = null;
  const it = r.reps[0], c = k => L.filter(x => x.kneel === k).length, med = a => { a = a.filter(Number.isFinite).sort((x, y) => x - y); return a.length ? a[a.length >> 1] : null; };
  console.log(info.truth, codes.get(seq.subject), '第' + seq.rep, '格', L.length, 'kneel null/true/false', c(null), c(true), c(false), '腰(中位)', med(L.map(x => F.bendDegrees(x.raw)))?.toFixed(1), '跪算', med(L.map(x => F.bendDegrees(x.rawKnee)))?.toFixed(1), '這一格像跪 null/true/false', L.filter(x => x.now === null).length, L.filter(x => x.now === true).length, L.filter(x => x.now === false).length, '沒躺平', L.filter(x => !x.lying).length, '報', it && it.errors.join('+'));
}
