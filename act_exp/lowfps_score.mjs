// 慢的手機：AI 評分、錯誤判斷會不會變。node lowfps_score.mjs <專案> <fps> <pushups|squats|lunges> [A|B] [每幾組取一組]
import { readFileSync, readdirSync } from 'node:fs'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad', D = S + '/datasets/mmfit';
const [, , W, F, EX, SIDE = 'A', STEP = '1'] = process.argv, fps = +F, imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording, analyzeRecording } = await imp('js/data/replay-core.js'), { TARGETS } = await imp('tools/mmfit.mjs'), J = await imp('js/analysis/ai-judge.js'), Q = await imp('js/analysis/score.js').catch(() => ({}));
const repScore = Q.repScore || J.repScore;
let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, med = v => [...v].sort((a, b) => a - b)[v.length >> 1];
const dir = D + (EX === 'pushups' ? '/rec' : '/rec2'), scores = [], sim = [], sec = []; let n = 0, front = 0, errs = 0, ai = 0, judged = 0; const kinds = {}, aik = {};
const files = readdirSync(dir).filter(f => new RegExp('^w\\d\\d_' + EX + '_\\d+_' + SIDE + '\\.json$').test(f)).sort().filter((f, i) => i % +STEP === 0);
for (const f of files) {
    const j = JSON.parse(readFileSync(join(dir, f), 'utf8'));
    if (fps < 30) { let next = -1; j.frames = j.frames.filter(fr => { if (fr.t < next) return false; next = fr.t + 1000 / fps * (0.7 + 0.6 * rnd()) - 5; return true; }); }
    const w = TARGETS[EX].workout, r = await analyzeRecording(parseRecording(JSON.stringify(j)), j.meta.videoWidth || 640, j.meta.videoHeight || 480, { workout: w }), js = J.judgeReps(w, r.reps);
    r.reps.forEach((x, k) => { n++; if (x.front) { front++; return; } if ((x.errors || []).length) { errs++; for (const e of x.errors) kinds[e] = (kinds[e] || 0) + 1; } const q = js && js[k]; if (Number.isFinite(x.similarity)) sim.push(x.similarity); if (q && q.ai) { judged++; if (q.ai.label === 'good') ai++; else aik[q.ai.label] = (aik[q.ai.label] || 0) + 1; const s = repScore(w, x, q.ai); if (Number.isFinite(s)) scores.push(s); } });
}
console.log(EX, SIDE, 'fps', fps, '下', n, '只數次數', front, '規則報錯', errs + '/' + (n - front), JSON.stringify(kinds), 'AI 說做對', ai + '/' + judged, JSON.stringify(aik), 'AI 評分中位', med(scores), '相似', med(sim));
