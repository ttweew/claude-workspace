// 膝蓋最低幾度 ↔ 大腿差水平幾度（用平滑過的點）：三份有標的 ＋ Mendeley 側面（MediaPipe）
import { labelled, analyzeRecording, parseRecording, thigh, men, q, S } from './lib.mjs';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const all = await labelled(), dir = S + '/datasets/mendeley/rec/';
for (const name of readdirSync(dir).sort()) {
    if (!/squat_(good|bad)_side_[AB]\.json$/.test(name)) continue;
    const info = men.parseName(name); if (!info || men.misfiled(info)) continue;
    const rec = parseRecording(readFileSync(dir + name, 'utf8')), w = rec.meta.videoWidth, h = rec.meta.videoHeight;
    const r = await analyzeRecording(rec, w, h, { workout: 'squat' });
    for (const it of r.reps) { if (it.front) continue; const t = thigh(r, it, w, h); if (t) all.push({ set: 'Mendeley ' + info.side, who: info.subject, q: info.quality, min: it.min, thigh: t.v, oblique: it.oblique, sec: it.end - it.start }); }
}
writeFileSync(S + '/std_exp/reps.json', JSON.stringify(all));
for (const set of ['EC3D', 'Zenodo', 'ALEX', 'Mendeley A', 'Mendeley B', null]) {
    const g = all.filter(x => !set || x.set === set);
    console.log((set || '全部').padEnd(11), g.length, [[40, 50], [50, 60], [60, 70], [70, 80], [80, 90], [90, 100], [100, 110], [110, 120], [120, 135]].map(([a, b]) => { const l = g.filter(x => x.min >= a && x.min < b).map(x => x.thigh); return a + '～:' + (l.length ? Math.round(q(l, .5)) + '(' + l.length + ')' : '-'); }).join(' '));
}
for (const ql of ['good', 'bad']) for (const m of ['A', 'B']) { const l = all.filter(x => x.set === 'Mendeley ' + m && x.q === ql); console.log('Mendeley', ql, m, l.length, '到位', l.filter(x => x.thigh >= -5).length, [-20, -25, -30, -35].map(L => '再低一點到 ' + L + '°:' + l.filter(x => x.thigh < -5 && x.thigh >= L).length + ' 太淺 ' + l.filter(x => x.thigh < L).length).join('｜'), '以前(≤90/≤110/>110)', l.filter(x => x.min <= 90).length, l.filter(x => x.min > 90 && x.min <= 110).length, l.filter(x => x.min > 110).length); }
