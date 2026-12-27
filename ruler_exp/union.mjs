// 深蹲的腳跟離地：規則、AI、兩個一起（docs/public-data.md「規則和 AI 一起判」）
const W = process.argv[2], S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/', D = S + 'datasets/', m = p => import(W + '/' + p);
const { allRows } = await m('tools/totals.mjs'), { examiner } = await m('tools/ai-exam.mjs'), { predictModel } = await m('js/analysis/forest.js'), { itemFeatures } = await m('js/analysis/features.js'), { voteOf } = await m('js/analysis/ai-judge.js');
const of = await examiner(), rows = (await allRows({ alex: [D + 'alexgym'], mendeley: [D + 'mendeley/rec'] })).filter(r => r.rep && r.rep.workout === 'squat').map(r => {
    const mo = of('squat', r.source === 'Mendeley' ? r.person : null), f = itemFeatures('squat', r.rep.item), p = predictModel(mo, f).probs[mo.classes.indexOf('heel')];
    return { who: r.source === 'Mendeley' ? 'Mendeley 做對' : r.rep.truth === 'heel' ? 'ALEX 離地' : 'ALEX 貼地', rule: (r.rep.item.errors || []).includes('heel'), ai: voteOf(mo, f).label === 'heel', near: f.heel >= 11 && p >= 0.3 };
});
for (const [n, say] of [['只看規則', r => r.rule], ['只看 AI', r => r.ai], ['有一個說就算', r => r.rule || r.ai], ['規則＋11% 以上而且 AI 三成', r => r.rule || r.near]]) console.log(n, ['ALEX 離地', 'ALEX 貼地', 'Mendeley 做對'].map(w => { const l = rows.filter(r => r.who === w); return w + ' ' + l.filter(say).length + '／' + l.length; }).join('，'));
