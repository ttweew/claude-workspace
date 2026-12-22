import { pathToFileURL } from 'node:url';
const R = '/home/user/claude-workspace', S = process.argv[2];
const m = await import(pathToFileURL(R + '/tools/alexgym.mjs').href);
const key = Object.keys(m).filter(k => /EXERCISES|SETS|EX/.test(k)); console.log(key.join(','));
const ex = Object.values(m.EXERCISES || {}).find(e => (e.workout || e.id) === 'squat') || (m.EXERCISES && m.EXERCISES[0]);
const set = await m.analyzeExercise(S + '/datasets/alexgym', ex);
const rs = set.results || set;
for (const r of rs) if (r.items && r.items.length >= 2) console.log(r.id || r.name || r.key || JSON.stringify(Object.keys(r)), JSON.stringify(r.items.map(x => [x.start.toFixed(2), x.bottom.toFixed(2), x.end.toFixed(2), Math.round(x.min), x.depth])));
