// 智慧課表換到下一項之後，什麼時候開始數（12/23）：人一到位就開始，不用等
// 為什麼：以前固定等 6 秒。用模擬的人照課表做一遍，換好姿勢馬上做的人每次都會少：伏地挺身、弓箭步少 1～2 下，棒式少算 3～5 秒；
//   MM-Fit 真人 62 組弓箭步從頭看，624 下只數到 503 下
// 做法：
//   趴著做的（伏地挺身、棒式）：換過去馬上看。計次自己會等人趴好、撐起來才算（pushup.js、reps.js 的 HoldTimer），站著趴下去不會算進去
//   站著做的（弓箭步）：從地上爬起來膝蓋彎了又直，看起來就像一下，所以要先站直
//   深蹲換弓箭步：還沒聽到換動作、多做的那一下深蹲也像弓箭步，看腳分：深蹲兩腳不動，弓箭步會踩出去（counts）
// 捷徑：手機放在地上、面對手機做弓箭步時，腳往前踩在畫面上看不出來，深蹲換過來的第一下會少算（只檢查第一下，不會一直少）

import { hipPoints } from './front-count.js';
import { torsoAngle } from './calibrate.js';
import { P, poseSide } from '../skeleton/landmarks.js';

const LYING = ['pushup', 'plank'];
export const STAND_MS = 300;   // 站直這麼久才算站起來了（爬起來的途中有一兩格看起來也是直的）
const TILT = 25;               // 上身和鉛直線差不到幾度
// 屁股離腳踝至少是上身（或肩寬，取長的）的幾倍：Mendeley 25 位真人站直時 1.1～1.7；蹲著、坐著約 0.7，面對手機趴著約 0.3
//   不看膝蓋：爬起來到一半膝蓋還彎著就開始看也沒關係，計次要先看到人站直過，才會算下一下
const LEGS = 0.9;
// 兩腳的位置（左腳踝到右腳踝）從換過去到這一下最低點，移動不到上身長的這麼多：腳沒動，是深蹲
//   MM-Fit：真人的深蹲 775 下有 95% 在這以下；弓箭步每組第一下 124 組只有 2 組
const FEET = 0.12;
const FIRST_MS = 250, LOW_MS = 100;   // 換過去的前 0.25 秒（剛站起來，腳還在原地）、最低點前後 0.1 秒，各取中間值
const KEEP_MS = 12000;                // 一下最多這麼久（reps.js），更早的不用留（換過去之後可能先休息幾分鐘）

const known = v => typeof v === 'number' && Number.isFinite(v);
const middle = list => [...list].sort((a, b) => a - b)[list.length >> 1];
const average = list => ({ x: middle(list.map(f => f.x)), y: middle(list.map(f => f.y)), long: middle(list.map(f => f.long)) });
const long = (pose, m) => Math.max(m.torso, m.wide * pose.width / pose.height);   // 上身長，正面趴著時肩寬比較長（畫面高度的比例）

// 這一格是不是站直的
export function isUpright(pose) {
    const m = pose && hipPoints(pose.landmarks);
    if (!m || !known(m.leg) || m.torso <= 0) return false;
    const tilt = torsoAngle(pose, poseSide(pose));
    return known(tilt) && Math.abs(tilt) < TILT && m.leg >= LEGS * long(pose, m);
}

export class StepStart {
    // prev → next：從哪一項換到哪一項（網站的動作代號）；now：換過去的時間（毫秒）
    constructor(prev, next, now) {
        this.open = LYING.includes(next);
        this.at = now;
        this.upSince = null;
        this.check = prev === 'squat' && next === 'lunge';   // 第一下要不要檢查腳
        this.first = [];       // 剛換過去時兩腳的位置
        this.feet = [];        // 之後每一格兩腳的位置
    }

    // 每一格：pose 是骨架處理的結果（沒有人是 null）。回傳 true：這一格要給計次看
    update(pose, now) {
        if (this.check) this.watch(pose, now);
        if (this.open) return true;
        this.upSince = isUpright(pose) ? this.upSince ?? now : null;
        this.open = this.upSince !== null && now - this.upSince >= STAND_MS;
        return this.open;
    }

    watch(pose, now) {
        const m = pose && hipPoints(pose.landmarks);
        if (!m) return;
        const a = pose.landmarks[P.LEFT_ANKLE], b = pose.landmarks[P.RIGHT_ANKLE];
        const at = { t: now, x: (a.x - b.x) * pose.width / pose.height, y: a.y - b.y, long: long(pose, m) };
        if (now - this.at <= FIRST_MS) this.first.push(at);
        this.feet.push(at);
        while (now - this.feet[0].t > KEEP_MS) this.feet.shift();
    }

    // 剛做完的這一下算不算（rep：reps.js 的一下，時間是秒）。只檢查換過去之後的第一下
    counts(rep) {
        if (!this.check) return true;
        this.check = false;
        const low = this.feet.filter(f => Math.abs(f.t - rep.bottom * 1000) <= LOW_MS);
        if (!this.first.length || !low.length) return true;     // 沒看到腳：照算
        const from = average(this.first), to = average(low);
        return Math.hypot(to.x - from.x, to.y - from.y) >= FEET * from.long;
    }
}
