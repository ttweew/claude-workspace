// 怎麼練（12/24，docs/benchmark.md 第 6、8 項）：成績單說完「下次先改這一件事」，再給一個在家就能做的練習
//   前輩怎麼做：Amazon Halo 量完哪裡弱，就給練那裡的動作；Hinge Health、Freeletics 太難就換簡單的版本，要用椅子會先說
//   什麼時候給（Kushner 等人，2015；docs/standards.md「做錯了怎麼練回來」）：
//     先提醒。提醒了馬上改好，只是還不熟，不用練別的（coach.js 的 learned）；怎麼說都一樣，才是力氣、柔軟度或控制還不夠，這時候才給練習
//     一次只給一個，給最要緊的那個；哪裡會痛就停
//   練什麼：深蹲照那篇的表（每一種錯怎麼練回來），伏地挺身、棒式、弓箭步照教練影片（docs/coach-notes.md）
// 捷徑：做幾下、幾組照教練影片和「每個動作至少 2 組」，沒有研究直接試過「在家照這張卡片練，幾週會好」。
//   組員自己練兩週再測一次，才知道有沒有用（docs/benchmark.md「證據」）
// 這裡只放字和「哪一種情形練哪一個」；會動的圖在 js/ui/figures.js，畫面在 js/ui/drill-card.js

import { PLAN_START } from './sets.js';

const CHAIR = '一張不會滑的椅子';

// name：練什麼；why：為什麼練這個（一句）；need：要準備的東西（先說，才不會做到一半去找）；steps：怎麼做；dose：做多少
// levels：太難、太簡單怎麼換；ai：這個練習網站也看得懂（數得到、會計時）；tip：順便知道
export const DRILLS = {
    // ---------- 深蹲 ----------
    chair: {
        name: '椅子深蹲', why: '椅子會告訴你要坐多低。', need: CHAIR,
        steps: ['站在椅子前面，兩腳比肩膀寬一點', '屁股往後，慢慢坐下去', '碰到椅子就站起來，不要坐著休息'],
        dose: '10 下，做 2～3 組', levels: { easier: '換高一點的椅子，手可以扶大腿', harder: '換矮一點的椅子，坐到大腿和地面平行' },
        ai: '網站一樣會幫你數'
    },
    frame: {
        name: '扶門框深蹲', why: '用手幫忙，先記住上身挺直的感覺。', need: '門框或柱子',
        steps: ['面對門框，兩手扶著', '蹲到最低，用手幫忙把上身拉直，停 3 秒', '整個腳掌踩好，站起來'],
        dose: '10 下，做 2 組', levels: { easier: '先蹲一半', harder: '手輕輕碰著就好，不要拉' }
    },
    calf: {
        name: '拉小腿', why: '小腿太緊，蹲下去腳跟就會被拉起來。', need: '一面牆',
        steps: ['手扶牆，一腳在前、一腳在後', '後腳的腳跟踩住、膝蓋打直，身體往牆靠', '後面的小腿有拉到就停住，再換腳'],
        dose: '每腳停 20～30 秒，做 3 次', levels: { easier: '後腳往前站一點', harder: '腳尖抬高，用腳跟走路' },
        tip: '今天就想蹲好：腳跟墊兩本一樣厚的書。'
    },
    wide: {
        name: '站寬一點蹲', why: '站寬一點，膝蓋比較容易對著腳尖。',
        steps: ['兩腳站肩膀的一倍半寬，腳尖朝外一點', '蹲下去，膝蓋往外推，對著腳尖', '站起來的時候，膝蓋也不要靠近'],
        dose: '10 下，做 2～3 組', levels: { easier: '先蹲一半，膝蓋不往內就好', harder: '膝蓋上面套一條彈力帶，往外撐著蹲' },
        ai: '正對手機，網站會看膝蓋',
        tip: '不要急：研究裡一週練 3 次、練了 8 週，膝蓋內夾才明顯變少。'
    },
    slow: {
        name: '數到 5 再坐下', why: '練習慢慢放下來，不要掉下去。', need: CHAIR,
        steps: ['站在椅子前面', '慢慢數 1 到 5，數到 5 才碰到椅子', '站起來照平常的速度'],
        dose: '10 下，做 2 組', levels: { easier: '換高一點的椅子', harder: '不用椅子，蹲到大腿和地面平行' },
        ai: '網站一樣會幫你數'
    },
    // ---------- 伏地挺身 ----------
    plank: {
        name: '棒式 10 秒', why: '身體歪掉，多半是肚子和屁股沒出力。',
        steps: ['手肘在肩膀正下方，腳伸直', '從頭到腳跟一直線，夾屁股、肚子用力', '撐 10 秒、休息一下，再來一次'],
        dose: '10 秒，做 6 次', levels: { easier: '膝蓋著地', harder: '一次撐 30 秒' },
        ai: '選「棒式」，網站會幫你計時'
    },
    desk: {
        name: '手撐桌子', why: '手墊高比較輕，才下得夠低。', need: '靠牆、不會滑的桌子',
        steps: ['手撐桌子邊，比肩膀寬一點，腳往後走', '從頭到腳跟一直線，胸口往桌子靠', '推回來，手肘伸直'],
        dose: '10 下，做 2～3 組', levels: { easier: '改成推牆壁', harder: '換矮一點的椅子或沙發，再來跪著做' },
        ai: '手機放側面，網站一樣會幫你數'
    },
    lower: {
        name: '只練慢慢下去', why: '先練撐得住，再練推起來。',
        steps: ['撐好，從頭到腳跟一直線', '慢慢數 1 到 5，胸口往地板靠', '膝蓋著地，推起來，再來一次'],
        dose: '5 下，做 2～3 組', levels: { easier: '一開始就跪著做', harder: '下去 5 秒，再用標準的推起來' }
    },
    kneePushup: {
        name: '跪姿伏地挺身', why: '重量少一點，姿勢才顧得好。', need: '毛巾，墊在膝蓋下面',
        steps: ['膝蓋著地，從頭到膝蓋一直線', '胸口往地板靠', '推起來，屁股跟著身體一起上來'],
        dose: '10 下，做 2～3 組', levels: { easier: '改成手撐桌子', harder: '先做幾下標準的，做不動再跪著' },
        ai: '跪著做，網站一樣會幫你數'
    },
    // ---------- 棒式 ----------
    kneePlank: {
        name: '跪姿棒式', why: '重量少一點，先記住一直線的感覺。', need: '毛巾，墊在膝蓋下面',
        steps: ['手肘在肩膀正下方，膝蓋著地', '從頭到膝蓋一直線，夾屁股、肚子用力', '撐 10 秒、休息一下，再來一次'],
        dose: '10 秒，做 6 次', levels: { easier: '手肘撐在椅子或沙發上', harder: '撐得住 20 秒，再把腳伸直' },
        ai: '跪著撐，網站一樣會計時'
    },
    // ---------- 弓箭步 ----------
    chairLunge: {
        name: '扶椅子原地蹲', why: '站得穩，才顧得到上身和膝蓋。', need: CHAIR,
        steps: ['手扶椅背，兩腳一前一後站好，腳不動', '上身挺直，後面的膝蓋直直往下放', '站起來，做完再換腳'],
        dose: '每腳 10 下，做 2 組', levels: { easier: '先蹲一半', harder: '放開椅子，後膝輕輕碰到墊子再起來' },
        ai: '網站一樣會幫你數'
    },
    backLunge: {
        name: '往後跨的弓箭步', why: '往後跨比往前跨穩，前面的膝蓋比較輕鬆。',
        steps: ['站好，一腳往後跨一大步，前腳不動', '直直往下蹲，前面的小腿保持直的', '前腳踩地，把後腳收回來'],
        dose: '每腳 10 下，做 2 組', levels: { easier: '旁邊扶一張椅子', harder: '兩手各拿一瓶水' },
        ai: '網站一樣會幫你數'
    }
};

// 每個動作：哪一件要改的事（coach.js 的 points 給的 id：錯誤的代號，或 depth 沒到位、fast 下去太快、side 一邊比較淺）練哪一個
const FIX = {
    squat: { lean: 'frame', heel: 'calf', cave: 'wide', depth: 'chair', fast: 'slow' },
    pushup: { sag: 'plank', pike: 'plank', depth: 'desk', fast: 'lower' },
    plank: { sag: 'kneePlank', pike: 'kneePlank', short: 'kneePlank' },     // short：撐不久（動作體檢，checkup.js）
    lunge: { lean: 'chairLunge', knee: 'backLunge', depth: 'chairLunge', side: 'chairLunge', fast: 'chairLunge' }
};
// 太難的時候先做的簡單版本
const EASIER = { squat: 'chair', pushup: 'kneePushup', plank: 'kneePlank', lunge: 'chairLunge' };
const own = (obj, key) => (Object.prototype.hasOwnProperty.call(obj, key) ? obj[key] : undefined);

// 太難了：做不到起步的一半（sets.js 的 PLAN_START：深蹲 10 下、伏地挺身 8 下、棒式 20 秒），又說快沒力了
//   只看做得少不算：可能只是試一下就停了
export const tooHard = (workoutId, amount, effort) => effort === 'hard' && own(EASIER, workoutId) !== undefined && amount <= PLAN_START[workoutId] / 2;

// 這組做完要練哪一個。f：coach.js 的 coachFacts；fix：coach.js 的 topFix（要改的那一件，有 id）
//   回傳 null（沒有要練的：做得好、提醒了就改好了、或累了要休息這種）或 { id, easier（是不是「先做簡單的版本」）, lead（為什麼現在給）, ...DRILLS 的那一個 }
export function pickDrill(f, fix) {
    if (!f) return null;
    if (f.next && tooHard(f.workout, f.next.now, f.next.effort)) {
        const id = EASIER[f.workout];
        return { id, easier: true, lead: (f.kind === 'hold' ? '撐 ' + f.next.now + ' 秒' : '做 ' + f.next.now + ' 下') + '就快沒力了，先做簡單的版本。', ...DRILLS[id] };
    }
    const id = fix && fix.kind === 'fix' && !fix.learned ? own(own(FIX, f.workout) || {}, fix.id) : undefined;
    return id ? { id, easier: false, lead: DRILLS[id].why, ...DRILLS[id] } : null;
}

// 某一件要改的事練哪一個（動作體檢用，checkup.js）；沒有對應的是 null
export function drillFor(workoutId, fixId) {
    const id = own(own(FIX, workoutId) || {}, fixId);
    return id ? { id, easier: false, lead: DRILLS[id].why, ...DRILLS[id] } : null;
}

// 智慧課表排到上次太難的動作時，先說可以怎麼做（plan.js）：寫在卡片上、開始這一項時也講
const EASY_WORDS = { squat: '太累就坐到椅子再站起來', pushup: '太累就跪著做', plank: '撐不住就膝蓋著地', lunge: '站不穩就扶椅子' };
export const easyWords = (workoutId, amount, effort) => (tooHard(workoutId, amount, effort) ? EASY_WORDS[workoutId] : '');
