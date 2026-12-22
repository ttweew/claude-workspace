// ALEX 深蹲：每一下的拍攝角度（站直時的比值中位數）、腳跟特徵、教練評的；新舊並排 → 哪幾下變成誤報
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readFile, writeFile } from 'node:fs/promises';
const W = process.argv[2], OUT = process.argv[3], DIR = process.argv[4], imp = p => import(pathToFileURL(join(W, p)).href);
const A = await imp('tools/alexgym.mjs'), { analyzeRecording } = await imp('js/data/replay-core.js'), { readXlsx } = await imp('tools/xlsx.mjs');
const ex = A.EXERCISES[0], rows = readXlsx(await readFile(join(DIR, ex.labels))), pose = A.parsePose(await readFile(join(DIR, ex.pose), 'utf8')), header = rows[0], data = rows.slice(1).filter(r => r.some(c => c !== '')), col = A.columnOf(header, ex.checks[0].column), out = [];
for (let k = 0; k < data.length; k++) {
    const sample = pose.samples[k]; if (!sample) continue; const rec = A.toRecording(sample, { workout: 'squat', seconds: ex.seconds }); if (!rec) continue;
    const r = await analyzeRecording(rec, 1080, 1920, { workout: 'squat' }), med = v => { const s = [...v].filter(Number.isFinite).sort((a, b) => a - b); return s.length ? s[s.length >> 1] : null; };
    const it = r.reps.find(x => !x.front), i0 = it ? Math.max(0, Math.round((it.start) * 30)) : 0, i1 = it ? Math.round(it.end * 30) : 0;
    out.push({ k, label: data[k][col], n: r.reps.length, front: r.reps.filter(x => x.front).length, heel: !!it && it.errors.includes('heel'), feat: it && it.features ? it.features.heel : null, min: it ? Math.round(it.min) : null, stand: med(r.ratio.slice(30, 70)), during: it ? med(r.ratio.slice(i0, i1)) : null });
}
await writeFile(OUT, JSON.stringify(out));
