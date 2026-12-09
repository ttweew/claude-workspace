// 正側面拍的 4 段（w16～w19）兩個模型各數對幾組
const repo = '/home/user/claude-workspace';
const { collect } = await import(repo + '/tools/mmfit.mjs');
const { sets } = await collect(process.argv[2], process.argv[3]);
for (const side of ['A', 'B']) {
  const l = sets.filter(s => ['w16', 'w17', 'w18', 'w19'].includes(s.session) && s.sides[side]);
  console.log(side, 'exact', l.filter(s => s.sides[side].items.length === s.truth).length, '/', l.length, 'reps', l.reduce((a, s) => a + s.sides[side].items.length, 0), '/', l.reduce((a, s) => a + s.truth, 0));
}
// 所有的組：多數過的
for (const side of ['A', 'B']) console.log(side, 'over', sets.filter(s => s.sides[side] && s.sides[side].items.length > s.truth).map(s => s.session + '_' + s.start).join(',') || 'none');
