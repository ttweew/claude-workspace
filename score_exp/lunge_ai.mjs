// 弓箭步的 AI 加真人（MM-Fit 的真人照平常做的弓箭步）會不會變好：node lunge_ai.mjs <專案>
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad', D = S + '/datasets';
const W = process.argv[2], imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording, analyzeRecording } = await imp('js/data/replay-core.js'), { datasetRows } = await imp('js/data/dataset.js'), { trainModel, predictModel } = await imp('js/analysis/forest.js');
const { facingOf } = await imp('tools/real-mix.mjs'), { buildDataset } = await imp('tools/dataset.mjs'), { syntheticSubject } = await imp('tests/synthetic-sets.mjs'), { rulePrediction } = await imp('tools/evaluate.mjs');
const clamp01 = v => Math.max(0, Math.min(1, v));
const ang = (a, b, c) => { const ux = a.x - b.x, uy = a.y - b.y, vx = c.x - b.x, vy = c.y - b.y, d = Math.hypot(ux, uy) * Math.hypot(vx, vy); return d ? Math.acos(Math.max(-1, Math.min(1, (ux * vx + uy * vy) / d))) * 180 / Math.PI : 180; };
const amountOf = (raw, w, h) => { const P = i => ({ x: raw[i].x * w, y: raw[i].y * h }); return clamp01((150 - Math.min(ang(P(23), P(25), P(27)), ang(P(24), P(26), P(28)))) / 40); };
const edit = (p, fn) => ({ ...p, frames: p.frames.map(f => (f.raw ? { ...f, raw: fn(f.raw) } : f)) });
const lean = (p, deg) => { const w = p.meta.videoWidth, h = p.meta.videoHeight, dir = facingOf(p); return edit(p, raw => { const k = amountOf(raw, w, h); if (!k) return raw; const th = dir * deg * k * Math.PI / 180, c = Math.cos(th), s = Math.sin(th), hx = (raw[23].x + raw[24].x) / 2 * w, hy = (raw[23].y + raw[24].y) / 2 * h; return raw.map((q, j) => { if (j > 22) return q; const dx = q.x * w - hx, dy = q.y * h - hy; return { ...q, x: (hx + c * dx - s * dy) / w, y: (hy + s * dx + c * dy) / h }; }); }); };
// 前膝超過腳尖：前腳的膝蓋、屁股、上身一起往前推到「膝蓋比腳尖前面 past 倍小腿長」
const knee = (p, past) => { const w = p.meta.videoWidth, h = p.meta.videoHeight, dir = facingOf(p); return edit(p, raw => { const k = amountOf(raw, w, h); if (!k) return raw; const f = raw[27].x * dir > raw[28].x * dir ? 0 : 1, kn = 25 + f, an = 27 + f, toe = 31 + f; const shank = Math.hypot((raw[kn].x - raw[an].x) * w, (raw[kn].y - raw[an].y) * h); const now = (raw[kn].x - raw[toe].x) * w * dir / shank, push = Math.max(0, past - now) * shank * k * dir / w; return raw.map((q, j) => (j <= 24 || j === kn ? { ...q, x: q.x + push } : q)); }); };
const MADE = { good: p => p, lean: p => lean(p, 35), knee: p => knee(p, 0.25) };
const files = readdirSync(D + '/mmfit/rec2').filter(f => /^w\d\d_lunges_\d+_A\.json$/.test(f)).sort();
const real = [];
for (const f of files) { const p = parseRecording(readFileSync(join(D, 'mmfit/rec2', f), 'utf8')), who = 'm' + f.slice(1, 3);
    for (const [c, make] of Object.entries(MADE)) { const r = await analyzeRecording(make(p), p.meta.videoWidth, p.meta.videoHeight, { workout: 'lunge' }); real.push(...datasetRows({ subject: who, workout: 'lunge', condition: c, name: '' }, r.reps, { file: f + '+' + c })); } }
const count = rs => rs.reduce((o, r) => (o[r.condition] = (o[r.condition] || 0) + 1, o), {});
console.log('MM-Fit 真人', count(real), '位', new Set(real.map(r => r.subject)).size);
const q = (v, p) => { v = v.filter(x => x !== null).sort((a, b) => a - b); return v.length ? v[Math.min(v.length - 1, Math.floor(v.length * p))] : null; };
for (const c of ['good', 'lean', 'knee']) for (const k of ['lean', 'knee', 'similarity', 'min', 'sway']) console.log(' ', c, k, [.1, .5, .9].map(p => q(real.filter(r => r.condition === c).map(r => r.features[k]), p)).join('/'));
writeFileSync(S + '/score_exp/mm_lunge_rows.json', JSON.stringify(real));
// 測試：EC3D（1 正確、4 不夠低、6 膝蓋超過腳尖）、ALEX（教練：背打直）
const { analyzeAll } = await imp('tools/ec3d.mjs'), { analyzeExercise, EXERCISES } = await imp('tools/alexgym.mjs');
const raw = JSON.parse(readFileSync(S + '/ec3d-data2/ec3d.json', 'utf8')), ec = (await analyzeAll(raw.sequences ?? raw)).results.filter(r => r.workout === 'lunge' && r.items.length === 1);
const al = (await analyzeExercise(D + '/alexgym', EXERCISES.find(e => e.id === 'lunge'))).results.filter(r => r.items.length === 1);
const sets = {}; const put = (k, item, cond) => (sets[k] ||= []).push(...datasetRows({ subject: 'x', workout: 'lunge', condition: cond, name: '' }, [item]));
for (const r of ec) put('EC3D ' + r.label, r.items[0], r.label === 6 ? 'knee' : 'good'); for (const r of al) put('ALEX ' + (r.labels.lean === 'bad' ? '背沒打直' : '背打直'), r.items[0], 'good');
const syn = async ss => (await buildDataset(ss.flatMap(s => syntheticSubject(s)))).rows.filter(r => r.workout === 'lunge');
const synTrain = await syn([...'ABCDEFGH']), synTest = await syn([...'IJK']);
const clean = real.filter(r => r.condition !== 'good' || !r.ruleErrors.length);
const V = { '只有火柴人（網站現在的）': [synTrain, null], '火柴人＋真人＋做出來的錯': [synTrain, real], '同上，真人只留規則也說做對的': [synTrain, clean], '只用真人': [[], real] };
const show = (m, rs) => { const p = rs.map(r => predictModel(m, r.features)); const o = {}; p.forEach(x => o[x.label] = (o[x.label] || 0) + 1); const g = p.map(x => x.probs[0]).sort((a, b) => a - b); return JSON.stringify(o).replace(/"/g, '') + ' 做對把握 ' + g[g.length >> 1].toFixed(2); };
for (const [name, [s, r]] of Object.entries(V)) { const rows = r ? s.concat(r) : s, m = trainModel('lunge', rows); console.log('\n' + name, rows.length, '下');
    if (r) { const who = [...new Set(r.map(x => x.subject))]; const per = {}; let hit = 0, n = 0; const g = []; for (const w of who) { const mm = trainModel('lunge', s.concat(r.filter(x => x.subject !== w))); for (const x of r.filter(x => x.subject === w)) { const y = predictModel(mm, x.features); const o = per[x.condition] ||= [0, 0]; o[1]++; n++; if (y.label === x.condition) { o[0]++; hit++; } if (x.condition === 'good') g.push(y.probs[0]); } } g.sort((a, b) => a - b); console.log('  沒看過的真人（一次留一段）', hit + '/' + n, JSON.stringify(per), '做對把握', g[g.length >> 1].toFixed(2)); }
    else console.log('  真人', ['good', 'lean', 'knee'].map(c => c + ' ' + show(m, real.filter(x => x.condition === c))).join(' ｜ '));
    console.log('  火柴人 I J K', synTest.filter(x => predictModel(m, x.features).label === x.condition).length + '/' + synTest.length);
    for (const [k, rs] of Object.entries(sets).sort()) console.log('  ' + k, rs.length, show(m, rs)); }
console.log('\n規則'); for (const [k, rs] of Object.entries({ ...sets, 'MM good': real.filter(r => r.condition === 'good'), 'MM lean': real.filter(r => r.condition === 'lean'), 'MM knee': real.filter(r => r.condition === 'knee') }).sort()) { const o = {}; rs.forEach(r => { const x = rulePrediction(r); o[x] = (o[x] || 0) + 1; }); console.log('  ' + k, JSON.stringify(o)); }
