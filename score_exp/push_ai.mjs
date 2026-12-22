// 伏地挺身的 AI 再加 MM-Fit 的真人會不會變好：node push_ai.mjs <專案>
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad', D = S + '/datasets';
const W = process.argv[2], imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording, analyzeRecording } = await imp('js/data/replay-core.js'), { datasetRows } = await imp('js/data/dataset.js'), { trainModel, predictModel } = await imp('js/analysis/forest.js');
const { hipsRecording, readRowsTable } = await imp('tools/real-mix.mjs'), { buildDataset } = await imp('tools/dataset.mjs'), { syntheticSubject } = await imp('tests/synthetic-sets.mjs');
const MADE = { good: p => p, sag: p => hipsRecording(p, 0.12), pike: p => hipsRecording(p, -0.12) };
const cache = S + '/score_exp/mm_push_rows.json'; let mm = [], mmB = [];
if (existsSync(cache)) ({ mm, mmB } = JSON.parse(readFileSync(cache, 'utf8')));
else { for (const f of readdirSync(D + '/mmfit/rec').filter(f => /^w\d\d_pushups_\d+_[AB]\.json$/.test(f)).sort()) { const p = parseRecording(readFileSync(join(D, 'mmfit/rec', f), 'utf8')), who = 'm' + f.slice(1, 3), A = f.at(-6) === 'A';
    for (const [c, make] of Object.entries(MADE)) { if (!A && c !== 'good') continue; const r = await analyzeRecording(make(p), p.meta.videoWidth, p.meta.videoHeight, { workout: 'pushup' }); (A ? mm : mmB).push(...datasetRows({ subject: who, workout: 'pushup', condition: c, name: '' }, r.reps, { file: f + '+' + c })); } }
  writeFileSync(cache, JSON.stringify({ mm, mmB })); }
const has = r => ['sag', 'pike'].some(k => typeof r.features[k] === 'number'); mm = mm.filter(has); mmB = mmB.filter(has);
const count = rs => rs.reduce((o, r) => (o[r.condition] = (o[r.condition] || 0) + 1, o), {}); console.log('MM-Fit A', count(mm), 'B', mmB.length);
const clean = mm.filter(r => r.condition !== 'good' || !r.ruleErrors.length);
const syn = async ss => (await buildDataset(ss.flatMap(s => syntheticSubject(s)))).rows.filter(r => r.workout === 'pushup'), st = await syn([...'ABCDEFGH']), sv = await syn([...'IJK']);
const me = readRowsTable(readFileSync(join(W, 'tools/data/mendeley-rows.json'), 'utf8')).filter(r => r.workout === 'pushup');
const loso = (name, base, add, testOn) => { const who = [...new Set(testOn.map(r => r.subject))], per = {}, g = []; for (const w of who) { const m = trainModel('pushup', base.concat(add).filter(r => r.subject !== w)); for (const r of testOn.filter(r => r.subject === w)) { const y = predictModel(m, r.features), o = per[r.condition] ||= [0, 0]; o[1]++; if (y.label === r.condition) o[0]++; if (r.condition === 'good') g.push(y.probs[0]); } } g.sort((a, b) => a - b); console.log('  ' + name, JSON.stringify(per), '做對把握 25/50%', g[g.length >> 2]?.toFixed(2), g[g.length >> 1]?.toFixed(2)); };
for (const [name, add] of [['現在（火柴人＋Mendeley）', []], ['再加 MM-Fit（規則也說做對的）＋做出來的錯', clean]]) { console.log(name); const base = st.concat(me);
    loso('Mendeley 沒看過的人', base, add, me); loso('MM-Fit 沒看過的段', base, add, clean); const m = trainModel('pushup', base.concat(add)); console.log('  火柴人 IJK', sv.filter(r => predictModel(m, r.features).label === r.condition).length + '/' + sv.length, ' MM-Fit YOLO 說做對', mmB.filter(r => predictModel(m, r.features).label === 'good').length + '/' + mmB.length, '規則', mmB.filter(r => !r.ruleErrors.length).length);
    const fl = mm.filter(r => r.condition === 'good' && r.ruleErrors.length), c = {}; fl.forEach(r => { const y = predictModel(m, r.features).label; c[y] = (c[y] || 0) + 1; }); console.log('  規則說做錯的', fl.length, JSON.stringify(c)); }
