// 每一下分成三段：下去、在底部停、上來，各幾秒（12/24，docs/benchmark.md 第 4 項：Kaia、Tempo 都會說）
//   教練說的節奏就是這三個數字，例如「2-1-1」是下去 2 秒、停 1 秒、上來 1 秒
//
// 怎麼切：看動得多快，不看角度到了幾度
//   計次的開始、結束是角度過了門檻（深蹲 150°）的那一刻，站直到 150° 那一段沒有算到：真的下去 2 秒，會量成 1.4 秒
//   改成從「開始動」算到「不動了」：速度掉到這一段最快時的 15% 以下，就是還沒動、或已經停了
//   （15% 是照平滑的動作算的，頭尾各少算約 5%；再低的話，站著時膝蓋晃一下就會被當成開始動）
export const PHASES = {
    SLOW: 0.15,
    WINDOW: 0.05,        // 算速度前後各看多久：這一下的 5%，最少 70、最多 200 毫秒。做得慢時每一格只動一點點，點抖一下就像在動，要看久一點
    WINDOW_MS: [70, 200],
    BEFORE_MS: 5000,     // 開始往下的那一刻，最多往前找這麼久
    AFTER_MS: 2000,      // 回到最高的那一刻，最多往後找這麼久
    KEEP_MS: 20000,      // 留最近這麼久：一下最多 12 秒，加上前後
    GAP_MS: 500,         // 中間這麼久看不到：不知道那段時間在做什麼，這一下不分
    DIP_MS: 200,         // 頓一下不到這麼久、又接著動的，還算在動
    SPARSE_MS: 50,       // 兩格隔超過這麼久（每秒不到 20 格）：頭尾會糊開，「掉多快」要修（dropTime）
    NEAR: 0.08,          // 離最低點不到全程的 8%：還算在底部（蹲著停的時候，膝蓋的角度會晃個 5、6 度）
    MIN_POINTS: 8
};

// 每一點動得多快（每秒變多少；往下是負的）
function speeds(track, w) {
    const n = track.length;
    let a = 0, b = 0;
    return track.map((p, i) => {
        while (a < i - 1 && track[a].t < p.t - w) a++;
        while (b < n - 1 && (b <= i || track[b + 1].t <= p.t + w)) b++;
        const i0 = Math.min(a, Math.max(0, i - 1)), i1 = Math.max(b, Math.min(n - 1, i + 1));
        const dt = track[i1].t - track[i0].t;
        return dt > 0 ? (track[i1].v - track[i0].v) / dt * 1000 : 0;
    });
}

// 速度從 i 到 j（相鄰兩點）穿過 limit 的那一刻（毫秒）：慢的手機一格 0.1～0.2 秒，只取到格子會差太多
function crossing(track, speed, i, j, limit) {
    const a = speed[i], b = speed[j], k = a === b ? 0.5 : (limit - a) / (b - a);
    return track[i].t + Math.max(0, Math.min(1, k)) * (track[j].t - track[i].t);
}

// 從站直掉到底部幾秒，給「下去太快」用（12/25）。平常就是上面的「下去幾秒」；慢的手機要修
//   為什麼：每秒格數少，動作的頭尾會糊開。模擬的人 0.2 秒掉下去，每秒 30 格量到 0.25 秒，10 格 0.36 秒，6 格 0.54 秒，就認不出像掉下去一樣
//   怎麼修：只看中間變化最大的那一段，從最高掉了兩成到八成花多久，兩格中間照比例算。慢慢開始、慢慢停的動作（3u²−2u³），這一段剛好是全部的 0.426
//   最多只修兩格的時間：骨架跳一格（手肘 89°、152°、88°）中間那一段也會很短，那不是掉下去（真人的 2900 下裡有 24 下）
const CORE = 0.426;
function dropTime(pts, first, end, down) {
    let gap = 0, top = -Infinity, hit = -1;
    for (let i = first; i <= end; i++) { top = Math.max(top, pts[i].v); if (i > first) gap = Math.max(gap, pts[i].t - pts[i - 1].t); }
    if (gap <= PHASES.SPARSE_MS) return down;
    const range = top - Math.min(...pts.slice(first, end + 1).map(p => p.v)), high = top - 0.2 * range, low = top - 0.8 * range;
    const cross = (i, v) => pts[i - 1].t + (pts[i - 1].v - v) / (pts[i - 1].v - pts[i].v) * (pts[i].t - pts[i - 1].t);
    // 第一次掉到八成；再往回找最後一次經過兩成
    for (let i = first + 1; i <= end && hit < 0; i++) if (pts[i].v <= low && pts[i - 1].v > low) hit = i;
    let from = hit;
    while (from > first && pts[from - 1].v < high) from--;
    if (hit < 0 || from === first) return down;
    const core = (cross(hit, low) - cross(from, high)) / CORE;
    return Math.min(down, Math.max(core, down - 2 * gap));
}

// track：這一下前後的曲線 [{ t（毫秒）, v（關節的角度，往下變小）}]，照時間排好；rep：{ start, bottom, end }（毫秒，計次的）
// 回傳 { total（整下幾秒）, down, hold, up（秒；中間有一段看不到、分不出來時是 null）, drop（掉到底部幾秒，dropTime）, tail（回到最高的時間，毫秒）, done } ；點太少是 null
//   after、before：上一下的結尾、下一下的開頭（毫秒）；一下的頭尾不會走進別的一下
export function splitRep(track, rep, { after = -Infinity, before = Infinity } = {}) {
    const pts = track.filter(p => p.t >= Math.max(after, rep.start - PHASES.BEFORE_MS) && p.t <= Math.min(before, rep.end + PHASES.AFTER_MS));
    if (pts.length < PHASES.MIN_POINTS || !(rep.end > rep.start)) return null;
    const [least, most] = PHASES.WINDOW_MS, last = pts.length - 1;
    const speed = speeds(pts, Math.min(most, Math.max(least, (rep.end - rep.start) * PHASES.WINDOW)));
    // 差千分之一毫秒以內算同一格：rep 的時間是秒換回毫秒的，會多出很小的誤差，差一格結果就不一樣
    const at = t => { const i = pts.findIndex(p => p.t >= t - 1e-3); return i < 0 ? last : i; };
    const from = at(rep.start), low = at(rep.bottom), to = at(rep.end);
    if (!(from <= low && low <= to && from < to)) return null;
    // 最快的時候多快；看不到最快的那一段時，用平均的兩倍（慢慢開始、慢慢停的動作，最快的時候大約是平均的 1.5 倍）
    const floor = pts[low].v, range = Math.max(pts[from].v, pts[to].v) - floor, usual = range / (rep.end - rep.start) * 1000;
    const down = PHASES.SLOW * Math.max(usual, -Math.min(...speed.slice(from, low + 1))), up = PHASES.SLOW * Math.max(usual, ...speed.slice(low, to + 1));
    if (!(range > 0)) return null;
    const falling = i => speed[i] < -down, rising = i => speed[i] > up;
    // 從 i 往 step 的方向走，一直在動就繼續；頓一下（不到 DIP_MS）又接著往更高的地方動，不算停。回傳停下來的那一刻（毫秒）
    const walk = (i, step, moving, limit) => {
        const first = i;
        for (;;) {
            while (i + step >= 0 && i + step <= last && moving(i)) i += step;
            if (moving(i)) return { t: pts[i].t, cut: true };
            let j = i;
            while (j + step >= 0 && j + step <= last && Math.abs(pts[j + step].t - pts[i].t) <= PHASES.DIP_MS && !moving(j)) j += step;
            if (j === i || !moving(j) || pts[j].v < pts[i].v) return { t: i === first ? pts[i].t : crossing(pts, speed, i - step, i, limit), cut: false };
            i = j;
        }
    };
    const head = walk(from, -1, falling, -down), tail = walk(to, 1, rising, up), total = (tail.t - head.t) / 1000;
    // done：已經回到最高、停下來了，之後的格子不會再改變結果
    const done = (!tail.cut && pts[last].t - tail.t > PHASES.DIP_MS) || pts[last].t >= rep.end + PHASES.AFTER_MS || before < Infinity;
    const none = { total, down: null, hold: null, up: null, tail: tail.t, done };
    for (let i = from + 1; i <= to; i++) if (pts[i].t - pts[i - 1].t > PHASES.GAP_MS) return none;
    // 最低點附近：蹲著停的時候膝蓋會晃，離最低點還不到 NEAR 的都算停著；離開了才往回找是從哪一刻開始動的
    const near = PHASES.NEAR * range;
    let j = low, k = low;
    while (j > from && !(falling(j) && pts[j].v - floor > near)) j--;
    while (k < to && !(rising(k) && pts[k].v - floor > near)) k++;
    if (!falling(j) || !rising(k)) return none;
    const settle = (i, step, moving, limit) => {
        while (i !== low && moving(i)) i += step;
        return moving(i) ? pts[i].t : crossing(pts, speed, i - step, i, limit);
    };
    const downTo = settle(j, 1, falling, -down), upFrom = Math.max(downTo, settle(k, -1, rising, up));
    if (!(downTo > head.t && tail.t > upFrom)) return none;
    let first = from;
    while (first > 0 && pts[first].t > head.t) first--;
    return { total, down: (downTo - head.t) / 1000, hold: (upFrom - downTo) / 1000, up: (tail.t - upFrom) / 1000, drop: dropTime(pts, first, Math.min(low, at(downTo)), downTo - head.t) / 1000, tail: tail.t, done };
}

// 把 total（一位小數）照 parts 的比例分開，每一份也是一位小數，加起來剛好等於 total：畫面上「1.6 秒＝下去 0.8、停 0.1、上來 0.7」對得起來
export function splitTenths(total, parts) {
    const sum = parts.reduce((a, b) => a + b, 0), whole = Math.round(total * 10);
    if (!(sum > 0) || !(whole >= 0)) return null;
    // 先取到 6 位小數：兩份的小數部分一樣大時，才不會因為電腦的小數誤差，運動中給這一份、重播給另一份
    const exact = parts.map(p => Math.round(p / sum * whole * 1e6) / 1e6), out = exact.map(Math.floor);
    // 差的幾個 0.1 給小數部分最大的
    const order = exact.map((v, i) => [v - out[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
    for (let left = whole - out.reduce((a, b) => a + b, 0), i = 0; left > 0; left--, i++) out[order[i][1]]++;
    return out.map(v => v / 10);
}
const named = parts => parts && { down: parts[0], hold: parts[1], up: parts[2] };
export const hasPhases = rep => !!rep && !!rep.phases && Number.isFinite(rep.phases.down);
// 一下的三段（秒，一位小數，加起來是 seconds）；分不出來是 null
export const repPhases = (rep, seconds) => (hasPhases(rep) ? named(splitTenths(seconds, [rep.phases.down, rep.phases.hold, rep.phases.up])) : null);
// 整組平均的三段，加起來是 tempo（每下約幾秒）；分得出來的不到一半是 null
export function averagePhases(reps, tempo) {
    const seen = reps.filter(hasPhases);
    if (!seen.length || seen.length * 2 < reps.length) return null;
    return named(splitTenths(tempo, ['down', 'hold', 'up'].map(k => seen.reduce((s, r) => s + r.phases[k], 0))));
}
// 「下去 0.8、停 0.5、上來 0.7」；沒停（0.1 秒以下看不出來）就不寫停
export const phasesText = p => ['下去 ' + p.down, p.hold > 0.1 ? '停 ' + p.hold : '', '上來 ' + p.up].filter(Boolean).join('、');

// 存在運動紀錄裡的平均（session.js；只在這台裝置）：可能是以前的（沒有）、被改過，三個都是 0～一小時的數字才用
export function savedPhases(s) {
    const p = s && s.phases;
    return p && typeof p === 'object' && ['down', 'hold', 'up'].every(k => typeof p[k] === 'number' && p[k] >= 0 && p[k] <= 3600) ? p : null;
}

// 下去太快：像掉下去（12/24）。快慢本身不算做錯：一下 0.5～8 秒，長肌肉的效果差不多（ACSM 2026，docs/standards.md），所以不算錯誤、不扣分；
//   只有快到像掉下去才提醒，因為那時候控制不住姿勢。從站直自由落到深蹲的底部（約 40 公分）要 0.29 秒
//   真人標「做對」的深蹲只有 1% 不到 0.2 秒、5% 不到 0.47 秒；伏地挺身肩膀只降約 25 公分，5% 不到 0.31～0.34 秒（Mendeley、MM-Fit）
//   取 0.35、0.25 秒：畫面上寫 0.3、0.2 秒以下的才算（慢的手機頭尾會糊開，看修過的 drop：12/25，dropTime）
const DROP = { squat: 0.35, lunge: 0.35, pushup: 0.25 };
export const FAST = { id: 'fast', short: '下去太快', speech: '下去慢一點', again: '下去數 1、2' };
export const dropped = (workoutId, rep) => hasPhases(rep) && Object.prototype.hasOwnProperty.call(DROP, workoutId) && (rep.phases.drop ?? rep.phases.down) < DROP[workoutId];

// 記最近的角度；計次完成的那一刻人還在往上，之後幾格再把那一下的「上來」補完
// 只分量得到角度的那幾下（側面、斜側面）：面對手機看的是屁股的高度，剛開始蹲時屁股幾乎沒動，開始的時間抓不準
export class PhaseMeter {
    constructor() {
        this.clear();
    }

    clear() {
        this.track = [];
        this.open = null;            // 還在往上的那一下 { item, rep }
        this.after = -Infinity;      // 上一下回到最高的時間
    }

    // value：計次這一格看的角度（reps.js 的 value；量不到是 null）
    add(value, timeMs) {
        if (!Number.isFinite(value)) return;
        this.track.push({ t: timeMs, v: value });
        while (this.track[0].t < timeMs - PHASES.KEEP_MS) this.track.shift();
        if (this.open) this.settle();
    }

    // 剛數到的一下（item 的時間是秒）
    rep(item) {
        if (this.open) this.settle(item.start * 1000);
        this.open = null;
        if (item.front || !this.track.length) return;
        this.open = { item, rep: { start: item.start * 1000, bottom: item.bottom * 1000, end: item.end * 1000 } };
        this.settle();
    }

    settle(before = Infinity) {
        const { item, rep } = this.open, s = splitRep(this.track, rep, { after: this.after, before });
        // from、to：從開始往下到回到最高（秒，和 item.start 同一個時間）
        if (s) item.phases = { from: s.tail / 1000 - s.total, to: s.tail / 1000, total: s.total, down: s.down, hold: s.hold, up: s.up, ...(s.down === null ? {} : { drop: s.drop }) };
        if (!(s ? s.done : this.track[this.track.length - 1].t > rep.end + PHASES.AFTER_MS)) return;
        this.after = s ? s.tail : rep.end;
        this.open = null;
    }
}
