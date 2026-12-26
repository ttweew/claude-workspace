// 真人的分腿蹲（REHAB24-6 弓箭步，只看不訓練）：每 3 秒一段，AI 猜什麼、22 個特徵和訓練資料差多少
// node feat.mjs <專案> <動作編號，5 弓箭步> [模型檔.json]
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readFileSync, existsSync, writeFileSync } from 'node:fs';
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad', D = S + '/datasets/rehab24';
const [, , W, EX = '5', MODEL] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { windowsOfFrames, readRowsTable } = await imp('tools/real-activity.mjs'), { guessActivity, ACTIVITY_FEATURES } = await imp('js/analysis/activity.js');
const model = MODEL ? JSON.parse(readFileSync(MODEL, 'utf8')) : undefined, sets = JSON.parse(readFileSync(D + '/sets.json', 'utf8')).filter(s => s.exercise === +EX && existsSync(D + '/rec/' + s.name + '.json'));
const FPS = 30, all = [];
for (const s of sets) {
  const p = parseRecording(readFileSync(D + '/rec/' + s.name + '.json', 'utf8')), from = (s.reps[0].first - s.from) / FPS, to = (s.reps.at(-1).last - s.from) / FPS;
  for (const w of windowsOfFrames(p.frames, p.meta.videoWidth, p.meta.videoHeight)) if (w.t - 3 >= from - 0.25 && w.t <= to + 0.25) all.push({ s: s.name, person: s.person, view: s.view, x: w.x, g: guessActivity(w.x, model) });
}
writeFileSync(S + '/split_exp/win_' + EX + '.json', JSON.stringify(all));
const by = {}; for (const a of all) { const b = by[a.view] ??= { n: 0, sure: {} }; b.n++; const k = a.g.confidence >= 0.6 ? a.g.label : '?'; b.sure[k] = (b.sure[k] || 0) + 1; }
console.log(sets.length, '組', all.length, '段'); for (const [v, b] of Object.entries(by)) console.log(v, b.n, Object.entries(b.sure).map(([k, n]) => k + ' ' + Math.round(n / b.n * 100) + '%').join('  '));
const q = (a, u) => { const s = a.filter(v => v !== null).sort((x, y) => x - y); return s.length ? s[Math.round((s.length - 1) * u)] : null; };
const rows = readRowsTable(readFileSync(join(W, 'tools/data/activity-rows.json'), 'utf8')), pick = f => rows.filter(f).map(r => r.x);
const G = { 真人弓箭步: pick(r => r.l === 'lunge' && r.k === 'set'), 模擬弓箭步: pick(r => r.l === 'lunge' && r.k === 'sim'), 真人休息: pick(r => r.l === 'stand' && r.k === 'rest'), 真人深蹲: pick(r => r.l === 'squat' && r.k === 'set') };
console.log('特徵'.padEnd(14), ['側面', '斜45', '正面', ...Object.keys(G)].map(t => t.padEnd(16)).join(''));
for (const f of ACTIVITY_FEATURES) { const c = ['side', 'half', 'front'].map(v => all.filter(a => a.view === v).map(a => a.x)); console.log(f.padEnd(14), [...c, ...Object.values(G)].map(l => { const a = l.map(x => x[f]); return [0.1, 0.5, 0.9].map(u => q(a, u)).join('/').padEnd(18); }).join('')); }
