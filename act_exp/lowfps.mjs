// 手機慢的時候還數得準嗎：把真人的錄製檔抽成每秒 fps 格（間隔有快有慢，像真的手機），用網站同一套算法重數
// 用法：node lowfps.mjs <專案> <fps> <pushups|squats|lunges> [A|B] [每幾組取一組]
import { readFileSync, readdirSync } from 'node:fs'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad', D = S + '/datasets/mmfit';
const [, , W, F, EX, SIDE = 'A', STEP = '1'] = process.argv, fps = +F, imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording, analyzeRecording } = await imp('js/data/replay-core.js'), { parseLabels, TARGETS } = await imp('tools/mmfit.mjs');
let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const dir = D + (EX === 'pushups' ? '/rec' : '/rec2'), labels = {};
let ok = 0, n = 0, diff = 0, over = 0, reps = 0, sum = 0; const bad = [];
const files = readdirSync(dir).filter(f => new RegExp('^w\\d\\d_' + EX + '_\\d+_' + SIDE + '\\.json$').test(f)).sort().filter((f, i) => i % +STEP === 0);
for (const f of files) {
    const [w, , start] = f.split('_'); labels[w] ||= parseLabels(readFileSync(D + '/labels/' + w + '_labels.csv', 'utf8')).rows;
    const want = labels[w].find(r => r.exercise === EX && r.start === +start); if (!want) continue;
    const j = JSON.parse(readFileSync(join(dir, f), 'utf8')), key = Object.keys(j).find(k => Array.isArray(j[k]) && j[k].length > 20 && typeof j[k][0] === 'object');
    if (fps < 30) {
        const tOf = fr => fr.t ?? fr.time ?? fr[0]; let next = -1; const keep = [];
        for (const fr of j[key]) { const t = tOf(fr); if (t >= next) { keep.push(fr); next = t + 1000 / fps * (0.7 + 0.6 * rnd()) - 5; } }
        j[key] = keep; if (j.meta && j.meta.frames) j.meta.frames = keep.length;
    }
    const rec = parseRecording(JSON.stringify(j)), r = await analyzeRecording(rec, j.meta.videoWidth || 640, j.meta.videoHeight || 480, { workout: TARGETS[EX].workout }), got = r.reps.length;
    if (process.env.SHOW && f.includes(process.env.SHOW)) console.log(f, fps, JSON.stringify(r.reps.map(x => [+(x.start / 1000 || x.t0 / 1000 || 0).toFixed(1), +(x.end / 1000 || 0).toFixed(1), x.front ? 'F' : 'S'])), Object.keys(r.reps[0] || {}).join(','));
    n++; reps += want.reps; sum += got; if (got === want.reps) ok++; else bad.push(f.slice(0, 3) + ':' + got + '/' + want.reps); diff += Math.abs(got - want.reps); if (got > want.reps) over++;
}
console.log(EX, SIDE, 'fps', fps, '整組對', ok + '/' + n, '數到', sum + '/' + reps, '差', diff, '多數的組', over, bad.slice(0, 12).join(' '));
