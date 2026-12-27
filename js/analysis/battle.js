// 雙人對戰（12/1，大跳躍第 3 彈）：兩個人並排做同一個動作，誰先做到目標的下數誰贏
// 為什麼：網站一直是一個人對著手機練；YOLO 一次就找到畫面裡每一個人（11/22 起只用來挑跟著誰），兩個人一起比才熱鬧（體育課、社團、活動攤位）
// 這裡只有規則（node 測試：tests/battle.test.mjs）：每一格找到的人分給左邊、右邊兩位，各自用和首頁一樣的骨架處理（js/skeleton/pipeline.js）
// 和計次（js/analysis/tracker.js），誰先數到目標誰贏；畫面在 js/pages/battle.js
//
// 分人（assignPlayers）：
//   一開始：框最大的兩個人（在手機前面比賽的兩個人最大，後面經過的人比較小），畫面左邊的是「左邊」
//   之後：每一位挑和他上一格的框重疊最多的；比賽中兩個人不會換位置，靠重疊就分得開
//   框重疊不夠（每秒格數低、動作很大）：中心離上一格的中心，左右、上下都不超過上一格框長邊的一半，而且比較靠近他（不是另一位）才算
//   （yolo-core.js 的 pickPerson 用「對角線以內」，一個人時夠用；兩個人並排時太寬：站著的框又高又窄，對角線差不多是身高，旁邊的人也算得進來）
//   有一位這一格找不到（被擋住、走出畫面）：這一位這一格沒有人，計次照首頁的做法；超過 LOST_MS 才放掉他的位置，
//   之後在他那一邊（另一位的左邊或右邊）找到的人就是他
// 左右是「畫面上看到的」左右：前鏡頭畫面是鏡像的，js/pages/battle.js 先把框左右翻過來再分

import { WorkoutTracker } from './tracker.js';
import { PosePipeline } from '../skeleton/pipeline.js';

export const SIDES = ['left', 'right'];
export const SIDE_NAMES = { left: '左邊', right: '右邊' };
// 比賽的動作：計次的三個（棒式是比誰撐得久，規則不一樣，先不做）
export const BATTLE_WORKOUTS = ['squat', 'pushup', 'lunge'];
export const isBattleWorkout = id => BATTLE_WORKOUTS.includes(id);
export const TARGETS = [5, 10, 20];
// 外面來的值（選單、網址）先比對清單，不直接拿去查物件
export const isTarget = n => TARGETS.includes(n);
export const SAME_IOU = 0.2;    // 和上一格的框重疊這麼多算同一位（和 yolo-core.js 的 SAME_IOU 一樣：每秒 30 格時同一個人兩格的框幾乎一樣）
export const LOST_MS = 1500;    // 一位看不到超過 1.5 秒：放掉他的位置（走出畫面又回來、換人上場）

const okBox = b => Array.isArray(b) && b.length === 4 && b.every(Number.isFinite) && b[2] > b[0] && b[3] > b[1];
const area = b => (b[2] - b[0]) * (b[3] - b[1]);
const cx = b => (b[0] + b[2]) / 2;
const cy = b => (b[1] + b[3]) / 2;
const long = b => Math.max(b[2] - b[0], b[3] - b[1]);
export function iou(a, b) {
    const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
    if (!(w > 0) || !(h > 0)) return 0;
    const inter = w * h;
    return inter / (area(a) + area(b) - inter);
}

// people：[{ box: [x1, y1, x2, y2]（畫面上看到的位置，比例 0～1）, ... }]；prev：{ left, right }（上一次的框，沒有是 null）
// 回傳 { left: 這一格的那個人或 null, right: 同左 }
export function assignPlayers(people, prev = {}) {
    const list = Array.isArray(people) ? people.filter(p => p && okBox(p.box)) : [];
    const last = { left: prev && okBox(prev.left) ? prev.left : null, right: prev && okBox(prev.right) ? prev.right : null };
    const out = { left: null, right: null };
    if (!list.length) return out;
    // 一開始（兩位都還沒有位置）：最大的兩個，照左右排；只有一個人時看他在畫面的哪一半
    if (!last.left && !last.right) {
        const two = [...list].sort((a, b) => area(b.box) - area(a.box)).slice(0, 2).sort((a, b) => cx(a.box) - cx(b.box));
        if (two.length === 2) [out.left, out.right] = two;
        else out[cx(two[0].box) < 0.5 ? 'left' : 'right'] = two[0];
        return out;
    }
    const used = new Set();
    const take = (side, person) => {
        out[side] = person;
        used.add(person);
    };
    // 1. 和上一格重疊最多的（兩位都想要同一個人時，給重疊比較多的那位）
    const pairs = [];
    for (const side of SIDES) {
        if (!last[side]) continue;
        for (const p of list) {
            const v = iou(p.box, last[side]);
            if (v >= SAME_IOU) pairs.push({ side, p, v });
        }
    }
    pairs.sort((a, b) => b.v - a.v);
    for (const { side, p } of pairs) if (!out[side] && !used.has(p)) take(side, p);
    // 2. 還沒分到的
    for (const side of SIDES) {
        if (out[side]) continue;
        const other = side === 'left' ? 'right' : 'left';
        const rest = list.filter(p => !used.has(p));
        if (!rest.length) break;
        if (last[side]) {
            // 有位置、重疊不夠：中心夠近、而且比較靠近他的才算（不搶旁邊的人）
            const box = last[side], reach = long(box) / 2;
            const dx = p => Math.abs(cx(p.box) - cx(box));
            const near = rest.filter(p => dx(p) <= reach && Math.abs(cy(p.box) - cy(box)) <= reach
                && !(last[other] && Math.abs(cx(p.box) - cx(last[other])) < dx(p)));
            if (near.length) take(side, near.reduce((a, b) => (dx(b) < dx(a) ? b : a)));
        } else {
            // 還沒有位置（一開始只看到一位、或放掉了）：在另一位那一邊（左邊的要在另一位的左邊）最大的
            const ref = out[other] ? out[other].box : last[other];
            const onSide = rest.filter(p => (side === 'left' ? cx(p.box) < cx(ref) : cx(p.box) > cx(ref)));
            if (onSide.length) take(side, onSide.reduce((a, b) => (area(b.box) > area(a.box) ? b : a)));
        }
    }
    return out;
}

// 秒數：一律無條件捨去到 0.1 秒（畫面、總結、語音同一個數字）
export const raceSeconds = ms => (Number.isFinite(ms) && ms >= 0 ? Math.floor(ms / 100) / 10 : 0);
export const secondsText = ms => raceSeconds(ms).toFixed(1) + ' 秒';
// 畫面中間的大字
export const winText = side => (side === 'tie' ? '平手！' : SIDE_NAMES[side] + '贏！');
// 連續比好幾場（12/23，舉手就能再比一次）：接在結果後面的比數；第一場不用寫
export const tallyText = wins => (wins.left + wins.right < 2 ? '' : '。目前左邊贏 ' + wins.left + ' 場、右邊贏 ' + wins.right + ' 場');

// 一場比賽
//   每一格 update：分人 → 各自的骨架處理、計次 → 回傳這一格發生的事：
//     { type: 'rep', side, n }（某一位多做了一下，n 是第幾下）、{ type: 'miss', side }（這一下太淺，沒有算；12/27，reps.js 的 tried）、{ type: 'win', side, ms }（某一位先做到目標，ms 是從開始到做完幾毫秒；
//     兩位在同一格做到：side 是 'tie'，平手。12/23 以前一定算左邊贏，手機慢的時候一格 0.1 秒，實力差不多的兩個人會遇到）
//   還沒開始（start 之前）：骨架照樣處理、計次照樣跑（站直不動時個人校正，和首頁一樣），只是不算數；start 時記下各自已經數了幾下，之後多的才算
//   分出勝負後就不再數（比賽結束）
// trackerOf、pipelineOf：測試時可以換成假的
export class Battle {
    constructor(workoutId, target, { trackerOf = id => new WorkoutTracker(id), pipelineOf = () => new PosePipeline() } = {}) {
        this.workoutId = isBattleWorkout(workoutId) ? workoutId : 'squat';
        this.target = isTarget(target) ? target : 10;
        this.players = {};
        for (const side of SIDES) {
            const pipeline = pipelineOf();
            // YOLO 的點兩側都很有把握：照頭朝哪邊挑靠近鏡頭的那一側（js/skeleton/pipeline.js，和首頁用 YOLO 時一樣）
            pipeline.nearByFacing = true;
            this.players[side] = { pipeline, tracker: trackerOf(this.workoutId), box: null, seenAt: -Infinity, base: 0, count: 0, doneAt: null, processed: null };
        }
        this.startAt = null;
        this.winner = null;
    }

    // 開始比賽（倒數完的那一刻）
    start(nowMs) {
        this.startAt = nowMs;
        this.winner = null;
        for (const side of SIDES) {
            const p = this.players[side];
            p.base = p.tracker.items.length;
            p.count = 0;
            p.doneAt = null;
        }
    }

    get running() {
        return this.startAt !== null && !this.winner;
    }

    // 這一位現在在不在畫面裡（倒數前要兩位都在）
    present(side, nowMs) {
        return nowMs - this.players[side].seenAt <= 300;
    }

    // people：這一格找到的人 [{ box（畫面上看到的位置）, landmarks（33 點，鏡頭原始畫面的座標） }]；width、height：鏡頭畫面的像素
    update(nowMs, people, width, height) {
        const got = assignPlayers(people, { left: this.players.left.box, right: this.players.right.box });
        const events = [];
        for (const side of SIDES) {
            const p = this.players[side];
            const person = got[side];
            if (person) {
                p.box = person.box;
                p.seenAt = nowMs;
            } else if (nowMs - p.seenAt > LOST_MS) {
                p.box = null;
            }
            p.processed = p.pipeline.process(person ? person.landmarks : null, nowMs, width, height);
            if (this.winner) continue;      // 上一格就分出勝負了
            const r = p.tracker.update(p.processed, nowMs);
            if (this.startAt === null) continue;
            const shy = r && r.count && r.count.missed;
            if (shy && shy.start * 1000 >= this.startAt) events.push({ type: 'miss', side });
            const count = p.tracker.items.length - p.base;
            if (count <= p.count) continue;
            p.count = count;
            events.push({ type: 'rep', side, n: count });
            if (count >= this.target) p.doneAt = nowMs;
        }
        // 兩位都看完這一格才決定誰贏
        const done = this.winner ? [] : SIDES.filter(side => this.players[side].doneAt !== null);
        if (done.length) {
            this.winner = done.length === SIDES.length ? 'tie' : done[0];
            events.push({ type: 'win', side: this.winner, ms: nowMs - this.startAt });
        }
        return events;
    }

    // 比賽結果那一句：「左邊贏！10 下用了 23.4 秒；右邊做了 8 下」、「平手！兩位都用 23.4 秒做完 10 下」
    resultLine() {
        if (!this.winner) return '';
        if (this.winner === 'tie') return '平手！兩位都用 ' + secondsText(this.players.left.doneAt - this.startAt) + '做完 ' + this.target + ' 下';
        const w = this.players[this.winner], other = this.winner === 'left' ? 'right' : 'left';
        return SIDE_NAMES[this.winner] + '贏！' + this.target + ' 下用了 ' + secondsText(w.doneAt - this.startAt) + '；'
            + SIDE_NAMES[other] + '做了 ' + this.players[other].count + ' 下';
    }
}
