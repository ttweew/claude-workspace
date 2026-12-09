// 弓箭步、深蹲：看屁股的高度數錯的組（不是為了改門檻，是要寫清楚錯在哪）
const [root, labels, recs, ex] = process.argv.slice(2);
const { collect } = await import(root + '/tools/mmfit.mjs');
const { sets } = await collect(labels, recs, ex);
for (const s of sets) {
    const a = s.sides.A, b = s.sides.B;
    const bad = [a, b].some(x => x && x.hip !== s.truth);
    if (bad) console.log(s.session, s.start, 'truth', s.truth, '| A hip', a && a.hip, 'site', a && a.items.length, a && a.view, '| B hip', b && b.hip, 'site', b && b.items.length, b && b.view);
}
