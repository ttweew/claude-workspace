// 四份公開資料裡側面拍、看得到大腿的每一下深蹲：膝蓋最低幾度、大腿離水平幾度（給文件和註解核對數字用）
//   node levels.mjs <專案> <mendeley|other>
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readFileSync, writeFileSync } from 'node:fs';
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad', D = S + '/datasets';
const [, , W, part] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href); const rows = [];
const add = (set, who, label, view, model, items) => { for (const it of items || []) if (Number.isFinite(it.level)) rows.push({ set, who, label, view, model, min: it.min, level: it.level, depth: it.depth }); };
if (part === 'mendeley') { const m = await imp('tools/mendeley.mjs'); const { videos } = await m.collect(D + '/mendeley/rec');
    for (const v of videos) if (v.exercise === 'squat') for (const s of ['A', 'B']) if (v.sides[s]) add('Mendeley', v.subject, v.quality, v.camera, s, v.sides[s].items); }
else { const z = await imp('tools/zenodo-squat.mjs'); for (const r of (await z.analyzeFolder(D + '/zenodo_squat_18859797/data')).results) add('Zenodo', r.subject, r.info.tag, r.view, 'A', r.items);
    const e = await imp('tools/ec3d.mjs'); const j = JSON.parse(readFileSync(S + '/ec3d-data2/ec3d.json', 'utf8')); for (const r of (await e.analyzeAll(j.sequences ?? j)).results) if (r.workout === 'squat') add('EC3D', r.subject, r.label, 'side', 'A', r.items);
    const a = await imp('tools/alexgym.mjs'); const ex = a.EXERCISES.find(x => x.id === 'squat') ?? a.EXERCISES[0]; for (const x of (await a.analyzeExercise(D + '/alexgym', ex)).results) add('ALEX', x.video, 'x', 'side', 'A', x.items); }
writeFileSync(S + '/std_exp/levels_' + part + '.json', JSON.stringify(rows)); console.log(part, rows.length);
