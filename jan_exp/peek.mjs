import { readdir } from 'node:fs/promises';
const [W, dir] = process.argv.slice(2);
const { readFolder } = await import(W + '/tools/exam-report.mjs'), { parseRecording, analyzeRecording, VIEW_CODES } = await import(W + '/js/data/replay-core.js'), { testInfo } = await import(W + '/js/data/test-mode.js');
const { files } = await readFolder(dir);
for (const f of files) {
    const p = parseRecording(f.text), info = testInfo(p.meta), r = await analyzeRecording(p, p.meta.videoWidth, p.meta.videoHeight, { workout: info.workout });
    const views = {}; for (let i = 0; i < r.n; i++) views[VIEW_CODES[r.view[i]]] = (views[VIEW_CODES[r.view[i]]] || 0) + 1;
    console.log(info.subject, info.condition, '錄了', (r.t.at(-1) - r.t[0]).toFixed(1) + ' 秒', JSON.stringify(r.reps.map(x => ({ 秒: x.seconds, 從: x.start?.toFixed(1), 到: x.end?.toFixed(1), 錯: x.errors, 正面: x.front, f: x.features }))), JSON.stringify(views));
}
