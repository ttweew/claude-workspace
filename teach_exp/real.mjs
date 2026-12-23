// 新功能在真人資料上會說什麼：沒有人提醒的錄影裡，「後來就改過來了」「上次要改的改好了」出現幾次（都是自然的變化）、「怎麼練」給了什麼
// node real.mjs <專案> <A|B> <mmfit|mendeley>
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
const [, , root, side, what] = process.argv, at = p => import(pathToFileURL(root + '/' + p).href);
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const { parseRecording } = await at('js/data/replay-core.js');
const { PosePipeline } = await at('js/skeleton/pipeline.js');
const { WorkoutTracker } = await at('js/analysis/tracker.js');
const { seesOcclusion, keyOfFile } = await at('js/ai/models.js');
const { summarize, judgedCount } = await at('js/analysis/session.js');
const { repSeries } = await at('js/analysis/rep-series.js');
const { coachFacts, topFix } = await at('js/analysis/coach.js');
const { pickDrill } = await at('js/analysis/drills.js');
const { followUp } = await at('js/analysis/follow-up.js');
const D = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/datasets/' + what;
const files = what === 'mmfit' ? ['rec', 'rec2'].flatMap(d => fs.readdirSync(D + '/' + d).filter(f => new RegExp(`_(pushups|lunges|squats)_\\d+_${side}\\.json$`).test(f)).map(f => d + '/' + f))
    : fs.readdirSync(D + '/rec').filter(f => new RegExp(`(squat|push_up)_(good|bad)_side_${side}\\.json$`).test(f)).map(f => 'rec/' + f);
files.sort((a, b) => Number((a.match(/_(\d+)_[AB]/) || [0, 0])[1]) - Number((b.match(/_(\d+)_[AB]/) || [0, 0])[1]));
const sets = {}, out = { sets: 0, judged: 0, learned: 0, fix: {}, drill: {}, pairs: 0, better: 0, texts: [] };
for (const f of files) {
    const p = parseRecording(fs.readFileSync(D + '/' + f, 'utf8')), m = p.meta;
    const pipe = new PosePipeline(), tr = new WorkoutTracker(m.workout);
    pipe.nearByFacing = !seesOcclusion(keyOfFile(m.model));
    for (const g of p.frames) tr.update(pipe.process(g.raw, g.t, m.videoWidth, m.videoHeight), g.t);
    const s = summarize(m.workout, tr.items, 0, 60000);
    if (!s) continue;
    out.sets++;
    if (judgedCount(s) >= 5) out.judged++;
    const facts = coachFacts(s, repSeries(m.workout, tr.items)), fix = topFix(facts, tr.items), drill = pickDrill(facts, fix);
    if (s.learned) { out.learned++; out.texts.push(f.split('/').pop().replace(/\.json$/, '') + ' ' + s.learned.join('+') + ' ' + tr.items.map(r => (r.front ? 'f' : (r.errors || []).length ? 'x' : r.depth === 'good' || !r.depth ? '.' : 'd')).join('')); }
    const key = m.workout + ' ' + (fix ? fix.kind + ':' + (fix.id || '') + (fix.learned ? '(改過來)' : '') : '-');
    out.fix[key] = (out.fix[key] || 0) + 1;
    if (drill) out.drill[drill.name] = (out.drill[drill.name] || 0) + 1;
    const who = (f.match(/(w\d+)_(pushups|lunges|squats)/) || [])[0];
    if (who) {
        const before = sets[who];
        if (before && judgedCount(before) >= 5 && judgedCount(s) >= 5) { out.pairs++; const t = followUp({ ...s, date: 2 }, [{ ...before, date: 1 }]); if (t) { out.better++; out.texts.push('改好了 ' + f.split('/').pop() + ' ' + t); } }
        sets[who] = s;
    }
}
console.log(side, what, JSON.stringify(out, null, 1));
