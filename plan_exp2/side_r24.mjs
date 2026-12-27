// 固定機位、側面拍的深蹲（REHAB24-6，只拿來考試）：網站量的大腿，同一組裡每一下差幾度、同一個人前一組和後一組差幾度
import { readFileSync, existsSync } from 'node:fs'; import { join } from 'node:path';
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/', W = S + 'wt_power/', D = S + 'datasets/rehab24/';
const { parseRecording, analyzeRecording } = await import(W + 'js/data/replay-core.js');
const mean = l => l.reduce((a, b) => a + b, 0) / l.length, sd = l => Math.sqrt(l.reduce((a, b) => a + (b - mean(l)) ** 2, 0) / (l.length - 1)), mid = l => [...l].sort((a, b) => a - b)[l.length >> 1];
const sets = [];
for (const s of JSON.parse(readFileSync(D + 'sets.json')).filter(s => s.exercise === 6 && s.view === 'side')) {
    const file = join(D, 'rec', s.name + '.json'); if (!existsSync(file)) continue;
    const rec = parseRecording(readFileSync(file, 'utf8')), r = await analyzeRecording(rec, rec.meta.videoWidth, rec.meta.videoHeight, { workout: 'squat' });
    const ok = r.reps.filter(x => !x.front && Number.isFinite(x.level)).map(x => { const m = s.from + (x.start + x.end) / 2 * 30, t = s.reps.find(q => q.first <= m && q.last >= m); return { level: x.level, right: t ? t.correct : null }; });
    sets.push({ person: s.person, name: s.name, right: ok.filter(x => x.right).map(x => x.level), wrong: ok.filter(x => x.right === false).map(x => x.level) });
}
const by = {};
for (const s of sets) for (const k of ['right', 'wrong']) if (s[k].length >= 3) (by[s.person + k] ||= []).push(s[k]);
const all = Object.values(by).flat();
console.log(sets.length + ' 組側面的深蹲；同一種做法至少 3 下的 ' + all.length + ' 段：一段裡每一下差 中間值', mid(all.map(sd)).toFixed(1), '平均', mean(all.map(sd)).toFixed(1), '最大', Math.max(...all.map(sd)).toFixed(1));
for (const [k, v] of Object.entries(by)) console.log('第', k, v.map(l => l.length + ' 下 平均 ' + mean(l).toFixed(1) + '（差 ' + sd(l).toFixed(1) + '）').join(' ｜ '));
const pairs = Object.values(by).filter(v => v.length > 1).map(v => mean(v.at(-1)) - mean(v[0]));
if (pairs.length > 1) console.log('同一個人、同一種做法的第一段和最後一段：', pairs.length, '對，差', sd(pairs).toFixed(1), '最大', Math.max(...pairs.map(Math.abs)).toFixed(1));
