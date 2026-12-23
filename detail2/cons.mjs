import fs from 'node:fs';
const src = fs.readFileSync(process.argv[2] + '/tests/consistency.test.mjs', 'utf8');
const body = src.slice(0, src.indexOf("test('棒式：運動時和重播寫的一樣")).replace(/from '\.\.?\//g, m => m.replace("'..", "'" + process.argv[2]).replace("'./", "'" + process.argv[2] + '/tests/'));
fs.writeFileSync(process.argv[2] + '/tests/_tmp.mjs', body + `
for (const seed of [3]) { globalThis.DBG = 1; const times = browserTimes(SQUAT, seed), a = atHome('squat', SQUAT, times), b = await inReplay('squat', SQUAT, times);
  a.forEach((x, i) => { const y = b[i]; if (0) console.log(seed, i + 1, ['total', 'down', 'hold', 'up'].map(k => x.phases[k].toFixed(6) + '/' + y.phases[k].toFixed(6)).join('  '), (x.bottom - x.start).toFixed(4), (y.bottom - y.start).toFixed(4)); }); }
`);
