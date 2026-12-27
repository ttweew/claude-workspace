// 專家和網站比（12/24，實測報表的「專家怎麼看」）：評分檔（ratings.js）＋實測的錄製檔 → 專家彼此一不一樣、網站和專家一不一樣、
//   專家看的「提示有沒有用」（js/data/trial-report.js 同一套算法，只是下數、對錯都照專家的）
// 專家的看法不靠網站（12/27）：先把專家按的對在一起（sameReps，同一段影片），再和網站數到的對（alignMarks）。
//   以前只看網站數到的那幾下：網站沒數到的太淺，專家說「太淺」也不見了，等於考卷還是網站改的
// 影片是第二支手機拍的，和網站錄的不是同時按開始：兩邊差幾秒要用試的（alignMarks）
import { trialSummary } from './trial-report.js';
import { scores } from './metrics.js';

const median = v => { const s = [...v].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : 0; };

// marks：專家按的時間；ends：網站數到的每一下做完的時間（都是秒，兩邊的 0 秒不一樣）→ 每一下對到專家的第幾個（沒對到是 null）
//   一樣多、而且前後差的時間都差不多：照順序對。不然（有人漏按、網站漏數，或一邊漏一下、另一邊多一下）：
//   試每一種時間差，看哪一種對到最多下；一樣多就選時間差得最少的
//   專家按的時間每次慢多少不一樣：差不到半下的時間都算對到
// most：兩邊最多差幾秒（同一段影片時用，見 sameReps）：每一下的長短都差不多時，整排錯開一下也對得起來，要限制才不會對錯
export function alignMarks(marks, ends, most = Infinity) {
    const rep = median(ends.slice(1).map((t, i) => t - ends[i])) || 3, near = Math.min(1.5, rep * 0.45);
    if (marks.length === ends.length) {
        const late = marks.map((m, j) => m - ends[j]);
        if (Math.max(...late) - Math.min(...late) < rep * 0.75) return ends.map((_, j) => j);
    }
    let best = { n: 0, cost: Infinity, map: ends.map(() => null) };
    for (const m of marks) for (const e of ends) {
        const shift = m - e, map = [];
        if (Math.abs(shift) > most) continue;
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

// 一下大約幾秒：這位專家每隔多久按一次（取中間那個）
const period = marks => median(marks.slice(1).map((m, i) => m.t - marks[i].t)) || 3;
// 同一位專家同一下按了兩次（隔不到三分之一下）：算一下，看後面按的那個（前面那個多半是按錯了）
function once(marks) {
    const near = period(marks) / 3, out = [];
    for (const m of marks) {
        const last = out[out.length - 1];
        if (last && m.t - last.t < near) last.label = m.label; else out.push({ t: m.t, label: m.label });
    }
    return out;
}
// 同一段影片，好幾位專家按的對在一起。list：[{ rater, marks }]；從按得最多下的那位開始，一位一位對上去，前面沒有人按過的那一下就加進來
//   影片一樣、時間就一樣，只差按得快慢：不到半下。一半以上的專家都按了，才算真的有這一下（一個人不小心多按的不算）
// 回傳 [{ t, says: { 代號: true／false（做對沒有） }, panel }]，照時間
export function sameReps(list) {
    const order = list.map(x => ({ rater: x.rater, marks: once(x.marks) })).sort((a, b) => b.marks.length - a.marks.length), reps = [];
    const most = order.length ? period(order[0].marks) * 0.45 : 0;
    for (const { rater, marks } of order) {
        const map = alignMarks(marks.map(m => m.t), reps.map(x => x.t), most);
        marks.forEach((m, k) => {
            const j = map.indexOf(k), right = m.label === 'good';
            if (j >= 0) reps[j].says[rater] = right; else reps.push({ t: m.t, says: { [rater]: right } });
        });
        reps.sort((a, b) => a.t - b.t);
    }
    return reps.filter(x => Object.keys(x.says).length * 2 >= list.length).map(x => ({ ...x, panel: panelSays(Object.values(x.says)) }));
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
//   raters（專家代號）, reps: [{ subject, trial, n, site（網站說做對；網站沒數到是 null）, clear（網站看得清楚）, says: { 代號: true／false }, panel }]（專家看到的每一下）,
//   between: [{ a, b, n, same, kappa }]（專家兩兩比）, site: { n, same, kappa, counts, precision… }（網站和專家合起來的看法比）,
//   missed（專家看到、網站沒數到的下數）, extra（網站數到、專家沒按的下數）：不在 site 的比例裡，要另外寫出來,
//   trial（trialSummary：下數、對錯都照專家的）, missing: [說明]（評了但對不到錄製檔的） }
export function expertReport(ratings, rows) {
    const list = perRater(ratings);
    if (!list.length) return null;
    const sets = rows.filter(r => r.exam === 'trial' && !r.redo && Array.isArray(r.reps));
    const reps = [], missing = [], seen = new Set();
    let extra = 0;
    const judged = sets.map(row => {
        const said = list.map(r => ({ rater: r.rater, v: r.videos.find(x => x.workout === row.workout && x.who && x.who.subject === row.subject && x.who.trial === row.trial) }))
            .filter(x => x.v && x.v.marks.length);
        said.forEach(x => seen.add(x.v));
        const mine = sameReps(said.map(x => ({ rater: x.rater, marks: x.v.marks }))), map = alignMarks(mine.map(x => x.t), row.reps.map(x => x.end));
        if (mine.length) extra += map.filter((k, j) => k === null && row.reps[j].mark !== null).length;
        mine.forEach((x, n) => {
            const at = map.indexOf(n), mark = at < 0 ? null : row.reps[at].mark;       // null：網站沒數到這一下
            reps.push({ subject: row.subject, trial: row.trial, n, site: mark === null ? null : mark === 'g', clear: mark !== null && 'gcs'.includes(mark), says: x.says, panel: x.panel });
        });
        // 專家看的「提示有沒有用」：做對 g、做錯 c、一半一半 f（不算）；下數照專家看到的，網站沒數到的太淺也在裡面
        //   差幾度是網站量的，不是專家說的：拿掉，只看做對的比例（和那篇研究一樣）
        return { ...row, marks: mine.map(x => (x.panel === null ? 'f' : x.panel ? 'g' : 'c')).join(''), counted: mine.length, expected: mine.length, seen: null, score: null, short: null };
    });
    for (const r of list) for (const v of r.videos) {
        if (v.marks.length && !seen.has(v)) missing.push(r.rater + ' 評的「' + v.name + '」：' + (v.who ? '沒有受測者 ' + v.who.subject + ' 第 ' + v.who.trial + ' 組的錄製檔' : '檔名看不出是誰的第幾組'));
    }
    const raters = list.map(r => r.rater);
    const between = raters.flatMap((a, i) => raters.slice(i + 1).map(b => ({ a, b, ...agreement(reps.filter(x => a in x.says && b in x.says).map(x => [x.says[a], x.says[b]])) })));
    // 網站看不清楚的那幾下（面對手機）、沒數到的不比：沒有判斷，不是說錯
    const both = reps.filter(x => x.panel !== null && x.clear);
    const counts = { tp: 0, fn: 0, fp: 0, tn: 0 };
    for (const x of both) counts[x.panel ? (x.site ? 'tn' : 'fp') : (x.site ? 'fn' : 'tp')]++;
    return {
        raters, reps, between, missing, extra, missed: reps.filter(x => x.site === null).length,
        site: { ...agreement(both.map(x => [x.site, x.panel])), counts, ...scores(counts) },
        trial: trialSummary(judged)
    };
}
