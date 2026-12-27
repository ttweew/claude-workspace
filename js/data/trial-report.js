// 「提示有沒有用」的報表（12/24，實測報表 report.html）：每人三組深蹲，不提示 → 有提示（一半的人也不提示）→ 不提示
// 看什麼：第 3 組做對的比例比第 1 組多多少（兩組都沒有提示）。有提示的人進步得比沒提示的人多，才是提示有用；
//   只看有提示的人不夠：多做幾下、熱開了，本來就會變好
// 做對：到位，而且沒有任何錯誤（成績單圓環的綠色，js/analysis/score-card.js 的 markOf）；面對手機、看不到姿勢的不算
// 每組都是 10 下，網站沒數到的（蹲得太淺、沒站直就再蹲）當作沒做對（12/27）：以前只除以數到的那幾下，
//   新手第 1 組 5 下太淺、5 下做對會寫「5／5」，是滿分，第 3 組 10 下都做對也看不出進步
// 考法照哥倫比亞大學的研究（Luna 等人 2021，docs/final-report.md 的 [15]）；那篇用 3 位專家看影片算對錯，這裡是網站自己算的，
//   所以要再請專家看影片（專家評分頁）才算數：自己考自己、自己改考卷，只能當第一步

import { SET_CHECK } from '../analysis/set-check.js';

export const TRIAL = {
    least: 5,      // 一組至少要有幾下才算比例（要做 10 下；只有兩三下的話，差一下就差三四成）
    seen: 1 - SET_CHECK.part,   // 有沒數到的時候：至少這麼多比例的時間看得到側面的腿，才說得出是蹲太淺，不是沒拍到（和當場叫人重錄同一條線）
    sure: 0.05,    // 靠運氣的機會在 5% 以下，才說提示有用（一般研究的習慣）
    exact: 20      // 人數在這以內就把每一種分法都算一遍；更多的話種類太多，改抽 2 萬種
};
// 那篇研究算「成功」的人：第 3 組做對的下數比做錯的多（每組 15 人，3 位專家看影片算的；是看第 3 組自己，不是和第 1 組比）
export const LUNA = { app: 0.27, therapist: 0.6 };

const mean = list => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);
const count = (marks, letters) => [...marks].filter(m => letters.includes(m)).length;

// 一組：{ right（做對幾下）, total（除以幾下：看得清楚的＋沒數到的）, judged（看得清楚的下數）, missed（沒數到的）, share（0～1，算不出來是 null）,
//   blind（有沒數到的，又常常看不到腿：整組不算）, seen（幾成的時間看得到側面的腿）, score（AI 評分的平均） }
export function trialSet(row) {
    const marks = typeof row.marks === 'string' ? row.marks : '';
    const judged = count(marks, 'gcs'), right = count(marks, 'g'), missed = Math.max(0, (row.expected || 0) - row.counted), total = judged + missed;
    const seen = Number.isFinite(row.seen) ? row.seen : null, blind = missed > 0 && seen !== null && seen < TRIAL.seen;
    return {
        judged, right, missed, total, seen, blind, share: total >= TRIAL.least && !blind ? right / total : null,
        score: Number.isFinite(row.score) ? row.score : null, counted: row.counted, errors: row.errorCounts, close: count(marks, 'c'), shallow: count(marks, 's')
    };
}

// 每個人的三組：[{ subject, coach（第 2 組有沒有提示；沒錄第 2 組是 null）, sets: [第 1 組, 第 2 組, 第 3 組]（沒錄是 null）, change（第 3 組比第 1 組多幾成；算不出來是 null） }]
export function trialPeople(rows) {
    const people = new Map();
    for (const r of rows) {
        if (r.exam !== 'trial' || r.redo) continue;
        const p = people.get(r.subject) || { subject: r.subject, coach: null, sets: [null, null, null], change: null };
        p.sets[r.trial - 1] = trialSet(r);
        if (r.trial === 2) p.coach = r.coach === true;
        people.set(r.subject, p);
    }
    for (const p of people.values()) {
        const [first, , last] = p.sets;
        if (first && last && first.share !== null && last.share !== null) p.change = last.share - first.share;
    }
    return [...people.values()].sort((a, b) => a.subject.localeCompare(b.subject));
}

// 假如提示其實沒有用：每個人會進步多少早就定好了，只是剛好這幾個人分到有提示。把人隨便重分組，有幾成的分法差得和現在一樣多（或更多）
// 人少的時候每一種分法都算一遍，不用假設資料長什麼樣子（排列檢定）；一邊沒有人時是 null
export function luckChance(coached, control) {
    const k = coached.length, all = [...coached, ...control], n = all.length;
    if (!k || !control.length) return null;
    const total = all.reduce((a, b) => a + b, 0);
    const gap = sum => sum / k - (total - sum) / (n - k);
    const seen = gap(coached.reduce((a, b) => a + b, 0)) - 1e-9;   // 小數的誤差：一樣大的要算進去
    let same = 0, ways = 0;
    if (n <= TRIAL.exact) {
        const pick = (from, left, sum) => {
            if (!left) { ways++; if (gap(sum) >= seen) same++; return; }
            for (let i = from; i <= n - left; i++) pick(i + 1, left - 1, sum + all[i]);
        };
        pick(0, k, 0);
        return same / ways;
    }
    // 固定的亂數：同一批檔案每次打開都是同一個數字
    let s = 20261224;
    const random = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
    for (; ways < 20000; ways++) {
        const list = [...all];
        let sum = 0;
        for (let i = 0; i < k; i++) { const j = i + Math.floor(random() * (n - i)); [list[i], list[j]] = [list[j], list[i]]; sum += list[i]; }
        if (gap(sum) >= seen) same++;
    }
    return (same + 1) / (ways + 1);
}

// 這樣的人數，機會最低可以到多少（每一種分法都不一樣大的時候是 1／幾種分法）：高過 5% 表示人太少，再怎麼進步都說不準
export function leastChance(k, n) {
    let ways = 1;
    for (let i = 1; i <= k; i++) ways = ways * (n - k + i) / i;
    return 1 / ways;
}

// 整理好的結果：
//   groups：[{ coach, people（三組都算得出來的人）, shares（三組的平均比例；第 2 組可能是 null）, scores, change（平均多幾成）, better（第 3 組比第 1 組好的人數）, most（第 3 組做對的比做錯的多的人數，和那篇研究同一個算法）, again（第 1、3 組平均差多少，不管變好變壞） }]
//   left：算不進來的人 [{ subject, why }]
//   gap：有提示的人比沒提示的人多進步多少；chance：靠運氣的機會；least：這個人數最低能到多少
export function trialSummary(rows) {
    const people = trialPeople(rows);
    const used = people.filter(p => p.change !== null && p.coach !== null);
    const groups = [true, false].map(coach => {
        const g = used.filter(p => p.coach === coach);
        const at = (i, key) => mean(g.map(p => p.sets[i] && p.sets[i][key]).filter(v => v !== null && v !== undefined));
        return {
            coach, people: g, shares: [0, 1, 2].map(i => at(i, 'share')), scores: [0, 1, 2].map(i => at(i, 'score')),
            change: mean(g.map(p => p.change)), better: g.filter(p => p.change > 0).length, most: g.filter(p => p.sets[2].share > 0.5).length, again: mean(g.map(p => Math.abs(p.change)))
        };
    });
    const [coached, control] = groups;
    const both = coached.people.length > 0 && control.people.length > 0;
    return {
        people, used, groups,
        left: people.filter(p => !used.includes(p)).map(p => ({ subject: p.subject, why: whyLeft(p) })),
        gap: both ? coached.change - control.change : null,
        chance: luckChance(coached.people.map(p => p.change), control.people.map(p => p.change)),
        least: both ? leastChance(coached.people.length, used.length) : null
    };
}

function whyLeft(p) {
    const missing = p.sets.flatMap((s, i) => (s ? [] : ['第 ' + (i + 1) + ' 組']));
    if (missing.length) return '少了' + missing.join('、');
    const bad = [0, 2].filter(i => p.sets[i].share === null), name = i => '第 ' + (i + 1) + ' 組';
    const dark = bad.filter(i => p.sets[i].blind), few = bad.filter(i => !p.sets[i].blind);
    return [...dark.map(i => name(i) + '有 ' + Math.floor((1 - p.sets[i].seen) * 100) + '% 的時間看不到側面的腿，只數到 ' + p.sets[i].counted + ' 下'),
        ...(few.length ? [few.map(name).join('、') + '看得清楚的不到 ' + TRIAL.least + ' 下'] : [])].join('；');
}

// 沒數到、當作沒做對的有哪幾組（算進來的人才寫）：「受測者 A 第 1 組 5 下、第 3 組 1 下」；都數到了是空字串
export function missedText(s) {
    return s.used.map(p => [p, p.sets.flatMap((x, i) => (x && x.missed ? ['第 ' + (i + 1) + ' 組 ' + x.missed + ' 下'] : []))]).filter(([, l]) => l.length)
        .map(([p, l]) => '受測者 ' + p.subject + ' ' + l.join('、')).join('；');
}

const points = x => (Math.round(Math.abs(x) * 1000) / 10) + ' 個百分點';

// 結論：{ head（一句話，先說看不看得出有用）, why（為什麼這樣說）}。percent：把 0～1 寫成「62.5%」（metrics.js 的 percentText）
export function trialVerdict(s, percent) {
    const [coached, control] = s.groups;
    if (!s.used.length) return { head: '還沒有人三組都錄完', why: '每個人要錄第 1、2、3 組才算得出來' };
    if (!control.people.length) return { head: '還看不出來：沒有對照的人', why: '還沒有人第 2 組也不提示（代號 B、C、F、G…），分不出是提示有用，還是多做幾下本來就會變好' };
    if (!coached.people.length) return { head: '還看不出來：沒有人有提示', why: '還沒有人第 2 組有提示（代號 A、D、E、H…）' };
    if (s.gap <= 0) return { head: '這一批看不出提示有用', why: s.gap < 0 ? '有提示的人反而少進步 ' + points(s.gap) : '有提示、沒提示的人進步得一樣多' };
    const more = '有提示的人多進步 ' + points(s.gap), luck = '假如提示其實沒有用，隨便分組也';
    if (s.chance <= TRIAL.sure) return { head: '提示有用：' + more, why: '不太可能是運氣：' + luck + '只有 ' + percent(s.chance) + ' 的機會差這麼多' };
    const chance = luck + '有 ' + percent(s.chance) + ' 的機會差這麼多';
    return s.least > TRIAL.sure ? { head: more + '，但是人還太少', why: chance + '。兩邊各 3 個人以上才說得準' }
        : { head: more + '，但是還可能是運氣', why: chance + '（' + percent(TRIAL.sure) + ' 以下才算不太可能）' };
}

// 下載用的 CSV：一個人一組一列（Excel 打得開；欄位都是數字和固定的字，代號只有英文數字）
export function trialCsv(rows) {
    const head = ['受測者', '第 2 組', '第幾組', '這一組', '數到', '看得清楚', '沒數到', '做對', '做對的比例', 'AI 評分', '再改一點', '太淺', '上身前傾', '腳跟離地', '看得到腿的時間'];
    const lines = trialPeople(rows).flatMap(p => p.sets.flatMap((s, i) => (s ? [[
        p.subject, p.coach === null ? '沒錄' : p.coach ? '有提示' : '不提示', i + 1, i === 1 && p.coach ? '有提示' : '不提示', s.counted, s.judged, s.missed, s.right,
        s.share === null ? '' : Math.round(s.share * 1000) / 1000, s.score ?? '', s.close, s.shallow, s.errors.lean || 0, s.errors.heel || 0,
        s.seen === null ? '' : Math.round(s.seen * 1000) / 1000
    ].join(',')] : [])));
    return '\uFEFF' + [head.join(','), ...lines].join('\r\n') + '\r\n';
}
