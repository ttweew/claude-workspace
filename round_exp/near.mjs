const W = process.argv[2];
const { analyzeOne } = await import(W + '/js/data/report-core.js');
const { aiJudge, SURE, PER_DEGREE, repScore } = await import(W + '/js/analysis/ai-judge.js');
const { itemFeatures } = await import(W + '/js/analysis/features.js');
const { syntheticSet } = await import(W + '/tests/synthetic-sets.mjs');
const r = await analyzeOne(syntheticSet('K', 'squat', 'heel', 1).text);
for (const it of r.items) {
    const ai = aiJudge('squat', it), g = Math.min(1, ai.good / SURE);
    console.log(it.n, ai.label, 'good', ai.good, 'sim', it.similarity, 'depth', it.depthAt ?? it.thigh ?? it.min, 'raw', g * it.similarity, 'score', repScore('squat', it, ai), JSON.stringify(itemFeatures('squat', it)));
}
console.log('--- node 的原始特徵');
for (const it of r.items) console.log(JSON.stringify(it.features));
