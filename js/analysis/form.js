// 動作錯誤判斷：做動作時常見的錯誤，偵測到就把那段骨架標紅、畫面上方顯示紅字、用語音提醒
//
// 從側面看得出來的錯誤（網站要求側面拍）：
//   深蹲：上身太前傾、腳跟離地
//   伏地挺身、棒式：腰塌下去、屁股太高（肩、髖、腳踝沒有一直線）
//   弓箭步：上身前傾、前膝超過腳尖
// 正對手機才看得到的（12/24）：
//   深蹲：膝蓋往內夾（docs/knees.md）
//
// 為了不誤報：錯誤要持續 0.4 秒才顯示，恢復 0.6 秒才收起來（偵測跳一格不會閃）；
// 只在動作進行中檢查（例如深蹲蹲下去時才看上身前傾，站直時不看）
// 門檻依一般健身教學訂的，要請組員實際做做看再調整（docs/roadmap.md）

import { hasKnees } from './front-count.js';
import { P, isVisible, poseSide } from '../skeleton/landmarks.js';
import { bodyTilt } from './reps.js';
import { leaning } from './incline.js';

export const FORM_HOLD = { showMs: 400, hideMs: 600 };
// 紅字、紅線什麼時候可以開始出現（12/23，tracker.js 決定）：正在做這一下時馬上（showMs），準備、起身時不出現
//   以前只看有沒有趴著：趴下去準備、做完起身時屁股本來就會翹高，MM-Fit 真人的伏地挺身 65 組裡
//   MediaPipe 50 組、YOLO 57 組跳出總結裡沒有的「屁股太高」。只多等一下擋不住：起身時一半超過 1.2 秒，最長 2.5 秒
//   棒式沒有在計時的時候（趴好了、還沒一直線，或撐到一半跑掉）還是要說，等久一點：準備、起身大多在這之前就結束了
export const HOLD_WAIT_MS = 2500;

const pt = (pose, id) => ({ x: pose.landmarks[P[id]].x * pose.width, y: pose.landmarks[P[id]].y * pose.height });
const seen = (pose, ...ids) => ids.every(id => isVisible(pose.landmarks[P[id]]));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// 上身和垂直線的夾角（度）：0 是上身直立，90 是上身水平；看不到肩或髖時回傳 null
// tilt：個人校正量到的「站直時上身和畫面垂直線的夾角」（手機放歪的角度，見 calibrate.js），先扣掉
export function torsoLean(pose, side, tilt = 0) {
    if (!seen(pose, side + '_SHOULDER', side + '_HIP')) return null;
    const s = pt(pose, side + '_SHOULDER'), h = pt(pose, side + '_HIP');
    if (h.y - s.y <= 0) return Math.atan2(Math.abs(s.x - h.x), Math.abs(s.y - h.y)) * 180 / Math.PI;
    return Math.abs(Math.atan2(s.x - h.x, h.y - s.y) * 180 / Math.PI - tilt);
}

// 身體一直線的程度：髖部離「肩到腳踝的直線」多遠，以這條線的長度為 1
// 正數：髖部在線的下面（腰塌下去）；負數：在線的上面（屁股翹起來）
// 約 0.07 是身體彎 16°、0.09 是彎 20°
// end：直線的另一端，跪姿（kneeling）時是膝蓋：膝蓋著地，身體的直線是肩、髖、膝
export function hipSag(pose, side, end = 'ANKLE') {
    if (!seen(pose, side + '_SHOULDER', side + '_HIP', side + '_' + end)) return null;
    const s = pt(pose, side + '_SHOULDER'), h = pt(pose, side + '_HIP'), a = pt(pose, side + '_' + end);
    const len = dist(s, a);
    if (len < 1) return null;
    // 線的法向量，取 y 往下（畫面的下面）的那個方向
    let nx = -(a.y - s.y) / len, ny = (a.x - s.x) / len;
    if (ny < 0) { nx = -nx; ny = -ny; }
    return ((h.x - s.x) * nx + (h.y - s.y) * ny) / len;
}

// 跪姿（12/14，MM-Fit w19 跪姿伏地挺身）：膝蓋著地時小腿翹起來或平貼地面，肩、髖、腳踝本來就不在一條線上，
//   以前看肩到腳踝，MediaPipe 把跪姿的 27 下全部說成塌腰（docs/mmfit.md）。跪姿時身體的直線改看肩到膝蓋
// 怎麼認得跪姿（MM-Fit 65 組伏地挺身 × 兩個模型，每一組趴著的格子；跪姿 3 組、標準 62 組，見 docs/mmfit.md）：
//   這一格：看得到的膝蓋（髖、膝、腳踝的角度）都小於 below 度
//     兩腳都要看：YOLO 趴著時常把膝蓋的點放到地板上（看截圖確認過），標準伏地挺身的膝蓋也量到 90～120°。
//     只看一腳（130°）的話，YOLO 標準 60 組裡 10 組有兩成以上的時間被當成跪姿；兩腳都看、120°：剩 2 組
//     120°：跪姿的膝蓋 71～81°（每一組的中位數），MediaPipe 標準 159～177°；
//     130° 時 YOLO 標準有一組 63% 的時間被當成跪姿，110° 時 YOLO 跪姿只有 87～95% 的時間認得出來
//   膝蓋彎著要持續才算跪姿：最近 ms 毫秒趴著的格子（至少 minFrames 格）share 以上看起來跪著；
//     不夠（YOLO 的膝蓋跳來跳去、剛跪下去）就不確定，塌腰、屁股太高先不判斷
//     1.5 秒、8 成：跪姿 3 組（兩個模型）96～100% 的時間認得出來；標準的 MediaPipe 59 組最多 10%（趴下、起身前後真的跪著）、YOLO 60 組最多 29%
//     minFrames 5：慢的手機每秒約 5 格，1.5 秒有 7 格
//   這一格膝蓋伸直就馬上看肩到腳踝（和以前一樣）：從跪姿把腳伸直變成棒式的那一下，塌腰要馬上判斷
//     （EC3D 有一段跪著開始、伸直只撐了 0.3 秒就塌腰：等 1.5 秒的話這一下抓不到）
//   maxBend：跪著時身體彎超過 50°（屁股快到膝蓋正上方）是手、膝著地準備或起身，不是在做，先不判斷
//     MM-Fit w19 跪姿 3 組 × 兩個模型：做的時候（每一下的開始到結束）最多彎 27～45°（截圖看得出屁股抬高），
//     開始前、做完起身時最多 49～78°。45° 和 50° 算出來的結果一樣，取 50° 讓做的時候多留一點
// 腳放低的跪法（12/27）：膝蓋著地，腳尖踩地或小腿只翹一點（離地 10～45°），膝蓋彎不到 below 那麼多
//   以前當成腳伸直：伏地挺身每一下都說塌腰、AI 只給 1～37 分，棒式側面拍從頭到尾 0 秒。練習卡教人跪著做，照著做的人卻被說錯
//   MM-Fit 的跪姿小腿都翹很高，看不出來；照練習卡一種一種模擬才找到（docs/drills-check.md）
//   low：膝蓋在 below～low 之間，兩條線（肩到腳踝、肩到膝蓋）都歪、歪同一邊才算歪，取比較輕的
//     模擬的人（8 個方向 × 4 種手機高度 × 小腿 4～45°，256 種）：伏地挺身被冤枉的 768 下裡 323 → 0 下，棒式計不到時間的 179 → 0 種
//     155°：跪著、身體打直時，膝蓋彎不到 25° 的話，肩到腳踝那條線只歪十幾度，不到塌腰的 16°，照舊看腳踝就好。150° 時斜著拍還有 4 種會閃紅字
//     真人用腳尖撐的伏地挺身（MM-Fit 621 下、Mendeley 1,405 下）：塌腰、太高的下數一下都沒有變
//     代價：腳尖撐著、膝蓋跟著腰一起掉到快碰地的，和跪著分不出來，寧可不說。EC3D 的腰塌 30 次裡抓到 16 → 15 次（docs/ec3d.md）
//   捷徑：只用在 MediaPipe。YOLO 的膝蓋常放到地板上，用了反而少抓做錯的（重練 AI，沒看過的人猜對 2469 → 2441 下），
//     所以用 YOLO 時，腳放低的跪姿還是會被說塌腰；YOLO 的膝蓋變準了再一起改
export const KNEEL = { below: 120, low: 155, ms: 1500, share: 0.8, minFrames: 5, maxBend: 50 };

// 看得到的膝蓋是不是都彎到 limit 度以下；兩個膝蓋都看不到回傳 null
function kneesUnder(pose, limit) {
    const knees = [pose.angles.LEFT_KNEE, pose.angles.RIGHT_KNEE].filter(a => typeof a === 'number' && Number.isFinite(a));
    return knees.length ? knees.every(a => a < limit) : null;
}
// 這一格看起來是不是跪著：小腿翹起來的；連腳放低的也算（用 YOLO 時不看）
export const kneelingNow = pose => kneesUnder(pose, KNEEL.below);
const kneelingLow = pose => (pose.family === 'yolo' ? null : kneesUnder(pose, KNEEL.low));

// 跪姿要持續（見上面的 KNEEL）：回傳 true（跪姿）、false（標準，或沒有趴著）、null（還不確定）
export class KneelState {
    constructor() {
        this.reset();
    }

    reset() {
        this.recent = [];   // 最近 1.5 秒趴著、看得到膝蓋的格子 { t, kneel }
    }

    // now：這一格看起來跪著嗎（measure 的 kneelNow：沒有趴著、看不到膝蓋是 null）
    update(now, timeMs) {
        if (now !== null && now !== undefined) this.recent.push({ t: timeMs, kneel: now });
        while (this.recent.length && timeMs - this.recent[0].t > KNEEL.ms) this.recent.shift();
        // 沒有趴著、看不到膝蓋、這一格膝蓋伸直：不是跪姿
        if (!now) return false;
        const n = this.recent.length;
        const k = this.recent.filter(r => r.kneel).length;
        return n >= KNEEL.minFrames && k >= KNEEL.share * n ? true : null;
    }
}

// 腳跟離地（10/24 改）：腳跟的點比「這一下開始前站直時」往上移多少，以站直時的小腿長為 1
// 以前看「腳跟比腳尖高多少」：換一個人就不準（10/20 實測受測者 A 正常深蹲就有 22～44%，比 B 故意墊腳的 23～26% 還大）；
// 腳尖的點蹲低時常被擋住、位置亂跳。手機不動時，深蹲的腳跟應該一直貼地，往上移就是離地
// 每一下用開始前站直的那 1 秒（膝蓋 > 150°）的中位數當基準：人換了位置、手機被碰過，下一下就重新量
//   站直 12/22 跟著計次的門檻（squat.js 的 STAND）從 160° 放寬到 150°：有些人整組都沒站到 160°，以前沒有基準、每一下都不判斷
//   Mendeley 做出來的腳跟離地抓到 60% → 70%，做對的誤報 13 → 14 下（253 下）；ALEX-GYM-1 教練評的抓到 37 → 38 下、誤報 52 → 54 下（209 下）
export const HEEL_BASE = { standKnee: 150, ms: 1000, minFrames: 5 };
// 腳跟往上移超過小腿長的 60%：人不可能這樣墊腳（墊腳尖時腳跟大約抬高 10 公分，約是小腿長的 4 分之 1），
//   是點跳掉或追到別人，這一格不判斷（12/14，③ 減少腳跟離地的誤報）
//   Mendeley 做對的深蹲，報腳跟離地的那幾下看截圖：一段追到後面另一個人（算出來 220%）、一段點跳掉（138%）
//   試算：ALEX-GYM-1 教練評「腳掌沒貼地」的 49 下照樣抓到 38 下，評「貼地」的誤報 58 → 52 下（211 下）；
//   Mendeley 做對的深蹲 15 → 11 下、做錯的 23 → 20 下。50% 時 ALEX 少抓 2 下，80% 時誤報少得比較少，取 60%
export const HEEL_MAX = 0.6;
// 持續這麼久都超過 HEEL_MAX：不是點跳掉，是人在畫面上換了位置，站直時記下來的高度不能用了，這一下剩下的時間都不判斷（12/23）
//   ALEX-GYM-1 有幾段蹲下去時整個人往後移，膝蓋才彎一點，腳跟就「升高」小腿的一半：誤報 61 → 58 下（205 下），抓到的一樣 39／51 下
//   超過一格就整下不判斷的話，Mendeley 做出來的腳跟離地少抓 15 下（蹲很深時腳跟的點本來就會跳），所以要持續
const HEEL_LOST_MS = 150;
// 左右兩邊的肩膀、屁股在畫面上離太開（軀幹長的 3 成以上）時不判斷：正面拍，或蹲到最低時骨架歪掉、左右一高一低，這時候腳跟的點也不準
//   12/23 拍攝方向改成站著時不看上下差（view.js），蹲到底不會再跳成正面，這一條留著以前的上下差：
//   拿掉的話 ALEX-GYM-1 教練評「貼地」的誤報 54 → 62 下（205 下），多抓到的只有 1 下
export const HEEL_SPREAD = 0.3;
const median = list => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
// 捷徑：跟「這一下開始前站直的時候」比，從頭到尾都踮著腳的人看不出來（12/28 模擬的人試過，5 下抓到 0 下；蹲下去才踮的三種演法都抓得到）。
//   要看得出來，得知道腳掌平放是什麼樣子；腳跟、腳尖在畫面上的高低每個人差太多（10/20 A 正常蹲也差小腿的 22～44%），等有很多人的站姿再做
export class HeelBase {
    constructor() {
        this.reset();
    }

    reset() {
        this.standing = [];   // 最近 1 秒站直的格子 { t, side, y（腳跟）, shank（小腿長） }
        this.base = null;     // 這一下的基準 { side, y, shank, odd（從什麼時候開始高得不合理）, lost（基準不能用了，這一下不判斷） }
    }

    // side：看得比較清楚的那一側；回傳腳跟往上移多少（站直時的小腿長為 1，往下是負數）
    // 站直、還沒有基準（一開始就蹲著、站直的時間不到 5 格）、看不到那幾個點、正面拍、換了一側時回傳 null（不判斷）
    update(pose, side, timeMs) {
        const knee = pose.angles[side + '_KNEE'];
        if ((pose.view && (pose.view.view === 'front' || pose.view.spread >= HEEL_SPREAD)) || knee === null || knee === undefined
            || !seen(pose, side + '_HEEL', side + '_ANKLE', side + '_KNEE')) return null;
        const heel = pt(pose, side + '_HEEL');
        if (knee > HEEL_BASE.standKnee) {
            // 站直：記下來（只留最近 1 秒）；下一次蹲下去時重新取基準
            this.standing.push({ t: timeMs, side, y: heel.y, shank: dist(pt(pose, side + '_KNEE'), pt(pose, side + '_ANKLE')) });
            while (timeMs - this.standing[0].t > HEEL_BASE.ms) this.standing.shift();
            this.base = null;
            return null;
        }
        if (!this.base) {
            const recent = this.standing.filter(s => s.side === side && timeMs - s.t <= HEEL_BASE.ms);
            if (recent.length < HEEL_BASE.minFrames) return null;
            this.base = { side, y: median(recent.map(s => s.y)), shank: median(recent.map(s => s.shank)) };
        }
        if (this.base.side !== side || !(this.base.shank >= 1)) return null;
        const up = (this.base.y - heel.y) / this.base.shank;
        if (up <= HEEL_MAX) this.base.odd = null;
        else if (timeMs - (this.base.odd ??= timeMs) >= HEEL_LOST_MS) this.base.lost = true;
        return this.base.lost || up > HEEL_MAX ? null : up;
    }
}

// 兩條線都歪、歪同一邊才算歪，取比較輕的；一條往上、一條往下是 0；有一條看不到就不知道
const milder = (a, b) => (!has(a) || !has(b) ? null : a * b <= 0 ? 0 : Math.abs(a) < Math.abs(b) ? a : b);

// 弓箭步的前腳：面向的方向上，腳踝比較前面的那一腳；facing：1 面向畫面右邊、-1 左邊、0 看不出來
export function frontLeg(pose, facing) {
    if (!facing || !seen(pose, 'LEFT_ANKLE', 'RIGHT_ANKLE')) return null;
    return (pt(pose, 'LEFT_ANKLE').x - pt(pose, 'RIGHT_ANKLE').x) * facing >= 0 ? 'LEFT' : 'RIGHT';
}

// 前膝超過腳尖多少：面向的方向上，膝蓋比腳尖前面多少，以小腿長度為 1（沒超過是負數）
export function kneePastToe(pose, side, facing) {
    if (!facing || !seen(pose, side + '_KNEE', side + '_ANKLE', side + '_FOOT_INDEX')) return null;
    const knee = pt(pose, side + '_KNEE');
    const shank = dist(knee, pt(pose, side + '_ANKLE'));
    if (shank < 1) return null;
    return (knee.x - pt(pose, side + '_FOOT_INDEX').x) * facing / shank;
}

// 趴著時身體朝著鏡頭（拍攝方向的比值超過這個，約斜 45° 以上，view.js）：肩、髖、腳踝在畫面上擠在一起，看不出直不直，不判斷塌腰、屁股太高
//   12/23 模擬的人面對手機撐棒式，姿勢是對的，也會畫紅線說「屁股太高」「塌腰」；棒式一樣用這個決定計不計時（workouts.js）
export const LINE_WIDE = 0.45;

// 膝蓋往內夾（12/24，面對手機的深蹲）：兩膝的左右距離比兩腳踝窄幾成（0.25 是窄 25%；做對的膝蓋會往外開，是負數）
//   只比左右，和手機放多高、人站多遠沒有關係；要正對手機才看得到，側面、斜側面回傳 null
//   怎麼訂、考了多準：docs/knees.md（tools/knees.mjs 重算）
//   為什麼是 0.25（12/27 以前是 0.15）：站直的時候，膝蓋在屁股和腳踝中間，兩膝本來就比兩腳踝窄兩成多（REHAB26 五個人 0.73～0.82 倍）。
//     蹲下去還這麼窄，才是膝蓋沒有往外打開
//     REHAB26（5 個人、3 支手機、物理治療師標的），正面拍：做對的 276 下，誤報從 50 下降到 5 下（以前大多是同一個人，他的膝蓋本來就比腳窄 18%）；
//     故意內夾的 56 下照樣抓到 33 下（以前 34）。EC3D 故意內夾的 23 下，22 → 18 下（少的是同一位，夾得比較輕）；
//     其他標「做對」的真人（Mendeley、Zenodo）763 下、沒標對錯的一般人（MM-Fit）585 下，一下都沒有報
// 捷徑：和「自己平常的樣子」沒有比。膝蓋平常打得很開的人（REHAB26 第 5 位，兩膝是兩腳的 1.5 倍）故意內夾也只到差不多寬，抓不到
export const CAVE = 0.25;
const FEET_APART = 0.2;   // 兩腳踝至少離肩寬的兩成：腳併在一起時，差一兩個像素比例就差很多，不看
export function kneesIn(pose) {
    if (!pose.view || pose.view.view !== 'front') return null;
    if (!seen(pose, 'LEFT_SHOULDER', 'RIGHT_SHOULDER', 'LEFT_KNEE', 'RIGHT_KNEE', 'LEFT_ANKLE', 'RIGHT_ANKLE')) return null;
    const gap = part => pt(pose, 'LEFT_' + part).x - pt(pose, 'RIGHT_' + part).x;
    // 左右照肩膀的方向：膝蓋靠到交叉時是負的，不會又變回「很開」
    const wide = gap('SHOULDER'), dir = Math.sign(wide) || 1, feet = dir * gap('ANKLE');
    return feet > FEET_APART * Math.abs(wide) ? 1 - dir * gap('KNEE') / feet : null;
}

// 每一格先算好要用的數字，規則只要比門檻；phoneTilt：個人校正的手機傾斜角度
// heel（腳跟往上移多少）要看前面的格子，由 FormChecker 的 HeelBase 填上；這裡先是 null
export function measure(pose, phoneTilt = 0) {
    const side = poseSide(pose);
    const facing = pose.view ? pose.view.facing : 0;
    const front = frontLeg(pose, facing);
    const knees = [pose.angles.LEFT_KNEE, pose.angles.RIGHT_KNEE].filter(a => a !== null && a !== undefined);
    const tilt = bodyTilt(pose.landmarks, pose.width, pose.height, side);
    // 趴著，或手撐在桌子、椅子上（incline.js）：身體斜 45° 以上，以前塌腰、屁股太高都沒有檢查，成績單卻寫「沒有偵測到錯誤」，AI 也沒有分數（12/27）
    //   真人手撐桌子（REHAB24-6，10 個人，側面）：做對的沒有多說錯一下，做錯的多抓到 3 下塌腰（27 → 30 下）；門檻都沒有動
    const lying = (tilt !== null && tilt <= 45) || leaning(pose.landmarks, pose.width / pose.height);
    const line = !(pose.view && pose.view.ratio > LINE_WIDE);
    return {
        side,
        lean: torsoLean(pose, side, phoneTilt),
        // 身體一直線的程度：標準的看肩到腳踝（sag）、跪姿看肩到膝蓋（sagKnee）
        //   跪不跪要看前面的格子：FormChecker 的 KneelState 決定之後，把 sag 換成要看的那一個（kneel 也由它填上）
        //   站著的動作不看（深蹲蹲下去膝蓋也是彎的）
        sag: line ? hipSag(pose, side) : null,
        sagKnee: lying && line ? hipSag(pose, side, 'KNEE') : null,
        kneelNow: lying ? kneelingNow(pose) : null,
        kneelLow: lying ? kneelingLow(pose) : null,
        kneel: false,
        heel: null,
        kneePast: front ? kneePastToe(pose, front, facing) : null,
        cave: kneesIn(pose),
        low: false,     // 面對手機數的這一下，屁股下去了還沒回來（FormChecker.update 填上）
        front,
        knee: knees.length ? Math.min(...knees) : null,
        lying
    };
}

// 每個動作的規則：
//   text：畫面上的紅字；speech：語音唸的（短一點）；short：每一下的提示裡的簡稱；parts：要標紅的部位
//   again、easy（12/24，docs/benchmark.md 第 5、8 項）：講了一次還是一樣，第二次換一種說法；第三次就請人先做簡單一點的
//     換說法的句子取自深蹲的研究（Kushner 等人，2015：肚臍對著正前方、腳抓住地板、把地板撐開、像箭一樣直）和教練影片（docs/coach-notes.md：夾屁股、後膝直直往下）
//     「注意身體」還是「注意往外的效果」哪一種學得好：2021 年的整理說往外的好，2024 年把沒發表的也算進去重算，幾乎沒有差（docs/standards.md）。
//     所以不是把說法全換掉，是一種說不通就換另一種
//     說要怎麼做，不說「不要怎樣」：以前弓箭步說「前膝不要超過腳尖」，聽到的人不知道該怎麼辦
//   active(m)：這個時候要不要檢查；bad(m)：是不是做錯了（數字算不出來時當作沒錯）
//   front：面對手機才看得到的（12/24）：只在正面、屁股下去的時候檢查，記到只數次數的那一下（tracker.js）；AI 模型的特徵不放（features.js）
//   feet：要看腳跟、腳尖（11/21）：用沒有這些點的模型（YOLO）時不判斷，畫面和總結寫出來（js/ai/models.js 的能力表）
//   why：說出原因用（10/19）：label 量的是什麼、value(m) 換成人看得懂的數字（度或 %）、limit 門檻（同樣的單位）
//     只用來顯示，判斷還是看 bad；value 和 bad 用同一個數字、只是換單位（tests/form.test.mjs 檢查兩邊一致）
const gt = (v, limit) => v !== null && v > limit;
const lt = (v, limit) => v !== null && v < limit;
const has = v => v !== null && v !== undefined && Number.isFinite(v);
// 身體一直線的程度（hipSag，以肩到腳踝的長度為 1）換成「身體彎了幾度」：髖部在中間時，彎的角度約 2·atan(2·偏離)
// 0.07 → 16°、0.09 → 20°（和 hipSag 上面的說明一樣）
export const bendDegrees = sag => 2 * Math.atan(2 * sag) * 180 / Math.PI;
export const SAG = 0.07, PIKE = 0.09;
// 腳跟離地：腳跟比站直時往上移多少（以小腿長為 1，見 HeelBase）。12/23 從 0.14 改成 0.12：
//   ALEX-GYM-1 的影格用網站自己的 AI 重算（docs/alexgym.md），教練說腳掌沒貼地的 56 下抓到 29 → 38 下，說貼地的 239 下誤報 15 → 21 下；
//   分成前 175 下、後 120 下各看一次，兩半都是多抓 15～17 個百分點、多誤報 2～3 個百分點。0.10 時誤報跳到 41 下
//   以前以為誤報 28%，不敢調低：那是作者自己算的骨架，不是網站的 AI
// 10/20 實測，每一下持續 0.4 秒的最大值：受測者 B 正常深蹲 −0.04～0.04、故意墊腳 0.15～0.24（完全分得開）；
// 受測者 A 正常 0.05～0.20、故意 0.11～0.26（有重疊，A 離鏡頭比較遠、小腿在畫面上只有約 80 像素，也可能正常蹲時腳跟真的有抬一點）；
// 教練影片 4（鏡頭不動）0～0.06。10/24 取比 B 故意墊腳最小的 0.15 低一點的 0.14；0.12 時正常蹲（B）還有約 0.08 的餘裕
// 以前（腳跟比腳尖高、0.55）兩個人故意墊腳都 0／10
const HEEL = 0.12;
const PLANK_RULES = [
    { id: 'sag', short: '塌腰', text: '腰塌下去了，收緊腹部', speech: '收緊腹部', again: '夾緊屁股', easy: '先跪著做', parts: ['torso', 'thigh'], active: m => m.lying, bad: m => gt(m.sag, SAG),
      why: { label: '腰往下彎', unit: '°', value: m => has(m.sag) ? bendDegrees(m.sag) : null, limit: bendDegrees(SAG) } },
    { id: 'pike', short: '屁股太高', text: '屁股太高，身體要成一直線', speech: '屁股放低', again: '身體像一支箭一樣直', easy: '先跪著做', parts: ['torso', 'thigh'], active: m => m.lying, bad: m => lt(m.sag, -PIKE),
      why: { label: '屁股往上翹', unit: '°', value: m => has(m.sag) ? bendDegrees(-m.sag) : null, limit: bendDegrees(PIKE) } }
];
export const FORM_RULES = {
    free: [],
    squat: [
        { id: 'lean', short: '上身前傾', text: '上身太前傾，胸口挺起來', speech: '胸口挺起來', again: '肚臍對著正前方', easy: '先蹲淺一點', parts: ['torso'], active: m => lt(m.knee, 130), bad: m => gt(m.lean, 50),
          why: { label: '上身前傾', unit: '°', value: m => m.lean, limit: 50 } },
        // 提示 12/5 照教練影片改（docs/coach-notes.md）：本來寫「重心放在腳跟」；教練說重心在腳掌中間，太後面會往後倒
        { id: 'heel', short: '腳跟離地', text: '腳跟離地了，重心放在腳掌中間', speech: '腳跟踩穩', again: '用整個腳掌抓住地板', easy: '先蹲淺一點', parts: ['foot'], feet: true, active: m => lt(m.knee, 150), bad: m => gt(m.heel, HEEL),
          why: { label: '腳跟比站直時高', unit: '%', value: m => has(m.heel) ? m.heel * 100 : null, limit: HEEL * 100 } },
        { id: 'cave', short: '膝蓋內夾', text: '膝蓋往內夾了，往腳尖的方向打開', speech: '膝蓋往外打開', again: '用腳把地板往兩邊撐開', easy: '先蹲淺一點', parts: ['knees'], front: true, active: m => m.low, bad: m => gt(m.cave, CAVE),
          why: { label: '兩膝比兩腳窄', unit: '%', value: m => has(m.cave) ? m.cave * 100 : null, limit: CAVE * 100 } }
    ],
    pushup: PLANK_RULES,
    plank: PLANK_RULES,
    lunge: [
        { id: 'lean', short: '上身前傾', text: '上身保持直立，不要往前倒', speech: '上身挺直', again: '後面的膝蓋直直往下', easy: '先蹲一半', parts: ['torso'], active: m => lt(m.knee, 140), bad: m => gt(m.lean, 30),
          why: { label: '上身前傾', unit: '°', value: m => m.lean, limit: 30 } },
        { id: 'knee', short: '膝超過腳尖', text: '前膝超過腳尖了，步伐跨大一點', speech: '步伐跨大一點', again: '往正下方蹲', easy: '先蹲一半', parts: ['frontShank'], feet: true, active: m => lt(m.knee, 130), bad: m => gt(m.kneePast, 0.1),
          why: { label: '前膝比腳尖前面', unit: '%', value: m => has(m.kneePast) ? m.kneePast * 100 : null, limit: 10 } }
    ]
};

// 第幾次講這個錯要說哪一句：先講身體怎麼做、再換一種說法、還是不行就先做簡單一點的；講完從頭來
//   kneel：已經跪著做了，不用再叫他跪著
export function cueWords(rule, times, kneel = false) {
    const words = [rule.speech, rule.again, kneel ? '' : rule.easy].filter(Boolean);
    return words[(Math.max(1, times) - 1) % words.length];
}

// 說出原因：「上身前傾 58°，超過 50° 算上身前傾」；% 是以小腿長為 100%
// value 算不出來（看不到那幾個點）時回傳空字串，只顯示紅字
export function whyText(rule, value) {
    if (!rule.why || !has(value)) return '';
    const n = v => Math.round(v) + rule.why.unit;
    return rule.why.label + ' ' + n(value) + '，超過 ' + n(rule.why.limit) + ' 算' + rule.short;
}

// 錯誤代號 → 簡稱（例如 lean → 上身前傾）；不同動作的同一個代號簡稱相同
// 用 Map：紀錄裡的代號可能被改過，'constructor' 這種名字查一般物件會查到 JavaScript 內建的東西
const SHORT = new Map();
for (const rules of Object.values(FORM_RULES)) for (const r of rules) SHORT.set(r.id, r.short);
export const errorShort = id => SHORT.get(id) || String(id);
// 某個動作的某條規則（找不到回傳 null）；動作、代號都可能來自被改過的紀錄，先比對清單
// （不用 Object.hasOwn：iOS 15.0～15.3 沒有，網站支援 iOS 15 以上）
export function errorRule(workoutId, id) {
    const rules = Object.prototype.hasOwnProperty.call(FORM_RULES, workoutId) ? FORM_RULES[workoutId] : [];
    return rules.find(r => r.id === id) || null;
}

// 側面看得到的錯誤：AI 只判斷側面拍的那一下，特徵、標記、訓練資料都用這一份
//   面對手機才看得到的（front，12/24 膝蓋內夾）不放進去：多一欄、多一種標記，現在的模型就讀不懂；AI 也沒有這種例子可以學
export const sideRules = workoutId => (Object.prototype.hasOwnProperty.call(FORM_RULES, workoutId) ? FORM_RULES[workoutId].filter(r => !r.front) : []);

// 這一下看得到這種錯嗎（12/24）：面對手機的錯（膝蓋內夾）要正對手機、看了膝蓋的那一下；其他的錯要側面看得到姿勢的那一下
//   id 是 'good'（這一下應該是做對的）時：至少看了一種才算數
//   實測報表、模型對照用：看不到的不算漏掉，也不算「沒有說錯」
export function canSee(workoutId, id, rep) {
    const knees = hasKnees(rep), side = !!rep && rep.front !== true;
    if (id === 'good') return side || knees;
    const rule = errorRule(workoutId, id);
    return !!rule && (rule.front ? knees : side);
}

// 用沒有腳跟、腳尖的模型時，這個動作哪些錯誤判斷不了（規則的 feet）：回傳簡稱的清單（例如 ['腳跟離地']）
// 有腳的模型、或這個動作沒有要看腳的規則時回傳空陣列
export function unjudgedRules(workoutId, feet) {
    if (feet) return [];
    const rules = Object.prototype.hasOwnProperty.call(FORM_RULES, workoutId) ? FORM_RULES[workoutId] : [];
    return rules.filter(r => r.feet).map(r => r.short);
}

// 部位 → 要標紅的骨架連線（33 點的編號）；side：看得比較清楚的那一側，front：弓箭步的前腳
export function redPairs(parts, m) {
    const pairs = [];
    const both = (a, b) => ['LEFT', 'RIGHT'].forEach(s => pairs.push([P[s + '_' + a], P[s + '_' + b]]));
    for (const part of parts) {
        if (part === 'torso') { both('SHOULDER', 'HIP'); pairs.push([P.LEFT_SHOULDER, P.RIGHT_SHOULDER], [P.LEFT_HIP, P.RIGHT_HIP]); }
        else if (part === 'thigh') both('HIP', 'KNEE');
        else if (part === 'knees') { both('HIP', 'KNEE'); both('KNEE', 'ANKLE'); }
        else if (part === 'foot') { both('ANKLE', 'HEEL'); both('HEEL', 'FOOT_INDEX'); both('ANKLE', 'FOOT_INDEX'); }
        else if (part === 'frontShank' && m.front) pairs.push([P[m.front + '_KNEE'], P[m.front + '_ANKLE']], [P[m.front + '_ANKLE'], P[m.front + '_FOOT_INDEX']]);
    }
    return pairs;
}

// 每一格更新；錯誤要持續 showMs 才顯示、恢復 hideMs 才收起來
export class FormChecker {
    constructor(workoutId) {
        this.rules = FORM_RULES[workoutId] || [];
        this.reset();
    }

    reset() {
        this.clear();
        this.tilt = 0;   // 個人校正的手機傾斜角度（tracker.js 校正好之後設定）
    }

    // 看不到人時：每條規則重新開始、腳跟的基準重新量；個人校正的手機傾斜不清掉
    // （10/24 安全複查找到：以前連手機傾斜一起清成 0，校正好之後 AI 漏掉一格，這次運動剩下的時間前傾都沒扣掉手機歪的角度；
    //  校正只做一次，不會再補回來）
    clear() {
        // on：持續 showMs 了（記到這一下的錯誤看這個）；shown：畫面上正在顯示
        this.states = new Map(this.rules.map(r => [r.id, { badSince: null, goodSince: null, on: false, shown: false }]));
        this.last = null;
        // 有腳跟離地這條規則的動作（深蹲）才記站直時腳跟的位置
        this.heel = this.rules.some(r => r.id === 'heel') ? new HeelBase() : null;
        // 有塌腰這條規則的動作（伏地挺身、棒式）才看是不是跪姿
        this.kneel = this.rules.some(r => r.id === 'sag') ? new KneelState() : null;
    }

    // pose：pipeline.process 的結果（沒有人時為 null）
    // waitMs：錯誤要持續這麼久才開始顯示（至少 showMs）；Infinity 是不要顯示新的錯誤，已經顯示的照樣等改好才收起來
    // low：面對手機數的這一下，屁股下去了還沒回來（front 的規則只在這時候檢查、顯示，不看 waitMs）
    // 回傳 { errors（現在顯示中的規則）, started（這一格剛出現的規則）, red（要標紅的連線）, m（量到的數字），
    //   bad（這一格真的做錯的規則，記到這一下用；和有沒有顯示無關）, values（這些錯誤現在的數字，說出原因用：規則代號 → 度或 %） }
    update(pose, timeMs, waitMs = 0, low = false) {
        const out = { errors: [], started: [], red: [], m: null, bad: [], values: {} };
        if (!pose || !this.rules.length) {
            if (!pose) this.clear();
            return out;
        }
        const m = measure(pose, this.tilt);
        m.low = low;
        if (this.heel) m.heel = this.heel.update(pose, m.side, timeMs);
        if (this.kneel) {
            m.kneel = this.kneel.update(m.kneelNow, timeMs);
            // 跪姿看肩到膝蓋；還不確定是不是跪姿、跪著彎太多（準備、起身）時，塌腰、屁股太高先不判斷；膝蓋彎一半（腳放低的跪姿）兩條線都看
            if (m.kneel === null) m.sag = null;
            else if (m.kneel) m.sag = has(m.sagKnee) && Math.abs(bendDegrees(m.sagKnee)) <= KNEEL.maxBend ? m.sagKnee : null;
            else if (m.kneelLow) m.sag = milder(m.sag, m.sagKnee);
        }
        out.m = m;
        for (const rule of this.rules) {
            const st = this.states.get(rule.id);
            const bad = rule.active(m) && rule.bad(m);
            if (bad) {
                st.goodSince = null;
                if (st.badSince === null) st.badSince = timeMs;
                if (timeMs - st.badSince >= FORM_HOLD.showMs) st.on = true;
                if (st.on && !st.shown && timeMs - st.badSince >= (rule.front ? 0 : waitMs)) {
                    st.shown = true;
                    out.started.push(rule);
                }
            } else {
                st.badSince = null;
                if (st.on) {
                    if (st.goodSince === null) st.goodSince = timeMs;
                    if (timeMs - st.goodSince >= FORM_HOLD.hideMs) st.on = st.shown = false;
                }
            }
            // 紅字在姿勢改好之後還會多留 hideMs（免得一閃一閃），那段不算做錯
            if (st.on && bad) out.bad.push(rule);
            if (st.shown) {
                out.errors.push(rule);
                out.red.push(...redPairs(rule.parts, m));
            }
            const v = (st.shown || (st.on && bad)) && rule.why ? rule.why.value(m) : null;
            if (has(v)) out.values[rule.id] = v;
        }
        return out;
    }
}
