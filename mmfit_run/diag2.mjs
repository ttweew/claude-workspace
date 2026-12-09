// 每一組為什麼沒數到：把網站計次用的手肘角度（RepCounter 看到的 value）一格一格記下來
// 用法：node diag2.mjs <repo> 錄製檔...
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const [repo, ...files] = process.argv.slice(2);
const imp = p => import(pathToFileURL(join(repo, p)).href);
const { RepCounter } = await imp('js/analysis/reps.js');
const { parseRecording, analyzeRecording } = await imp('js/data/replay-core.js');

let log = null;
const orig = RepCounter.prototype.update;
RepCounter.prototype.update = function (pose, timeMs) {
    const view = pose ? pose.view.view : null;
    const off = pose && view && view !== 'front' && this.config.position ? !!this.config.position(pose) : false;
    const out = orig.call(this, pose, timeMs);
    if (log) log.push({ t: timeMs, v: out.value, view, off, state: out.state });
    return out;
};

// 高點、低點（遲滯 20°：要比上一個極值反向超過 20° 才算轉折）
function extremes(series, hyst = 20) {
    const peaks = [], troughs = [];
    let dir = 0, ext = null;
    for (const v of series) {
        if (ext === null) { ext = v; continue; }
        if (dir >= 0) {
            if (v > ext) ext = v;
            else if (ext - v >= hyst) { if (dir === 1 || peaks.length || true) peaks.push(ext); dir = -1; ext = v; }
        } else {
            if (v < ext) ext = v;
            else if (v - ext >= hyst) { troughs.push(ext); dir = 1; ext = v; }
        }
    }
    return { peaks, troughs };
}
const med = a => (a.length ? Math.round([...a].sort((x, y) => x - y)[a.length >> 1]) : '-');

for (const f of files) {
    const parsed = parseRecording(await readFile(f, 'utf8'));
    const m = parsed.meta;
    log = [];
    const r = await analyzeRecording(parsed, m.videoWidth, m.videoHeight, { workout: 'pushup' });
    const rows = log;
    log = null;
    const vals = rows.filter(x => x.v !== null && x.view && x.view !== 'front' && !x.off).map(x => x.v);
    const { peaks, troughs } = extremes(vals);
    const n = rows.length;
    const cnt = k => rows.filter(k).length;
    console.log([f.split('/').pop().replace('.json', ''), 'reps=' + r.reps.length, 'frames=' + n,
        'null=' + cnt(x => x.v === null), 'front=' + cnt(x => x.view === 'front'), 'notLying=' + cnt(x => x.off),
        'cycles=' + troughs.length, 'peakMed=' + med(peaks), 'peak>=150:' + peaks.filter(p => p >= 150).length + '/' + peaks.length,
        'troughMed=' + med(troughs), 'trough<=120:' + troughs.filter(p => p <= 120).length + '/' + troughs.length].join('\t'));
}
