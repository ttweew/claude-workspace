// 每個動作的 AI：拿真人做對的那一下，只把一種錯加大（1.25、1.5、2 倍標準），另一邊（塌腰／屁股太高）用各種可能的值，AI 還說得出是哪一種嗎。node proxy.mjs <程式>
const [W] = process.argv.slice(2), m = p => import(W + '/' + p); import { readFile } from 'node:fs/promises';
const { readRowsTable } = await m('tools/real-mix.mjs'), { cartoonRows } = await m('tools/train.mjs'), M = (await m('js/analysis/ai-model.js')).default, J = await m('js/analysis/ai-judge.js'), { sideRules } = await m('js/analysis/form.js');
const t = async n => readRowsTable(await readFile(W + '/tools/data/' + n, 'utf8'));
const real = [...await t('mendeley-rows.json'), ...await t('mmfit-rows.json')], yolo = await t('yolo-rows.json'), cartoon = await cartoonRows(M.subjects);
for (const [who, models, people] of [['MediaPipe', M.models, real], ['YOLO', M.yolo.models, yolo]]) for (const model of models) {
    const own = people.filter(r => r.workout === model.workout), good = (own.length ? own : cartoon).filter(r => r.workout === model.workout && r.condition === 'good');
    for (const rule of sideRules(model.workout).filter(r => who === 'MediaPipe' || !r.feet)) {
        const limit = rule.why.limit, other = { sag: 'pike', pike: 'sag' }[rule.id], line = [];
        for (const k of [1.25, 1.5, 2]) for (const side of other ? ['相反', '零', '快到標準'] : ['照原本']) {
            const say = good.map(r => { const f = { ...r.features, [rule.id]: limit * k }; if (other) f[other] = side === '相反' ? -limit * k : side === '零' ? 0 : sideRules(model.workout).find(q => q.id === other).why.limit * 0.9; return J.voteOf(model, f).label; });
            line.push(k + (other ? side : '') + ' ' + Math.round(say.filter(x => x === rule.id).length / say.length * 100) + '%');
        }
        console.log(who, model.workout, rule.id, good.length + ' 下', line.join('　'));
    }
}
