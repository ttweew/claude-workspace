// 動作體檢：同一個人量兩次會差多少（比這個小的不能說進步）
//   深蹲側面：Mendeley 做對的，同一段的單數下和雙數下各平均（各約 4～5 下）；膝蓋、左右：MM-Fit 同一個人連續兩組
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
const root = process.argv[2], part = process.argv[3], at = p => import(pathToFileURL(root + '/' + p).href);
const { parseRecording } = await at('js/data/replay-core.js');
const { PosePipeline } = await at('js/skeleton/pipeline.js');
const { WorkoutTracker } = await at('js/analysis/tracker.js');
const { seesOcclusion, keyOfFile } = await at('js/ai/models.js');
const { sidesOf, compareSides } = await at('js/analysis/sides.js');
const D = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/datasets';
const run = file => {
    const p = parseRecording(fs.readFileSync(file, 'utf8')), m = p.meta, pipe = new PosePipeline(), tr = new WorkoutTracker(m.workout);
    pipe.nearByFacing = !seesOcclusion(keyOfFile(m.model));
    for (const g of p.frames) tr.update(pipe.process(g.raw, g.t, m.videoWidth, m.videoHeight), g.t);
    return tr.items;
};
const mean = v => v.reduce((a, b) => a + b, 0) / v.length;
const report = (name, d) => { const v = d.map(Math.abs).sort((a, b) => a - b), m = mean(d), sd = Math.sqrt(mean(d.map(x => (x - m) ** 2))); console.log(name.padEnd(16), '對數', v.length, '中間值', v[v.length >> 1].toFixed(1), '九成', v[Math.floor(v.length * 0.9)].toFixed(1), '最多', v.at(-1).toFixed(1), '｜1.96 標準差', (1.96 * sd).toFixed(1), '平均差', m.toFixed(1)); };
if (part === 'thigh') {
    const dir = D + '/mendeley/rec', d = { A: [], B: [] }, five = { A: [], B: [] }, spread = { A: [], B: [] };
    for (const f of fs.readdirSync(dir).filter(f => /squat_good_side_[AB]\.json$/.test(f))) {
        const k = f.match(/_([AB])\.json/)[1], v = run(dir + '/' + f).filter(r => Number.isFinite(r.level)).map(r => r.level);
        if (v.length < 6) continue;
        const m = mean(v); spread[k].push(Math.sqrt(mean(v.map(x => (x - m) ** 2))));
        d[k].push(mean(v.filter((_, i) => i % 2)) - mean(v.filter((_, i) => !(i % 2))));
        const half = v.length >> 1; five[k].push(mean(v.slice(half)) - mean(v.slice(0, half)));
    }
    for (const k of ['A', 'B']) { report('大腿 單雙數 ' + k, d[k]); report('大腿 前後半 ' + k, five[k]); console.log('  一下一下的標準差', mean(spread[k]).toFixed(1)); }
} else {
    const what = part === 'knees' ? 'squats' : 'lunges', dir = D + '/mmfit', sets = {};
    for (const sub of ['rec', 'rec2']) for (const f of fs.readdirSync(dir + '/' + sub).filter(f => new RegExp('_' + what + '_\\d+_A\\.json$').test(f)).sort((a, b) => Number(a.match(/_(\d+)_/)[1]) - Number(b.match(/_(\d+)_/)[1]))) {
        const who = f.match(/^(w\d+)_/)[1], items = run(dir + '/' + sub + '/' + f);
        if (part === 'knees') {
            const v = items.map(r => r.knees).filter(Number.isFinite).slice(0, 5);
            if (v.length >= 5) (sets[who] ||= []).push(mean(v));
        } else {
            const x = sidesOf(items.slice(0, 8));
            if (x) (sets[who] ||= []).push(compareSides(x).ratio);
        }
    }
    const d = []; for (const list of Object.values(sets)) for (let i = 1; i < list.length; i++) d.push(list[i] - list[i - 1]);
    report(part, d); console.log('  平均', mean(Object.values(sets).flat()).toFixed(0), '人', Object.keys(sets).length);
}
