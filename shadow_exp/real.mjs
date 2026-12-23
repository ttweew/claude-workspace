// 影子跟練用在真人身上：影子會不會自己先開始、照節奏做的真人拿幾分。node real.mjs <專案> <動作> <錄製檔資料夾> <檔名要包含> [mendeley 方向]
import { readFileSync, readdirSync } from 'node:fs'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [, , W, WK, DIR, HAS, LIMIT = '999'] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { ShadowCoach, depthOfAngle, DEPTH_RANGE, TEMPOS, ghostAt, periodOf, START_DEPTH } = await imp('js/analysis/shadow.js');
const { WorkoutTracker } = await imp('js/analysis/tracker.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js');
const med = v => { const s = [...v].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : NaN; }, q = (v, p) => { const s = [...v].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : NaN; };
console.log(WK, '示範動畫', JSON.stringify(DEPTH_RANGE[WK]));
// 一個真的跟著影子做的人：伸直 top 度、最低 bot 度，看到影子動了 lag 秒後才跟著動；回傳第 2、3 下的平均同步分
function follow(top, bot, lag, T = 'normal') {
    const c = new ShadowCoach(WK, T), P = periodOf(TEMPOS[T]), hist = []; let s0 = null, t = 0; const ease = u => u * u * (3 - 2 * u);
    for (; t < 1 + 5 * P; t += 1 / 30) {
        const g = lag ? hist[hist.length - 1 - Math.round(lag * 30)] : hist[hist.length - 1];
        const own = t < 1 ? 0 : ease(Math.min(1, (t - 1) / TEMPOS[T].down));       // 還沒看到影子動：自己先往下
        const want = g && g.running ? g.depth : own, f = c.update(t * 1000, depthOfAngle(WK, top + (bot - top) * want));
        hist.push(f); if (f.running && s0 === null) s0 = c.startAt / 1000;
    }
    if (s0 === null) return null;
    const got = [1, 2].map(k => c.scoreRep((s0 + lag + k * P) * 1000, (s0 + lag + (k + 1) * P - TEMPOS[T].top) * 1000)).filter(x => x !== null); return got.length ? Math.round(got.reduce((a, b) => a + b) / got.length) : null;
}
const tops = [], bottoms = [], lead = [], perfect = [], perfect2 = []; let sets = 0, selfStart = 0, never = 0, valued = 0;
for (const f of readdirSync(DIR).filter(f => f.includes(HAS) && /_A\.json$|_run\.json$/.test(f)).slice(0, +LIMIT)) {
    let r; try { r = parseRecording(readFileSync(join(DIR, f), 'utf8')); } catch (e) { if (!globalThis.told) console.log(globalThis.told = e.message); continue; } if (!globalThis.shown) console.log(globalThis.shown = JSON.stringify(Object.keys(r.frames[0])) + JSON.stringify(r.meta).slice(0, 200));
    const tracker = new WorkoutTracker(WK), pipe = new PosePipeline(), coach = new ShadowCoach(WK, 'normal'); let started = null, vals = [], first = null; const W0 = r.meta.videoWidth || 640, H0 = r.meta.videoHeight || 480;
    for (const fr of r.frames) {
        const t = fr.t !== undefined ? fr.t : fr.timeMs, proc = pipe.process(fr.raw ? fr.raw : null, t, W0, H0), out = tracker.update(proc, t), v = out && out.count ? out.count.value : null;
        if (v !== null && Number.isFinite(v)) vals.push([t, v]);
        const g = coach.update(t, depthOfAngle(WK, v)); if (g && g.cue === 'down' && started === null) started = t;
    }
    const reps = tracker.items.filter(x => x.end !== undefined); if (!reps.length) continue; sets++; if (vals.length < 5) continue; valued++;
    const rs = reps.filter(x => Number.isFinite(x.start)); first = rs.length ? rs[0].start * 1000 : null;
    for (const x of rs) { const inside = vals.filter(([t]) => t >= x.start * 1000 - 300 && t <= x.end * 1000 + 300).map(a => a[1]); if (inside.length < 5) continue; const top = q(inside, .95), bot = q(inside, .03); tops.push(top); bottoms.push(bot);
        // 照節奏跟著做（反應慢 0.2 秒）、但是用自己的伸直和最低點
        for (const [lag, arr] of [[.2, perfect], [0, perfect2]]) arr.push(follow(top, bot, lag)); }
    if (started === null) never++; else if (first !== null) { lead.push((first - started) / 1000); if (first - started > 700) selfStart++; }
}
console.log(DIR.split('/').slice(-3).join('/'), HAS, '組', sets, '有角度', valued, '影子沒開始', never, '影子比人早 0.7 秒以上', selfStart, '早幾秒 p50', med(lead).toFixed(2), 'p90', q(lead, .9).toFixed(2));
const D = a => depthOfAngle(WK, a); console.log('  下數', tops.length, '伸直 p10/p50/p90', [.1, .5, .9].map(p => q(tops, p).toFixed(0)).join('/'), '最低 p10/p50/p90', [.1, .5, .9].map(p => q(bottoms, p).toFixed(0)).join('/'), '| 伸直時深度已經超過', START_DEPTH, '的', tops.filter(a => D(a) >= START_DEPTH).length);
const ok = perfect.filter(x => x !== null), ok2 = perfect2.filter(x => x !== null); console.log('  跟著影子做（晚 0.2 秒）的分數 p10/p50/p90', [.1, .5, .9].map(p => q(ok, p)).join('/'), '沒分數', perfect.length - ok.length, '| 完全同步', [.1, .5, .9].map(p => q(ok2, p)).join('/'), '| 標準的人', follow(DEPTH_RANGE[WK].top, DEPTH_RANGE[WK].bottom, .2), follow(DEPTH_RANGE[WK].top, DEPTH_RANGE[WK].bottom, 0));
