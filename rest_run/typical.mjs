// 真人一下的數字（中位數、第 10／90 百分位）和火柴人的比：node typical.mjs <錄製檔…>
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const R = '/home/user/claude-workspace'; const imp = p => import(pathToFileURL(R + '/' + p).href);
const { parseRecording, analyzeRecording } = await imp('js/data/replay-core.js'); const { featureColumns, itemFeatures } = await imp('js/analysis/features.js');
const rows = []; let w;
for (const f of process.argv.slice(2)) { const p = parseRecording(readFileSync(f, 'utf8')); w = p.meta.workout; const r = await analyzeRecording(p, p.meta.videoWidth, p.meta.videoHeight, { workout: w }); for (const x of r.reps) if (!x.front && !(x.errors && x.errors.length)) rows.push(itemFeatures(w, x)); }
const cols = featureColumns(w).map(c => (typeof c === 'string' ? c : c.key || c.id)); console.log(w, rows.length, cols.join(','));
for (const c of cols) { const v = rows.map(r => (Array.isArray(r) ? r[cols.indexOf(c)] : r[c])).filter(Number.isFinite).sort((a, b) => a - b); const q = p => v.length ? +v[Math.min(v.length - 1, Math.floor(v.length * p))].toFixed(1) : null; console.log(c.padEnd(12), q(0.1), q(0.5), q(0.9), 'n', v.length); }
