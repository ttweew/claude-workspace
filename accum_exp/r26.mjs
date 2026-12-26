// REHAB26：5 個人的深蹲會不會自己開始數（照方向分），做別的動作會不會誤認。node r26.mjs <專案> <模型…（act_exp 裡的代號，用 _all）>
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readFileSync } from 'node:fs';
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad', [, , W, ...M] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href);
const { predictModel } = await imp('js/analysis/forest.js'), { ACTIVITY_FEATURES } = await imp('js/analysis/activity.js'), clips = JSON.parse(readFileSync(S + '/accum_exp/steps_26.json', 'utf8'));
for (const m of M) { const model = JSON.parse(readFileSync(`${S}/act_exp/${m}_all.json`, 'utf8')), C = model.classes, by = {};
  for (const c of clips) { let shown = null, pend = null, cnt = 0, cand = null, since = 0, first = null, sure = 0, n = 0;
    for (const [t, x] of c.steps) { if (!x) { shown = null; pend = null; cnt = 0; cand = null; continue; } const f = {}; ACTIVITY_FEATURES.forEach((k, i) => f[k] = x[i]); const p = predictModel(model, f).probs; let b = 0; for (let i = 1; i < p.length; i++) if (p[i] > p[b]) b = i; const lab = p[b] >= .6 ? C[b] : null; n++; if (lab === c.label) sure++;
      if (shown !== null && shown.l === lab) { pend = null; cnt = 0; } else { cnt = pend === String(lab) ? cnt + 1 : 1; pend = String(lab); if (shown === null || cnt >= 2) { shown = { l: lab }; pend = null; cnt = 0; } }
      const l = shown.l; if (!l || l === 'stand') { cand = null; continue; } if (cand !== l) { cand = l; since = t; } if (!first && t - since >= 1.49) first = [t, l]; }
    const k = c.label === 'squat' ? '深蹲 ' + (c.v >= 65 ? '側' : c.v > 20 ? '斜' : '正') : c.label, o = by[k] ??= { n: 0, ok: 0, as: {}, sure: 0, late: [] }; o.n++; o.sure += n ? sure / n : 0; if (first && first[1] === c.label) { o.ok++; o.late.push(first[0]); } else if (first) o.as[first[1]] = (o.as[first[1]] || 0) + 1; }
  console.log(m.padEnd(10), Object.entries(by).sort().map(([k, o]) => `${k} ${o.ok}/${o.n}${Object.keys(o.as).length ? JSON.stringify(o.as) : ''}${k.startsWith('深') ? ' 有把握' + Math.round(o.sure / o.n * 100) + '%' : ''}`).join('｜')); }
