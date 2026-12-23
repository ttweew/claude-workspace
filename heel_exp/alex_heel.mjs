// ③ 腳跟離地的誤報（ALEX-GYM-1 深蹲，評分「腳掌整個貼地」）：網站的腳跟（和站直時比往上移多少），和幾種別的量法比
//   toe：腳尖往上移多少；heel-toe：腳跟比腳尖多移多少（整隻腳一起飄不算）；heel-ankle：腳跟比腳踝多移多少
//   每一下取「持續 0.4 秒」的最大值（網站的錯要持續 0.4 秒才顯示）
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
const [dir, R] = process.argv.slice(2);
const T = await import(R + '/tools/alexgym.mjs');
const { readXlsx } = await import(R + '/tools/xlsx.mjs');
const { PosePipeline } = await import(R + '/js/skeleton/pipeline.js');
const { FormChecker } = await import(R + '/js/analysis/form.js');
const { P } = await import(R + '/js/skeleton/landmarks.js');
const ex = T.EXERCISES[0];
const rows = readXlsx(await readFile(join(dir, ex.labels)));
const header = rows[0], data = rows.slice(1).filter(r => r.some(c => c !== ''));
const pose = T.parsePose((await readFile(join(dir, ex.pose))).toString('utf8'));
const heelCol = T.columnOf(header, ex.checks[0].column);
const W = T.SIZE.width, H = T.SIZE.height;
const med = a => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };
const out = [];
for (let k = 0; k < data.length; k++) {
    const label = data[k][heelCol] === '1' ? 'ok' : data[k][heelCol] === '0' ? 'bad' : null;
    const sample = pose.samples[k];
    if (!label || !sample) continue;
    const rec = T.toRecording(sample, { workout: 'squat', seconds: 2 });
    if (!rec) continue;
    const pipe = new PosePipeline(), fc = new FormChecker('squat');
    const standing = [];
    let base = null;
    const series = [];
    for (const f of rec.frames) {
        const p = pipe.process(f.raw, f.t, W, H);
        const r = fc.update(p, f.t);
        if (!p || !r.m) continue;
        const s = r.m.side, knee = p.angles[s + '_KNEE'];
        if (knee == null) continue;
        const L = p.landmarks, y = n => L[P[s + '_' + n]].y * H, x = n => L[P[s + '_' + n]].x * W;
        const shank = Math.hypot(x('KNEE') - x('ANKLE'), y('KNEE') - y('ANKLE'));
        if (knee > 160) {
            standing.push({ t: f.t, heel: y('HEEL'), toe: y('FOOT_INDEX'), ankle: y('ANKLE'), shank });
            while (f.t - standing[0].t > 1000) standing.shift();
            base = null;
            continue;
        }
        if (!base) {
            if (standing.length < 5) continue;
            base = { heel: med(standing.map(q => q.heel)), toe: med(standing.map(q => q.toe)), ankle: med(standing.map(q => q.ankle)), shank: med(standing.map(q => q.shank)) };
        }
        const heel = (base.heel - y('HEEL')) / base.shank, toe = (base.toe - y('FOOT_INDEX')) / base.shank, ankle = (base.ankle - y('ANKLE')) / base.shank;
        series.push({ t: f.t, knee, site: r.m.heel, heel, toe, ankle, hmt: heel - toe, hma: heel - ankle });
    }
    if (!series.length) continue;
    // 持續 0.4 秒的最大值：每一格往前 0.4 秒的最小值，取最大
    const sustained = key => {
        let best = -Infinity;
        for (let i = 0; i < series.length; i++) {
            const w = series.filter(q => q.t <= series[i].t && q.t > series[i].t - 400).map(q => q[key]).filter(v => v != null && Number.isFinite(v));
            if (w.length && series[i].t - series[0].t >= 400) best = Math.max(best, Math.min(...w));
        }
        return best;
    };
    out.push({ k, label, kneeMin: Math.min(...series.map(q => q.knee)), site: sustained('site'), heel: sustained('heel'), toe: sustained('toe'), ankle: sustained('ankle'), hmt: sustained('hmt'), hma: sustained('hma') });
}
const bad = out.filter(o => o.label === 'bad'), ok = out.filter(o => o.label === 'ok');
console.log('reps', out.length, 'bad', bad.length, 'ok', ok.length);
const pct = (a, n) => (n ? (a / n * 100).toFixed(1) : '-');
for (const key of ['site', 'heel', 'hmt', 'hma', 'toe', 'ankle']) {
    const line = [0.10, 0.14, 0.20, 0.25, 0.30].map(th => `${th}: ${pct(bad.filter(o => o[key] > th).length, bad.length)}/${pct(ok.filter(o => o[key] > th).length, ok.length)}`).join('  ');
    console.log(key.padEnd(6), line);
}
// 每一種量法：抓到和現在一樣多（site > 0.14）時，誤報多少
const target = bad.filter(o => o.site > 0.14).length;
for (const key of ['site', 'heel', 'hmt', 'hma']) {
    const vals = bad.map(o => o[key]).sort((a, b) => b - a);
    const th = vals[target - 1] - 1e-9;
    console.log(key, 'threshold for', target, 'hits:', th.toFixed(3), 'false alarms:', ok.filter(o => o[key] > th).length, '/', ok.length);
}
// 深蹲越深誤報越多？
for (const [lo, hi] of [[0, 90], [90, 180]]) {
    const o = ok.filter(r => r.kneeMin >= lo && r.kneeMin < hi);
    console.log(`knee ${lo}-${hi}: ok ${o.length}, site FA ${o.filter(r => r.site > 0.14).length}, hmt>0.14 ${o.filter(r => r.hmt > 0.14).length}, toe median ${o.length ? med(o.map(r => r.toe)).toFixed(3) : '-'}`);
}
// 照深度分：做對（腳掌貼地）、做錯（腳跟離地）的腳跟數字
console.log('\nby depth (site heel, sustained):');
for (const [lo, hi] of [[0, 70], [70, 80], [80, 90], [90, 100], [100, 120], [120, 180]]) {
    const b = bad.filter(r => r.kneeMin >= lo && r.kneeMin < hi), o = ok.filter(r => r.kneeMin >= lo && r.kneeMin < hi);
    const q = arr => arr.length ? [0.25, 0.5, 0.75].map(p => [...arr].sort((x, y) => x - y)[Math.floor(p * (arr.length - 1))].toFixed(2)).join('/') : '-';
    console.log(`knee ${lo}-${hi}: bad ${b.length} [${q(b.map(r => r.site))}]  ok ${o.length} [${q(o.map(r => r.site))}]  FA@0.14 ${o.filter(r => r.site > 0.14).length}  hit@0.14 ${b.filter(r => r.site > 0.14).length}`);
}
// 照深度提高門檻：膝蓋 < 90° 時門檻 = 0.14 + a × (90 - 膝蓋)/10
for (const a of [0, 0.02, 0.04, 0.06, 0.08]) {
    const th = r => 0.14 + a * Math.max(0, 90 - r.kneeMin) / 10;
    console.log(`a=${a}: hit ${bad.filter(r => r.site > th(r)).length}/${bad.length}, FA ${ok.filter(r => r.site > th(r)).length}/${ok.length}`);
}
console.log('\nbad reps sustained site heel, sorted:', bad.map(r => r.site).filter(Number.isFinite).sort((a, b) => b - a).map(v => v.toFixed(2)).join(' '));
console.log('ok reps sustained site heel > 0.4:', ok.map(r => r.site).filter(v => v > 0.4).sort((a, b) => b - a).map(v => v.toFixed(2)).join(' '));
