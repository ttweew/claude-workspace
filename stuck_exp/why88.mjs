// Mendeley 沒有自己開始數的 88 段，畫面上都寫什麼：node why88.mjs <專案> <模型前面檔名>
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readFileSync } from 'node:fs';
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad', [, , W, M] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href);
const { predictModel } = await imp('js/analysis/forest.js'), { ACTIVITY_FEATURES } = await imp('js/analysis/activity.js'), models = [0, 1, 2, 3].map(k => JSON.parse(readFileSync(`${S}/act_exp/${M}_${k}.json`, 'utf8')));
const clips = [0, 1, 2, 3].flatMap(i => JSON.parse(readFileSync(`${S}/accum_exp/steps_${i}.json`, 'utf8'))).filter(c => c.src === 'mendeley');
console.log('欄位', Object.keys(clips[0]).join(' '));
const g = {};
for (const c of clips) {
    const m = models[c.fold], C = m.classes; let shown = null, pend = null, cnt = 0, cand = null, since = 0, started = null; const sec = { 沒資料: 0, 不確定: 0, 休息: 0, 動作: 0 };
    for (const [t, x] of c.steps) {
        if (!x) { shown = null; pend = null; cnt = 0; cand = null; sec.沒資料++; continue; }
        const f = {}; ACTIVITY_FEATURES.forEach((k, i) => f[k] = x[i]); const p = predictModel(m, f).probs; let b = 0; for (let i = 1; i < p.length; i++) if (p[i] > p[b]) b = i; const lab = p[b] >= .6 ? C[b] : null;
        if (shown !== null && shown.l === lab) { pend = null; cnt = 0; } else { cnt = pend === String(lab) ? cnt + 1 : 1; pend = String(lab); if (shown === null || cnt >= 2) { shown = { l: lab }; pend = null; cnt = 0; } }
        const l = shown.l; sec[l === null ? '不確定' : l === 'stand' ? '休息' : '動作']++;
        if (!l || l === 'stand') { cand = null; continue; } if (cand !== l) { cand = l; since = t; } if (started === null && t - since >= 1.49) started = t;
    }
    if (started !== null) continue;
    const k = `${c.label} ${c.ai ?? c.model ?? ''}`; const e = g[k] ??= { n: 0, len: 0, 沒資料: 0, 不確定: 0, 休息: 0, 動作: 0 }; e.n++; e.len += c.steps.length / 2; for (const w in sec) e[w] += sec[w] / 2;
}
for (const [k, e] of Object.entries(g)) console.log(k, e.n, '段，平均', (e.len / e.n).toFixed(1), '秒；', ['沒資料', '不確定', '休息', '動作'].map(w => `${w} ${(100 * e[w] / e.len).toFixed(0)}%`).join(' '));
