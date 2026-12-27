// 看畫面：問卷「剛才傳過一份了」、實測報表的兩張卡片、鏡頭畫面的控制列（手機寬）
const root = process.argv[2], out = process.argv[3];
const { launch, open, serve } = await import(root + '/tests/browser/harness.mjs');
const { ASKS } = await import(root + '/js/data/survey.js');
const { examSet } = await import(root + '/tests/exam-sets.mjs');
const { analyzeOne } = await import(root + '/js/data/report-core.js');
const { setResult } = await import(root + '/js/data/test-report.js');
const { ratingText } = await import(root + '/js/data/ratings.js');
const site = await serve(), browser = await launch();
const a = await open(browser, [], { width: 390, height: 844, mobile: true });
await a.page.goto(site.base + 'survey.html');
await a.page.evaluate(v => localStorage.setItem('surveyDraft', v), JSON.stringify({ code: 'K7Q2', since: 0, asks: Object.fromEntries(ASKS.map(x => [x.id, x.options[0]])), sus: Array(10).fill(3), note: '', sent: '【試用問卷】 K7Q2\n好不好用：3 3', sentAt: 1 }));
await a.page.reload();
await a.page.$eval('#lastRow', e => e.scrollIntoView({ block: 'center' }));
await a.page.waitForTimeout(400);
await a.page.screenshot({ path: out + '/survey_last.png' });
const sets = [['A', true, 5, 0], ['B', false, 3, 2]].flatMap(([s, coach, low, c]) => [examSet(s, 'try1', { low, minute: 1 }), examSet(s, 'try2', { coach, minute: 2 }), examSet(s, 'try3', { wrong: c, minute: 3 })]);
const rows = [];
for (const s of sets) { const r = await analyzeOne(s.text); rows.push(setResult(r.info, r.items, r.kind, r.startedAt, s.name, r.model, r.more)); }
const rated = rater => ratingText({ rater, workout: 'squat', videos: ['A', 'B'].flatMap(s => [1, 3].map(trial => { const n = 10, r = rows.find(x => x.subject === s && x.trial === trial); const t0 = r.reps[0].end; return { name: s + trial + '.mp4', size: 1, marks: Array.from({ length: n }, (_, i) => ({ t: 4 + i * 2.7, label: i < n - r.reps.length || r.reps[i - (n - r.reps.length)].mark !== 'g' ? 'shallow' : 'good' })) }; })) });
const b = await open(browser, [], { width: 390, height: 844, mobile: true });
await b.page.goto(site.base + 'report.html');
await b.page.setInputFiles('#fileInput', [...sets.map(s => ({ name: s.name, mimeType: 'application/json', buffer: Buffer.from(s.text) })), ...['T1', 'T2'].map(r => ({ name: 'ratings_' + r + '.json', mimeType: 'application/json', buffer: Buffer.from(rated(r)) }))]);
await b.page.waitForFunction(() => !document.getElementById('expertCard').hidden, null, { timeout: 60000 });
for (const id of ['trialCard', 'expertCard']) { await b.page.$eval('#' + id + ' .metrics-help', e => { e.open = true; }); await (await b.page.$('#' + id)).screenshot({ path: out + '/' + id + '.png' }); }
console.log(await b.page.$eval('#expertFacts', e => e.innerText), '\n', await b.page.$eval('#expertVerdict', e => e.innerText));
await browser.close(); await site.close();
