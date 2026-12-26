// MM-Fit 標準的伏地挺身（沒標對錯的一般人，MediaPipe、看角度數的）：塌腰量到幾度；門檻放低會多說幾下、是哪幾位
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad', R = S + '/wt_jan';
const { collect } = await import(R + '/tools/mmfit.mjs');
const { itemFeatures } = await import(R + '/js/analysis/features.js');
const { sets } = await collect(S + '/datasets/mmfit/labels', S + '/datasets/mmfit/rec', 'pushups');
const v = [];
for (const s of sets) { const side = s.sides && s.sides.A; if (!side || s.posture !== 'full') continue; for (const it of side.items) if (!it.front) { const f = itemFeatures('pushup', it); if (Number.isFinite(f.sag)) v.push([f.sag, (it.errors || []).includes('sag'), s.session]); } }
console.log('下數', v.length, '現在報', v.filter(x => x[1]).length);
for (const lim of [8, 10, 12, 14, 15, 16, 18]) { const w = {}; for (const x of v) if (x[0] >= lim) w[x[2]] = (w[x[2]] || 0) + 1; console.log('≥' + lim + '°', v.filter(x => x[0] >= lim).length, JSON.stringify(w)); }
const per = {}; for (const x of v) per[x[2]] = (per[x[2]] || 0) + 1; console.log('每個人幾下', JSON.stringify(per));
