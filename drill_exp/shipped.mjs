// 現在網站上的模型（沒有重練），吃新算法量的數字，會不會變差：每一列猜的和標的一樣嗎
import { readFileSync } from 'node:fs'; import { pathToFileURL } from 'node:url'; import { join } from 'node:path';
const [W, dirOld, dirNew] = process.argv.slice(2), J = await import(pathToFileURL(join(W, 'js/analysis/ai-judge.js')).href);
const rows = f => { const j = JSON.parse(readFileSync(f, 'utf8')); return Array.isArray(j) ? j : j.rows; };
for (const [f, fam] of [['mendeley-rows.json', null], ['mmfit-rows.json', null], ['yolo-rows.json', 'yolo']]) for (const [name, d] of [['舊', dirOld], ['新', dirNew]]) {
    const t = {}; for (const r of rows(join(d, f))) { const j = J.aiJudgeFeatures(r.w, r.x, fam); if (!j) continue; const k = r.w + ' ' + (r.c === 'good' ? '做對' : '做錯'); (t[k] ||= [0, 0])[1]++; if (j.label === r.c) t[k][0]++; }
    console.log(f, name, Object.entries(t).map(([k, [a, b]]) => `${k} ${a}/${b}`).join('｜'));
}
