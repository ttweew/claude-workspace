import { pathToFileURL } from 'node:url';
const root = process.argv[2];
const m = p => import(pathToFileURL(root + '/' + p).href);
const { examSet } = await m('tests/exam-sets.mjs');
const { analyzeOne } = await m('js/data/report-core.js');
const { setResult, markRedos, verdictText } = await m('js/data/test-report.js');
const { trialSummary, trialVerdict, trialCsv } = await m('js/data/trial-report.js');
const { placeTables, placeLine, placeCell } = await m('js/data/place-report.js');
const { percentText } = await m('js/data/metrics.js');
const rows = [];
const add = async set => { const r = await analyzeOne(set.text); rows.push(setResult(r.info, r.items, r.kind, r.startedAt, set.name, r.model, r.more)); };
for (const [s, coach, a, b, c] of [['A', true, 6, 2, 1], ['B', false, 5, 5, 4], ['C', false, 4, 5, 5], ['D', true, 7, 2, 2]]) {
    await add(examSet(s, 'try1', { wrong: a, minute: 1 }));
    await add(examSet(s, 'try2', { wrong: b, coach, minute: 2 }));
    await add(examSet(s, 'try3', { wrong: c >> 1, shallow: c - (c >> 1), minute: 3 }));
}
for (const r of rows) console.log(r.subject, r.condition, r.coach, r.marks, r.score, verdictText(r));
const s = trialSummary(markRedos(rows));
console.log(trialVerdict(s, percentText)); console.log(JSON.stringify(s.groups.map(g => [g.shares, g.change, g.better, g.again, g.scores])), s.chance, s.least);
console.log(trialCsv(rows));
rows.length = 0;
for (const workout of ['squat', 'pushup']) for (const a of ['side', 'diag', 'front']) for (const cm of [90, 180, 200, 360]) await add(examSet('A', a + cm, { workout, minute: 5 }));
for (const t of placeTables(rows)) { console.log(t.workout, placeLine(t, percentText)); for (const l of t.lines) console.log(l.name, l.cells.map(c => placeCell(c) + ' (論文 ' + c.paperOk + ')').join('  ')); }
