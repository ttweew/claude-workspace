// 故意做錯的各種做法（不同的人會有不同的演法）：數到幾下、記到哪一種錯。node acts.mjs <專案>
const [W] = process.argv.slice(2), m = p => import(W + '/' + p);
const P = await m('tests/person.mjs'), { PosePipeline } = await m('js/skeleton/pipeline.js'), { WorkoutTracker } = await m('js/analysis/tracker.js'), { judgeRep } = await m('js/analysis/ai-judge.js'), { parseRecording } = await m('js/data/replay-core.js');
const H = P.hump, clamp = v => Math.max(0, Math.min(1, v)), D = 3;
const early = u => clamp(Math.min(u / 0.2, (1 - u) / 0.2)), bottom = u => clamp((H(u) - 0.7) / 0.3), rising = u => (u > 0.5 ? H(u) : 0);
// 每一種：[動作, 哪一種錯, 演法, 站好（或撐好）時的姿勢, 一下的姿勢, 朝向]
const knee = u => 172 - 114 * H(u), sq = o => P.squat({ knee: 172, ...o }), lunge = o => P.lunge(o);
const ACTS = [
    ['squat', 'heel', '越蹲腳跟越高', () => sq({}), u => sq({ knee: knee(u), heel: .07 * H(u) })],
    ['squat', 'heel', '從頭到尾踮著腳', () => sq({ heel: .07 }), u => sq({ knee: knee(u), heel: .07 })],
    ['squat', 'heel', '先踮起來再蹲，站直才放下', () => sq({}), u => sq({ knee: knee(u), heel: .07 * early(u) })],
    ['squat', 'heel', '蹲到底才踮', () => sq({}), u => sq({ knee: knee(u), heel: .07 * bottom(u) })],
    ['squat', 'lean', '越蹲越彎', () => sq({}), u => sq({ knee: knee(u), lean: 5 + 62 * H(u) })],
    ['squat', 'lean', '站著就彎著', () => sq({ lean: 35 }), u => sq({ knee: knee(u), lean: 35 + 30 * H(u) })],
    ['squat', 'lean', '先彎腰再蹲', () => sq({ lean: 5 }), u => sq({ knee: knee(u), lean: 5 + 60 * early(u) })],
    ['squat', 'cave', '越蹲越夾', () => sq({}), u => sq({ knee: knee(u), cave: .08 * H(u) }), 90],
    ['squat', 'cave', '從頭到尾夾著', () => sq({ cave: .08 }), u => sq({ knee: knee(u), cave: .08 }), 90],
    ['squat', 'cave', '起來的時候才夾', () => sq({}), u => sq({ knee: knee(u), cave: .08 * rising(u) }), 90],
    ['lunge', 'lean', '越蹲越彎', () => sq({}), (u, i) => lunge({ u: H(u), step: H(u), front: i % 2 ? 'LEFT' : 'RIGHT', lean: 5 + 40 * H(u) })],
    ['lunge', 'lean', '站著就彎著', () => sq({ lean: 38 }), (u, i) => lunge({ u: H(u), step: H(u), front: i % 2 ? 'LEFT' : 'RIGHT', lean: 40 })],
    ['lunge', 'knee', '膝蓋往前推', () => sq({}), (u, i) => lunge({ u: H(u), step: H(u), front: i % 2 ? 'LEFT' : 'RIGHT', push: .2, split: .5 })],
    ['lunge', 'knee', '步子跨很小', () => sq({}), (u, i) => lunge({ u: H(u), step: H(u), front: i % 2 ? 'LEFT' : 'RIGHT', push: .12, split: .35, drop: .3 })],
    ['pushup', 'sag', '從頭到尾塌著', () => P.pushup({ sag: .13 }), u => P.pushup({ bend: H(u), sag: .13 })],
    ['pushup', 'sag', '下去的時候才塌', () => P.pushup({}), u => P.pushup({ bend: H(u), sag: .13 * H(u) })],
    ['pushup', 'sag', '起來的時候才塌（毛毛蟲）', () => P.pushup({}), u => P.pushup({ bend: H(u), sag: .16 * rising(u) })],
    ['pushup', 'pike', '從頭到尾翹著', () => P.pushup({ sag: -.2 }), u => P.pushup({ bend: H(u), sag: -.2 })],
    ['pushup', 'pike', '翹更高（倒 V）', () => P.pushup({ sag: -.32 }), u => P.pushup({ bend: H(u), sag: -.32 })],
    ['pushup', 'pike', '下去的時候才翹', () => P.pushup({}), u => P.pushup({ bend: H(u), sag: -.2 * H(u) })]
];
for (const [w, err, how, rest, rep, yaw = 0] of ACTS) {
    const lying = w === 'pushup', at = lying ? P.lyingAt(D, 0) : { x: 0, z: D, yaw }, sec = { squat: 2.6, lunge: 2.8, pushup: 2 }[w], phone = P.PHONES[lying ? '地上' : '椅子上'];
    const flat = P.pushup({}), stand = () => ({ pose: P.squat(), ...at }), script = [];
    if (lying) script.push([1.5, () => ({ pose: flat, ...at })], [.6, u => ({ pose: P.between(flat, rest(), P.ease(u)), ...at })]); else script.push([3, stand], [.6, u => ({ pose: P.between(P.squat(), rest(), P.ease(u)), ...at })]);
    for (let i = 0; i < 5; i++) script.push([sec, u => ({ pose: rep(u, i), ...at })], [.4, () => ({ pose: rest(), ...at })]);
    if (lying) script.push([.6, u => ({ pose: P.between(rest(), flat, P.ease(u)), ...at })], [1, () => ({ pose: flat, ...at })]); else script.push([.6, u => ({ pose: P.between(rest(), P.squat(), P.ease(u)), ...at })], [2, stand]);
    const rec = parseRecording(JSON.stringify(P.film(script, phone, { workout: w }))), pipe = new PosePipeline(), tr = new WorkoutTracker(w); let shown = new Set();
    for (const f of rec.frames) { const o = tr.update(pipe.process(f.raw, f.t, rec.meta.videoWidth, rec.meta.videoHeight), f.t); for (const e of o.form.started) shown.add(e.id); }
    tr.interrupt(); const it = tr.items, hit = it.filter(x => x.errors.includes(err)).length, other = it.flatMap(x => x.errors.filter(e => e !== err)), ai = it.map(x => judgeRep(w, x)).filter(Boolean).map(a => a.ai.label);
    console.log((hit === 5 && it.length === 5 ? '  ' : '✗ ') + w, err, how.padEnd(14, '　'), '數到', it.length, '抓到', hit, other.length ? '別的錯 ' + JSON.stringify(other) : '', '畫面說過', [...shown].join('、') || '—', '｜AI', ai.join(','));
}
