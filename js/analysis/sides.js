// 弓箭步左右比一比（12/24，docs/benchmark.md 第 2 項：Tonal、Hinge Health 都量左右對不對稱）
//   左腳在前、右腳在前各蹲多深，淺的那一邊是深的那一邊的幾 %
//
// 為什麼不用膝蓋的角度：側面拍時遠的那隻腳被擋住，角度是猜的。MM-Fit 的一般人（沒有哪一邊比較弱），
//   MediaPipe 量到左右差到 34°，會冤枉人；改看屁股往下多少（腿長的幾 %），不管哪隻腳在前，量的都是同一個屁股。
//   一般人淺的那一邊是深的幾 %：側面 19 組最少 92%、面對手機 68 組最少 81%（docs/mmfit.md「弓箭步左右比一比」）
//   模擬的人左右真的蹲得不一樣（手機四種高度、四個角度），量到的和真的差不到 3%
// 捷徑：不到 80% 才說一邊比較淺，差一成多的不說。要等有「左右真的不一樣」的人錄影，才知道能不能說得更細
import { hipPoints } from './front-count.js';
import { P } from '../skeleton/landmarks.js';

export const SIDES = {
    EVEN: 80,          // 淺的那一邊是深的幾 % 以上算差不多
    MIN_REPS: 3,       // 兩邊都至少 3 下才比
    BEFORE_MS: 800,    // 站直時屁股多高：開始往下的前後這段時間最高的地方
    AFTER_MS: 150,
    KEEP_MS: 16000
};

// 這一格哪隻腳在前、多明顯：左腳在前是正的、右腳在前是負的（腿長的幾倍）；看不到腿是 null。leg：站直的腿長（畫面高度的比例）
//   兩個線索加起來（12/27）：
//     膝蓋高低：蹲下去時後腳的膝蓋靠近地面、前腳的比較高，從哪個方向拍都一樣
//     腳踝：面對手機時，前腳比較靠近鏡頭，在畫面上比較低（背對手機時反過來）；側面看腳踝在面向的方向上誰比較前面
//   為什麼要兩個一起看：以前只看腳踝，手機放得低、人站得斜的時候兩隻腳差不多高，看不出來。真人 62 組裡只有 24 組前 6 下就看得出左右各 3 下。
//     兩個線索常常互補：有的人只看膝蓋會全部看成同一隻腳，加上腳踝就都對；有的人剛好相反
//   MM-Fit 一左一右輪流做的 626 下，MediaPipe 看對 74% → 92%、YOLO 89% → 94%。沒拿來調的 REHAB24-6（有標哪隻腳在前）324 下，看對 253 → 294 下，看錯的一樣 30 下
// 捷徑：側面拍時一隻腳被另一隻擋住，骨架自己會把左右腳認反（大約一成多），這裡救不回來
export function leadBy(pose, leg) {
    const at = k => pose.landmarks[P[k]], [lk, rk, la, ra, ls, rs] = ['LEFT_KNEE', 'RIGHT_KNEE', 'LEFT_ANKLE', 'RIGHT_ANKLE', 'LEFT_SHOULDER', 'RIGHT_SHOULDER'].map(at);
    if (![lk, rk, la, ra, ls, rs].every(Boolean) || !(leg > 0)) return null;
    const knees = rk.y - lk.y;
    const ankles = pose.view.view === 'front' ? (la.y - ra.y) * (ls.x >= rs.x ? 1 : -1) : (la.x - ra.x) * (pose.view.facing || 0) * pose.width / pose.height;
    return (knees + ankles) / leg;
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
        this.track.push({ t: timeMs, y: hip.hip, lead: leadBy(pose, leg) });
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
        const seen = during.filter(i => y[i] > top + (low - top) * 0.6).map(i => pts[i].lead).filter(Number.isFinite).sort((a, b) => a - b), lead = seen[seen.length >> 1];
        return { lead: lead > 0 ? 'LEFT' : lead < 0 ? 'RIGHT' : null, drop: Math.round((low - top) / leg * 100) };
    }
}

const NAME = { LEFT: '左腳', RIGHT: '右腳' };
export const leadName = item => (item && Object.prototype.hasOwnProperty.call(NAME, item.lead) ? NAME[item.lead] : null);
const isCount = v => Number.isInteger(v) && v > 0 && v <= 10000;

// 整組：{ left: { n（幾下）, drop（平均往下腿長的幾 %） }, right }；有一邊不到 min 下是 null
export function sidesOf(items, min = SIDES.MIN_REPS) {
    const of = lead => {
        const list = items.filter(r => r.lead === lead && Number.isFinite(r.drop) && r.drop > 0);
        return list.length < min ? null : { n: list.length, drop: Math.round(list.reduce((s, r) => s + r.drop, 0) / list.length) };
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
