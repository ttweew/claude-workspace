// 做出來的錯有大有小，AI 會不會比較認得真的做錯的人：EC3D（弓箭步膝超過腳尖）、ALEX-GYM-1（教練說的腳跟離地）只拿來考
// 用法：node sizes_try.mjs <專案> <sizes_rows.json> <ec3d.json> <alexgym 資料夾> [種子數]
import { readFile } from 'node:fs/promises';
const [W, ROWS, EC, ALEX, SEEDS = '3'] = process.argv.slice(2), m = p => import(W + '/' + p);
const { analyzeAll } = await m('tools/ec3d.mjs'), { buildDataset } = await m('tools/dataset.mjs'), { rulePrediction, learnedLimit } = await m('tools/evaluate.mjs');
const { trainModel } = await m('js/analysis/forest.js'), { voteOf } = await m('js/analysis/ai-judge.js'), { syntheticSubject } = await m('tests/synthetic-sets.mjs'), { datasetRows } = await m('js/data/dataset.js'), { errorRule } = await m('js/analysis/form.js');
const { analyzeExercise, EXERCISES: EX } = await m('tools/alexgym.mjs');
const all = JSON.parse(await readFile(ROWS, 'utf8'));
const data = JSON.parse(await readFile(EC, 'utf8'));
const ec = (await analyzeAll(data.sequences)).results.flatMap(r => { const c = r.workout === 'squat' && r.label === 1 ? 'good' : r.workout === 'lunge' && (r.label === 1 || r.label === 6) ? (r.label === 1 ? 'good' : 'knee') : null; return c && r.items.length === 1 ? datasetRows({ subject: 'ec3d', workout: r.workout, condition: c, name: '' }, r.items) : []; });
const ax = await analyzeExercise(ALEX, EX.find(e => e.id === 'squat'));
const alex = ax.why ? (console.log('ALEX', ax.why), []) : ax.results.filter(r => r.items.length === 1 && (r.labels.heel === 'ok' || r.labels.heel === 'bad')).flatMap(r => datasetRows({ subject: 'alex', workout: 'squat', condition: r.labels.heel === 'bad' ? 'heel' : 'good', name: '' }, r.items));
const syn = (await buildDataset([...'ABCDEFGH'].flatMap(s => syntheticSubject(s)))).rows, fresh = (await buildDataset([...'IJK'].flatMap(s => syntheticSubject(s)))).rows;
const seeds = [...Array(+SEEDS).keys()].map(i => i + 1), of = (rows, w) => rows.filter(r => r.workout === w), people = rows => [...new Set(rows.map(r => r.subject))].sort();
const NOW = { lean: 35, heel: 0.3, sag: 0.12, pike: 0.12, knee: 0.25 }, over = r => (r.features[r.condition] ?? -99) >= errorRule(r.workout, r.condition).why.limit;
// 幾種做法：每一段、每一種錯，第 n 下用哪一種大小
const sizesOf = (w, c) => [...new Set(all.filter(r => r.workout === w && r.condition === c).map(r => r.size))].sort((a, b) => a - b);
const cycle = (w, pickSizes, need) => {
    const good = of(all, w).filter(r => r.condition === 'good'), out = [...good];
    for (const c of [...new Set(of(all, w).map(r => r.condition))].filter(x => x !== 'good')) {
        const sizes = pickSizes(w, c), by = new Map();
        for (const r of of(all, w)) if (r.condition === c && sizes.includes(r.size)) { const k = r.file + '|' + r.n; (by.get(k) || by.set(k, new Map()).get(k)).set(r.size, r); }
        let i = 0;
        for (const versions of by.values()) {
            // 照順序輪流；要「照我們的標準真的算錯」的話，不夠大就換大一號
            let s = i++ % sizes.length, r = versions.get(sizes[s]);
            while (need && s < sizes.length - 1 && (!r || !over(r))) r = versions.get(sizes[++s]);
            if (r && (!need || over(r))) out.push(r);
        }
    }
    return out;
};
// 照我們的標準標：做出來的超過規則的門檻才算錯；沒超過、別的錯也沒有的，就是做對（做對的也有的比較前傾一點）；第 n 下輪流用一種大小
const other = JSON.parse(await readFile(process.argv[7], 'utf8'));
const standard = w => {
    const rows = other.filter(r => r.workout === w), out = rows.filter(r => r.condition === 'good');
    for (const c of [...new Set(rows.map(r => r.condition))].filter(x => x !== 'good')) {
        const by = new Map();
        for (const r of rows) if (r.condition === c) { const k = r.file + '|' + r.n; (by.get(k) || by.set(k, []).get(k)).push(r); }
        let i = 0;
        for (const versions of by.values()) { const r = versions[i++ % versions.length]; if (over(r)) out.push(r); else if (rulePrediction(r) === 'good') out.push({ ...r, condition: 'good', made: true }); }
    }
    return out;
};
const PLANS = [
    ['照標準標，從很小到很大', standard],
    ['現在的（一種大小）', w => cycle(w, (_, c) => [NOW[c]], false)],
    ['三種大小，要真的算錯', w => cycle(w, (x, c) => sizesOf(x, c).filter(v => v <= NOW[c]), true)],
];
const pct = (a, b) => (b ? (a / b * 100).toFixed(1).padStart(5) + '%' : '    —');
for (const w of ['lunge', 'squat', 'pushup']) {
    console.log('\n== ' + w);
    const exam = { '真的：做對': [...of(ec, w), ...of(alex, w)].filter(r => r.condition === 'good'), '真的：做錯': [...of(ec, w), ...of(alex, w)].filter(r => r.condition !== 'good'), '火柴人IJK': of(fresh, w) };
    const now = cycle(w, (_, c) => [NOW[c]], false), mixed = standard(w);
    const line = (name, judge, tail) => console.log(name.padEnd(14, '　') + Object.entries(exam).filter(e => e[1].length).map(([k, rows]) => k + ' ' + pct(rows.reduce((n, r) => n + judge(r), 0), rows.length)).join('　') + tail);
    line('規則', r => rulePrediction(r) === r.condition ? 1 : 0, '　沒看過的人做對 ' + pct(now.filter(r => r.condition === 'good' && rulePrediction(r) === 'good').length, now.filter(r => r.condition === 'good').length));
    for (const [name, plan] of PLANS) {
        const real = plan(w), models = seeds.map(seed => trainModel(w, [...of(syn, w), ...real], { seed }));
        // 以前沒看過的人一次留一個：做對的；做出來的錯（同一份考卷：現在的一種大小、五種大小）
        const got = { good: [0, 0], near: [0, 0], one: [0, 0], many: [0, 0] };
        for (const p of people(real)) {
            const mo = trainModel(w, [...of(syn, w), ...real.filter(r => r.subject !== p)], { seed: 1 }), ok = r => (voteOf(mo, r.features).label === r.condition ? 1 : 0);
            for (const [k, rows] of [['good', now.filter(r => r.condition === 'good')], ['near', mixed.filter(r => r.made)], ['one', now.filter(r => r.condition !== 'good')], ['many', mixed.filter(r => r.condition !== 'good')]]) for (const r of rows.filter(r => r.subject === p)) { got[k][0] += ok(r); got[k][1]++; }
        }
        const limits = [...new Set(real.map(r => r.condition))].filter(c => c !== 'good').map(c => c + ' ' + learnedLimit(models[0], [...of(syn, w), ...real], c)).join('、');
        line(name, r => models.reduce((n, mo) => n + (voteOf(mo, r.features).label === r.condition ? 1 : 0), 0) / models.length, `　沒看過的人做對 ${pct(...got.good)}、差一點點（還算對） ${pct(...got.near)}、做錯（大的） ${pct(...got.one)}、做錯（有大有小） ${pct(...got.many)}　界線 ${limits}（${real.length} 下）`);
    }
}
