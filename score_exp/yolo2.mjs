// YOLO 自己一個 AI 模型：只用 YOLO 量的真人＋火柴人（腳的數字拿掉）：node yolo2.mjs <專案>
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad', D = S + '/datasets';
const W = process.argv[2], imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording, analyzeRecording } = await imp('js/data/replay-core.js'), { datasetRows } = await imp('js/data/dataset.js'), { trainModel, predictModel } = await imp('js/analysis/forest.js');
const { MADE, readRowsTable } = await imp('tools/real-mix.mjs'), { buildDataset } = await imp('tools/dataset.mjs'), { syntheticSubject } = await imp('tests/synthetic-sets.mjs'), { rulePrediction } = await imp('tools/evaluate.mjs');
const FEET = ['heel', 'knee'], cache = S + '/score_exp/b_rows2.json'; let B;
if (existsSync(cache)) B = JSON.parse(readFileSync(cache, 'utf8'));
else { B = []; const list = [...['rec', 'rec2'].flatMap(d => readdirSync(D + '/mmfit/' + d).filter(f => /^w\d\d_(pushups|lunges)_\d+_B\.json$/.test(f)).map(f => [/push/.test(f) ? 'pushup' : 'lunge', D + '/mmfit/' + d + '/' + f, 'm' + f.slice(1, 3)])), ...readdirSync(D + '/mendeley/rec').filter(f => /_(squat|push_up)_good_side_B\.json$/.test(f)).map(f => [/squat/.test(f) ? 'squat' : 'pushup', D + '/mendeley/rec/' + f, 's' + f.slice(8, 11)])];
  for (const [w, file, who] of list) { const p = parseRecording(readFileSync(file, 'utf8')); for (const { condition, make } of [{ condition: 'good', make: p => p }, ...MADE[w].filter(m => !FEET.includes(m.condition))]) { const r = await analyzeRecording(make(p), p.meta.videoWidth, p.meta.videoHeight, { workout: w }); B.push(...datasetRows({ subject: who, workout: w, condition, name: '' }, r.reps, { file: who[0] + '+' + condition })); } }
  writeFileSync(cache, JSON.stringify(B)); }
B = B.filter(r => ['sag', 'pike', 'lean'].some(k => typeof r.features[k] === 'number'));
const use = B.filter(r => r.condition !== 'good' || r.subject[0] === 's' || !r.ruleErrors.length);
const blank = r => ({ ...r, features: { ...r.features, ...(r.workout === 'squat' ? { heel: null } : r.workout === 'lunge' ? { knee: null } : {}) } });
const st = (await buildDataset([...'ABCDEFGH'].flatMap(s => syntheticSubject(s)))).rows.filter(r => !FEET.includes(r.condition)).map(blank);
const realA = ['mendeley-rows', 'mmfit-rows'].flatMap(f => readRowsTable(readFileSync(join(W, 'tools/data/' + f + '.json'), 'utf8'))), synA = (await buildDataset([...'ABCDEFGH'].flatMap(s => syntheticSubject(s)))).rows;
for (const w of ['squat', 'pushup', 'lunge']) { const Bw = use.filter(r => r.workout === w), who = [...new Set(Bw.map(r => r.subject))]; if (!Bw.length) continue; console.log(w, 'YOLO 量的', Bw.length, '下', who.length, '段');
    const run = (name, train, map = r => r) => { const per = {}, g = []; for (const x of who) { const m = trainModel(w, train.filter(r => r.subject !== x)); for (const r of Bw.filter(r => r.subject === x)) { const y = predictModel(m, r.features), k = (r.condition === 'good' ? r.subject[0] + ' ' : '') + r.condition, o = per[k] ||= [0, 0]; o[1]++; if (y.label === r.condition) o[0]++; if (r.condition === 'good') g.push(y.probs[0]); } } g.sort((a, b) => a - b); console.log('  ' + name, JSON.stringify(per), '做對把握 25/50%', g[g.length >> 2].toFixed(2), g[g.length >> 1].toFixed(2)); };
    run('網站的（MediaPipe 訓練）', synA.concat(realA).filter(r => r.workout === w)); run('YOLO 自己的', st.filter(r => r.workout === w).concat(Bw));
    const o = {}; for (const r of Bw) { const k = (r.condition === 'good' ? r.subject[0] + ' ' : '') + r.condition, q = o[k] ||= [0, 0]; q[1]++; if (rulePrediction(r) === r.condition) q[0]++; } console.log('  規則', JSON.stringify(o)); }
