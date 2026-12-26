// 伏地挺身從哪個方向拍都數得到（12/22）：看肩膀離手多高數次數
//
// 為什麼：網站用手肘的角度數。正面、斜前面拍時手臂朝著鏡頭，畫面上的角度被壓扁，數不到；
//   側面拍時，真人連續做常常手肘還沒伸直（140°）就往下，也漏掉
//   MM-Fit 真人的伏地挺身 65 組，剛好數對的 MediaPipe 21 → 64 組、YOLO 30 → 65 組，都沒有多數；
//   Mendeley 正面、斜側面拍的 96 段，MediaPipe 數到 63 → 867 下
// 做法：手撐在地上不動，往下時肩膀離手越來越近，這個從哪個方向都看得到
//   高度 = 看得到的手腕的平均 y − 兩邊肩膀的平均 y（畫面座標往下是正的），取最近 SMOOTH_MS 的平均
//   撐直的高度 H0 = 最近 KEEP_MS 裡「手撐在地上」那些格子的第 95 百分位
//   從最高點掉下去超過 DROP × H0 算往下；回來超過掉下去的一半（也至少 DROP × H0；放低到 0.1～0.17 會多數一組）算一下
//     看的是「掉多少、回來多少」，不是固定的高度：累了以後沒撐到最直，照樣數得到
//   DROP：12/22 先用 MM-Fit w00～w08 的 27 組試，0.15～0.35 都一樣好，先取 0.3；
//     後來發現網站自己的示範動作（手肘彎到 89°，剛好到位）肩膀只掉 29%，公開影片的人都做得比較深才看不出來，改成 0.2
//     （手肘彎到約 105°，和側面拍「有彎下去」的標準差不多）。怎麼試的、改之前改之後的數字在 docs/mmfit.md「任何方向都數」
// 什麼時候不算（休息、起身、走動時肩膀也會上上下下；MM-Fit 休息的片段 29 分鐘，多數的下數和以前一樣）：
//   - 這一下裡手腕動得比肩膀多（HANDS）：伏地挺身是手不動、肩膀在動
//   - 手沒有撐在地上（onFloor）：站著時手腕比腳踝高很多；撐著時手腕在畫面上不會比腳踝高
//     腳比手靠近手機時（斜後面拍）例外：手比較遠，在畫面上會比腳踝高，改看腿是不是平的（12/23，模擬的人找到的）
//   - 手撐在椅子、桌子上（12/27）：手比腳高，可是身體是斜的一直線，也算撐著（incline.js；要從側面拍）
// 只數次數：深度、姿勢還是要側面拍才看得準（js/analysis/pushup.js 把兩邊合起來）

import { P, MIN_VISIBILITY } from '../skeleton/landmarks.js';
import { leaning } from './incline.js';

export const PRESS = {
    DROP: 0.2,
    BACK: 0.5,
    HANDS: 1,
    TOP: 0.1,        // 離最高點不到這麼多都還算撐著：一下從離開這裡開始算，兩下之間撐著休息的時間不算進去
    // 手腕最多可以比腳踝高多少（H0 的比例）：手機放歪一點時，側面拍的手和腳會一高一低，留一點
    // 看不到腳踝時看膝蓋；都看不到時，手腕要比屁股低 HIP 以上（站著時手腕差不多在屁股的高度）
    //   真的伏地挺身（MM-Fit 640 下）手腕都比腳踝低 17% 以上；休息時多數的大多比腳踝高 46% 以上
    ANKLE: -0.1, KNEE: -0.2, HIP: 0.3,
    // 腿是平的：屁股到腳踝（看不到看膝蓋）左右差是上下差的這麼多倍以上。站著、手撐膝蓋喘氣、弓箭步不到 0.1，蹲著手撐地 0.7，
    //   伏地挺身斜後面 45° 以內都有 1.1 以上（模擬的人，手機放地上到櫃子上、2～3 公尺）
    FLAT: 1
};
export const SMOOTH_MS = 150;          // 去掉偵測跳動。照時間不照格數：手機比較慢（每秒 10 格）時，快的動作才不會被抹平
export const KEEP_MS = 20000;          // 撐直的高度看最近 20 秒（和 front-count.js 一樣）
// 手撐在地上要看多久，才知道撐直有多高：照時間不照格數（12/23）
//   以前是「15 格」，每秒 30 格時是半秒；手機慢到每秒 6 格時要 2.5 秒，第一下就漏掉（MM-Fit 65 組只有 36 組全對，都少 1 下）
//   一格最多算 STEP_MS：中間沒看到人的時間不算進去。每秒 30 格時還是 15 格，結果一模一樣
export const READY_MS = 480;
const STEP_MS = 250;
const MIN_SAMPLES = 3;                 // 再慢也要有這麼多格：只看一、兩格，偵測跳一下就會量錯
export const MIN_REP_MS = 500;         // 太快的不算（偵測跳動），和角度計次一樣
export const MAX_REP_MS = 12000;       // 太久的不算：中間多半是停下來休息、換姿勢
export const LOST_MS = 3000;           // 看不到人這麼久：不知道中間發生什麼，進行中的那一下作廢
const START_MS = 300;                  // 這一下剛開始的這段時間還撐著（onFloor）
const EDGE = 0.1;                      // 手腕可以超出畫面這麼多：手機放地上時，手掌常常貼著畫面最下緣（MM-Fit w00～w02 就是）
// 手腕、腳踝、膝蓋的可信度放寬：手腕只當作不動的參考點（0.1～0.65 結果差不多），腳踝、膝蓋只用來看手是不是撐在地上
const LOOSE = 0.5;

const near = (q, edge) => Number.isFinite(q?.x) && Number.isFinite(q.y) && q.x >= -edge && q.x <= 1 + edge && q.y >= -edge && q.y <= 1 + edge;
const mean = list => list.reduce((a, b) => a + b, 0) / list.length;
const lastOf = list => list[list.length - 1];      // 不用 .at(-1)：iOS 15.4 以前沒有
const middle = list => [...list].sort((a, b) => a - b)[list.length >> 1];
const range = list => Math.max(...list) - Math.min(...list);

// 一格的點 → { height（肩膀離手腕多高）, wrist, shoulder, flat（腿在畫面上是平的嗎，看不到是 null）, legs（腳踝、膝蓋、屁股的 y，看不到是 null） }
//   肩膀或手腕看不到是 null；aspect：畫面寬 ÷ 高（點的座標是比例，要換算才知道平不平）
export function pressPoints(landmarks, aspect = 1) {
    if (!Array.isArray(landmarks)) return null;
    const seen = (list, edge, least) => list.map(i => landmarks[i]).filter(q => near(q, edge) && q.visibility >= least);
    const at = (...args) => seen(...args).map(q => q.y);
    const shoulders = at([P.LEFT_SHOULDER, P.RIGHT_SHOULDER], 0, MIN_VISIBILITY);
    const wrists = at([P.LEFT_WRIST, P.RIGHT_WRIST], EDGE, LOOSE);
    if (shoulders.length < 2 || !wrists.length) return null;
    const leg = (...ids) => {
        const v = at(ids, 1, LOOSE);
        return v.length ? mean(v) : null;
    };
    const middleOf = (...ids) => {
        const v = seen(ids, 1, LOOSE);
        return v.length ? { x: mean(v.map(q => q.x)), y: mean(v.map(q => q.y)) } : null;
    };
    const hip = middleOf(P.LEFT_HIP, P.RIGHT_HIP), foot = middleOf(P.LEFT_ANKLE, P.RIGHT_ANKLE) || middleOf(P.LEFT_KNEE, P.RIGHT_KNEE);
    const flat = hip && foot ? Math.abs(hip.x - foot.x) * aspect >= PRESS.FLAT * Math.abs(hip.y - foot.y) : null;
    const wrist = mean(wrists), shoulder = mean(shoulders);
    return { height: wrist - shoulder, wrist, shoulder, flat, lean: leaning(landmarks, aspect),
        legs: { ANKLE: leg(P.LEFT_ANKLE, P.RIGHT_ANKLE), KNEE: leg(P.LEFT_KNEE, P.RIGHT_KNEE), HIP: leg(P.LEFT_HIP, P.RIGHT_HIP) } };
}

// 手是不是撐在地上：list 是幾格的 { wrist, legs, flat }，h0 是撐直的高度；照腳踝、膝蓋、屁股的順序，用第一個過半格子看得到的
//   腳比手靠近手機時手在畫面上比較高：腿是平的、手又比屁股低一截，也是撐在地上
//   手比屁股低多少只看剛開始（還撐直）的 START_MS：往下時屁股也跟著往下，在最低點停一下的人整下的中間值就不夠了
export function onFloor(list, h0) {
    const below = (part, of = list) => {
        const v = of.filter(x => x.legs[part] !== null).map(x => (x.wrist - x.legs[part]) / h0);
        return v.length && v.length * 2 >= of.length ? middle(v) : null;
    };
    if (list.filter(x => x.lean).length * 2 > list.length) return true;      // 撐在桌子、椅子上（incline.js）
    const first = list.filter(x => !(x.t > list[0].t + START_MS));
    if (list.filter(x => x.flat).length * 2 > list.length && below('HIP', first) >= PRESS.HIP) return true;
    for (const part of ['ANKLE', 'KNEE', 'HIP']) if (below(part) !== null) return below(part) >= PRESS[part];
    return false;
}

// update(landmarks, timeMs) 每一格呼叫（看不到人時 landmarks 是 null），回傳 { ratio（這一格的高度是撐直的幾成，量不到是 null）,
//   posed（手撐在地上）, rep（剛數到的一下） }；rep：{ start（離開最高點）, bottom（最低）, end（回來一半以上）, minRatio }，時間都是毫秒
export class PressCounter {
    constructor() {
        this.reset();
    }

    reset() {
        this.recent = [];      // 最近 SMOOTH_MS 的每一格（平滑用）
        this.track = [];       // 最近 KEEP_MS 平滑後的每一格 { t, height, wrist, shoulder, legs, floor }
        this.clearLow();
    }

    // 從現在的高度重新找最高點。手肘那邊已經數了這一下時也叫這個：同一下不要再數
    clearLow() {
        this.top = null;       // 這一輪的最高點 { h, t（最後一次還在最高點附近的時間） }
        this.low = null;       // 往下中：{ start, bottom, h（最低） }
    }

    // 撐直的高度：手撐在地上那些格子的第 95 百分位；不夠時是 null
    // 只看撐在地上的格子：剛按「開始」時人還在手機旁邊，手臂在畫面上很長，會讓前幾下數不到
    fullHeight() {
        const on = this.track.filter(x => x.floor);
        if (on.length < MIN_SAMPLES || on.reduce((ms, x) => ms + x.step, 0) < READY_MS) return null;
        const v = on.map(x => x.height).sort((a, b) => a - b);
        return v[Math.min(v.length - 1, Math.floor(v.length * 0.95))];
    }

    // 這段時間（毫秒）手撐著不動、是肩膀在動嗎；量得到的格子太少時不知道（true：不擋）
    handsStill(from, to) {
        const part = this.track.filter(x => x.t >= from && x.t <= to);
        return part.length < 3 || range(part.map(x => x.wrist)) <= PRESS.HANDS * range(part.map(x => x.shoulder));
    }

    // from（毫秒）到現在，肩膀下去了、還沒回來一半：手肘量到伸直也不可能是真的（pushup.js）
    // 只和這一下裡面的最高、最低比，不看撐直的高度：那個量錯時，側面拍的手肘才不會跟著數不到
    // 最多往回看 MAX_REP_MS：趴著往後挪、手機被移動以後，以前比較高的那一格不會一直留著，後面每一下都數不到（12/23）
    stillLow(from) {
        const last = this.track.length ? lastOf(this.track).t : 0;
        const v = this.track.filter(x => x.t >= Math.max(from, last - MAX_REP_MS)).map(x => x.height);
        if (v.length < 3) return false;
        const high = Math.max(...v), low = Math.min(...v);
        return high - low > PRESS.DROP * high && lastOf(v) - low < PRESS.BACK * (high - low);
    }

    // 手撐在桌子、椅子上（incline.js），肩膀下去了、還沒回來：手肘量到伸直也不可能是真的（pushup.js）
    // 趴在地上時用 stillLow 就好；撐桌子時手肘在最低點常常跳一下，一下算成兩下（REHAB24-6 的 1 號，61 下裡 3 下 → 1 下）
    leaningLow() {
        const v = this.low ? this.track.filter(x => x.t >= this.low.start) : [];
        return v.filter(x => x.lean).length * 2 > v.length;
    }

    // from（毫秒）以後，肩膀有沒有再往下過；量得到的格子太少時不知道（true：不擋）
    dropped(from) {
        const v = this.track.filter(x => x.t >= from).map(x => x.height);
        if (v.length < 3) return true;
        let high = v[0];
        return v.some(h => {
            high = Math.max(high, h);
            return high - h > PRESS.DROP * high;
        });
    }

    update(landmarks, timeMs, aspect = 1) {
        const out = { ratio: null, posed: false, rep: null };
        const now = pressPoints(landmarks, aspect);
        if (!now) return out;
        if (this.track.length && timeMs - lastOf(this.track).t > LOST_MS) this.clearLow();
        this.recent.push({ ...now, t: timeMs });
        while (this.recent[0].t <= timeMs - SMOOTH_MS) this.recent.shift();
        const avg = key => mean(this.recent.map(r => r[key]));
        // step：這一格代表多久（和上一格隔多久；第一格不知道，算每秒 30 格的）
        const step = this.track.length ? Math.max(0, Math.min(STEP_MS, timeMs - lastOf(this.track).t)) : 33;
        const row = { t: timeMs, step, height: avg('height'), wrist: avg('wrist'), shoulder: avg('shoulder'), legs: now.legs, flat: now.flat, lean: now.lean };
        // 這一格手是不是撐在地上（用這一格自己的高度當單位）
        row.floor = row.height > 0 && onFloor([row], row.height);
        this.track.push(row);
        while (this.track[0].t < timeMs - KEEP_MS) this.track.shift();
        const h0 = this.fullHeight();
        if (h0 === null) return out;
        out.ratio = row.height / h0;
        out.posed = row.floor;
        out.rep = this.step(row.height, h0, timeMs);
        return out;
    }

    // 這一格的高度 h：剛好完成一下時回傳那一下，不然是 null
    step(h, h0, timeMs) {
        if (!this.low) {
            // 偵測跳一下的高點不當作最高點：最多比撐直高一成
            if (!this.top || h >= this.top.h) this.top = { h: Math.min(h, h0 * (1 + PRESS.TOP)), t: timeMs };
            else if (h >= this.top.h - PRESS.TOP * h0) this.top.t = timeMs;
            else if (h < this.top.h - PRESS.DROP * h0) this.low = { start: this.top.t, bottom: timeMs, h };
            return null;
        }
        const low = this.low;
        if (h < low.h) {
            low.h = h;
            low.bottom = timeMs;
            return null;
        }
        if (h <= low.h + Math.max(PRESS.DROP * h0, PRESS.BACK * (this.top.h - low.h))) return null;
        this.low = null;
        this.top = { h, t: timeMs };
        const ms = timeMs - low.start;
        if (ms < MIN_REP_MS || ms > MAX_REP_MS || !this.handsStill(low.start, timeMs)
            || !onFloor(this.track.filter(x => x.t >= low.start), h0)) return null;
        return { start: low.start, bottom: low.bottom, end: timeMs, minRatio: low.h / h0 };
    }
}
