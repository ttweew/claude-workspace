// Mendeley 深蹲：每一下的上身前傾、小腿前傾（持續 0.4 秒的最大值、同一格的小腿）、膝蓋最低；存成 json
// node dump_mend.mjs <專案> <輸出> <哪一個角度 side|diagonal> <模型 A|B>
import { readFile, readdir, writeFile } from 'node:fs/promises'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [, , W, OUT, VIEW = 'side', M = 'A', part = '0/1'] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js'), { P } = await imp('js/skeleton/landmarks.js');
const DIR = join(W, '../datasets/mendeley/rec'), [pi, pn] = part.split('/').map(Number);
const files = (await readdir(DIR)).filter(f => new RegExp(`^subject_\\d+_squat_(good|bad)_${VIEW}_${M}\\.json$`).test(f)).sort().filter((f, i) => i % pn === pi), out = [];
const deg = 180 / Math.PI;
for (const f of files) {
    const rec = parseRecording(await readFile(join(DIR, f), 'utf8')), w = rec.meta.videoWidth, h = rec.meta.videoHeight;
    const pipe = new PosePipeline(), tr = new WorkoutTracker('squat'), rows = [];
    for (const fr of rec.frames) {
        const p = pipe.process(fr.raw, fr.t, w, h), r = tr.update(p, fr.t);
        if (!p) continue; const s = r.form && r.form.m && r.form.m.side; if (!s) continue;
        const q = id => ({ x: p.landmarks[P[s + '_' + id]].x * w, y: p.landmarks[P[s + '_' + id]].y * h }), A = q('ANKLE'), K = q('KNEE'), Hp = q('HIP'), Sh = q('SHOULDER');
        const face = Math.sign(q('FOOT_INDEX').x - q('HEEL').x) || 0;
        // 往前是正的：小腿（膝在踝的前面多少度）、上身（肩在髖的前面多少度）
        const shin = Math.atan2((K.x - A.x) * face, A.y - K.y) * deg, trunk = Math.atan2((Sh.x - Hp.x) * face, Hp.y - Sh.y) * deg;
        rows.push([fr.t, r.form.m.lean, shin, trunk, p.angles[s + '_KNEE'], p.angles[s + '_HIP'], face]);
    }
    for (const it of tr.items) {
        const L = rows.filter(r => r[0] >= it.start * 1000 && r[0] <= it.end * 1000 && Number.isFinite(r[1]));
        const deep = L.length ? L.reduce((a, b) => (b[4] != null && (a[4] == null || b[4] < a[4]) ? b : a)) : null, top = L.length ? L.reduce((a, b) => (b[1] > a[1] ? b : a)) : null;
        out.push({ f: f.replace(/^subject_(\d+)_squat_(good|bad)_.*$/, 's$1 $2'), n: it.n, front: !!it.front, min: it.min, errors: it.errors, lean: it.features && it.features.lean, deep, top });
    }
}
await writeFile(OUT, JSON.stringify(out)); console.log(files.length, '個檔', out.length, '下');
