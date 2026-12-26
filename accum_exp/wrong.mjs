// 不重跑骨架，只換「怎麼決定開始數」：node rule.mjs <專案> <模型前面的檔名（_0～_3、_all）> [只看單數：odd]。規則：K 次連續都最像同一個動作、平均把握 T 以上，也算有把握
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readFileSync } from 'node:fs';
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad', [, , W, M, WHO = 'odd'] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href);
const { predictModel } = await imp('js/analysis/forest.js'), { ACTIVITY_FEATURES } = await imp('js/analysis/activity.js'), models = [0, 1, 2, 3, 'all'].map(k => JSON.parse(readFileSync(`${S}/act_exp/${M}_${k}.json`, 'utf8'))), C = models[0].classes;
const clips = [0, 1, 2, 3].flatMap(i => JSON.parse(readFileSync(`${S}/accum_exp/steps_${i}.json`, 'utf8'))).filter(c => c.src !== 'rehab24' || WHO === 'all' || (c.person % 2 === 1) === (WHO === 'odd'));
for (const c of clips) { const m = c.src === 'rehab24' ? models[4] : models[c.fold]; c.g = c.steps.map(([t, x]) => { if (!x) return [t, null]; const f = {}; ACTIVITY_FEATURES.forEach((k, i) => f[k] = x[i]); return [t, predictModel(m, f).probs]; }); }
function play(c, { K = 0, T = 1, HOLD = 1.5, SW = 3, KEEP = false }, cur) { let shown = null, pend = null, cnt = 0, cand = null, since = 0, run = [], top = -1;
  for (const [t, p] of c.g) { if (!p) { shown = null; pend = null; cnt = 0; run = []; top = -1; cand = null; continue; }
    let b = 0; for (let i = 1; i < p.length; i++) if (p[i] > p[b]) b = i; if (b !== top) { top = b; run = []; } run.push([t, p[b]]); if (run.length > K) run.shift();
    let lab = p[b] >= .6 ? C[b] : null, long = false; if (!lab && K && run.length === K && run.reduce((s, q) => s + q[1], 0) / K >= T) { lab = C[b]; long = true; }
    if (shown !== null && shown.l === lab) { pend = null; cnt = 0; } else { cnt = pend === String(lab) ? cnt + 1 : 1; pend = String(lab); if (shown === null || cnt >= 2 || long) { shown = { l: lab }; pend = null; cnt = 0; } }
    const l = shown.l; if (!l || l === 'stand' || l === cur) { cand = null; continue; } if (cand !== l) { cand = l; since = long && !KEEP ? run[0][0] : t; } if (t - since >= (cur === 'free' ? HOLD : SW) - .01) return [t, l]; } return null; }
const med = v => { v.sort((a, b) => a - b); return v.length ? v[v.length >> 1].toFixed(1) : '-'; };
const tally = {}, names = {}; const put = (k, l, n) => { (tally[k] ??= {})[l] = (tally[k][l] || 0) + 1; ((names[k] ??= {})[l] ??= []).push(n); };
for (const c of clips) { if (c.src === 'rest') { const v = play(c, {}, c.label); if (v && v[0] >= c.span[0] && v[0] <= c.span[1] + 1) put('休息 ' + c.side, v[1], c.name.replace('.json', '')); const z = play(c, {}, 'free'); if (z && z[0] <= c.span[1] && z[1] !== c.label) put('準備 ' + c.side, z[1], c.name.replace('.json', '')); }
  else if (c.src !== 'rehab24') { const v = play(c, {}, 'free'); if (v && v[1] !== c.label) put('先認錯', c.label + '→' + v[1], c.name.replace('.json', '')); } }
console.log(M, JSON.stringify(tally)); if (process.env.NAMES) console.log(JSON.stringify(names));
