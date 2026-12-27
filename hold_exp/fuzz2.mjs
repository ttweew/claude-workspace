// 亂走的棒式 3,000 次：規則記的錯和 AI 看的數字是不是同一段；做對的（準備、起身翹高）有沒有被說錯；故意做錯的有沒有漏。node fuzz.mjs <專案>
const [W, N = 3000] = process.argv.slice(2), m = p => import(W + '/' + p);
const { demoLandmarks } = await m('tests/helpers.mjs'), { P } = await m('js/skeleton/landmarks.js'), { PosePipeline } = await m('js/skeleton/pipeline.js'), { WorkoutTracker } = await m('js/analysis/tracker.js'), { SAG, PIKE, bendDegrees } = await m('js/analysis/form.js');
let s = 7; const R = (a, b) => { s = (s * 16807) % 2147483647; return a + (b - a) * (s / 2147483647); };
const w = 1280, h = 720, flat = demoLandmarks('plank', 0), HIP = [P.LEFT_HIP, P.RIGHT_HIP], shift = dy => flat.map((p, i) => (HIP.includes(i) ? { ...p, y: p.y + dy } : p));
const up = flat.map(p => ({ ...p, x: 0.5 + (p.y - 0.5) * 0.75, y: 0.5 - (p.x - 0.5) * 1.333 }));
const mix = (a, b, k) => a.map((p, i) => ({ ...p, x: p.x + (b[i].x - p.x) * k, y: p.y + (b[i].y - p.y) * k }));
function run(steps, fps) {
    const pipe = new PosePipeline(), tr = new WorkoutTracker('plank'), dt = 1000 / fps; let t = 0, last = null;
    const feed = lm => { const n = lm.map(p => ({ ...p, x: p.x + R(-.002, .002), y: p.y + R(-.002, .002) })); tr.update(pipe.process(n, t += dt, w, h), t); };
    for (const [lm, sec, ramp] of steps) { if (last) for (let k = dt / 1000 / ramp; k < 1; k += dt / 1000 / ramp) feed(mix(last, lm, k)); for (let i = 0; i < sec * fps; i++) feed(lm); last = lm; }
    tr.interrupt(); return tr.items;
}
const { FormChecker } = await m('js/analysis/form.js');
const bend = lm => { const pipe = new PosePipeline(), f = new FormChecker('plank'); let o; for (let t = 0; t < 3000; t += 33) o = f.update(pipe.process(lm, t, w, h), t); return o.m && o.m.sag !== null ? bendDegrees(o.m.sag) : null; };
const over = { pike: [0, 0], sag: [0, 0] }, under = { pike: [0, 0], sag: [0, 0] };
const miss = { good: 0, pike: 0, sag: 0 }, n = { good: 0, pike: 0, sag: 0 }, extra = { pike: 0, sag: 0 }; let odd = 0, all = 0; const ex = [];
for (let i = 0; i < N; i++) {
    const kind = ['good', 'pike', 'sag'][i % 3], fps = [8, 15, 30][Math.floor(R(0, 3))], r = () => R(.2, .9);
    const hold = kind === 'good' ? [flat, R(6, 30), r()] : [shift(kind === 'pike' ? -R(.05, .16) : R(.05, .16)), R(6, 12), r()];
    const steps = [[up, 1, 1], [shift(-R(0, .14)), R(0, 2), r()], ...(R(0, 1) < .5 ? [[flat, R(0, .5), r()]] : []), hold, ...(R(0, 1) < .3 ? [[flat, R(0, .5), r()]] : []), ...(R(0, 1) < .5 ? [[shift(-R(.05, .14)), R(0, 2), r()], [up, 4, .8]] : [])];
    const items = run(steps, fps); n[kind]++;
    const e = new Set(items.flatMap(x => x.errors));
    if (kind === 'good') { if (e.size) { miss.good++; if (ex.length < 4) ex.push(['做對被說錯', fps, [...e].join('+'), steps.map(q => q[1].toFixed(1)).join('/')].join(' ')); } }
    else { const b = bend(hold[0]), v = kind === 'sag' ? b - bendDegrees(SAG) : -b - bendDegrees(PIKE); if (v > 1) { over[kind][1]++; if (!e.has(kind)) over[kind][0]++; } else if (v < -1) { under[kind][1]++; if (e.has(kind)) under[kind][0]++; } if (!e.has(kind)) { miss[kind]++; if (ex.length < 8) ex.push([kind + ' 沒抓到', fps, items.map(x => x.seconds.toFixed(1) + '秒 ' + JSON.stringify(x.features)).join(), steps.map(q => q[1].toFixed(1)).join('/')].join(' ')); } if (e.has(kind === 'pike' ? 'sag' : 'pike')) extra[kind]++; }
    for (const x of items) { all++; if (x.errors.includes('pike') !== x.features.pike > bendDegrees(PIKE) || x.errors.includes('sag') !== x.features.sag > bendDegrees(SAG)) odd++; }
}
console.log('做對被說錯', miss.good + '／' + n.good, '｜屁股太高沒抓到', miss.pike + '／' + n.pike, '｜塌腰沒抓到', miss.sag + '／' + n.sag, '｜說成另一種（多說的）', JSON.stringify(extra), '｜規則和 AI 看的對不起來', odd + '／' + all);
console.log('  超過標準 1° 以上的沒抓到：屁股太高', over.pike.join('／'), '塌腰', over.sag.join('／'), '｜沒超過標準（差 1° 以上）卻說做錯：', under.pike.join('／'), under.sag.join('／'));
