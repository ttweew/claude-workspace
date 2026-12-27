// 有蹲下去再站起來、網站卻沒算一下的（12/27）：太淺（膝蓋沒彎到 135°），或太淺又太快
// 為什麼要：「提示有沒有用」的第 1 組不提示，新手常常蹲得很淺。專家看影片每一下都會按，網站沒數的那幾下要知道在哪裡，
//   才知道專家按的第 6 下是網站數到的第幾下（expert-report.js）。只用在這裡：不算次數、不影響平常的畫面
// 怎麼找：和這個人這一組站直的樣子比，膝蓋彎下去 25° 以上、又回到差不多站直，就是一下
//   真人試過（Mendeley 側面拍、故意做錯的 25 段）：有一位做了約 18 下，網站只數到 4 下，其他 14 下膝蓋只彎到 121～148°，這樣都找得到
// 捷徑：只看膝蓋角度，兩邊都看得到就取平均。彎腰撿東西也會彎膝蓋，會多找到；對時間時多幾個沒關係，少了才會對錯
import { ANGLE_KEYS } from './replay-core.js';

export const SHY = { DOWN: 25, BACK: 12, MIN_S: 0.5 };
const KNEES = ['LEFT_KNEE', 'RIGHT_KNEE'].map(k => ANGLE_KEYS.indexOf(k));

// r：整段的分析（replay-core.js 的 analyzeRecording）；回傳沒算的每一下 [{ start, end, min }]（秒、膝蓋最低幾度），照時間
export function shyReps(r) {
    const seen = [];
    for (let i = 0; i < r.n; i++) {
        const v = KNEES.map(k => r.angles[i * ANGLE_KEYS.length + k]).filter(Number.isFinite);
        if (v.length) seen.push({ t: r.t[i], v: v.reduce((a, b) => a + b, 0) / v.length });
    }
    if (!seen.length) return [];
    const middle = list => list.map(x => x.v).sort((a, b) => a - b)[list.length >> 1];
    // 前後五格取中間：擋掉 AI 跳一下。站直的樣子：這一組裡最直的一成
    const knee = seen.map(({ t }, i) => ({ t, v: middle(seen.slice(Math.max(0, i - 2), i + 3)) }));
    const top = knee.map(x => x.v).sort((a, b) => a - b)[Math.floor(knee.length * 0.9)], found = [];
    let cur = null;
    for (const { t, v } of knee) {
        if (!cur) {
            if (v < top - SHY.DOWN) cur = { start: t, min: v };
            continue;
        }
        cur.min = Math.min(cur.min, v);
        if (v <= top - SHY.BACK) continue;
        if (t - cur.start >= SHY.MIN_S) found.push({ start: cur.start, end: t, min: Math.round(cur.min) });
        cur = null;
    }
    return found.filter(x => !r.reps.some(rep => x.start < rep.end && x.end > rep.start));
}
