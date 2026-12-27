// 同一批錄製檔，新舊程式各算一次：每一組記到什麼、量到幾度。node recount.mjs <程式> <工具（有 exam-report）> <資料夾>
const [W, T, dir] = process.argv.slice(2);
const { readFolder } = await import(T + '/tools/exam-report.mjs'), { parseRecording, analyzeRecording } = await import(W + '/js/data/replay-core.js'), { testInfo } = await import(W + '/js/data/test-mode.js'), { judgeRep } = await import(W + '/js/analysis/ai-judge.js');
const { files } = await readFolder(dir), tab = {};
for (const f of files) {
    const p = parseRecording(f.text), info = testInfo(p.meta), r = await analyzeRecording(p, p.meta.videoWidth, p.meta.videoHeight, { workout: info.workout }), it = r.reps[0], ai = it && judgeRep('plank', it);
    const k = info.condition; (tab[k] ||= []).push(info.subject + ' ' + (it ? (it.errors.join('+') || '沒有錯') + ' ' + JSON.stringify(it.features) + ' ' + it.seconds.toFixed(1) + '秒 AI ' + (ai ? ai.ai.label : '不判') : '沒有紀錄') + (r.reps.length > 1 ? ' 共 ' + r.reps.length : ''));
}
for (const [k, v] of Object.entries(tab)) console.log(k + '\n  ' + v.sort().join('\n  '));
