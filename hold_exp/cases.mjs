// 棒式的各種開頭、結尾：看記到什麼錯、AI 看到的數字。node cases.mjs <專案>
const [W] = process.argv.slice(2), m = p => import(W + '/' + p);
const { demoLandmarks } = await m('tests/helpers.mjs'), { P } = await m('js/skeleton/landmarks.js'), { PosePipeline } = await m('js/skeleton/pipeline.js'), { WorkoutTracker } = await m('js/analysis/tracker.js');
const w = 1280, h = 720;
const flat = demoLandmarks('plank', 0), shift = dy => flat.map((p, i) => (i === P.LEFT_HIP || i === P.RIGHT_HIP ? { ...p, y: p.y + dy } : p));
const L = { flat, pike: shift(-0.12), sag: shift(0.12), pike8: shift(-0.08), sag6: shift(0.06), up: flat.map(p => ({ ...p, x: 0.5 + (p.y - 0.5) * 0.75, y: 0.5 - (p.x - 0.5) * 1.333 })) };
const mix = (a, b, k) => a.map((p, i) => ({ ...p, x: p.x + (b[i].x - p.x) * k, y: p.y + (b[i].y - p.y) * k }));
function run(steps, stop, ramp = 0) {
    const pipe = new PosePipeline(), tr = new WorkoutTracker('plank'); let t = 0, last = null;
    for (const [n, sec] of steps) {
        const lm = L[n];
        if (last && ramp) for (let i = 1; i < ramp * 30; i++) tr.update(pipe.process(mix(last, lm, i / (ramp * 30)), t += 33, w, h), t);
        for (let i = 0; i < sec * 30; i++) tr.update(pipe.process(lm, t += 33, w, h), t);
        last = lm;
    }
    if (stop) tr.interrupt();
    return tr.items.map(x => [x.errors.join('+') || '沒有錯', x.seconds.toFixed(1) + ' 秒', x.features.sag, x.features.pike].join(' ')).join(' ｜ ') || '沒有紀錄';
}
const cases = [
    ['撐起來 → 直 0.2 → 翹 10，按停止', [['up', 1], ['flat', .2], ['pike', 10]], true],
    ['撐起來 → 直 0.4 → 翹 10，按停止', [['up', 1], ['flat', .4], ['pike', 10]], true],
    ['撐起來 → 直 0.4 → 翹 10，起身', [['up', 1], ['flat', .4], ['pike', 10], ['up', 4]]],
    ['翹 0.5 → 直 0.2 → 塌 10，按停止', [['up', 1], ['pike', .5], ['flat', .2], ['sag', 10]], true],
    ['翹 0.5 → 直 0.2 → 塌 10，起身', [['up', 1], ['pike', .5], ['flat', .2], ['sag', 10], ['up', 4]]],
    ['直 3 → 翹 8，按停止', [['flat', 3], ['pike', 8]], true],
    ['翹 10 → 直 0.2 → 起身', [['pike', 10], ['flat', .2], ['up', 4]]],
    ['翹 10 → 直 0.4 → 起身', [['pike', 10], ['flat', .4], ['up', 4]]],
    ['翹 1 → 直 → 塌 10 → 直 → 翹 1.5 → 起身', [['pike', 1], ['flat', .2], ['sag', 10], ['flat', .2], ['pike', 1.5], ['up', 4]]],
    ['做對：翹 2.4 → 直 3.2 → 翹 2.4 → 起身', [['pike', 2.4], ['flat', 3.2], ['pike', 2.4], ['up', 4]]],
    ['做對：翹 6 → 直 10 → 翹 2 → 起身', [['pike', 6], ['flat', 10], ['pike', 2], ['up', 4]]],
    ['做對：直 10 → 翹 5 → 起身', [['flat', 10], ['pike', 5], ['up', 4]]],
];
for (const [n, s, stop] of cases) console.log(n.padEnd(30, '　'), run(s, stop), '｜慢慢動 0.5 秒：', run(s, stop, .5));
