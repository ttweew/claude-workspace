// 正面也數（12/14）：深蹲、弓箭步面對鏡頭時，看屁股在畫面上往下多少數次數
//
// 為什麼：網站用膝蓋的角度數，正面拍時大腿朝著鏡頭，畫面上的角度被壓扁，照設計不數（reps.js）；
//   但蹲下去時屁股會往下，這個從正面也看得清楚。很多人會很自然地面對手機做（MM-Fit 的深蹲全部、Mendeley 的斜側面幾乎都是）
// 做法（12/22 起）：站直時記下屁股的位置（top）和腿長；屁股往下超過腿長的 drop → 開始一下，從最低點回來 BACK 以上 → 算一下。
//   不看角度，所以只數次數（沒有深度、姿勢）。腳踝只有站直時要看得到，拿來量腿長
// 以前（12/14～12/22）看「屁股離腳踝多高」，問題都在腳踝：弓箭步做到最低時後腳被前腳擋住、前腳踩出畫面；站著踢腿、把腳往後拉
//   會被當成蹲下去；從手機旁邊走到定位以後，站直的高度還記著在手機旁邊的樣子，前 20 秒一下都數不到
//   MM-Fit 弓箭步 62 組剛好的：MediaPipe 51 → 58 組、YOLO 55 → 59 組；深蹲 64 組：63 → 64、63 → 63 組；Zenodo 226 下：196 → 224 下
//   組間休息 29 分鐘多數的（弓箭步）：MediaPipe 22 → 4 下、YOLO 20 → 5 下
// 門檻是只看 MM-Fit w00～w08 選好、記下來，才看 w09～w20；人換位置、前傾、走路的處理是看過全部資料和模擬的人以後才加的
//   （docs/mmfit.md「深蹲、弓箭步：看屁股往下多少」、tests/front-count.test.mjs 的「合成的人走來走去」）
// 蹲得比較淺的人（12/27，docs/rehab24.md）：以前深蹲要往下 25% 才算，大約是膝蓋彎到 105°。REHAB26 有兩個人蹲到 107～113° 就起來，
//   側面拍照樣數，面對手機 500 下只數到 153 下。放低到 16%（膝蓋大約 120°）。16%～25% 這一段多兩個條件，休息時才不會跟著多數：
//   腳動了就不是深蹲（PLANTED）；上半身要還立著，不是彎腰撿東西（UPRIGHT）。25% 以上的照舊，以前數得到的不會變少
//   REHAB26 面對手機 1,258 下：剛好數到 839 → 1,142 下，加上「停住」（HELD）是 1,172 下。
//   MM-Fit 深蹲 64 組剛好的（64、63 組）、休息 29 分鐘多數的（5、3 下）都沒有變，Zenodo 224 → 226 下
// 捷徑：蹲得很淺（不到 drop）的數不到；蹲下去撿東西（腳沒動、上身立著）和真的一下分不出來

import { P, MIN_VISIBILITY } from '../skeleton/landmarks.js';

// 屁股要往下腿長的幾成才算蹲下去；鍵是網站的動作代號。數字和 12/9 選的一樣（那時候寫成「剩站直的 75%、80%」）
//   MM-Fit w00～w08 弓箭步試過 0.08～0.25，深蹲試過 0.13～0.3，都一樣準，所以留原本的
//   弓箭步 12/27 從 0.2 改成 0.16，和深蹲一樣：REHAB24-6 面對手機 72 → 78／88 下，MM-Fit、ALEX-GYM-1、休息時多數的都沒有變差
//   深蹲 12/27 從 0.25 改成 0.16：在 REHAB26 上選的（0.10～0.25 試十個）：再低，數到的只多一點點，休息時多數的開始變多
// deep：往下這麼多才算蹲得夠低：開始看膝蓋有沒有內夾、深度計的圈才滿、才寫「站直」（12/27 以前的 drop，照舊）
//   站著的時候，每個人的膝蓋都比腳踝窄兩成多（REHAB26 五個人都是 0.73～0.82 倍），蹲淺就看會冤枉人
// legs：腿縮短的至少要是屁股往下的幾倍（moved）
// down、up 是深度計畫圈用的（depth-gauge.js）：站直當作 1，down 是圈滿、up 是圈空
const rule = (drop, legs, deep = drop) => ({ drop, deep, legs, down: 1 - deep, up: 0.95 });
export const HIP_RULES = { squat: rule(0.16, 0.4, 0.25), lunge: rule(0.16, 0, 0.2) };

// 正面數的時候畫面上的說明（不是警告：使用者不用改，只是告訴他正面看不到姿勢）
//   12/22 起不寫「正面」：伏地挺身斜前面拍也是只數次數
export const FRONT_INFO = '這個方向只數次數，側身才看得到姿勢';
// 深蹲（12/24）：正對手機還看得到膝蓋有沒有往內夾。說清楚哪個方向看得到什麼，斜著站的人也知道要轉哪一邊
export const KNEE_INFO = '正對手機看膝蓋，側身看蹲多深';
// 記最近幾秒每一格是不是正面拍（js/analysis/reps.js 的 frontFrames）：一下最多 12 秒（MAX_REP_MS），留 20 秒夠用
export const VIEW_KEEP_MS = 20000;

// 正面也數的動作（重播分析的說明用）：深蹲、弓箭步看屁股往下多少，伏地挺身看肩膀離手多高（12/22，press-count.js）
export const FRONT_WORKOUTS = [...Object.keys(HIP_RULES), 'pushup'];
// 只數次數的那一下（rep.front）：提示、重播的表寫這個，和總結「只數次數的 N 下」同一個說法
//   12/22 以前寫「正面（只數次數）」：伏地挺身側面拍、手臂沒拍清楚時也只數次數，寫「正面」就不對了
export const FRONT_REP_TEXT = '只數次數';
// 正對手機、看了膝蓋的那一下（rep.knees，12/24）：沒有內夾要說出來，不是「只數次數」
export const KNEES_OK_TEXT = '膝蓋沒有內夾';
export const hasKnees = rep => !!rep && rep.front === true && Number.isFinite(rep.knees);
export const frontText = rep => (!hasKnees(rep) ? FRONT_REP_TEXT : rep.errors && rep.errors.length ? '只看膝蓋' : KNEES_OK_TEXT);
// 面對手機撐的棒式（12/23，hold.front）：同一個意思，棒式是計時
export const FRONT_HOLD_TEXT = '只計時';

const SMOOTH_MS = 150;            // 最近這麼久的平均：去掉偵測跳動（每秒 30 格時是 5 格，10 格時是 2 格）
const KEEP_MS = 15000;            // 記最近這麼久的每一格（一下最多 MAX_REP_MS）
// 站得最直的那一格從最近 2 分鐘裡挑（每 0.25 秒記一格就夠）：組間坐著休息 1、2 分鐘也記得站直的樣子，
//   坐著動一動不會被當成蹲。比例是和遠近無關的，所以記久一點沒關係
const TALL_MS = 120000, TALL_STEP_MS = 250;
const KNOW_MS = 450;              // 量得到腿長的時間至少這麼久才開始數（看時間，不看格數：慢的手機每秒只有 10 格）
const BACK = 0.75;                // 從最低點回來降的這麼多，算一下（選的時候 0.5～0.85 一樣準；0.92 會漏）
// 回來不到 BACK、但是已經有這麼多，又往下 drop 以上：兩下之間沒有完全站直，這一下在最高的地方結束（12/27）
//   兩腳一直前後分開的弓箭步（分腿蹲）：第一下是從兩腳併攏開始的，起來時屁股本來就比較低。電腦做的人 6 下只數到 1 下，現在 6 下
//   真人的資料裡不會變差：MM-Fit、Zenodo、REHAB 兩份、休息時多數的都一樣；Mendeley 兩支手機少漏 11 下（多半是好幾下黏成一下的）
const AGAIN = 0.5;
const MIN_REP_MS = 500;           // 一下至少要這麼久（和角度計次的 minRepMs 一樣），太快的通常是偵測跳動
const MAX_REP_MS = 12000;         // 超過這麼久沒回來：不是一下（坐下來、換位置），重新開始
const LOST_MS = 3000;             // 這麼久沒看到人：重新開始（可能手機移動過、換了人）
const EDGE = 0.1;                 // 屁股可以超出畫面邊緣一點點
// 站著嗎（standing）
const STILL_MS = 500, STILL = 0.04;     // 最近這麼久，屁股上下不到腿長的這麼多：不動
const TORSO = 0.25, SHOULDER = 0.1;     // 軀幹、肩膀和腿的比例差這麼多以內：同一個姿勢，只是遠近不同
const TURNED_MS = 5000;           // 肩膀對不上（可能轉了身）時，不動這麼久才當作站著；蹲到底停 4 秒的不會被當成站著
const LONG_MS = 2500;             // 蹲下去這麼久還沒回來，才懷疑是人在走動：真的一下很少超過
const SHIFT = 0.1, SHIFT_MS = 150;      // 走動中：姿勢對得上、大小和原來差這麼多、持續這麼久
// 屁股回來了，人卻不是原來的樣子，就不算（moved）。兩個都放得很寬：這時候上身常常還往前傾，軀幹在畫面上比站直時短
const NEARER = 1.25;              // 軀幹、肩膀都變大這麼多倍：是走近，不是蹲
const BENT = 0.3;                 // 軀幹不到開始時的這麼多：彎著腰（撿東西、靠近手機操作），或骨架亂掉
// 蹲到底停住（12/27，standing）：上身前傾，軀幹和腿在畫面上一起變短，比例剛好和站遠一點一樣，以前會當成換了位置，那一下不算。
//   腳沒動（差不到腿長的這麼多）就是蹲著，等他站起來。REHAB24-6 停住的 28 次多半在 0.06 以內；放到 0.1 以上，數到的沒有比較多，
//   手機放地上、人直直往後走時反而會被當成蹲著（腳在畫面上幾乎不動）：模擬 0.06 是 4%、0.1 是 18%，那樣要過 12 秒才數得到
const HELD = 0.06;
// 腳動了：開始往下時兩腳的位置，到最低、到回來，差了腿長的這麼多。REHAB26 真的蹲得淺的 325 下最多 0.05，MM-Fit 休息時走動的 0.26 以上
const PLANTED = 0.2, NEAR_TOP = 0.05;   // NEAR_TOP：屁股離站直的位置還不到腿長的這麼多，都算還沒開始往下（兩下之間挪一下腳沒關係）
// 蹲得淺的（不到 deep），最低時軀幹在畫面上的長度要是開始時的這麼多倍：真的蹲得淺 325 下是 0.49～0.95，彎腰撿東西是 0.14 以下、甚至倒過來，骨架亂掉的 1.1 以上
const UPRIGHT = [0.4, 1.1];
// 站直的位置只認上半身立著的那幾格（12/27，upright）：軀幹至少是站直時的這麼多倍
//   AI 的骨架亂掉時（js/ai/refind.js）常常上下顛倒、屁股跑到頭上。以前會把那裡當成站直的位置，
//   骨架恢復以後再也回不到那麼高，要卡滿 12 秒才放棄，中間每一下都漏掉（Mendeley 有一段連漏 4 下）
//   和同一段影片 YOLO 數到的比，正面、斜面 100 段多對到 6 下、少多算 1 下。試過 0（不是顛倒的就好）、0.25、0.5，0.5 最多
//   也試過「屁股一下子跳很遠」「低超過一條腿」就從頭找：有的變好、有的變差（蹲到底時 AI 也會把人畫成顛倒的，那時候站直的位置是對的），沒有用
const STAND_UP = 0.5;

// 正對手機嗎（12/24，看膝蓋有沒有內夾用）：蹲下去時，肩膀寬至少是站直時腿長的這麼多倍。再斜一點，遠的那隻膝蓋被擋住，模型用猜的，會冤枉人
//   EC3D 的真人轉不同的角度投影：30° 以內全部在 0.34 以上，45° 全部在 0.34 以下
//   Mendeley 同一個人同時用三支手機拍（25 人、兩個模型）：標「做對」的，正對的 656 下留下 568 下，斜 45° 的 540 下留下 189 下；斜 45° 被冤枉的從 13 下變成 1 下
//   不用拍攝方向（view.js，肩寬和軀幹比）：蹲下去上身前傾時軀幹會變短，比值會跳
export const FACING = 0.34;

const clear = q => !!q && q.visibility >= MIN_VISIBILITY && Number.isFinite(q.x) && Number.isFinite(q.y);
const mean = v => v.reduce((a, b) => a + b, 0) / v.length;
const lastOf = v => v[v.length - 1];                 // 不用 .at(-1)：iOS 15.4 以前沒有

// 一格的點（33 點，網站的 pose.landmarks 或錄製檔的原始點）→ 畫面高度、寬度的比例（畫面座標往下是正的）：
//   { hip（兩邊屁股的 y 平均）, torso（屁股離肩膀多高）, wide（肩膀多寬）, leg（屁股離腳踝多高）, ankles（兩隻腳踝的位置） }
//   屁股、肩膀有一個看不清楚是 null。腳踝看得到兩隻取平均、一隻就用那一隻（斜著拍時常常一隻被擋住），都看不到時 leg 是 null；
//   ankles 兩隻都看得到才有，x 乘上 aspect（畫面的寬 ÷ 高），左右、上下才是同一個單位
// 看可信度，不用畫骨架的 isVisible：畫面上的點還要過擋鬼點（ghost.js），可信度要連續高於 0.75 才畫出來；
//   12/14 Zenodo 深蹲有一隻腳踝一直在 0.72～0.76，畫面上不畫，用它就幾乎每一段都量不到
export function hipPoints(landmarks, aspect = 1) {
    if (!Array.isArray(landmarks)) return null;
    const at = i => landmarks[i];
    const hips = [at(P.LEFT_HIP), at(P.RIGHT_HIP)], shoulders = [at(P.LEFT_SHOULDER), at(P.RIGHT_SHOULDER)];
    if (![...hips, ...shoulders].every(clear) || hips.some(q => q.y < -EDGE || q.y > 1 + EDGE)) return null;
    const hip = mean(hips.map(q => q.y));
    // 鏡頭太近時模型腦補的腳常常在畫面外（y > 1），要在畫面裡才算
    const ankles = [at(P.LEFT_ANKLE), at(P.RIGHT_ANKLE)].filter(q => clear(q) && q.x >= 0 && q.x <= 1 && q.y >= 0 && q.y <= 1);
    return {
        hip, torso: hip - mean(shoulders.map(q => q.y)), wide: Math.abs(shoulders[0].x - shoulders[1].x),
        leg: ankles.length ? mean(ankles.map(q => q.y)) - hip : null, feet: ankles.length,
        ankles: ankles.length === 2 ? ankles.map(q => ({ x: q.x * aspect, y: q.y })) : null
    };
}

// 兩隻腳踝移動了多遠（比較遠的那一隻）；左右認反時換過來比；有一邊沒看到是 0
function moveOf(a, b) {
    if (!a || !b) return 0;
    const far = (p, q) => Math.max(Math.hypot(p[0].x - q[0].x, p[0].y - q[0].y), Math.hypot(p[1].x - q[1].x, p[1].y - q[1].y));
    return Math.min(far(a, b), far(a, [b[1], b[0]]));
}

// rule：HIP_RULES 的一組
// update(landmarks, timeMs, aspect) 每一格呼叫（看不到人時 landmarks 是 null；aspect 是畫面的寬 ÷ 高），
//   回傳 { ratio（屁股現在的高度，站直是 1、往下腿長的 25% 是 0.75；量不到是 null）, rep（剛數到的一下） }
//   rep：{ start（離開站直的時間）, bottom（最低）, end（回來）, minRatio（最低的比例） }，時間都是毫秒
export class FrontCounter {
    constructor(rule) {
        this.rule = rule;
        this.reset();
    }

    reset() {
        this.recent = [];         // 最近 SMOOTH_MS 的每一格（平滑用）
        this.track = [];          // 最近 KEEP_MS 平滑後的每一格 { t, hip, torso, wide, leg, still（不動）, high }
        this.legs = [];           // 看得到腳踝的格子（最近 TALL_MS，每 TALL_STEP_MS 一格）
        this.tall = null;         // 裡面站得最直的那一格（比例對照用）
        this.leg = null;          // 站直的腿長
        this.wide = null;         // 最後一次站好時，肩膀寬是腿長的幾倍（斜著站時比較窄）
        this.settled = false;     // 看過站好的樣子了沒
        this.stillSince = null;   // 從什麼時候開始不動
        this.shiftSince = null;   // 從什麼時候開始遠近不一樣
        this.clearLow();
    }

    // 現在這一格有沒有正對手機（FACING）。aspect：畫面的寬 ÷ 高（座標是畫面寬、高的比例，要換成一樣的單位才能比）
    facing(aspect) {
        const row = lastOf(this.track);
        return !!row && this.leg > 0 && row.wide * aspect >= FACING * this.leg;
    }

    // 這一下蹲得夠低了嗎（往下 deep 以上，到站起來為止）：看膝蓋、深度計用
    get deep() {
        return !!this.low && this.low.y - this.top.y > this.rule.deep * this.leg;
    }

    // 這段時間（毫秒）屁股上下動了腿長的幾成（reps.js 的 lifted）；看不清楚、不知道腿多長時是 null
    //   往前多看 0.3 秒：膝蓋彎到門檻以下才算開始，那時候屁股已經往下一點了
    sank(from, to) {
        const hips = this.track.filter(x => x.t >= from - 300 && x.t <= to).map(x => x.hip);
        return this.leg > 0 && hips.length > 3 ? (Math.max(...hips) - Math.min(...hips)) / this.leg : null;
    }

    // 從現在的位置重新找站直的地方。角度計次已經數了這一下（側面拍時蹲下去、轉成正面才站起來）時也叫這個：
    // 還蹲著時從現在的高度往上找，站起來不會又算一下
    clearLow() {
        this.top = null;          // 站直時屁股的位置 { y, t（最後一次在那裡的時間）, leg（那時候的腿長） }
        this.feet = null;         // 還站著的時候，最後一次看到兩隻腳踝在哪裡
        this.low = null;          // 蹲下去中：{ start, bottom, y（最低的位置）, torso（那時候的軀幹長）, seen（看得到腳踝的格子裡最低的 { y, leg, ankles }）,
                                  //   peak（最低以後，起來到最高的那一格） }
    }

    update(landmarks, timeMs, aspect = 1) {
        const out = { ratio: null, rep: null };
        const now = landmarks ? hipPoints(landmarks, aspect) : null;
        if (!now) return out;
        if (this.track.length && timeMs - lastOf(this.track).t > LOST_MS) this.reset();
        const row = this.push(now, timeMs);
        if (!(this.leg > 0)) return out;
        if (this.standing(row)) {
            // 站好的地方就是站直的位置。蹲下去中也一樣：屁股沒回到原來的位置就站好了，是人換了位置（從手機旁邊走到定位）；
            // 但是中間腿真的縮短過（和開始、現在比都少了 deep 以上），就是蹲了一下、站起來時換了位置，照樣算
            //   這裡不能用 drop（12/27）：手機放地上，人走來走去，腿在畫面上也會短 16% 以上
            const low = this.low;
            if (low && low.seen && low.seen.leg <= (1 - this.rule.deep) * Math.min(this.top.leg, row.leg)) out.rep = this.finish(timeMs);
            this.settled = true;
            this.leg = row.leg;
            this.wide = row.wide / row.leg;
            this.top = { y: row.high, t: timeMs, leg: row.leg };
            this.feet = row.ankles || this.feet;
            this.low = null;
        } else out.rep = this.step(row);
        out.ratio = 1 - Math.max(0, row.hip - this.top.y) / this.leg;
        return out;
    }

    // 平滑、記下這一格，更新站得最直的那一格
    push(now, timeMs) {
        this.recent.push({ ...now, t: timeMs });
        while (this.recent[0].t <= timeMs - SMOOTH_MS) this.recent.shift();
        const avg = key => mean(this.recent.map(r => r[key]).filter(v => v !== null));
        const row = { t: timeMs, hip: avg('hip'), torso: avg('torso'), wide: avg('wide'), leg: now.leg === null ? null : avg('leg'), feet: now.feet, ankles: now.ankles };
        row.high = row.hip;       // 站直的位置：不動的時候用這段時間最高的地方（剛開始往下那幾格也算不動，不會跟著往下）
        this.track.push(row);
        while (this.track[0].t < timeMs - KEEP_MS) this.track.shift();
        this.findTall(row);
        if (!this.settled) this.leg = this.tall && this.tall.leg;   // 還沒看過站好的樣子：腿長先用它
        const near = this.track.filter(x => x.t > timeMs - STILL_MS).map(x => x.hip), high = Math.min(...near);
        row.still = this.track[0].t <= timeMs - STILL_MS && near.length > 2 && Math.max(...near) - high <= STILL * this.leg;
        if (row.still) row.high = high;
        return row;
    }

    // 站得最直的那一格：腿長的第 95 百分位，不用最大值，偶爾一格跳太長不會影響
    findTall(row) {
        const legs = this.legs;
        if (row.leg === null) return;
        const first = legs.length ? legs[0].t : row.t;
        // 剛開始還沒有半秒的資料時每一格都記，才能快一點開始數
        if (row.t - first < 2 * KNOW_MS || row.t - lastOf(legs).t >= TALL_STEP_MS) {
            legs.push(row);
            while (legs[0].t < row.t - TALL_MS) legs.shift();
            if (legs.length > 4 && row.t - first >= KNOW_MS) this.tall = [...legs].sort((a, b) => a.leg - b.leg)[Math.floor(legs.length * 0.95)];
        }
    }

    // 現在站著嗎：腿、軀幹、肩膀的比例和站得最直的那一格一樣（人走近、走遠時一起變大、變小）
    // 蹲下去時腿縮短了，肩膀沒有變窄，比例對不上。上身很前傾時軀幹會縮得和腿一樣多（12/22 Zenodo 的早安式），所以肩膀也要對
    // 肩膀比較窄可以（12/23）：走過來是面對手機，站好以後常常斜著站。蹲下去中要和最後一次站好的樣子比：
    //   斜 45° 蹲到底停一下時，腿短了，肩膀和腿的比例剛好和走路時面對手機一樣，和那時候比會被當成換了位置
    standing(row) {
        const { t, leg, still } = row, tall = this.tall;
        const bigger = (key, was = tall[key] / tall.leg) => row[key] / leg / was - 1;    // 和腿比，變大了幾成
        const torso = leg !== null && !!tall && Math.abs(bigger('torso')) <= TORSO;
        const all = torso && bigger('wide') <= SHOULDER && !(this.low && this.wide && bigger('wide', this.wide) > SHOULDER);
        if (!still || this.stillSince === null) this.stillSince = t;
        if (!all || Math.abs(leg / this.leg - 1) < SHIFT || this.shiftSince === null) this.shiftSince = t;
        const held = this.held(row);
        if (still) return (all && !held) || (torso && t - this.stillSince >= TURNED_MS);
        // 還在動：平常不看，起身到一半時比例偶爾也對得上；很久沒回來才看（從手機旁邊走過來、沒停就開始做的人）
        return !!this.low && !held && t - this.low.start >= LONG_MS && t - this.shiftSince >= SHIFT_MS;
    }

    // 蹲下去以後腳沒有動過：還蹲著（停在下面），不是走到別的地方站好了。這一格沒看到兩隻腳踝時，用這一下最低時看到的
    held(row) {
        const now = row.ankles || (this.low && this.low.seen && this.low.seen.ankles);
        return !!this.low && !!this.feet && !!now && moveOf(this.feet, now) <= HELD * this.leg;
    }

    // 這一格屁股的位置：剛好完成一下時回傳那一下，不然是 null
    step(row) {
        const { t, hip } = row, seen = row.feet === 2 ? { y: hip, leg: row.leg, ankles: row.ankles } : null, here = { y: hip, t, leg: seen ? row.leg : this.leg };
        if (!this.low) {
            if (!this.top || (hip <= this.top.y && this.upright(row))) this.top = here;
            else if (hip > this.top.y + this.rule.drop * this.leg) this.low = { start: this.top.t, bottom: t, y: hip, torso: row.torso, seen, peak: null };
            if (hip <= this.top.y + NEAR_TOP * this.leg) this.feet = row.ankles || this.feet;
            return null;
        }
        const low = this.low;
        if (low.peak && this.again(hip)) return this.next(row, seen);
        if (seen && (!low.seen || hip >= low.seen.y)) low.seen = seen;
        if (hip > low.y) {
            low.y = hip;
            low.bottom = t;
            low.torso = row.torso;
            low.peak = null;
        } else if ((!low.peak || hip < low.peak.hip) && this.upright(row)) low.peak = row;
        const away = t - low.start > MAX_REP_MS;
        if (!away && hip > low.y - BACK * (low.y - this.top.y)) return null;
        const rep = away || this.moved(row) ? null : this.finish(t);
        this.low = null;
        this.top = this.upright(row) ? here : { ...this.top, t };
        this.feet = row.ankles;
        return rep;
    }

    // 上半身是立著的嗎（STAND_UP）：不是上下顛倒的骨架、也不是彎著腰
    upright(row) {
        const { tall } = this;
        return !tall || row.torso >= STAND_UP * tall.torso / tall.leg * this.leg;
    }

    // 起來了一半以上（而且至少 drop）、還沒回到 BACK，又往下 drop 以上
    again(hip) {
        const { low, leg, top } = this, dip = this.rule.drop * leg, up = low.y - low.peak.hip;
        return hip > low.peak.hip + dip && up >= Math.max(AGAIN * (low.y - top.y), dip);
    }

    // 這一下在最高的那一格（peak）結束，從那裡開始算下一下
    next(row, seen) {
        const { peak } = this.low, rep = this.moved(peak) ? null : this.finish(peak.t);
        this.top = { y: peak.hip, t: peak.t, leg: peak.feet === 2 ? peak.leg : this.leg };
        this.feet = peak.ankles || this.feet;
        this.low = { start: peak.t, bottom: row.t, y: row.hip, torso: row.torso, seen, peak: null };
        return rep;
    }

    // 屁股回來了，但是人走近了、還彎著腰、蹲得淺其實是彎腰撿東西，或這段時間是在走路
    moved(row) {
        const { low, rule, top } = this;
        const from = this.track.find(x => x.t >= low.start), torso = row.torso / from.torso;
        if (!(torso >= BENT) || Math.min(torso, row.wide / from.wide) > NEARER) return true;
        // 蹲得淺的（還不到 deep）才看這兩個。蹲得夠低的不看：Mendeley 有人蹲到底時，AI 說的腳踝會飄，看起來像腳動了，21 人正面拍的會少 49 下
        if (!this.deep) {
            if (Math.max(moveOf(this.feet, low.seen && low.seen.ankles), moveOf(this.feet, row.ankles)) > PLANTED * this.leg) return true;
            const upright = low.torso / from.torso;
            if (!(upright >= UPRIGHT[0] && upright <= UPRIGHT[1])) return true;
        }
        // 屁股往下時腿要跟著縮短：深蹲腳不動，縮短的和屁股往下的差不多；弓箭步前腳會踩出去，縮短得少一點。走路時腿不會縮短
        // 看得到兩隻腳踝的那一格不夠低（不到一半）就不看：才剛往下，差一點點就會看錯
        const drop = low.seen ? low.seen.y - top.y : 0;
        return drop > (low.y - top.y) / 2 && top.leg - low.seen.leg < rule.legs * drop;
    }

    finish(timeMs) {
        const { start, bottom, y } = this.low;
        return timeMs - start < MIN_REP_MS ? null : { start, bottom, end: timeMs, minRatio: 1 - (y - this.top.y) / this.leg };
    }
}
