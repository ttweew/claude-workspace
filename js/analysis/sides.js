// 弓箭步左右比一比（12/24，docs/benchmark.md 第 2 項：Tonal、Hinge Health 都量左右對不對稱）
//   左腳在前、右腳在前各蹲多深，淺的那一邊是深的那一邊的幾 %
//
// 為什麼不用膝蓋的角度：側面拍時遠的那隻腳被擋住，角度是猜的。MM-Fit 的一般人（沒有哪一邊比較弱），
//   MediaPipe 量到左右差到 34°，會冤枉人；改看屁股往下多少（腿長的幾 %），不管哪隻腳在前，量的都是同一個屁股。
//   一般人淺的那一邊是深的幾 %：側面 18 組最少 92%、面對手機 53 組最少 81%（docs/mmfit.md「弓箭步左右比一比」）
//   模擬的人左右真的蹲得不一樣（手機四種高度、四個角度），量到的和真的差不到 3%
// 捷徑：不到 80% 才說一邊比較淺，差一成多的不說。要等有「左右真的不一樣」的人錄影，才知道能不能說得更細
import { hipPoints } from './front-count.js';
import { frontLeg } from './form.js';
import { P, isVisible } from '../skeleton/landmarks.js';

export const SIDES = {
    EVEN: 80,          // 淺的那一邊是深的幾 % 以上算差不多
    MIN_REPS: 3,       // 兩邊都至少 3 下才比
    SURE: 0.8,         // 蹲下去那一段，八成以上的格子都說是同一隻腳在前，才算知道
    FEET: 0.03,        // 面對手機：前腳比較靠近鏡頭，在畫面上比較低。差不到腿長的 3% 分不出來（手機放在地上時兩腳幾乎一樣高）
    BEFORE_MS: 800,    // 站直時屁股多高：開始往下的前後這段時間最高的地方
    AFTER_MS: 150,
    KEEP_MS: 16000
};

// 現在哪隻腳在前：側面看腳踝（form.js 的 frontLeg）；面對手機看哪隻腳踝在畫面上比較低（背對手機時反過來）。看不出來是 null
//   leg：站直的腿長（畫面高度的比例）
export function leadLeg(pose, leg) {
    if (pose.view.view !== 'front') return frontLeg(pose, pose.view.facing);
    const at = k => pose.landmarks[P[k]], [la, ra, ls, rs] = ['LEFT_ANKLE', 'RIGHT_ANKLE', 'LEFT_SHOULDER', 'RIGHT_SHOULDER'].map(at);
    if (![la, ra, ls, rs].every(isVisible)) return null;
    const gap = (la.y - ra.y) * (ls.x >= rs.x ? 1 : -1);
    return Math.abs(gap) < SIDES.FEET * leg ? null : gap > 0 ? 'LEFT' : 'RIGHT';
}

// 做一下的期間記屁股多高、哪隻腳在前；做完算出這一下（tracker.js）
export class SideMeter {
    constructor(workoutId) {
        this.on = workoutId === 'lunge';
        this.clear();
    }

    clear() {
        this.track = [];
    }

    // leg：站直的腿長（正面也數那邊一直在量，front-count.js 的 leg）；還不知道是 null
    add(pose, timeMs, leg) {
        const hip = this.on && pose && leg > 0 ? hipPoints(pose.landmarks) : null;
        if (!hip) return;
        this.track.push({ t: timeMs, y: hip.hip, lead: leadLeg(pose, leg) });
        while (this.track[0].t < timeMs - SIDES.KEEP_MS) this.track.shift();
    }

    // 剛做完的一下（時間是秒）→ { lead（'LEFT'、'RIGHT'；看不出來是 null）, drop（屁股往下腿長的幾 %） }；量不到是 null
    take(item, leg) {
        const start = item.start * 1000, end = item.end * 1000, pts = this.track;
        // 前後各一格平均：一格跳一下不會變成最低點
        const y = pts.map((p, i) => { const w = pts.slice(Math.max(0, i - 1), i + 2); return w.reduce((s, q) => s + q.y, 0) / w.length; });
        const pick = (from, to) => pts.map((p, i) => (p.t >= from && p.t <= to ? i : -1)).filter(i => i >= 0);
        const up = pick(start - SIDES.BEFORE_MS, start + SIDES.AFTER_MS), during = pick(start, end);
        if (!up.length || during.length < 3 || !(leg > 0)) return null;
        const top = Math.min(...up.map(i => y[i])), low = Math.max(...during.map(i => y[i]));
        if (!(low > top)) return null;
        // 蹲下去六成以上的那一段才看哪隻腳在前：剛跨出去、收回來時腳還在半空中
        const seen = during.filter(i => y[i] > top + (low - top) * 0.6).map(i => pts[i].lead).filter(Boolean);
        const left = seen.filter(s => s === 'LEFT').length / (seen.length || 1);
        return { lead: !seen.length ? null : left >= SIDES.SURE ? 'LEFT' : left <= 1 - SIDES.SURE ? 'RIGHT' : null, drop: Math.round((low - top) / leg * 100) };
    }
}

const NAME = { LEFT: '左腳', RIGHT: '右腳' };
export const leadName = item => (item && Object.prototype.hasOwnProperty.call(NAME, item.lead) ? NAME[item.lead] : null);
const isCount = v => Number.isInteger(v) && v > 0 && v <= 10000;

// 整組：{ left: { n（幾下）, drop（平均往下腿長的幾 %） }, right }；有一邊不到 3 下是 null
export function sidesOf(items) {
    const of = lead => {
        const list = items.filter(r => r.lead === lead && Number.isFinite(r.drop) && r.drop > 0);
        return list.length < SIDES.MIN_REPS ? null : { n: list.length, drop: Math.round(list.reduce((s, r) => s + r.drop, 0) / list.length) };
    };
    const left = of('LEFT'), right = of('RIGHT');
    return left && right ? { left, right } : null;
}
// 存在運動紀錄裡的（只在這台裝置）：以前的沒有、被改過的不用
export function savedSides(s) {
    const x = s && s.sides, ok = p => p && isCount(p.n) && isCount(p.drop) && p.drop <= 200;
    return x && ok(x.left) && ok(x.right) ? x : null;
}
// 淺的那一邊是深的幾 %；shallow：不到 EVEN 時是哪一邊淺（'LEFT'、'RIGHT'），差不多是 null
export function compareSides({ left, right }) {
    const ratio = Math.round(Math.min(left.drop, right.drop) / Math.max(left.drop, right.drop) * 100);
    return { ratio, shallow: ratio >= SIDES.EVEN ? null : left.drop < right.drop ? 'LEFT' : 'RIGHT' };
}
// 詳細分析那一列右邊的短字
export const shortSides = x => { const { shallow } = x ? compareSides(x) : {}; return x ? (shallow ? NAME[shallow] + '比較淺' : '差不多') : null; };
// 總結的那一句
export function sidesLine(x) {
    const { ratio, shallow } = compareSides(x), part = (name, p) => name + '在前 ' + p.n + ' 下，屁股往下腿長的 ' + p.drop + '%';
    return '左右比一比：' + part('左腳', x.left) + '；' + part('右腳', x.right) + '。'
        + (shallow ? NAME[shallow] + '在前比較淺，只有' + NAME[shallow === 'LEFT' ? 'RIGHT' : 'LEFT'] + '的 ' + ratio + '%' : '差不多');
}
