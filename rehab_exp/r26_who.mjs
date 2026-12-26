// 事後：REHAB26 面對手機漏數、膝蓋內夾誤報，是不是集中在某幾個人
import { pathToFileURL } from 'node:url'; import { readFile } from 'node:fs/promises'; import { join } from 'node:path';
const P = process.argv[2], D = process.argv[3], im = f => import(pathToFileURL(P + '/' + f).href);
const R = await im('tools/rehab26.mjs'), { readNpy } = await im('tools/npy.mjs');
const sets = R.setsOf(R.parseSegments(await readFile(join(D, 'Segmentation.csv'), 'utf8'))).filter(s => s.exercise === 6), files = new Map(), scored = [];
for (const s of sets) { const f = join(D, 'mediapipe/ex6', s.video + '_cam' + s.camera + '_2d.npy'); if (!files.has(f)) files.set(f, await readNpy(f)); scored.push(await R.scoreSet(s, files.get(f))); }
const rows = R.repsOf(scored), pct = (a, b) => a + '／' + b + (b ? '（' + Math.round(a / b * 100) + '%）' : '');
console.log('面對手機（v ≤ 50°）每個人數到幾下；照錯誤分');
const kinds = [null, ...Object.keys(R.ERRORS)];
console.log(['人', '全部', ...kinds.map(k => (k ? R.ERRORS[k].name : '做對'))].join(' | '));
for (const p of [1, 2, 3, 4, 5]) { const l = rows.filter(r => r.person === p && r.v <= 50); console.log([p, pct(l.filter(r => r.rep).length, l.length), ...kinds.map(k => { const q = l.filter(r => r.label.error === k); return pct(q.filter(r => r.rep).length, q.length); })].join(' | ')); }
console.log('正面（v ≤ 20°）膝蓋內夾：每個人 抓到 / 做對的誤報 / 其他錯誤也說內夾');
for (const p of [1, 2, 3, 4, 5]) { const l = rows.filter(r => r.person === p && r.v <= 20 && r.rep), said = q => q.filter(r => (r.rep.errors || []).includes('cave')).length, k = l.filter(r => r.label.error === 'ERR_KNEES_INSIDE'), ok = l.filter(r => r.label.correct), o = l.filter(r => r.label.error && r.label.error !== 'ERR_KNEES_INSIDE'); console.log(p, pct(said(k), k.length), pct(said(ok), ok.length), pct(said(o), o.length)); }
console.log('側面（v ≥ 65°）腳跟離地：每個人 抓到');
for (const p of [1, 2, 3, 4, 5]) { const l = rows.filter(r => r.person === p && r.v >= 65 && r.label.error === 'ERR_LIFTED_HEELS'); console.log(p, pct(l.filter(r => r.rep && r.rep.errors.includes('heel')).length, l.length), l.map(r => (r.rep ? (r.rep.features && r.rep.features.heel != null ? Math.round(r.rep.features.heel * (Math.abs(r.rep.features.heel) < 2 ? 100 : 1)) : '-') : 'x')).join(' ')); }
console.log('側面量的深度（大腿離水平）：每個人做對的中位數'); for (const p of [1, 2, 3, 4, 5]) { const l = rows.filter(r => r.person === p && r.v >= 80 && r.label.correct && r.lowest[r.near]).map(r => r.lowest[r.near].thigh).sort((a, b) => a - b), k = rows.filter(r => r.person === p && r.v >= 80 && r.label.correct && r.lowest[r.near]).map(r => r.lowest[r.near].knee).sort((a, b) => a - b); console.log(p, l.length, '大腿', l[l.length >> 1]?.toFixed(1), '膝', k[k.length >> 1]?.toFixed(1)); }
