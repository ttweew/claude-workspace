// 試算：伏地挺身「伸直」的門檻（PUSHUP_CONFIG.up）換成別的數字，MM-Fit 65 組數得準不準
// 用法：node sim_up.mjs <repo> <labels> <rec_ab> [門檻,門檻,...]
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const [repo, labelDir, recDir, list = '150,145,140,135,130'] = process.argv.slice(2);
const imp = p => import(pathToFileURL(join(repo, p)).href);
const { PUSHUP_CONFIG } = await imp('js/analysis/workouts.js');
const { parseLabels, analyzeFile, postureOf } = await imp('tools/mmfit.mjs');

const sets = [];
const recNames = new Set(await readdir(recDir));
for (const file of (await readdir(labelDir)).sort()) {
    const m = /^(w\d{2})_labels\.csv$/.exec(file);
    if (!m) continue;
    const { rows } = parseLabels(await readFile(join(labelDir, file), 'utf8'));
    for (const row of rows.filter(r => r.exercise === 'pushups')) {
        const texts = {};
        for (const side of ['A', 'B']) {
            const name = m[1] + '_pushups_' + row.start + '_' + side + '.json';
            if (recNames.has(name)) texts[side] = await readFile(join(recDir, name), 'utf8');
        }
        if (Object.keys(texts).length) sets.push({ id: m[1] + '_' + row.start, truth: row.reps, texts });
    }
}
console.log('sets', sets.length);

const results = {};
for (const up of list.split(',').map(Number)) {
    PUSHUP_CONFIG.up = up;
    const t0 = Date.now();
    const per = [];
    for (const s of sets) {
        const r = {};
        for (const side of Object.keys(s.texts)) r[side] = await analyzeFile(s.texts[side]);
        const knee = r.A ? r.A.knee : r.B.knee;
        per.push({ id: s.id, truth: s.truth, posture: postureOf(knee), A: r.A && r.A.items.length, B: r.B && r.B.items.length });
    }
    results[up] = per;
    for (const side of ['A', 'B']) {
        for (const posture of ['kneel', 'full', null]) {
            const l = per.filter(p => p[side] !== undefined && (posture === null || p.posture === posture));
            const d = l.map(p => p[side] - p.truth);
            console.log(['up=' + up, side, posture || 'all', 'n=' + l.length, 'exact=' + d.filter(x => x === 0).length,
                'off1=' + d.filter(x => Math.abs(x) === 1).length, 'off2+=' + d.filter(x => Math.abs(x) >= 2).length,
                'over=' + d.filter(x => x > 0).length + '(' + d.filter(x => x > 0).reduce((a, x) => a + x, 0) + ')',
                'under=' + d.filter(x => x < 0).length + '(' + d.filter(x => x < 0).reduce((a, x) => a + x, 0) + ')',
                'truth=' + l.reduce((a, p) => a + p.truth, 0), 'counted=' + l.reduce((a, p) => a + p[side], 0)].join('\t'));
        }
    }
    console.log('  (' + Math.round((Date.now() - t0) / 1000) + ' s)');
}
const out = process.env.SIM_OUT;
if (out) await (await import('node:fs/promises')).writeFile(out, JSON.stringify(results));
