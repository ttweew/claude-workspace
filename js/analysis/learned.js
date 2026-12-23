// 這一組後來就改過來了（12/24）：前面一半以上都錯，最後連續 3 下以上都看得到、都沒有再錯
//   為什麼要分：聽了提醒馬上做對，多半只是還不熟，下次從第一下就記得就好；怎麼說都一樣，才是力氣、柔軟度或控制不夠，要另外練
//   （Kushner 等人，2015；docs/standards.md「做錯了怎麼練回來」）。教練建議（coach.js）、要不要給練習（drills.js）都看這個
// 記在總結裡（session.js 的 learned，有才記；只存在這台裝置，不上傳雲端），成績單、首頁、以前的紀錄說的才會一樣
import { WORKOUTS } from './workouts.js';
import { canSee, errorRule } from './form.js';

const LAST = 3;      // 最後幾下都做對才算：只有一兩下可能剛好沒偵測到
const MOST = 0.5;    // 前面（到最後一次錯為止）至少一半是錯的：偶爾錯一下的人，最後 3 下剛好沒錯不算改過來
const TWICE = 2;     // 只錯一下的不算：可能是第一下還沒站好，或偵測跳了一下
// 沒有人提醒的公開錄影 479 組（Mendeley、MM-Fit 兩個模型），成績單最先說「後來就改過來了」的有 8 組，都是前面連著錯、後面都對
// seen：看得到這件事的那幾下；wrong(r)：這一下是不是還沒做好
function over(seen, wrong) {
    let last = seen.length - 1;
    while (last >= 0 && !wrong(seen[last])) last--;
    const wrongs = seen.slice(0, last + 1).filter(wrong).length;
    return wrongs >= TWICE && seen.length - 1 - last >= LAST && wrongs >= MOST * (last + 1);
}

// items：每一下（棒式是每一次）。回傳後來就改過來的：錯誤的代號，加上 'depth'（前面不夠低，後來就夠低了）
export function learnedIn(workoutId, items) {
    const list = Array.isArray(items) ? items.filter(Boolean) : [], out = [];
    const ids = new Set(list.flatMap(r => (Array.isArray(r.errors) ? r.errors : [])).filter(id => errorRule(workoutId, id)));
    for (const id of ids) if (over(list.filter(r => canSee(workoutId, id, r)), r => Array.isArray(r.errors) && r.errors.includes(id))) out.push(id);
    if (WORKOUTS[workoutId].kind === 'reps' && over(list.filter(r => !r.front && r.depth), r => r.depth !== 'good')) out.push('depth');
    return out;
}

// 紀錄裡存的（以前的沒有、或被改過）：只留這個動作認得的
export const savedLearned = s => (s && Array.isArray(s.learned) ? s.learned.filter(id => id === 'depth' || (typeof id === 'string' && !!errorRule(s.workout, id))) : []);
