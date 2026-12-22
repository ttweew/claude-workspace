import { readFileSync } from 'node:fs'; import vm from 'node:vm';
for (const f of ['js/analysis/ai-model.js', 'js/analysis/activity-model.js']) {
    const t = readFileSync(f, 'utf8').replace(/export default /, 'globalThis.__m = ');
    const times = []; for (let i = 0; i < 7; i++) { const t0 = performance.now(); new vm.Script(t + '//' + i, { filename: 'x' + i }).runInThisContext(); times.push(performance.now() - t0); }
    const s = JSON.stringify(globalThis.__m), tj = []; for (let i = 0; i < 7; i++) { const t0 = performance.now(); JSON.parse(s); tj.push(performance.now() - t0); }
    console.log(f, '物件', times.map(x => x.toFixed(1)).join(' '), '｜JSON.parse', tj.map(x => x.toFixed(1)).join(' '), s.length);
}
