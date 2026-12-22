// AI 也用 YOLO 量的真人來訓練，選 YOLO 時會不會變準：node yolo_ai.mjs <專案>
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad', D = S + '/datasets';
const W = process.argv[2], imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording, analyzeRecording } = await imp('js/data/replay-core.js'), { datasetRows } = await imp('js/data/dataset.js'), { trainModel, predictModel } = await imp('js/analysis/forest.js');
const { hipsRecording, leanRecording, readRowsTable } = await imp('tools/real-mix.mjs'), { buildDataset } = await imp('tools/dataset.mjs'), { syntheticSubject } = await imp('tests/synthetic-sets.mjs');
const MADE = { pushup: { good: p => p, sag: p => hipsRecording(p, 0.12), pike: p => hipsRecording(p, -0.12) }, squat: { good: p => p, lean: p => leanRecording(p, 35) } };
const cache = S + '/score_exp/b_rows.json'; let B;
if (existsSync(cache)) B = JSON.parse(readFileSync(cache, 'utf8'));
else { B = []; const list = [...readdirSync(D + '/mmfit/rec').filter(f => /^w\d\d_pushups_\d+_B\.json$/.test(f)).map(f => ['pushup', D + '/mmfit/rec/' + f, 'm' + f.slice(1, 3), 'MM-Fit']), ...readdirSync(D + '/mendeley/rec').filter(f => /_(squat|push_up)_good_side_B\.json$/.test(f)).map(f => [/squat/.test(f) ? 'squat' : 'pushup', D + '/mendeley/rec/' + f, 's' + f.slice(8, 11), 'Mendeley'])];
  for (const [w, file, who, set] of list) { const p = parseRecording(readFileSync(file, 'utf8')); for (const [c, make] of Object.entries(MADE[w])) { const r = await analyzeRecording(make(p), p.meta.videoWidth, p.meta.videoHeight, { workout: w }); B.push(...datasetRows({ subject: who, workout: w, condition: c, name: '' }, r.reps, { file: set + '+' + c })); } }
  writeFileSync(cache, JSON.stringify(B)); }
const has = r => ['sag', 'pike', 'lean', 'heel'].some(k => typeof r.features[k] === 'number'); B = B.filter(has);
const mm = JSON.parse(readFileSync(S + '/score_exp/mm_push_rows.json', 'utf8')).mm.filter(has).filter(r => r.condition !== 'good' || !r.ruleErrors.length);
const me = readRowsTable(readFileSync(join(W, 'tools/data/mendeley-rows.json'), 'utf8')), st = (await buildDataset([...'ABCDEFGH'].flatMap(s => syntheticSubject(s)))).rows;
const cleanB = B.filter(r => r.condition !== 'good' || !r.ruleErrors.length);
for (const w of ['pushup', 'squat']) { const A = me.filter(r => r.workout === w).concat(w === 'pushup' ? mm : []), Bw = cleanB.filter(r => r.workout === w), s = st.filter(r => r.workout === w); console.log(w, 'A', A.length, 'B', Bw.length);
    for (const [name, add] of [['不加 YOLO', []], ['加 YOLO', Bw]]) { const per = {}, all = [...A.map(r => ['MediaPipe', r]), ...Bw.map(r => ['YOLO ' + r.file.split('+')[0], r])], who = [...new Set(all.map(([, r]) => r.subject))];
        for (const x of who) { const m = trainModel(w, s.concat(A, add).filter(r => r.subject !== x)); for (const [k, r] of all) if (r.subject === x) { const y = predictModel(m, r.features).label, o = (per[k] ||= {})[r.condition] ||= [0, 0]; o[1]++; if (y === r.condition) o[0]++; } }
        console.log(' ', name, JSON.stringify(per)); } }
