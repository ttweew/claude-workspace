// 試用問卷（12/27，survey.html）：沒用過的人拿自己的手機用一次，再回答「好不好用」
// 為什麼要：五個目標量的都是「準不準」，沒有一個數字說明「別人會不會用」；而且人只有錄影那天會來，那天沒問就補不回來了
//   用的是每個人自己的手機，順便知道網站在幾種真的手機上能不能用、5 下有沒有剛好數到 5
// 10 題是 SUS（System Usability Scale，Brooke 1996）：最多研究在用的「好不好用」問卷，分數可以和別的 App 比。
//   題目照英文原文自己翻的，「系統」換成「網站」；順序不能改：單數題是好話、雙數題是壞話，一路按同一個答案會剛好 50 分，看得出來
// 網站不上傳答案：組成一段文字，由填的人自己傳給找他來的人（LINE）。不問名字、年齡
import { WORKOUTS } from '../analysis/workouts.js';

export const SUS = [
    '我想我會常常用這個網站',
    '我覺得這個網站太複雜了，沒有必要這樣',
    '我覺得這個網站很容易用',
    '我想我需要有懂的人幫忙，才會用這個網站',
    '我覺得這個網站的各個功能搭配得很好',
    '我覺得這個網站有太多前後不一致的地方',
    '我想大部分的人很快就能學會用這個網站',
    '我覺得這個網站用起來很麻煩',
    '我用這個網站的時候很有把握',
    '我要先學很多東西，才會用這個網站'
];
export const SUS_ENDS = ['非常不同意', '非常同意'];     // 1 和 5；中間的不寫字

// 其他的題目：label 是傳出去的那一行開頭的字，也用來讀回來（要改就要一起想：以前傳的會讀不到）
export const ASKS = [
    { id: 'done', label: '看到成績單', q: '剛才有沒有做到看見成績單？', options: ['有，全部自己來', '有，但是有人幫忙', '沒有'] },
    { id: 'next', label: '知道先改哪裡', q: '看完成績單，知道下次要先改哪裡嗎？', options: ['知道', '不太清楚', '沒看到成績單'] },
    { id: 'train', label: '一週運動', q: '平常一個禮拜運動幾天？', options: ['幾乎沒有', '1～2 天', '3 天以上'] },
    { id: 'before', label: '以前用過', q: '以前用過這個網站嗎？', options: ['第一次', '用過'] }
];
export const TRY_REPS = 5;                  // 請每個人做幾下：全部的人一樣，才看得出數得準不準
export const NOTE_MAX = 200;
export const HEAD = '【試用問卷】';

const isScore = v => Number.isInteger(v) && v >= 1 && v <= 5;
export const susDone = sus => Array.isArray(sus) && sus.length === SUS.length && sus.every(isScore);

// SUS 的算法（Brooke 1996）：單數題減 1、雙數題用 5 去減，加起來乘 2.5 → 0～100 分。沒答完是 null
export function susScore(sus) {
    return susDone(sus) ? sus.reduce((sum, v, i) => sum + (i % 2 ? 5 - v : v - 1), 0) * 2.5 : null;
}

// 還沒答的：[{ kind: 'ask' 或 'sus', at（第幾題，從 0 開始） }]，照畫面上的順序
export function unanswered({ asks = {}, sus = [] }) {
    const ask = ASKS.map((a, at) => ({ kind: 'ask', at })).filter(x => !ASKS[x.at].options.includes(asks[ASKS[x.at].id]));
    return [...ask.filter(x => x.at < 2), ...SUS.map((_, at) => ({ kind: 'sus', at })).filter(x => !isScore(sus[x.at])), ...ask.filter(x => x.at >= 2)];
}

// 這支手機從 since 之後做了什麼（首頁的運動紀錄，history：session.js 的 loadHistory）→「深蹲 5 下」；沒有是空字串
//   有做深蹲就寫深蹲（做完 5 下又去試別的動作的人）；做了兩次以後面那次為準
export function recentWork(history, since) {
    const mine = history.filter(x => x.date >= since), s = mine.filter(x => x.workout === 'squat').pop() || mine.pop();
    if (!s) return '';
    return WORKOUTS[s.workout].name + ' ' + (WORKOUTS[s.workout].kind === 'hold' ? s.best + ' 秒' : s.count + ' 下');
}

// 意見只留一行：換行、太長的收起來（不然讀回來時會和別的欄位混在一起）
export const oneLine = text => String(text === undefined || text === null ? '' : text).replace(/\s+/g, ' ').trim().slice(0, NOTE_MAX);

const NO_RECORD = '沒有紀錄';
// 要傳出去的文字。code：這一份的編號（隨機的，同一份傳兩次才認得出來）；did：recentWork 的字；phone：「iOS 18.2 · Safari 18」
export function surveyText({ code, asks, sus, note }, { did = '', phone = '' } = {}) {
    const lines = [HEAD + ' ' + code, '好不好用：' + sus.join(' '), ...ASKS.map(a => a.label + '：' + asks[a.id]), '剛才做的：' + (did || NO_RECORD), '手機：' + (phone || '不明')];
    const words = oneLine(note);
    if (words) lines.push('意見：' + words);
    return lines.join('\n');
}

// 主持人把 LINE 收到的整段貼上來 → 每一份。中間夾著名字、時間、別的對話都沒關係：只認得自己的那幾行
//   LINE「傳送聊天記錄」存成的檔，好幾行的訊息前後有引號：最後一行的引號拿掉，不然同一種手機會變成兩種（12/27）
//   同一份傳了兩次（編號一樣）只算最後一次；10 題沒有答完、數字不對的不算，回傳有幾份（bad）
export function readSurveys(text) {
    const parts = String(text).split(HEAD), byCode = new Map();
    let bad = 0;
    for (const [i, part] of parts.entries()) {
        if (!i) continue;       // 第一份以前的對話
        const quoted = /"\s*$/.test(parts[i - 1]);
        const line = label => { const m = new RegExp('(?:^|\\n)\\s*' + label + '：([^\\n]*)').exec(part), v = m ? m[1].trim() : ''; return quoted ? v.replace(/"$/, '').trim() : v; };
        const code = (/^\s*([A-Z0-9]{4})(?![A-Z0-9])/.exec(part) || [])[1], sus = line('好不好用').split(/\s+/).filter(Boolean).map(Number);
        if (!code || !susDone(sus)) { bad++; continue; }
        const asks = {};
        for (const a of ASKS) { const v = line(a.label); asks[a.id] = a.options.includes(v) ? v : ''; }
        byCode.delete(code);
        byCode.set(code, { code, sus, score: susScore(sus), asks, did: line('剛才做的'), phone: line('手機'), note: oneLine(line('意見')) });
    }
    return { people: [...byCode.values()], bad };
}

// 全部的人 → 平均、標準差（一個人沒有）、最低最高、每一題選什麼的有幾個、5 下有沒有剛好數到、有幾種手機
export function surveySummary(people) {
    const n = people.length;
    if (!n) return null;
    const scores = people.map(p => p.score), mean = scores.reduce((a, b) => a + b, 0) / n;
    const count = (id, v) => people.filter(p => p.asks[id] === v).length;
    const squat = people.map(p => new RegExp('^' + WORKOUTS.squat.name + ' (\\d+) 下$').exec(p.did)).filter(Boolean).map(m => Number(m[1]));
    return {
        n, mean, sd: n > 1 ? Math.sqrt(scores.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1)) : null,
        low: Math.min(...scores), high: Math.max(...scores),
        self: count('done', ASKS[0].options[0]), helped: count('done', ASKS[0].options[1]), knows: count('next', ASKS[1].options[0]), first: count('before', ASKS[3].options[0]),
        train: ASKS[2].options.map(o => [o, count('train', o)]),
        // 沒有紀錄的（none）不能當作沒這個人（12/27）：可能沒做，也可能做了、一下都沒數到
        squats: squat.length, exact: squat.filter(c => c === TRY_REPS).length, none: people.filter(p => !p.did || p.did === NO_RECORD).length,
        phones: [...new Set(people.map(p => p.phone).filter(p => p && p !== '不明'))].sort(),
        notes: people.map(p => p.note).filter(Boolean)
    };
}

// 可以比的分數：兩個都在同一篇（Hyzy 等人 2022，117 個分數；doi:10.2196/37290）
export const SUS_USUAL = 68, SUS_FITNESS = 83.3;
const one = v => String(Math.round(v * 10) / 10);
// 結果的幾句話（問卷頁最下面、tools/exam-report.mjs 都用）
export function surveyLines(s) {
    if (!s) return [];
    const of = v => v + '／' + s.n + ' 人';
    return [
        '好不好用（SUS）：平均 ' + one(s.mean) + ' 分（' + s.n + ' 人，最低 ' + one(s.low) + '、最高 ' + one(s.high) + (s.sd === null ? '' : '，標準差 ' + one(s.sd)) + '）',
        '比一比：一般的軟體平均 ' + SUS_USUAL + ' 分，運動類的 App 平均 ' + SUS_FITNESS + ' 分',
        '不用人幫忙就做到成績單：' + of(s.self) + (s.helped ? '；有人幫忙的 ' + s.helped + ' 人' : ''),
        '看完知道下次先改哪裡：' + of(s.knows),
        '第一次用：' + of(s.first),
        '平常一週運動：' + s.train.map(([o, c]) => o + ' ' + c + ' 人').join('、'),
        s.squats ? '做 ' + TRY_REPS + ' 下深蹲，剛好數到 ' + TRY_REPS + ' 下：' + s.exact + '／' + s.squats + ' 支手機' : '沒有人的手機留下深蹲的紀錄',
        ...(s.none ? ['沒有紀錄的 ' + s.none + ' 支手機：沒有做，或做了但一下都沒數到，要問他'] : []),
        '手機：' + (s.phones.length ? s.phones.length + ' 種（' + s.phones.join('；') + '）' : '不明')
    ];
}
