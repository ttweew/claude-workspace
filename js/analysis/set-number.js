// 今天連著做的第幾組（12/24）：分得出「上一組」（幾分鐘前）和「上次」（改天）
//   同一個動作，上一組結束後 15 分鐘以內又做，算連著做；中間夾著別的動作也算（智慧課表四個動作輪著做，一輪大約 5 分鐘）
const SAME_ROUND_MS = 15 * 60000;
const isNum = v => typeof v === 'number' && Number.isFinite(v);
const endOf = s => s.date + (isNum(s.minutes) && s.minutes > 0 ? s.minutes * 60000 : 0);
const follows = (s, before) => before.date <= s.date && s.date - endOf(before) <= SAME_ROUND_MS;

// 這一次是第幾組。earlier：這一次以前的紀錄（舊的在前面）
export function setNumber(s, earlier) {
    let n = 1, next = s;
    for (const x of [...(Array.isArray(earlier) ? earlier : [])].reverse()) {
        if (!x || x.workout !== s.workout) continue;
        if (!follows(next, x)) break;
        n++;
        next = x;
    }
    return n;
}

// 和 previous（前一筆同一個動作的紀錄）比的時候怎麼叫它
export const lastWord = (s, previous) => (previous && follows(s, previous) ? '上一組' : '上次');
