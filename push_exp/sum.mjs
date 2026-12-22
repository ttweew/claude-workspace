// 統計 site.mjs 的輸出：node sum.mjs <輸出資料夾> [d 列出數錯的]
import { readFileSync, readdirSync } from 'node:fs';
const [DIR, D] = process.argv.slice(2), S = process.env.S, all = k => readdirSync(DIR).filter(f => f.startsWith(k + '_')).flatMap(f => JSON.parse(readFileSync(DIR + '/' + f, 'utf8')));
const PICK = new Set(['w00', 'w01', 'w02', 'w03', 'w04', 'w05', 'w06', 'w07', 'w08']);
const gt = new Map(JSON.parse(readFileSync(S + '/push_exp/cache.json', 'utf8')).map(s => [`${s.w}_pushups_${s.start}`, s.reps]));
const clips = new Map(JSON.parse(readFileSync(S + '/rest_run/clips.json', 'utf8')).map(c => [c.name, c]));
const sets = all('sets'), rest = all('rest'), men = all('men');
for (const side of ['A', 'B']) {
    const g = { pick: [0, 0], held: [0, 0] }, by = {}; let over = 0, sum = 0, tot = 0, front = 0, sideFront = 0; const bad = [], dur = [], depth = {};
    for (const s of sets.filter(x => x.side === side)) { const n = gt.get(s.name), c = s.reps.length, k = PICK.has(s.name.slice(0, 3)) ? 'pick' : 'held'; g[k][1]++; sum += c; tot += n; by[s.view] ??= [0, 0, 0, 0]; by[s.view][1]++; by[s.view][2] += c; by[s.view][3] += n;
        const f = s.reps.filter(r => r.f).length; front += f; if (s.view !== 'front') sideFront += f; for (const r of s.reps) { dur.push(r.e - r.s); if (!r.f) depth[r.d] = (depth[r.d] || 0) + 1; }
        if (c === n) { g[k][0]++; by[s.view][0]++; } else { if (c > n) over++; bad.push(`${s.name} ${s.view} 標${n} 數${c}(只數${f})`); } }
    dur.sort((a, b) => a - b);
    let extra = 0; const hits = [];
    for (const s of rest.filter(x => x.side === side)) { const c = clips.get(s.name), a = c.rest[0] - c.a + (c.kind === 'lead' || c.kind === 'before' ? 0 : 1), b = c.rest[1] - c.a + (['lead', 'rest', 'before'].includes(c.kind) ? .5 : 0); const r = s.reps.filter(x => x.e - s.t0 > a && x.e - s.t0 <= b); extra += r.length; if (r.length) hits.push(s.name + ' ' + r.map(x => `${(x.s - s.t0).toFixed(1)}~${(x.e - s.t0).toFixed(1)}${x.f ? '只數' : ' ' + x.min + '°'}`).join('；')); }
    console.log(side, `選${g.pick.join('/')} 考${g.held.join('/')} 多數${over}組 共${sum}/${tot}（只數次數 ${front}，其中不是正面拍的組 ${sideFront}） 休息多數${extra}`, '方向[對,組,數到,標]', JSON.stringify(by), '深度', JSON.stringify(depth), '一下秒數 p5/中/p95', [.05, .5, .95].map(p => dur[Math.floor(dur.length * p)].toFixed(2)).join('/'));
    if (D) console.log('   數錯', bad.join('｜'), '\n   休息', hits.join('｜'));
}
const by = new Map(); for (const d of men) { const m = /^(subject_\d+)_push_up_(good|bad)_(\w+)$/.exec(d.name), k = `${m[1]} ${m[2]} ${d.side}`; if (!by.has(k)) by.set(k, {}); by.get(k)[m[3]] = d; }
for (const side of ['A', 'B']) { const line = []; for (const k of ['front', 'diagonal']) { let same = 0, near = 0, n = 0; for (const [key, v] of by) if (key.endsWith(side) && v.side && v[k] && Math.abs(v.side.sec - v[k].sec) <= 3) { n++; const e = Math.abs(v.side.reps.length - v[k].reps.length); if (!e) same++; if (e <= 1) near++; } line.push(`${k} 一樣${same} 差1內${near} /${n}`); }
    const tot = k => men.filter(d => d.side === side && d.name.endsWith(k)).reduce((s, d) => s + d.reps.length, 0); console.log('Mendeley', side, line.join('，'), '三支手機共數到 正面', tot('front'), '斜', tot('diagonal'), '側', tot('side')); }
