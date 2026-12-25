// 專家和網站比（12/24，實測報表的「專家怎麼看」）：評分檔（ratings.js）＋實測的錄製檔 → 專家彼此一不一樣、網站和專家一不一樣、
//   專家看的「提示有沒有用」（js/data/trial-report.js 同一套算法，只是對錯換成專家說的）
// 影片是第二支手機拍的，和網站錄的不是同時按開始：先把專家按的每一下和網站數到的每一下對起來（alignMarks）
import { trialSummary } from './trial-report.js';
import { scores } from './metrics.js';

const median = v => { const s = [...v].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : 0; };

// marks：專家按的時間；ends：網站數到的每一下做完的時間（都是秒，兩邊的 0 秒不一樣）→ 每一下對到專家的第幾個（沒對到是 null）
//   一樣多就照順序對。不一樣多（有人漏按、網站漏數）：試每一種時間差，看哪一種對到最多下；一樣多就選時間差得最少的
//   專家按的時間每次慢多少不一樣：差不到半下的時間都算對到
export function alignMarks(marks, ends) {
    if (marks.length === ends.length) return ends.map((_, j) => j);
    const gaps = ends.slice(1).map((t, i) => t - ends[i]), near = Math.min(1.5, (median(gaps) || 3) * 0.45);
    let best = { n: 0, cost: Infinity, map: ends.map(() => null) };
    for (const m of marks) for (const e of ends) {
        const shift = m - e, map = [];
        let i = 0, n = 0, cost = 0;
        for (const end of ends) {
            const at = end + shift;
            while (i < marks.length && marks[i] < at - near) i++;
            while (i + 1 < marks.length && Math.abs(marks[i + 1] - at) < Math.abs(marks[i] - at)) i++;      // 多按了一下：用比較近的那個
            if (i < marks.length && marks[i] <= at + near) { map.push(i); cost += Math.abs(marks[i] - at); n++; i++; } else map.push(null);
        }
        if (n > best.n || (n === best.n && cost < best.cost)) best = { n, cost, map };
    }
    return best.map;
}

// 兩個人（或網站）看同一批的每一下，對還是錯：pairs 是 [[true, false], …]
//   same：看法一樣的比例。kappa：扣掉「碰巧一樣」以後的一致程度，0 和亂猜一樣、1 完全一樣
//   為什麼要 kappa：大部分都做對時，兩個人閉著眼睛都按「做對」也會有八九成一樣
export function agreement(pairs) {
    const n = pairs.length;
    if (!n) return { n: 0, same: null, kappa: null };
    const same = pairs.filter(([a, b]) => a === b).length / n;
    const p = pairs.filter(([a]) => a).length / n, q = pairs.filter(([, b]) => b).length / n;
    const luck = p * q + (1 - p) * (1 - q);
    return { n, same, kappa: luck >= 1 - 1e-12 ? null : (same - luck) / (1 - luck) };
}

// 好幾位專家合起來怎麼說：過半數；一半一半（例如兩位看法不同）算不出來，是 null
export function panelSays(says) {
    const right = says.filter(x => x === true).length, wrong = says.filter(x => x === false).length;
    return right === wrong ? null : right > wrong;
}

// 一位專家的好幾份評分檔合起來：10 段影片很少一次評完，每次評完下載一份；深蹲、弓箭步也是分開兩份
//   同一段影片（同一個動作、同一位受測者的同一組）評了兩次，用後來存的
function perRater(ratings) {
    const all = new Map();
    for (const r of [...ratings].sort((a, b) => a.savedAt - b.savedAt)) {
        if (!all.has(r.rater)) all.set(r.rater, new Map());
        for (const v of r.videos) all.get(r.rater).set(r.workout + (v.who ? '|誰|' + v.who.subject + '|' + v.who.trial : '|檔名|' + v.name), { ...v, workout: r.workout });
    }
    return [...all].map(([rater, videos]) => ({ rater, videos: [...videos.values()] })).sort((a, b) => a.rater.localeCompare(b.rater));
}

// ratings：readRatings 的結果（一位專家可以有好幾份，見 perRater）；rows：實測報表的每一組（test-report.js 的 setResult）
// 回傳 null（沒有評分檔），或 {
//   raters（專家代號）, reps: [{ subject, trial, n, site（網站說做對）, says: { 代號: true／false }, panel }],
//   between: [{ a, b, n, same, kappa }]（專家兩兩比）, site: { n, same, kappa, counts, precision… }（網站和專家合起來的看法比）,
//   trial（trialSummary：對錯照專家的）, missing: [說明]（評了但對不到錄製檔的） }
export function expertReport(ratings, rows) {
    const list = perRater(ratings);
    if (!list.length) return null;
    const sets = rows.filter(r => r.exam === 'trial' && !r.redo && Array.isArray(r.reps));
    const reps = [], missing = [], seen = new Set();
    for (const row of sets) {
        const said = {};
        for (const r of list) {
            const v = r.videos.find(x => x.workout === row.workout && x.who && x.who.subject === row.subject && x.who.trial === row.trial);
            if (!v || !v.marks.length) continue;
            seen.add(v);
            const map = alignMarks(v.marks.map(m => m.t), row.reps.map(x => x.end));
            map.forEach((k, j) => { if (k !== null) (said[j] ||= {})[r.rater] = v.marks[k].label === 'good'; });
        }
        row.reps.forEach((x, j) => {
            if (said[j]) reps.push({ subject: row.subject, trial: row.trial, n: j, site: x.mark === 'g', clear: 'gcs'.includes(x.mark), says: said[j], panel: panelSays(Object.values(said[j])) });
        });
    }
    for (const r of list) for (const v of r.videos) {
        if (v.marks.length && !seen.has(v)) missing.push(r.rater + ' 評的「' + v.name + '」：' + (v.who ? '沒有受測者 ' + v.who.subject + ' 第 ' + v.who.trial + ' 組的錄製檔' : '檔名看不出是誰的第幾組'));
    }
    const raters = list.map(r => r.rater);
    const between = raters.flatMap((a, i) => raters.slice(i + 1).map(b => ({ a, b, ...agreement(reps.filter(x => a in x.says && b in x.says).map(x => [x.says[a], x.says[b]])) })));
    // 網站看不清楚的那幾下（面對手機）不比：沒有判斷，不是說錯
    const both = reps.filter(x => x.panel !== null && x.clear);
    const counts = { tp: 0, fn: 0, fp: 0, tn: 0 };
    for (const x of both) counts[x.panel ? (x.site ? 'tn' : 'fp') : (x.site ? 'fn' : 'tp')]++;
    // 專家看的「提示有沒有用」：每一下的字母換成專家的（做對 g、做錯 c、專家沒評或一半一半 f），其他照舊
    const judged = sets.map(row => {
        const mine = reps.filter(x => x.subject === row.subject && x.trial === row.trial);
        const marks = row.reps.map((_, j) => { const x = mine.find(y => y.n === j); return !x || x.panel === null ? 'f' : x.panel ? 'g' : 'c'; }).join('');
        return { ...row, marks, score: null };
    });
    return {
        raters, reps, between, missing,
        site: { ...agreement(both.map(x => [x.site, x.panel])), counts, ...scores(counts) },
        trial: trialSummary(judged)
    };
}
