// 合成的火柴人（側面）：看屁股的高度數到幾下（測試要用的數字先看一下）
const root = process.argv[2];
const { analyzeFile } = await import(root + '/tools/mmfit.mjs');
const { syntheticSet } = await import(root + '/tests/synthetic-sets.mjs');
for (const [w, ex] of [['squat', 'squats'], ['lunge', 'lunges']]) {
    for (const c of ['good', 'shallow']) {
        let r;
        try { r = await analyzeFile(syntheticSet('P', w, c).text, ex); } catch (e) { console.log(w, c, 'ERR', e.message); continue; }
        console.log(w, c, r.why || '', 'items', r.items && r.items.length, 'hip', r.hip, 'view', r.view);
    }
}
