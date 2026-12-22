// 真人換動作：同一段錄影裡的兩組接起來（深蹲→弓箭步…，中間約 4 秒），AI 全自動各數到幾下
// node pairs.mjs <專案> <模型前面的檔名，沒看過的那一份> [LEAD 毫秒] [重複的怎麼算：start|overlap]
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readFileSync, readdirSync } from 'node:fs';
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad', D = S + '/datasets', [, , W, MODELS, LEAD, RULE] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { ActivityMeter, ActivityDisplay } = await imp('js/analysis/activity.js'), { AutoSwitch, dropRecounted } = await imp('js/analysis/auto-mode.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js');
const MM = [['w00', 'w05', 'w12', 'w13', 'w20'], ['w01', 'w02', 'w03', 'w04'], ['w06', 'w07', 'w08', 'w09', 'w10', 'w11'], ['w14', 'w15', 'w16', 'w17', 'w18', 'w19']];
const models = MODELS && MODELS !== '-' ? [0, 1, 2, 3].map(k => JSON.parse(readFileSync(MODELS + k + '.json', 'utf8'))) : null, truth = new Map();
for (const f of readdirSync(D + '/mmfit/labels')) for (const l of readFileSync(D + '/mmfit/labels/' + f, 'utf8').split('\n')) { const [a, , n, e] = l.trim().split(','); if (e) truth.set(f.slice(0, 3) + '_' + e.trim() + '_' + a, +n); }
const EX = { pushups: 'pushup', squats: 'squat', lunges: 'lunge' }, by = {};
for (const dir of ['rec', 'rec2']) for (const f of readdirSync(D + '/mmfit/' + dir).sort()) { const m = /^((w\d\d)_(pushups|squats|lunges)_\d+)_A\.json$/.exec(f); if (m) ((by[m[2]] ??= {})[EX[m[3]]] ??= []).push({ path: D + '/mmfit/' + dir + '/' + f, n: truth.get(m[1]) }); }
const cache = new Map(), read = p => { if (!cache.has(p)) cache.set(p, parseRecording(readFileSync(p, 'utf8'))); return cache.get(p); }, lead = +(LEAD || 0), res = {};
for (const [who, sets] of Object.entries(by)) for (const [a, b] of [['squat', 'lunge'], ['lunge', 'squat'], ['squat', 'pushup'], ['pushup', 'squat'], ['lunge', 'pushup'], ['pushup', 'lunge']]) {
    if (!sets[a] || !sets[b]) continue; const x = sets[a][0], y = sets[b][sets[b].length - 1], P1 = read(x.path), P2 = read(y.path), t1 = P1.frames.at(-1).t + 33, w = P1.meta.videoWidth, h = P1.meta.videoHeight;
    const pipe = new PosePipeline(), m = models ? new ActivityMeter(models[MM.findIndex(q => q.includes(who))]) : new ActivityMeter(), d = new ActivityDisplay(), auto = new AutoSwitch(); let cur = 'free', tr = new WorkoutTracker('free'); const parts = [];
    for (const f of [...P1.frames, ...P2.frames.map(q => ({ ...q, t: q.t + t1 }))]) {
        const p = pipe.process(f.raw, f.t, w, h); tr.update(p, f.t); const c = auto.update(p, f.t, d.update(m.update(p, f.t)), cur, true); if (!c) continue; dropRecounted(tr, c); if (cur !== 'free') parts.push([cur, tr.items.length]); cur = c.workout; tr = new WorkoutTracker(cur); m.reset(); d.reset(); auto.reset(); for (const q of c.frames) tr.update(q.processed, q.now);
    }
    parts.push([cur, tr.items.length]); const r = res[a + '→' + b] ??= { n: 0, both: 0, exact: 0, total: 0, diff: [] }; r.n++; const seq = parts.map(q => q[0]).join(); if (seq === a + ',' + b) r.both++;
    const g1 = parts.filter(q => q[0] === a).reduce((s, q) => s + q[1], 0), g2 = parts.filter(q => q[0] === b).reduce((s, q) => s + q[1], 0); if (g1 === x.n && g2 === y.n) r.exact++; else r.diff.push(`${who}:${g1}/${x.n}+${g2}/${y.n}${seq === a + ',' + b ? '' : '(' + seq + ')'}`); r.total += Math.abs(g1 - x.n) + Math.abs(g2 - y.n);
}
for (const [k, r] of Object.entries(res)) console.log(k, '兩個都認對', r.both + '／' + r.n, '次數都對', r.exact, '差', r.total, '下', r.diff.slice(0, 9).join(' '));
