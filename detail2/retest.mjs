// 同一個人、同一次運動，連續兩組差多少（MM-Fit 每個動作做 3 組）：量測的誤差＋人自然的變化。比這個小的差別，不能說進步
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
const root = process.argv[2], at = p => import(pathToFileURL(root + '/' + p).href);
const { parseRecording } = await at('js/data/replay-core.js');
const { PosePipeline } = await at('js/skeleton/pipeline.js');
const { WorkoutTracker } = await at('js/analysis/tracker.js');
const { seesOcclusion, keyOfFile } = await at('js/ai/models.js');
const { summarize, judgedCount } = await at('js/analysis/session.js');
const { judgeReps, scoreAverage } = await at('js/analysis/ai-judge.js');
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/datasets/mmfit';
const sets = {};
for (const dir of ['rec', 'rec2']) for (const f of fs.readdirSync(S + '/' + dir).filter(f => /_(pushups|lunges)_\d+_[AB]\.json$/.test(f)).sort((a, b) => Number(a.match(/_(\d+)_/)[1]) - Number(b.match(/_(\d+)_/)[1]))) {
    const [, who, what, , side] = f.match(/^(w\d+)_(pushups|lunges)_(\d+)_([AB])/), p = parseRecording(fs.readFileSync(S + '/' + dir + '/' + f, 'utf8')), m = p.meta;
    const pipe = new PosePipeline(), tr = new WorkoutTracker(m.workout);
    pipe.nearByFacing = !seesOcclusion(keyOfFile(m.model));
    for (const g of p.frames) tr.update(pipe.process(g.raw, g.t, m.videoWidth, m.videoHeight), g.t);
    const s = summarize(m.workout, tr.items, 0, 60000); if (!s || judgedCount(s) < 6) continue;
    const n = judgedCount(s), judged = judgeReps(m.workout, tr.items);
    (sets[who + what + side] ||= []).push({ w: m.workout, n, 到位: s.good / n * 100, 沒錯: s.clean / n * 100, 相似: s.similarity, 分數: scoreAverage(m.workout, tr.items, judged), 角度: s.average, 秒: s.tempo });
}
const d = {};
for (const list of Object.values(sets)) for (let i = 1; i < list.length; i++) for (const k of ['到位', '沒錯', '相似', '分數', '角度', '秒']) { const a = list[i - 1], b = list[i]; if (a[k] === null || b[k] === null) continue; (d[a.w + ' ' + k] ||= []).push(b[k] - a[k]); }
const q = (v, p) => v[Math.min(v.length - 1, Math.floor(p / 100 * v.length))];
for (const k of Object.keys(d).sort()) { const v = d[k].map(Math.abs).sort((a, b) => a - b); const mean = d[k].reduce((a, b) => a + b, 0) / v.length, sd = Math.sqrt(d[k].reduce((a, b) => a + (b - mean) ** 2, 0) / v.length); console.log(k.padEnd(12), '對數', v.length, '差的中間值', q(v, 50).toFixed(1), '九成', q(v, 90).toFixed(1), '九成五', q(v, 95).toFixed(1), '最多', v.at(-1).toFixed(1), '｜1.96 標準差', (1.96 * sd).toFixed(1), '平均', mean.toFixed(1)); }
