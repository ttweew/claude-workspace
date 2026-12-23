// 前 175 下、後 120 下：直接看規則報了沒有（不看特徵），門檻是程式現在的那一個
import { pathToFileURL } from 'node:url'; import { join } from 'node:path';
const [, , W, DIR] = process.argv; const T = await import(pathToFileURL(join(W, 'tools/alexgym.mjs')).href);
const set = await T.analyzeExercise(DIR, T.EXERCISES[0]); const r = set.results;
const heel = x => x.items.some(it => (it.errors || []).some(e => (e.id || e) === 'heel'));
console.log(r.length, Object.keys(r[0]), JSON.stringify(r[0].labels), Object.keys(r[0].items[0] || {}));
const { existsSync, readFileSync } = await import('node:fs'); const L0 = JSON.parse(readFileSync(DIR + '/squat_labels.json', 'utf8')); console.log('標籤', L0.length, JSON.stringify(L0[0]).slice(0, 120), JSON.stringify(L0[1]).slice(0, 120), 'r0', r[0].index, r[0].video, 'r7', r[7].index, r[7].video); const off = L0.length - r.length; const key = x => { const l = L0[r.indexOf(x) + off]; return `${l[1]}_idx_${l[2]}`; };
const first = x => existsSync(`${process.argv[4]}/${key(x)}_1.jpg`);
console.log('例', key(r[0]), first(r[0]));
for (const [n, f] of [['前 175', first], ['後 120', x => !first(x)], ['全部', () => true]]) { const p = r.filter(f), bad = p.filter(x => x.labels.heel === 'bad'), ok = p.filter(x => x.labels.heel === 'ok'); const h = L => L.filter(heel).length + '/' + L.length + ' ' + (100 * L.filter(heel).length / L.length).toFixed(1) + '%'; console.log(n, p.length, '沒貼地', h(bad), '貼地', h(ok)); }
