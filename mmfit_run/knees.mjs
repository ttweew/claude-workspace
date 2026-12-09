const repo = '/home/user/claude-workspace';
const { collect } = await import(repo + '/tools/mmfit.mjs');
const { sets } = await collect(process.argv[2], process.argv[3]);
const rows = sets.map(s => [s.session + '_' + s.start, s.sides.A ? Math.round(s.sides.A.knee) : '-', s.sides.B ? Math.round(s.sides.B.knee) : '-', s.posture]);
rows.sort((a, b) => a[1] - b[1]);
console.log(rows.slice(0, 8).map(r => r.join(' ')).join('\n'));
console.log('A knee medians (sorted):', rows.map(r => r[1]).join(','));
