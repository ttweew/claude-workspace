// 伏地挺身試算用的快取：每一組每個模型，留 17 個點（x、y、可信度）、每一格網站判的拍攝角度、手肘角度、網站數到的每一下、標註的下數
// node cache.mjs <專案資料夾> <標註資料夾> <錄製檔資料夾> <輸出.json>
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const [W, LAB, REC, OUT] = process.argv.slice(2);
const { parseRecording, analyzeRecording, VIEW_CODES, ANGLE_KEYS } = await import(pathToFileURL(join(W, 'js/data/replay-core.js')).href);
const { parseLabels } = await import(pathToFileURL(join(W, 'tools/mmfit.mjs')).href);
export const PTS = [0, 7, 8, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
const names = new Set(await readdir(REC)), out = [];
for (const f of (await readdir(LAB)).sort()) {
    const w = /^(w\d{2})_labels\.csv$/.exec(f)?.[1]; if (!w) continue;
    for (const row of parseLabels(await readFile(join(LAB, f), 'utf8')).rows.filter(r => r.exercise === 'pushups')) {
        const set = { w, start: row.start, reps: row.reps, sides: {} };
        for (const side of ['A', 'B']) {
            const name = `${w}_pushups_${row.start}_${side}.json`; if (!names.has(name)) continue;
            const p = parseRecording(await readFile(join(REC, name), 'utf8')), m = p.meta;
            const r = await analyzeRecording(p, m.videoWidth, m.videoHeight, { workout: 'pushup' });
            if (!out.length && side === 'A') console.log('result keys', Object.keys(r).join(' '));
            set.sides[side] = { W: m.videoWidth, H: m.videoHeight, t: p.frames.map(x => Math.round(x.t * 1000) / 1000),
                pts: p.frames.map(x => (x.raw ? PTS.flatMap(i => [Math.round(x.raw[i].x * 1e4) / 1e4, Math.round(x.raw[i].y * 1e4) / 1e4, Math.round(x.raw[i].visibility * 100) / 100]) : null)),
                view: Array.from(r.view || [], v => VIEW_CODES[v] || null), reps: r.reps.map(x => [x.start, x.end]) };
        }
        out.push(set);
    }
}
await writeFile(OUT, JSON.stringify(out)); console.log('sets', out.length, 'reps', out.reduce((s, x) => s + x.reps, 0));
