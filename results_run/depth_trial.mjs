// 深蹲「到位」的門檻改成幾度：做對的有幾下算到位、太淺的有幾下也算到位（三份資料；只試算，不進 repo）
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
const [W, EC, ZEN, ALEX] = process.argv.slice(2);
const ec = await import(join(W, 'tools/ec3d.mjs')), zen = await import(join(W, 'tools/zenodo-squat.mjs')), alex = await import(join(W, 'tools/alexgym.mjs'));
const { results } = await ec.analyzeAll(JSON.parse(await readFile(EC, 'utf8')).sequences);
const e = l => results.filter(r => r.exercise === 'SQUAT' && r.label === l && r.items.length === 1).map(r => r.items[0].min);
const sets = { EC3D: [e(1), e(4)] };
for (const a of ['16:9', '3:2', '4:3']) {
    const z = await zen.analyzeFolder(ZEN, { aspect: zen.parseAspect(a), fps: 30 });
    const g = f => z.results.filter(r => r.folder === f && r.items.length === 1 && !r.items[0].front).map(r => r.items[0].min);
    const who = f => new Set(z.results.filter(r => r.folder === f && r.items.length === 1 && !r.items[0].front).map(r => r.subject)).size;
    sets['Zenodo ' + a + ` (${who('00_Standard')}/${who('01_Err_Shallow')} 人)`] = [g('00_Standard'), g('01_Err_Shallow')];
}
const s = await alex.analyzeExercise(ALEX, alex.EXERCISES[0], { seconds: alex.EXERCISES[0].seconds });
const [deep, shallow] = alex.depthRows(s); sets.ALEX = [deep.mins, shallow.mins];
const pct = (a, t) => { const v = a.filter(Number.isFinite), n = v.filter(x => x <= t).length; return `${n}／${v.length}（${Math.round(n / v.length * 100)}%）`; };
for (const [k, [g, b]] of Object.entries(sets)) for (const t of [90, 85, 80, 75, 70, 65, 60]) console.log(k.padEnd(24), t + '°', '做對的算到位', pct(g, t).padEnd(18), '太淺的也算到位', pct(b, t));
