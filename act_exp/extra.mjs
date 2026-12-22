// 補的練習題：① 模擬的人做各種步伐、深淺、快慢 ② 真人撐直／站直的那一刻定住（棒式、站著）。node extra.mjs <專案> <輸出> <第幾份> <共幾份>
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad', D = S + '/datasets';
const [, , W, OUT, PART, PARTS] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { Meter2 } = await import('./feat.mjs'), P = await imp('tests/person.mjs');
const { P: J } = await imp('js/skeleton/landmarks.js');
let sd = 12345; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, u = (a, b) => a + (b - a) * rnd(), pick = l => l[Math.floor(rnd() * l.length)];
const jobs = [], phones = Object.values(P.PHONES);
function script(kind) {
    const lying = kind === 'pushup' || kind.startsWith('plank'), yaw = u(0, 360), d = u(1.8, 4), back = lying ? 0.65 : 0, rad = yaw * Math.PI / 180;
    const at = { x: -Math.cos(rad) * back + u(-0.2, 0.2), z: d + Math.sin(rad) * back, yaw }, s = [], sec = u(1.6, 4.5), rest = u(0, 1.2), n = Math.ceil(11 / (sec + rest));
    const lu = { split: u(0.3, 0.95), drop: u(0.18, 0.42), lean: u(0, 18) }, still = rnd() < 0.35, alt = rnd() < 0.6, sq = { deep: u(55, 118), lean: u(0.35, 0.8) }, pu = { bend: u(0.6, 1.15), sag: u(-0.12, 0.08) };
    const pl = kind === 'plank_hands' ? P.pushup({ bend: u(0, 0.12), sag: u(-0.3, 0.08) }) : P.plank({ sag: u(-0.3, 0.08) });
    for (let i = 0; i < n; i++) {
        const f = { squat: q => { const h = P.hump(q), k = 174 + (sq.deep - 174) * h; return P.squat({ knee: k, lean: (180 - k) * sq.lean }); },
            lunge: q => { const h = P.hump(q); return P.lunge({ u: h, step: still ? 1 : h, front: alt && i % 2 ? 'LEFT' : 'RIGHT', ...lu, lean: lu.lean * h }); },
            pushup: q => P.pushup({ bend: P.hump(q) * pu.bend, sag: pu.sag }), stand: q => P.walk(q * 6 * sec, still ? u(0, 0.02) : 0.5), plank: () => pl, plank_hands: () => pl }[kind];
        s.push([sec, q => ({ pose: f(q), ...at })], [Math.max(0.05, rest), () => ({ pose: f(0), ...at })]);
    }
    return s;
}
for (const [kind, count] of [['lunge', 420], ['squat', 260], ['pushup', 200], ['stand', 120], ['plank', 200], ['plank_hands', 260]]) for (let k = 0; k < count; k++) { const s = script(kind), cam = pick(phones), seed = 5000 + jobs.length; jobs.push({ label: kind.startsWith('plank') ? 'plank' : kind, src: 'sim2', who: 'z', make: () => parseRecording(JSON.stringify(P.film(s, cam, { seed, workout: 'free' }))) }); }
// 真人定住：挑那一段最高的那一刻，前後 0.25 秒來回慢慢播 6 秒
const EX = { pushups: 'plank', push_up: 'plank', squats: 'stand', squat: 'stand', lunges: 'stand' };
for (const dir of ['mmfit/rec', 'mmfit/rec2', 'mendeley/rec']) for (const f of readdirSync(join(D, dir)).sort()) {
    const m = /^(w\d\d)_(pushups|squats|lunges)_\d+_([AB])\.json$/.exec(f) || /^subject_(\d+)_(push_up|squat)_good_(?:front|side|diagonal)_([AB])\.json$/.exec(f); if (!m) continue;
    const src = m[1][0] === 'w' ? 'mmfit' : 'mendeley'; jobs.push({ label: EX[m[2]], src, who: src === 'mmfit' ? m[1] : 's' + m[1], hold: join(D, dir, f), side: m[3] });
}
const good = q => q && q.visibility >= 0.5;
const out = [];
for (const [i, j] of jobs.entries()) {
    if (i % PARTS !== Number(PART)) continue;
    let p = j.make ? j.make() : parseRecording(readFileSync(j.hold, 'utf8')); const w = p.meta.videoWidth, h = p.meta.videoHeight;
    if (j.hold) {
        const up = p.frames.map(fr => { const l = fr.raw; if (!l) return null; const s = [l[J.LEFT_SHOULDER], l[J.RIGHT_SHOULDER]], b = j.label === 'plank' ? [l[J.LEFT_WRIST], l[J.RIGHT_WRIST]] : [l[J.LEFT_ANKLE], l[J.RIGHT_ANKLE]]; if (!s.every(good) || !b.some(good)) return null; const g = b.filter(good); return g.reduce((a, q) => a + q.y, 0) / g.length - (s[0].y + s[1].y) / 2; });
        const mid = up.map((v, k) => [v, k]).filter(([v, k]) => v !== null && k > 60 && k < up.length - 60).sort((a, b) => b[0] - a[0]); if (mid.length < 60) continue;
        const c = mid[Math.floor(mid.length * 0.08)][1], half = 8, frames = [];
        for (let k = 0; k < 150; k++) { const q = k / 2 % (4 * half), o = q < half ? q : q < 3 * half ? 2 * half - q : q - 4 * half; const src = p.frames[Math.round(c + o)]; frames.push({ t: k * 33, raw: src ? src.raw : null }); }
        p = { frames };
    }
    const pipe = new PosePipeline(), meter = new Meter2(), rows = [];
    for (const f of p.frames) { const x = meter.features(pipe.process(f.raw, f.t, w, h), f.t); if (x) rows.push(x); }
    const keep = j.hold ? rows.filter((_, k) => k % 2 === 0).slice(0, 3) : rows.filter((_, k) => k % 3 === 0);
    if (keep.length) out.push({ src: j.src, who: j.who, label: j.label, side: j.side, hold: !!j.hold, rows: keep });
}
writeFileSync(OUT, JSON.stringify(out)); console.log(PART, out.length, out.reduce((n, o) => n + o.rows.length, 0));
