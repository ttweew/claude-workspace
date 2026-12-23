// 上次要改的，這次改好了沒（12/24）：成績單上次寫「下次先改這一件事」，這次就要回頭看那一件
//   前輩的做法：Amazon Halo 過幾週再測一次；教練也是先問上次說的那件事。只叫人改、從來不回頭看，做的人不知道有沒有用
//   說得老實：兩次都要看得到 5 下以上；上次三成以上有這個錯、這次剩一成以下才說（深度：上次到位不到六成、這次九成以上）。差一點點不說
// 只比同一個動作最近的一次；數字都是紀錄裡有的（session.js），不另外存
import { coachFacts, topFix } from './coach.js';
import { errorRule, errorShort } from './form.js';
import { judgedCount, kneesCount } from './session.js';

const ENOUGH = 5, OFTEN = 0.3, RARE = 0.1, LOW = 0.6, DEEP = 0.9;

// s：這次的總結；earlier：以前的紀錄（舊的在前面）。沒有改好（或看不出來）是 ''；有就是一句：「上身前傾沒有了」「膝蓋內夾只剩 1 下」「到位從 3 下變 9 下」
export function followUp(s, earlier) {
    const last = [...(Array.isArray(earlier) ? earlier : [])].reverse().find(x => x && x.workout === s.workout);
    const fix = last && topFix(coachFacts(last, null));
    if (!fix || fix.kind !== 'fix') return '';
    if (fix.id === 'depth') {
        const was = judgedCount(last), now = judgedCount(s);
        if (was < ENOUGH || now < ENOUGH || last.good / was >= LOW || s.good / now < DEEP) return '';
        return '到位從 ' + last.good + ' 下變 ' + s.good + ' 下';
    }
    const rule = errorRule(s.workout, fix.id);
    if (!rule) return '';
    const seen = x => (rule.front ? kneesCount(x) : judgedCount(x)), was = last.errors[rule.id] || 0, now = s.errors[rule.id] || 0;
    if (seen(last) < ENOUGH || seen(s) < ENOUGH || was / seen(last) < OFTEN || now / seen(s) > RARE) return '';
    return errorShort(rule.id) + (now ? '只剩 ' + now + ' 下' : '沒有了');
}
