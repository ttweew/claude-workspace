// 三種「一直認不出來」的算法比一比：A 連續都不確定；B 只要沒說休息、也還沒開始數就一直算；C 不確定的時間累加（說休息才歸零）
// node stuck2.mjs <專案> <模型.json（折的前面檔名）>
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readFileSync } from 'node:fs';
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad', [, , W, M] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href);
const { predictModel } = await imp('js/analysis/forest.js'), { ACTIVITY_FEATURES } = await imp('js/analysis/activity.js'), models = [0, 1, 2, 3, 'all'].map(k => JSON.parse(readFileSync(`${S}/act_exp/${M}_${k}.json`, 'utf8')));
const clips = [0, 1, 2, 3, 26].flatMap(i => JSON.parse(readFileSync(`${S}/accum_exp/steps_${i}.json`, 'utf8')));
const g = {};
for (const c of clips) {
    const m = c.src.startsWith('rehab') ? models[4] : models[c.fold], C = m.classes;
    let shown = null, pend = null, cnt = 0, cand = null, since = 0, started = null, a0 = null, b0 = null, cAcc = 0, last = null; const max = { A: 0, B: 0, C: 0 };
    for (const [t, x] of c.steps) {
        const dt = last === null ? 0 : Math.min(0.6, t - last); last = t;
        if (!x) { shown = null; pend = null; cnt = 0; cand = null; a0 = b0 = null; cAcc = 0; continue; }
        const f = {}; ACTIVITY_FEATURES.forEach((k, i) => f[k] = x[i]);
        const p = predictModel(m, f).probs; let b = 0; for (let i = 1; i < p.length; i++) if (p[i] > p[b]) b = i;
        const lab = p[b] >= .6 ? C[b] : null;
        if (shown !== null && shown.l === lab) { pend = null; cnt = 0; } else { cnt = pend === String(lab) ? cnt + 1 : 1; pend = String(lab); if (shown === null || cnt >= 2) { shown = { l: lab }; pend = null; cnt = 0; } }
        const l = shown.l;
        if (l && l !== 'stand') { if (cand !== l) { cand = l; since = t; } if (started === null && t - since >= 1.49) started = t; } else cand = null;
        if (started !== null) break;
        if (l === null) a0 ??= t; else a0 = null;
        if (l === 'stand') { b0 = null; cAcc = 0; } else { b0 ??= t; if (l === null) cAcc += dt; }
        if (a0 !== null) max.A = Math.max(max.A, t - a0);
        if (b0 !== null) max.B = Math.max(max.B, t - b0);
        max.C = Math.max(max.C, cAcc);
    }
    const k = c.src === 'rest' ? '休息／準備' : c.src === 'rehab24' ? 'R24 ' + ({ arm: '抬手', leg: '抬腿', lunge: '分腿蹲', pushup: '桌邊', squat: '深蹲' }[c.label]) + (started === null ? '（沒開始）' : '') : c.src === 'rehab26' ? 'R26 ' + (c.label === 'squat' ? '深蹲' : '抬手') + (started === null ? '（沒開始）' : '') : c.src + ' ' + c.label + (started === null ? '（沒開始）' : '');
    (g[k] ??= []).push(max);
}
for (const [k, v] of Object.entries(g).sort()) console.log(k.padEnd(26), String(v.length).padStart(4), '組', ...['A', 'B', 'C'].map(w => { const x = v.map(m => m[w]).sort((p, q) => p - q); return ` ${w} 最長 ${x.at(-1).toFixed(1)} ≥8:${x.filter(y => y >= 8).length} ≥10:${x.filter(y => y >= 10).length} ≥12:${x.filter(y => y >= 12).length}`; }));
