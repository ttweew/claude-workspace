// 新規則：每一組的跡象；FatigueWatch（每做一下檢查一次）在第幾下說。node new.mjs <專案> <骨架資料夾> <動作> [A|B]
import { readFile, readdir } from 'node:fs/promises'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [W, REC, KEY, SIDE = 'A'] = process.argv.slice(2), imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js'), F = await imp('js/analysis/fatigue.js');
const WORK = { pushups: 'pushup', squats: 'squat', lunges: 'lunge' }[KEY], re = new RegExp('^(w\\d\\d)_' + KEY + '_(\\d+)_' + SIDE + '\\.json$'), seen = {}, sum = { 1: [0, 0], 2: [0, 0], 3: [0, 0], 4: [0, 0] }, said = [0, 0], none = [];
const files = (await readdir(REC)).map(n => [n, re.exec(n)]).filter(x => x[1]).map(([n, m]) => ({ n, who: m[1], at: +m[2] })).sort((a, b) => a.who.localeCompare(b.who) || a.at - b.at);
for (const f of files) {
    const p = parseRecording(await readFile(join(REC, f.n), 'utf8')), m = p.meta, pipe = new PosePipeline(), tr = new WorkoutTracker(WORK); pipe.nearByFacing = SIDE === 'B';
    for (const fr of p.frames) tr.update(pipe.process(fr.raw, fr.t, m.videoWidth, m.videoHeight), fr.t);
    const set = (seen[f.who] = (seen[f.who] || 0) + 1), r = F.fatigueOf(F.fatigueSeries(WORK, tr.items)), w = new F.FatigueWatch(); let at = 0;
    for (let i = 1; i <= tr.items.length && !at; i++) if (w.check(WORK, tr.items.slice(0, i))) at = i;
    if (!r || !r.enough) { none.push(f.who + '#' + set + '(' + tr.items.length + ')'); continue; }
    sum[set][0]++; if (r.signs.length) sum[set][1]++; said[0]++; if (at) said[1]++;
    if (r.signs.length || at) console.log(' ', f.who, '第' + set + '組', tr.items.length + '下', '正面 ' + tr.items.filter(x => x.front).length, r.signs.map(x => x.text).join('、') || '（沒有）', at ? '運動中第 ' + at + ' 下提醒' : '');
}
console.log(KEY, SIDE, '有分析 ' + said[0] + ' 組；', Object.entries(sum).filter(([, v]) => v[0]).map(([k, v]) => '第' + k + '組 ' + v[1] + '/' + v[0]).join('、'), '；運動中提醒 ' + said[1], none.length ? '沒有分析：' + none.join(' ') : '');
