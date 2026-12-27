// EC3D 的棒式：AI 和規則怎麼說，新舊程式 × 新舊模型。node ai_plank.mjs <程式> <模型檔> <ec3d.json> [詳細]
import { readFile } from 'node:fs/promises';
const [W, MODEL, EC, MORE] = process.argv.slice(2), m = p => import(W + '/' + p);
const data = JSON.parse(await readFile(EC, 'utf8'));
const { analyzeAll, subjectCodes } = await m('tools/ec3d.mjs'), { checkSequence } = await m('tools/ec3d-convert.mjs');
const codes = subjectCodes(data.sequences.filter(s => checkSequence(s) === null));
const model = (await import(MODEL)).default.models.find(x => x.workout === 'plank');
const { itemFeatures } = await m('js/analysis/features.js'), J = await m('js/analysis/ai-judge.js');
const rows = (await analyzeAll(data.sequences, { codes })).results.filter(r => r.workout === 'plank' && r.items.length === 1 && r.info.truth);
const tab = {};
for (const r of rows) {
    const it = r.items[0], a = J.voteOf(model, itemFeatures('plank', it)), say = a ? a.label : '沒有';
    (tab[r.info.truth] ||= {}); const k = 'AI ' + say + '／規則 ' + (it.errors.join('+') || '沒有錯'); tab[r.info.truth][k] = (tab[r.info.truth][k] || 0) + 1;
    if (MORE && r.info.truth === MORE) console.log(r.subject, JSON.stringify(it.features), it.seconds.toFixed(1), it.sway ?? null, say, it.errors.join('+'));
}
console.log(JSON.stringify(tab, null, 1));
