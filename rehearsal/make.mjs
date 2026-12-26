// 錄影日彩排（12/26）：電腦做的 8 個人，照錄影日的做法錄出檔案，每個人一個 zip，再加三位專家的評分檔。不是真人，數字不能當結果
import { writeFile, rm, mkdir } from 'node:fs/promises';
const R = '/home/user/claude-workspace', O = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/rehearsal/files', imp = p => import(R + '/' + p);
const { examSet } = await imp('tests/exam-sets.mjs'), { syntheticSubject } = await imp('tests/synthetic-sets.mjs'), { makeZip } = await imp('js/data/zip.js');
const { coachedCode, PLACE_ANGLES, PLACE_CM } = await imp('js/data/exams.js'), { analyzeOne } = await imp('js/data/report-core.js'), { setResult, markRedos } = await imp('js/data/test-report.js'), { ratingText } = await imp('js/data/ratings.js');
await rm(O, { recursive: true, force: true }); await mkdir(O, { recursive: true });
// 每個人第 1、3 組做錯幾下（有提示的進步多、對照的進步少），第 2 組
const plan = { A: [6, 3, 2], B: [5, 5, 4], C: [4, 4, 4], D: [7, 4, 3], E: [5, 2, 1], F: [6, 5, 5], G: [3, 4, 3], H: [4, 2, 2] };
const rows = [], t0 = Date.now(); let bytes = 0, n = 0;
for (const [i, [s, wrong]] of Object.entries(Object.entries(plan))) {
    const sets = wrong.map((w, k) => examSet(s, 'try' + (k + 1), { wrong: w, coach: k === 1 && coachedCode(s), minute: i * 60 + k * 3 }));
    for (const f of sets) { const r = await analyzeOne(f.text); rows.push(setResult(r.info, r.items, r.kind, r.startedAt, f.name, r.model, r.more)); }
    const basic = syntheticSubject(s);
    if (s === 'A') for (const w of ['squat', 'pushup']) for (const a of Object.keys(PLACE_ANGLES)) for (const cm of PLACE_CM) sets.push(examSet('A', a + cm, { workout: w, minute: 30 }));
    const all = [...sets, ...basic]; n += all.length;
    const zip = await makeZip(all.map(f => ({ name: f.name, blob: new Blob([f.text]) , data: f.text })));
    const buf = Buffer.from(zip.arrayBuffer ? await zip.arrayBuffer() : zip); bytes += buf.length; await writeFile(O + '/' + s + '.zip', buf);
}
markRedos(rows);
const rated = (rater, flip) => ratingText({ rater, workout: 'squat', videos: rows.filter(r => r.trial !== 2).map((r, v) => ({ name: r.subject + r.trial + '.mp4', size: 1e8 + v, marks: r.reps.map((x, i) => { const w = plan[r.subject][r.trial - 1]; const bad = i < w; return { t: +(x.end + 6 + (i % 3) * 0.4).toFixed(2), label: bad !== flip(v * 10 + i) ? 'lean' : 'good' }; }) })) });
await writeFile(O + '/ratings_T1.json', rated('T1', k => k % 17 === 0)); await writeFile(O + '/ratings_T2.json', rated('T2', k => k % 9 === 0)); await writeFile(O + '/ratings_T3.json', rated('T3', k => k % 6 === 0));
console.log('組數', n, '壓縮後 MB', (bytes / 1e6).toFixed(1), '做檔案花', Math.round((Date.now() - t0) / 1000), '秒');
