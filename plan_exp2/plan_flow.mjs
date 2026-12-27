// 智慧課表照真的用法走一遍（模擬的人會看網站的反應）：站好 → 做到網站說做到了 → 換姿勢 → 下一項 …
// node plan_flow.mjs <專案> <規則 prep|none|ready> [只看哪幾種，例如 squat-pushup] [細節]
//   人：每一項一直做，做到網站換下一項為止；換完可能多做一下（還沒聽到）；換姿勢快、慢、先站著休息；到了就做，或等「開始」才做
import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [, , W, RULE = 'prep', ONLY = '', DETAIL = ''] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href);
const P = await imp('tests/person.mjs'), M = await import('../flow_exp/sim.mjs'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js');
const StepStart = RULE === 'ready' ? (await imp('js/analysis/plan-start.js')).StepStart : null;
const { ease, hump } = P, FPS = +(process.env.FPS || 30), vary = i => Math.sin(i * 2.4 + 1), lerp = (a, b, u) => a + (b - a) * u;
export const GOAL = { squat: 5, pushup: 5, plank: 10, lunge: 6 };
const LYING = { pushup: true, plank: true };
const top = w => (w === 'pushup' ? P.pushup() : w === 'plank' ? P.plank() : P.squat());
const REP = { squat: i => u => P.squat({ knee: lerp(172 + 4 * vary(i + 5), 82 + 6 * vary(i), hump(u)) }), lunge: i => u => P.lunge({ u: hump(u), step: hump(u), front: i % 2 ? 'LEFT' : 'RIGHT', drop: 0.3 + 0.03 * vary(i) }), pushup: i => u => P.pushup({ bend: hump(u) * (1 + 0.1 * vary(i)) }) };
const SEC = { squat: 2.6, lunge: 2.8, pushup: 2 };
const heading = (a, b) => Math.atan2(-(b.z - a.z), b.x - a.x) * 180 / Math.PI;

// 一個人：每一格 yield { pose, x, z, yaw }；site 是網站現在的狀態（人看得到、聽得到的）
function* person(plan, site, o, truth) {
    const near = { x: 0, z: 0.5 }, stand = { x: 0, z: o.d }, f = [Math.cos(o.yaw * Math.PI / 180), -Math.sin(o.yaw * Math.PI / 180)];
    const lie = { x: -f[0] * 0.65, z: o.d - f[1] * 0.65 };       // 趴著時身體中間在畫面中間：腳往後半個身體
    const at = w => ({ ...(LYING[w] && o.center ? lie : stand), yaw: o.yaw });
    const play = function* (sec, fn) { const n = Math.max(1, Math.round(sec * FPS)); for (let i = 0; i < n; i++) yield fn(i / n); };
    const go = function* (a, b) { const dist = Math.hypot(b.x - a.x, b.z - a.z); if (dist < 0.05) return; const sec = dist / 1.1, yaw = heading(a, b); yield* play(sec, u => ({ pose: P.walk(u * sec * 6), x: lerp(a.x, b.x, u), z: lerp(a.z, b.z, u), yaw })); };
    const turn = function* (p, from, to) { const d = ((to - from + 540) % 360) - 180; if (Math.abs(d) < 5) return; yield* play(0.8, u => ({ pose: P.walk(u * 6, 0.4), ...p, yaw: from + d * u })); };
    const move = function* (place, a, b, sec) { yield* play(sec, u => ({ pose: P.between(a, b, ease(u)), ...place })); };
    const still = (pose, place, sec) => play(sec, () => ({ pose, ...place }));
    let place = at(plan[0]);
    yield* still(P.squat(), { ...near, yaw: 90 }, 1);
    yield* turn(near, 90, heading(near, stand)); yield* go(near, stand); yield* turn(stand, heading(near, stand), o.yaw);
    yield* still(P.squat(), { ...stand, yaw: o.yaw }, 1.2);
    if (LYING[plan[0]]) { yield* move(place, P.squat(), M.crouch(), 0.8); yield* move(place, M.crouch(), top(plan[0]), 0.8); yield* still(top(plan[0]), place, 0.6); }
    for (let k = 0; k < plan.length; k++) {
        const w = plan[k], lying = LYING[w];
        const rep = function* (i) { yield* play(SEC[w], u => ({ pose: REP[w](i)(u), ...place })); yield* still(top(w), place, 0.25); };
        truth[k].from = site.now;
        if (w === 'plank') { while (site.index === k && site.now - truth[k].from < 60000) { yield { pose: P.plank({ sag: 0.004 * Math.sin(site.now / 250) }), ...place }; truth[k].n = (site.now - truth[k].from) / 1000; } }
        else for (let i = 0; site.index === k && i < GOAL[w] + 8; i++) { yield* rep(i); truth[k].n++; }
        if (w !== 'plank') for (let i = 0; i < o.extra; i++) yield* rep(20 + i);
        if (k === plan.length - 1) break;
        // 換到下一項的位置、姿勢
        const next = plan[k + 1], to = at(next), slow = o.slow;
        if (lying && LYING[next]) yield* move(place, top(w), top(next), 0.8 * slow);
        else {
            if (lying) { yield* move(place, top(w), M.crouch(), 0.7 * slow); yield* move(place, M.crouch(), P.squat(), 0.8 * slow); }
            if (o.rest) yield* still(P.squat(), place, o.rest);
            if (Math.hypot(to.x - place.x, to.z - place.z) > 0.05) {    // 站著換到趴著的位置：往後退一步再趴下（面向不變）
                const a = place; yield* play(Math.hypot(to.x - a.x, to.z - a.z) / 0.8, u => ({ pose: P.walk(u * 5, 0.6), x: lerp(a.x, to.x, u), z: lerp(a.z, to.z, u), yaw: o.yaw }));
            }
            place = to;
            if (LYING[next]) { yield* move(place, P.squat(), M.crouch(), 0.7 * slow); yield* move(place, M.crouch(), top(next), 0.7 * slow); }
            else yield* still(P.squat(), place, 0.3 * slow);
        }
        place = to;
        yield* still(top(next), place, 0.3 * slow);
        if (o.wait) { const t0 = site.now; while (!site.began && site.now - t0 < 15000) yield { pose: top(next), ...place }; yield* still(top(next), place, 0.5); }
    }
    const w = plan[plan.length - 1]; truth.end = site.now;
    if (LYING[w]) { yield* move(place, top(w), M.crouch(), 0.7); yield* move(place, M.crouch(), P.squat(), 0.8); }
    yield* still(P.squat(), place, 0.8); yield* turn(place, o.yaw, heading(place, near)); yield* go(place, near); yield* still(P.squat(), { ...near, yaw: 90 }, 1);
}

// 網站：照 main.js 的順序（骨架處理 → 計次 → 做到了換下一項）。rule：prep 換過去 6 秒不數（現在）、none 馬上數
export function run(plan, o, rule = RULE, prepMs = 6000, keep = null) {
    const site = { index: 0, now: 0, began: true, prepUntil: 0, log: [] }, truth = plan.map(() => ({ n: 0 })), phone = P.PHONES[o.phone];
    const pipe = new PosePipeline(), drift = P.squat && Object.keys(P.squat()).map(() => [0, 0]);
    let s = 7; const uni = () => (s = (s * 16807) % 2147483647) / 2147483647, rnd = () => Math.sqrt(-2 * Math.log(uni() + 1e-12)) * Math.cos(2 * Math.PI * uni());
    let tracker = new WorkoutTracker(plan[0]), i = 0, start = null; const counts = plan.map(() => 0), after = [];
    for (const now of person(plan, site, o, truth)) {
        const t = i++ * 1000 / FPS; site.now = t;
        const shot = P.shoot(now.pose, now, phone, { rnd, drift }); if (keep) keep(shot);
        const pose = pipe.process(shot.map(([x, y, z, visibility]) => ({ x, y, z, visibility })), t, P.FRAME.w, P.FRAME.h);
        const w = plan[site.index], prep = rule === 'prep' ? t < site.prepUntil : rule === 'ready' && start ? !start.update(pose, t) : false;
        if (start && !prep && !site.opened) { site.opened = t; site.log.push(['open', (t / 1000).toFixed(2)]); }
        if (process.env.TRACE && start && prep) console.log((t / 1000).toFixed(2), pose ? [pose.angles.LEFT_KNEE, pose.angles.RIGHT_KNEE].join('/') : '-', start.upSince, start.open);
        if (!prep && !site.began) site.began = true;
        const got = tracker.update(prep ? null : pose, t);
        if (rule === 'ready' && start && w !== 'plank' && got.count.rep && !start.counts(got.count.rep)) { tracker.items.pop(); got.count.rep = null; got.count.reps = tracker.items.length; site.log.push(['drop', (t / 1000).toFixed(1)]); }
        if (w && w !== 'plank' && got.count.rep) { counts[site.index]++; site.log.push([w, (t / 1000).toFixed(1)]); if (truth.end) after.push(t); }
        const value = w ? (w === 'plank' ? got.count.seconds : got.count.reps) : 0;
        if (w === 'plank') counts[site.index] = Math.max(counts[site.index], value);
        if (w && value >= GOAL[w]) {
            truth[site.index].at = t; site.index++; site.began = rule !== 'prep'; site.opened = null; site.prepUntil = t + prepMs; if (rule === 'ready') start = plan[site.index] ? new StepStart(w, plan[site.index], t) : null;
            if (plan[site.index]) tracker = new WorkoutTracker(plan[site.index]); else tracker = new WorkoutTracker('free');
        }
    }
    return { site, truth, counts, ms: site.now };
}
const PLANS = [['squat', 'pushup'], ['squat', 'plank'], ['squat', 'lunge'], ['pushup', 'plank'], ['pushup', 'lunge'], ['plank', 'lunge'], ['squat', 'pushup', 'plank', 'lunge']];
if (process.argv[1].endsWith('plan_flow.mjs')) {
    const phones = [['地上', 2.5], ['椅子上', 3], ['桌上', 3]], yaws = [0, 30, 90];
    const styles = { 到了就做: {}, 快: { slow: 0.6 }, 多做一下: { extra: 1 }, 先休息8秒: { rest: 8 }, 慢慢趴: { slow: 2.5 }, 等開始: { wait: true } };
    let bad = 0, all = 0; const sum = {};
    for (const plan of PLANS) {
        const id = plan.join('-'); if (ONLY && id !== ONLY) continue;
        for (const [name, st] of Object.entries(styles)) {
            const cells = [];
            for (const [phone, d] of phones) for (const yaw of yaws) {
                const o = { phone, d, yaw, center: true, slow: 1, extra: 0, rest: 0, ...st }, r = run(plan, o);
                // 每一項：人做了幾下網站才說做到（棒式是幾秒）− 目標；第一項是走過去的問題，只看換過去的
                const diff = plan.map((w, k) => (r.site.index > k ? (w === 'plank' ? Math.round(r.truth[k].n - GOAL[w]) : r.truth[k].n - GOAL[w]) : '×'));
                cells.push(diff.slice(1).join('/')); all++; if (diff.slice(1).some((v, k) => v === '×' || (plan[k + 1] === 'plank' ? Math.abs(v) > 2 : v !== 0))) bad++;
                if (DETAIL) console.log(id, name, phone, yaw, JSON.stringify(r.truth), r.counts.join('/'), r.site.log.map(x => x.join('@')).join(' '));
            }
            console.log((id + ' ' + name).padEnd(34), cells.map(c => c.padStart(8)).join(''));
        }
    }
    console.log(RULE, '不對的', bad, '／', all, '（欄：地上 0 30 90、椅子上 0 30 90、桌上 0 30 90；數字：多做了幾下網站才說做到，負的是多數，× 沒做到）');
}
