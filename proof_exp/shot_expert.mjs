import { pathToFileURL } from 'node:url';
const [, , root, out, ...sizes] = process.argv;
const m = p => import(pathToFileURL(root + '/' + p).href);
const H = await m('tests/browser/harness.mjs'), { examSet } = await m('tests/exam-sets.mjs'), { ratingText } = await m('js/data/ratings.js');
const { analyzeOne } = await m('js/data/report-core.js'), { setResult } = await m('js/data/test-report.js');
const plan = [['A', true, 6, 1], ['B', false, 5, 5], ['C', false, 4, 4], ['D', true, 7, 2]], sets = [], rows = [];
for (const [s, coach, a, c] of plan) sets.push(examSet(s, 'try1', { wrong: a, minute: 1 }), examSet(s, 'try2', { wrong: 3, coach, minute: 2 }), examSet(s, 'try3', { wrong: c, minute: 3 }));
for (const s of sets) { const r = await analyzeOne(s.text); rows.push(setResult(r.info, r.items, r.kind, r.startedAt, s.name, r.model, r.more)); }
const rated = (rater, k) => ratingText({ rater, workout: 'squat', videos: rows.filter(r => r.trial !== 2).map(r => ({ name: r.subject + r.trial + '.mp4', size: 5, marks: r.reps.map((x, i) => ({ t: x.end + 6, label: (x.mark === 'g') !== ((i * 7 + r.trial * 3 + r.subject.charCodeAt(0)) % k === 0) ? 'good' : 'lean' })) })) });
const site = await H.serve(), browser = await H.launch();
for (const size of sizes) {
    const [width, height] = size.split('x').map(Number), context = await browser.newContext({ viewport: { width, height } }), page = await context.newPage();
    await page.goto(site.base + 'report.html');
    const json = (name, body) => ({ name, mimeType: 'application/json', buffer: Buffer.from(body) });
    await page.setInputFiles('#fileInput', [...sets.map(s => json(s.name, s.text)), json('r1.json', rated('T1', 5)), json('r2.json', rated('T2', 7)), json('r3.json', rated('T3', 4))]);
    await page.waitForFunction(() => /^已分析/.test(document.getElementById('loadStatus').textContent), null, { timeout: 60000 });
    await page.addStyleTag({ content: '.site-nav{position:static!important}' }).catch(() => {});
    await (await page.$('#expertCard')).screenshot({ path: `${out}/expert_${size}.png` });
    await context.close();
}
await browser.close(); await site.close();
