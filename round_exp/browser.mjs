const W = process.argv[2];
const { launch, serve, open } = await import(W + '/tests/browser/harness.mjs');
const { syntheticSet } = await import(W + '/tests/synthetic-sets.mjs');
const site = await serve(), browser = await launch();
const { context, page } = await open(browser, []);
await page.goto(site.base + 'replay.html');
const out = await page.evaluate(async text => {
    const { analyzeOne } = await import('/js/data/report-core.js').catch(() => import(new URL('js/data/report-core.js', location.href)));
    const { aiJudge } = await import(new URL('js/analysis/ai-judge.js', location.href));
    const { itemFeatures } = await import(new URL('js/analysis/features.js', location.href));
    const r = await analyzeOne(text);
    return r.items.map(it => ({ good: aiJudge('squat', it).good, f: itemFeatures('squat', it), raw: it.features, sim: it.similarity }));
}, syntheticSet('K', 'squat', 'heel', 1).text);
for (const x of out) console.log(x.good, x.sim, JSON.stringify(x.f), JSON.stringify(x.raw));
await context.close(); await browser.close(); await site.close();
