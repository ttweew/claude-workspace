// 深蹲：計算次數、每一下蹲多深（計算的方式和弓箭步、伏地挺身共用，見 reps.js）
//
// 怎麼算一下：先站直（膝蓋 ≥ 150°）→ 往下蹲到膝蓋 ≤ 135° → 再站直 → 算一下
//   12/22 從 160°／140° 放寬：很多人連續蹲，站起來膝蓋只到 148～156° 就蹲下一下，以前那幾下都不算
//   Mendeley 25 人側面拍的深蹲，做對的數到 157 → 177 下（看屁股高度是 202 下）；做錯的多數 11 → 3 下
//   155° 只多數回一半（166 下），145° 沒有更好。「有蹲下去」跟著降，和站直差 15°，和個人校正（calibrate.js）的規則一樣
// 每一下記錄最低的膝蓋角度，判斷深度：
//   ≤ 90° 蹲到位、90～110° 再低一點、> 110° 太淺
//   90° 是老師 10/12 決定的門檻（很多健身 App 也用 90°）：只看髖、膝、踝三點的夾角，不用考慮地面，
//   手機放歪、整個畫面跟著轉時夾角也不變；不用「大腿和地面平行」（約 60～70°），那要先知道哪裡是水平

import { RepCounter, REP_DEFAULTS, SHALLOW_QUICK_MS, clearerAngle, depthOf as depthWith } from './reps.js';
import { HIP_RULES, FRONT_INFO } from './front-count.js';

export const SQUAT = {
    ...REP_DEFAULTS,
    shallowMs: SHALLOW_QUICK_MS,   // 太淺又不到 0.8 秒的一下不算：換姿勢（轉身、很快的小蹲；10/20 實測，見 reps.js）
    STAND: 150,       // 膝蓋 ≥ 這個角度算站直
    DOWN: 135,        // 膝蓋 ≤ 這個角度才算有蹲下去
    GOOD: 90,         // 最低膝蓋角度 ≤ 這個：蹲到位
    CLOSE: 110        // ≤ 這個：再低一點；再大：太淺
};

export const DEPTH_TEXT = { good: '蹲到位', close: '再低一點', shallow: '太淺' };

export const SQUAT_CONFIG = {
    up: SQUAT.STAND, down: SQUAT.DOWN, good: SQUAT.GOOD, close: SQUAT.CLOSE, shallowMs: SQUAT.shallowMs,
    metric: (pose, counter) => clearerAngle(pose, counter, 'KNEE'),
    // 髖部角度也記下最小值（身體前傾多少），重播分析的表格會列出來
    aux: (pose, counter) => pose.angles[counter.side + '_HIP'] ?? null,
    frontPrompt: '請側身對著鏡頭，正面拍膝蓋角度不準',
    // 正面也數（12/14，front-count.js）：面對鏡頭時看屁股往下多少數次數，不判斷深度和姿勢
    front: HIP_RULES.squat,
    frontInfo: FRONT_INFO,
    // 舊的欄位名稱（重播分析、錄製檔的分析都用這兩個）
    decorate: rep => {
        rep.minKnee = rep.min;
        rep.minHip = rep.minAux;
    }
};

export function depthOf(minKnee) {
    return depthWith(minKnee, SQUAT_CONFIG);
}

export class SquatCounter extends RepCounter {
    constructor() {
        super(SQUAT_CONFIG);
    }
}
