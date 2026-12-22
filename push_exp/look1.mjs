// w00～w08：肩膀、手腕看不看得到；肩膀離手腕的高度在一組裡怎麼變（第 5、50、95 百分位的比例）
import { load, pt, PICK, mainView, pctl } from './lib.mjs';
const sets = load(process.argv[2]).filter(s => PICK.has(s.w));
for (const side of ['A', 'B']) {
    console.log('== 模型', side);
    for (const s of sets) {
        const d = s.sides[side]; if (!d) continue;
        let sh = 0, w1 = 0, w2 = 0, n = 0, low = 0; const h = [];
        for (const row of d.pts) { if (!row) continue; n++;
            const a = pt(row, 11), b = pt(row, 12), l = pt(row, 15), r = pt(row, 16);
            const so = a.v >= .65 && b.v >= .65; if (so) sh++;
            const ws = [l, r].filter(q => q.v >= .65); if (ws.length) w1++; if (ws.length === 2) w2++;
            if ([l, r].some(q => q.v >= .3)) low++;
            if (so && ws.length) h.push(ws.reduce((t, q) => t + q.y, 0) / ws.length - (a.y + b.y) / 2);
        }
        h.sort((x, y) => x - y); const f = v => (v * 100 / Math.max(1, n)).toFixed(0).padStart(3);
        console.log(s.w, String(s.start).padStart(6), String(mainView(d.view)).padEnd(8), '標註', s.reps, '網站', d.reps.length, '｜人', (n / d.pts.length * 100).toFixed(0), '肩', f(sh), '腕一隻', f(w1), '兩隻', f(w2), '腕≥.3', f(low), h.length ? '｜高度 p5/p95 ' + (pctl(h, .05) / pctl(h, .95)).toFixed(2) + ' p95 ' + pctl(h, .95).toFixed(3) : '');
    }
}
