// 資料表 → 第 k 份的人不拿來訓練的模型：node folds.mjs <專案> <資料表> <k（0-3；all 全部都用）> <輸出模型> [every]
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const [, , W, ROWS, FOLD, OUT, EVERY] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href);
const { trainClassifier } = await imp('js/analysis/forest.js'), { ACTIVITY_FEATURES, ACTIVITIES } = await imp('js/analysis/activity.js'), { readRowsTable } = await imp('tools/real-activity.mjs'), { subjectWindows } = await imp('tools/train-activity.mjs');
const MM = [['m00', 'm05', 'm12', 'm13', 'm20'], ['m01', 'm02', 'm03', 'm04'], ['m06', 'm07', 'm08', 'm09', 'm10', 'm11'], ['m14', 'm15', 'm16', 'm17', 'm18', 'm19']];
export const foldOf = s => (s[0] === 'm' ? MM.findIndex(f => f.includes(s)) : s[0] === 's' ? +s.slice(1) % 4 : -1);
const n = +(EVERY || 1), rows = readRowsTable(readFileSync(ROWS, 'utf8')).filter((r, i) => (r.k === 'hold' || i % n === 0) && (FOLD === 'all' || foldOf(r.s) !== +FOLD));
const F = join(OUT, '..', 'fire_' + ACTIVITY_FEATURES.length + '.json'); let fire; if (existsSync(F)) fire = JSON.parse(readFileSync(F, 'utf8')); else { fire = []; for (const s of 'ABCDEFGH') fire.push(...await subjectWindows(s)); writeFileSync(F, JSON.stringify(fire)); }
const train = [...fire, ...rows.map(r => ({ features: r.x, label: r.l }))], c = {}; for (const r of train) c[r.label] = (c[r.label] || 0) + 1;
const o = { depth: +(process.env.DEPTH || 9), leaf: +(process.env.LEAF || 20), trees: +(process.env.TREES || 40), seed: +(process.env.SEED || 1), even: +(process.env.EVEN || 0) }, t0 = Date.now(), m = trainClassifier('activity', ACTIVITY_FEATURES, ACTIVITIES, train, o);
writeFileSync(OUT, JSON.stringify(m)); console.log(FOLD, JSON.stringify(o), train.length, JSON.stringify(c), ((Date.now() - t0) / 1000).toFixed(0) + 's', (JSON.stringify(m).length / 1024).toFixed(0) + 'KB');
