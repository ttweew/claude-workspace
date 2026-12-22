// 研究成果頁的深度圖：用現在的程式重算三份資料「做對」「太淺」最低膝蓋角度的中位數、四分位（不進 repo 的診斷程式）
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
const [W, EC, ZEN, ALEX] = process.argv.slice(2);
const sorted = a => a.filter(Number.isFinite).sort((x, y) => x - y);
const quant = (a, p) => { const s = sorted(a); if (!s.length) return null; const i = (s.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i); return s[lo] + (s[hi] - s[lo]) * (i - lo); };
const show = (name, a) => console.log(name.padEnd(28), 'n', String(sorted(a).length).padStart(3), 'p25', quant(a, .25)?.toFixed(1), 'median', quant(a, .5)?.toFixed(1), 'p75', quant(a, .75)?.toFixed(1), 'min', sorted(a)[0]?.toFixed(1), 'max', sorted(a).at(-1)?.toFixed(1), '<=90:', sorted(a).filter(v => v <= 90).length, '<=70:', sorted(a).filter(v => v <= 70).length);
const ec = await import(join(W, 'tools/ec3d.mjs')), zen = await import(join(W, 'tools/zenodo-squat.mjs')), alex = await import(join(W, 'tools/alexgym.mjs'));
const { results } = await ec.analyzeAll(JSON.parse(await readFile(EC, 'utf8')).sequences);
for (const [l, name] of [[1, '做對'], [4, '不夠低']]) show('EC3D 深蹲 ' + name, results.filter(r => r.exercise === 'SQUAT' && r.label === l && r.items.length === 1).map(r => r.items[0].min));
for (const aspect of ['16:9', '3:2', '4:3']) {
    const z = await zen.analyzeFolder(ZEN, { aspect: zen.parseAspect(aspect), fps: 30 });
    for (const [f, name] of [['00_Standard', '標準'], ['01_Err_Shallow', '太淺']]) show('Zenodo ' + aspect + ' ' + name, z.results.filter(r => r.folder === f && r.items.length === 1 && !r.items[0].front).map(r => r.items[0].min));
}
const s = await alex.analyzeExercise(ALEX, alex.EXERCISES[0], { seconds: alex.EXERCISES[0].seconds });
const [deep, shallow] = alex.depthRows(s);
show('ALEX 屁股低於膝蓋', deep.mins); show('ALEX 沒低於膝蓋', shallow.mins);
