// 成績圖卡要寫什麼（第二輪打磨 5，12/22）：動作、幾下、每一下多深、最好的一下、分數；畫圖在 js/ui/share-card.js
//   數字都從成績單來（score-card.js），圖上和畫面上一樣
//   是要給別人看的：進步才寫「比上次多 2 下」，退步不寫；骨架挑做對的裡面最好的一下，沒有做對的就畫標準動作
import { WORKOUTS } from './workouts.js';
import { depthHeight, kneesHeight, barKind } from './rep-series.js';
import { bigText, tiles, news } from './score-card.js';
import { savedStrict, strictName } from './strict.js';

const CAPTION = { squat: '每一下蹲多深', pushup: '每一下撐多低', lunge: '每一下蹲多深' };
const two = n => String(n).padStart(2, '0');

// 最好的一下是第幾個（0 起）：分數最高的；沒有分數就看膝蓋（手肘）彎得最低的。沒有做對的是 -1
export function bestRep(marks, items, scores = []) {
    let best = -1;
    const better = (i, j) => {
        const a = scores[i] ?? null, b = scores[j] ?? null;
        return a !== null && b !== null && a !== b ? a > b : items[i].min < items[j].min;
    };
    items.forEach((r, i) => {
        if (marks[i] === 'g' && r && Number.isFinite(r.min) && (best < 0 || better(i, best))) best = i;
    });
    return best;
}

// s：總結；marks：每一下一個字母；score：AI 評分平均；items、scores：每一下（以前的紀錄沒有）；earlier：以前的紀錄；sway：身體晃動的短字
export function cardPlan({ s, marks = null, score = null, items = [], scores = [], earlier = [], sway = null }) {
    const w = WORKOUTS[s.workout], d = new Date(s.date), n = news(s, earlier);
    const matched = !!marks && items.length === marks.length;
    // 長條要有每一下的深度；全部都是正面數的沒有深度：看了膝蓋的畫膝蓋打開多少（12/24），只數次數的不畫
    const kind = matched && w.kind !== 'hold' ? barKind(items) : null, height = kind === 'knees' ? kneesHeight : r => depthHeight(s.workout, r);
    const bars = kind ? items.map((r, i) => ({ mark: marks[i], height: height(r) })) : [];
    return {
        workout: s.workout,
        title: savedStrict(s) ? strictName(s) : w.name,
        date: d.getFullYear() + '.' + two(d.getMonth() + 1) + '.' + two(d.getDate()),
        big: bigText(s),
        note: n.trend === 'up' ? n.text : '',
        bars,
        caption: !bars.length ? '' : kind === 'knees' ? '每一下膝蓋打開多少' : CAPTION[s.workout],
        best: matched ? bestRep(marks, items, scores) : -1,
        foot: tiles(s, score, sway)
    };
}

// 存成檔案的名字：深蹲_20261222.png
export const cardFileName = plan => plan.title + '_' + plan.date.replace(/\D/g, '') + '.png';
