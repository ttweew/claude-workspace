import { readFileSync } from 'node:fs';
import { load, PICK, mainView } from './lib.mjs';
import { run } from './online.mjs';
const S = process.argv[2], E = S + '/push_exp/';
const sets = load(E + 'cache.json'), rest = [...load(E + 'rest_0.json'), ...load(E + 'rest_1.json')], men = [...load(E + 'men_0.json'), ...load(E + 'men_1.json')];
const clips = new Map(JSON.parse(readFileSync(S + '/rest_run/clips.json', 'utf8')).map(c => [c.name, c]));
export function evaluate(o, name, detail = false) {
    const line = [];
    for (const side of ['A', 'B']) {
        const g = { pick: [0, 0], held: [0, 0] }; let over = 0, sum = 0, gt = 0; const bad = [];
        for (const s of sets) { const d = s.sides[side]; if (!d) continue; const c = run(d, o).length, k = PICK.has(s.w) ? 'pick' : 'held'; g[k][1]++; sum += c; gt += s.reps; if (c === s.reps) g[k][0]++; else { bad.push(`${s.w}/${s.start} ${mainView(d.view)} 標${s.reps} 數${c}`); if (c > s.reps) over++; } }
        let extra = 0, site = 0, clipsHit = 0; const hits = [];
        for (const d of rest.filter(x => x.side === side)) { const c = clips.get(d.name), t0 = d.t[0] / 1000; const a = c.rest[0] - c.a + (c.kind === 'lead' || c.kind === 'before' ? 0 : 1), b = c.rest[1] - c.a + (['lead', 'rest', 'before'].includes(c.kind) ? .5 : 0);
            const r = run(d, o).filter(x => x.end / 1000 - t0 > a && x.end / 1000 - t0 <= b); extra += r.length; if (r.length) { clipsHit++; hits.push(`${d.name} ` + r.map(x => `${(x.start / 1000 - t0).toFixed(1)}~${(x.end / 1000 - t0).toFixed(1)} 手${x.hands.toFixed(2)} 掉${x.drop.toFixed(2)}`).join('；')); } site += d.reps.filter(x => x[1] - t0 > a && x[1] - t0 <= b).length; }
        line.push(`${side} 選${g.pick.join('/')} 考${g.held.join('/')} 多${over} 共${sum}/${gt} 休息多數${extra}(網站${site})`);
        if (detail) console.log(side, '數錯：', bad.join('｜'), '\n  休息：\n   ' + hits.join('\n   '));
    }
    // Mendeley：同一次動作，正面、斜側面和側面數的差幾下（A、B 各自）
    const by = new Map(); for (const d of men) { const m = /^(subject_\d+)_push_up_(good|bad)_(\w+)$/.exec(d.name); const k = `${m[1]} ${m[2]} ${d.side}`; if (!by.has(k)) by.set(k, {}); by.get(k)[m[3]] = { n: run(d, o).length, site: d.reps.length, sec: (d.t.at(-1) - d.t[0]) / 1000 }; }
    const cmp = { front: [0, 0, 0], diagonal: [0, 0, 0] }, cs = { front: [0, 0, 0], diagonal: [0, 0, 0] };
    for (const v of by.values()) for (const k of ['front', 'diagonal']) if (v.side && v[k] && Math.abs(v.side.sec - v[k].sec) <= 3) { cmp[k][2]++; cs[k][2]++; const d = Math.abs(v.side.n - v[k].n), e = Math.abs(v.side.site - v[k].site); if (d === 0) cmp[k][0]++; if (d <= 1) cmp[k][1]++; if (e === 0) cs[k][0]++; if (e <= 1) cs[k][1]++; }
    console.log(name.padEnd(22), line.join(' ｜ '), '｜ Mendeley 和側面 一樣/差1內/全部 正面', cmp.front.join('/'), '斜', cmp.diagonal.join('/'), detail ? '（網站 正面 ' + cs.front.join('/') + ' 斜 ' + cs.diagonal.join('/') + '）' : '');
    return by;
}
if (process.argv[1].endsWith('eval.mjs')) { evaluate({}, '基本', true); for (const hands of [1, .7, .5, .35, .25]) evaluate({ hands }, '手動不超過肩的 ' + hands); }
