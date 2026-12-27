// 做出來的錯改成有大有小：先把每一種大小都算一遍存起來（之後怎麼混都不用重算）
// 用法：node sizes_rows.mjs <專案> <輸出.json>
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
const [W, OUT] = process.argv.slice(2), D = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/datasets/';
const m = p => import(W + '/' + p);
const { parseRecording, analyzeRecording } = await m('js/data/replay-core.js'), { datasetRows } = await m('js/data/dataset.js');
const { leanRecording, heelRecording, kneeRecording, hipsRecording, DEPTH } = await m('tools/real-mix.mjs'), { parseName, misfiled, EXERCISES } = await m('tools/mendeley.mjs');
// 每一種錯四種大小：第 3 種是現在的
const SIZES = {
    squat: { lean: [12, 20, 28, 35, 45], heel: [0.12, 0.16, 0.22, 0.3, 0.4] },
    pushup: { sag: [0.075, 0.085, 0.1, 0.12, 0.15], pike: [0.095, 0.105, 0.12, 0.12, 0.15] },
    lunge: { lean: [20, 26, 32, 35, 45], knee: [0.12, 0.15, 0.2, 0.25, 0.35] }
};
const make = (w, c, v) => p => (c === 'lean' ? leanRecording(p, v, w === 'lunge' ? DEPTH.lunge : DEPTH.squat) : c === 'heel' ? heelRecording(p, v) : c === 'knee' ? kneeRecording(p, v) : hipsRecording(p, c === 'sag' ? v : -v));
const jobs = [];
for (const name of (await readdir(D + 'mendeley/rec')).sort()) {
    if (!name.endsWith('.json') || name.endsWith('_run.json')) continue;
    const info = parseName(name);
    if (!info || info.quality !== 'good' || info.camera !== 'side' || info.side !== 'A' || misfiled(info)) continue;
    jobs.push({ path: join(D + 'mendeley/rec', name), subject: info.subject, workout: EXERCISES[info.exercise].workout, mm: false });
}
for (const dir of ['rec', 'rec2']) for (const name of (await readdir(D + 'mmfit/' + dir)).sort()) {
    const k = /^w(\d{2})_(pushups|lunges)_(\d{1,6})_A\.json$/.exec(name);
    if (k) jobs.push({ path: join(D + 'mmfit', dir, name), subject: 'm' + k[1], workout: k[2] === 'pushups' ? 'pushup' : 'lunge', mm: true });
}
console.log(jobs.length + ' 段');
const out = []; let i = 0;
for (const j of jobs) {
    const parsed = parseRecording(await readFile(j.path, 'utf8')), w = j.workout, size = [parsed.meta.videoWidth, parsed.meta.videoHeight];
    const run = async (condition, v, p) => (await analyzeRecording(p, ...size, { workout: w })).reps;
    const kinds = Object.keys(SIZES[w]);
    const put = (condition, v, reps) => { for (const r of datasetRows({ subject: j.subject, workout: w, condition, name: '' }, reps, { file: j.path.split('/').pop() })) if (!j.mm || (kinds.some(k => typeof r.features[k] === 'number') && (condition !== 'good' || !r.ruleErrors.length))) out.push({ ...r, size: v }); };
    put('good', null, await run('good', null, parsed));
    for (const c of kinds) for (const v of new Set(SIZES[w][c])) put(c, v, await run(c, v, make(w, c, v)(parsed)));
    if (++i % 20 === 0) console.log(i, new Date().toISOString().slice(11, 19));
}
await writeFile(OUT, JSON.stringify(out));
console.log('存好', out.length, '下');
