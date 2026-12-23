// 深蹲：計算次數、每一下蹲多深（計算的方式和弓箭步、伏地挺身共用，見 reps.js）
//
// 怎麼算一下：先站直（膝蓋 ≥ 150°）→ 往下蹲到膝蓋 ≤ 135° → 再站直 → 算一下
//   12/22 從 160°／140° 放寬：很多人連續蹲，站起來膝蓋只到 148～156° 就蹲下一下，以前那幾下都不算
//   Mendeley 25 人側面拍的深蹲，做對的數到 157 → 177 下（看屁股高度是 202 下）；做錯的多數 11 → 3 下
//   155° 只多數回一半（166 下），145° 沒有更好。「有蹲下去」跟著降，和站直差 15°，和個人校正（calibrate.js）的規則一樣
// 蹲多深（12/24 起看大腿，docs/standards.md）：每一下最低的時候，大腿離水平還有幾度
//   5° 以內（或屁股比膝蓋低）蹲到位、30° 以內 再低一點、更多 太淺
//   為什麼看大腿：專業的標準都是「大腿和地面平行」，美國肌力與體能協會（NSCA）的期刊、國際健力總會（IPF）的比賽規則都這樣寫。
//     膝蓋幾度各篇論文寫的不一樣（60～70°、70～90°）：小腿往前傾多少，每個人不同
//   為什麼是 5°：三份有標深度的真人資料（EC3D、Zenodo、ALEX-GYM-1，共 396 下）用網站的算法量，夠深的 126 下有 122 下算到位、太淺的 270 下有 40 下；
//     以前的膝蓋 90°（老師 10/12 定的）是 125 下、222 下，八成的太淺也算到位；膝蓋 70° 是 110 下、37 下
//   為什麼是 30°：真人的膝蓋彎到 100°（論文說的「半蹲」80～100° 裡最淺的那一邊）時，大腿大約差 30°；比這還淺就是太淺
// 次數怎麼算、膝蓋最低幾度（rep.min，紀錄和圖表用）都和以前一樣

import { P } from '../skeleton/landmarks.js';
import { RepCounter, REP_DEFAULTS, SHALLOW_QUICK_MS, clearerAngle, depthOf as depthWith } from './reps.js';
import { HIP_RULES, KNEE_INFO } from './front-count.js';

export const SQUAT = {
    ...REP_DEFAULTS,
    shallowMs: SHALLOW_QUICK_MS,   // 太淺又不到 0.8 秒的一下不算：換姿勢（轉身、很快的小蹲；10/20 實測，見 reps.js）
    STAND: 150,       // 膝蓋 ≥ 這個角度算站直
    DOWN: 135,        // 膝蓋 ≤ 這個角度才算有蹲下去
    QUICK: 110,       // 膝蓋沒彎到這麼低、又很快（shallowMs）的一下不算（換姿勢，見 reps.js）
    PARALLEL: 5,      // 大腿離水平在這個以內（度）：蹲到位
    HALF: 30,         // 在這個以內：再低一點；再多：太淺
    TOP: 62           // 深度計的圈從這裡開始填：真人膝蓋剛好 150°（站直的門檻）時，九成的人大腿離水平 62° 以上（中間值 68°），站著圈才是空的
};

// 大腿離水平幾度：站直約 80～90、大腿和地面平行是 0、屁股比膝蓋低是負的；和膝蓋角度看同一側（reps.js 的 clearerAngle）
// counter.tilt：手機歪了幾度（calibrate.js，站直時量的「髖 → 腳踝」的線）。歪超過 CROOKED 才扣：
//   人站直時，髖和腳踝本來就不在一條垂直線上（四份真人資料大多在 ±6° 以內，EC3D 有人差到 10°），都扣的話反而更不準：EC3D 做對的 41 下少 10 下到位
//   捷徑：歪 12° 以內分不出是手機歪還是人站得前傾，不扣，大腿就會差同樣的度數（膝蓋的夾角不受影響）。要更準的話可以讀手機的陀螺儀（deviceorientation，iPhone 要先問使用者）
export const CROOKED = 12;
export function thighLevel(pose, counter) {
    const near = counter.side, a = pose.angles[near + '_KNEE'];
    const side = a !== null && a !== undefined ? near : near === 'LEFT' ? 'RIGHT' : 'LEFT';
    const hip = pose.landmarks[P[side + '_HIP']], knee = pose.landmarks[P[side + '_KNEE']];
    const dx = (hip.x - knee.x) * pose.width, up = (knee.y - hip.y) * pose.height;
    const tilt = Math.abs(counter.tilt) > CROOKED ? counter.tilt * Math.PI / 180 : 0;
    const x = dx * Math.cos(tilt) - up * Math.sin(tilt), y = dx * Math.sin(tilt) + up * Math.cos(tilt);
    return Math.atan2(y, Math.abs(x)) * 180 / Math.PI;
}

export const DEPTH_TEXT = { good: '蹲到位', close: '再低一點', shallow: '太淺' };
// 到位的標準 12/24 變嚴（膝蓋 90° → 大腿平行）：以前的紀錄和現在的不能直接比「到位比例」（和上次比、成長曲線）
//   捷徑：照日期分，台灣 12/24 0:00 起算新的標準。紀錄裡沒有另外記，換的那天晚上做的可能分錯
export const PARALLEL_SINCE = Date.UTC(2026, 11, 23, 16);
export const sameDepthRule = (workoutId, a, b) => workoutId !== 'squat' || (a >= PARALLEL_SINCE) === (b >= PARALLEL_SINCE);

export const DEPTH_RULE = '大腿離水平 ' + SQUAT.PARALLEL + '° 以內';   // 「到位」的門檻，評估工具的報告用

export const SQUAT_CONFIG = {
    up: SQUAT.STAND, down: SQUAT.DOWN, quick: SQUAT.QUICK, shallowMs: SQUAT.shallowMs,
    metric: (pose, counter) => clearerAngle(pose, counter, 'KNEE'),
    // 判斷深度看大腿（reps.js 的 depthScale）
    level: { of: thighLevel, top: SQUAT.TOP, good: SQUAT.PARALLEL, close: SQUAT.HALF, aim: 0 },
    // 髖部角度也記下最小值（身體前傾多少），重播分析的表格會列出來
    aux: (pose, counter) => pose.angles[counter.side + '_HIP'] ?? null,
    frontPrompt: '請側身對著鏡頭，正面拍膝蓋角度不準',
    // 正面也數（12/14，front-count.js）：面對鏡頭時看屁股往下多少數次數，不判斷深度；正對手機時看膝蓋有沒有往內夾（12/24，form.js 的 cave）
    front: HIP_RULES.squat,
    frontInfo: KNEE_INFO,
    // 舊的欄位名稱（重播分析、錄製檔的分析都用這兩個）
    decorate: rep => {
        rep.minKnee = rep.min;
        rep.minHip = rep.minAux;
    }
};

// 大腿離水平幾度 → 畫面上的字：「差 12°」「平行」「低 8°」（屁股比膝蓋低）
export function levelText(level) {
    const r = Math.round(level);
    return r > 0 ? '差 ' + r + '°' : r < 0 ? '低 ' + -r + '°' : '平行';
}

// 大腿最低時離水平幾度（rep.level）→ 'good'、'close'、'shallow'
export function depthOf(level) {
    return depthWith(level, SQUAT_CONFIG.level);
}

export class SquatCounter extends RepCounter {
    constructor() {
        super(SQUAT_CONFIG);
    }
}
