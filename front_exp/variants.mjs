// 正面也數：網站的做法（FrontCounter，邊做邊數）和試算（tools/hip-count.mjs，整組算完）比；MM-Fit 有標次數
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
const R = '/home/user/claude-workspace';
const { parseRecording } = await import(R + '/js/data/replay-core.js');
const { PosePipeline } = await import(R + '/js/skeleton/pipeline.js');
const { FrontCounter, HIP_RULES } = await import(R + '/js/analysis/front-count.js');
const { hipHeights, hipCount } = await import(R + '/tools/hip-count.mjs');
const { parseLabels } = await import(R + '/tools/mmfit.mjs');
const { parseCsv, toRecording, CLASSES } = await import(R + '/tools/zenodo-squat.mjs');
const S = process.argv[2];
const SRC = process.argv[3] || 'pipe', SM = +(process.argv[4] || 5);
function online(rec, rule) {
    const pipe = new PosePipeline(), fc = new FrontCounter(rule); fc.smooth = SM;
    const w = rec.meta.videoWidth, h = rec.meta.videoHeight;
    let n = 0;
    for (const f of rec.frames) {
        const p = pipe.process(f.raw, f.t, w, h);
        if (fc.update(SRC === 'raw' ? (f.raw || null) : (p ? p.landmarks : null), f.t).rep) n++;
    }
    return n;
}
const offline = (rec, rule) => hipCount(hipHeights(rec.frames), rule);
const tally = rows => { const t = { n: rows.length, on: 0, off: 0, both: 0, onOver: 0, offOver: 0 }; for (const r of rows) { if (r.on === r.truth) t.on++; if (r.off === r.truth) t.off++; if (r.on === r.off) t.both++; if (r.on > r.truth) t.onOver++; if (r.off > r.truth) t.offOver++; } return t; };
// MM-Fit
const labelDir = S + '/datasets/mmfit/labels', recDir = S + '/datasets/mmfit/rec2';
const names = new Set(await readdir(recDir));
for (const ex of ['squats', 'lunges']) {
    const rule = HIP_RULES[ex === 'squats' ? 'squat' : 'lunge'];
    const rows = { A: { sel: [], unseen: [] }, B: { sel: [], unseen: [] } };
    for (const file of (await readdir(labelDir)).sort()) {
        const m = /^(w\d{2})_labels\.csv$/.exec(file); if (!m) continue;
        const labels = parseLabels(await readFile(join(labelDir, file), 'utf8'));
        for (const row of (labels.rows || []).filter(r => r.exercise === ex)) for (const side of ['A', 'B']) {
            const name = m[1] + '_' + ex + '_' + row.start + '_' + side + '.json';
            if (!names.has(name)) continue;
            const rec = parseRecording(await readFile(join(recDir, name), 'utf8'));
            const r = { truth: row.reps, on: online(rec, rule), off: offline(rec, rule) ?? 0 };
            rows[side][+m[1].slice(1) <= 8 ? 'sel' : 'unseen'].push(r);
        }
    }
    for (const side of ['A', 'B']) for (const k of ['sel', 'unseen']) console.log('MM-Fit', ex, side, k, JSON.stringify(tally(rows[side][k])));
}
// Zenodo（每一段一下，前後補 1.5 秒站直；16:9）
const zb = S + '/datasets/zenodo_squat_18859797/data';
let z = { n: 0, on1: 0, off1: 0, onOver: 0, offOver: 0 };
for (const [folder] of CLASSES) {
    let files = []; try { files = (await readdir(join(zb, folder))).filter(f => f.endsWith('.csv')); } catch { continue; }
    for (const f of files) {
        const p = parseCsv(await readFile(join(zb, folder, f), 'utf8')); if (p.why) continue;
        const rec = toRecording(p.frames);
        const on = online(rec, HIP_RULES.squat), off = offline(rec, HIP_RULES.squat);
        if (off === null) continue;
        z.n++; if (on === 1) z.on1++; if (off === 1) z.off1++; if (on > 1) z.onOver++; if (off > 1) z.offOver++;
    }
}
console.log('Zenodo (offline measurable)', JSON.stringify(z));
// Mendeley 正面、斜側面深蹲：網站的做法和試算一不一樣
const md = S + '/datasets/mendeley/rec';
const mrows = { same: 0, n: 0, diff: [] };
for (const f of (await readdir(md)).filter(f => /_squat_(good|bad)_(front|diagonal)_[AB]\.json$/.test(f)).sort()) {
    const rec = parseRecording(await readFile(join(md, f), 'utf8'));
    const off = offline(rec, HIP_RULES.squat); if (off === null) continue;
    const on = online(rec, HIP_RULES.squat);
    mrows.n++; if (on === off) mrows.same++; else mrows.diff.push(on - off);
}
console.log('Mendeley front+diag squat: same', mrows.same, '/', mrows.n, 'diffs', JSON.stringify(mrows.diff));
