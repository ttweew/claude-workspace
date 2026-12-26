// MM-Fit 的弓箭步（沒標對錯的一般人，MediaPipe、看角度數的）：前膝超過腳尖量到多少；門檻放低會多說幾下
const R = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/wt_jan', S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad';
const { collect } = await import(R + '/tools/mmfit.mjs');
const { itemFeatures } = await import(R + '/js/analysis/features.js');
const { sets } = await collect(S + '/datasets/mmfit/labels', S + '/datasets/mmfit/rec2', 'lunges');
const v = [];
for (const s of sets) { const side = s.sides && s.sides.A; if (!side) continue; for (const it of side.items) if (!it.front) { const f = itemFeatures('lunge', it); if (Number.isFinite(f.knee)) v.push([f.knee, (it.errors || []).includes('knee'), s.session || s.workout || s.id]); } }
console.log('下數', v.length, '現在報', v.filter(x => x[1]).length);
for (const lim of [4, 6, 8, 10, 12]) console.log('≥' + lim + '%', v.filter(x => x[0] >= lim).length);
v.sort((a, b) => a[0] - b[0]); console.log('四分之一、中間、四分之三', v[v.length >> 2][0], v[v.length >> 1][0], v[Math.floor(v.length * .75)][0]);
