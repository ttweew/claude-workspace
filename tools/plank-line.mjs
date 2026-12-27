// 棒式的門檻能不能再靠近專業的標準（12/28，docs/january-plan.md「棒式的門檻要不要調」；tools/exam-report.mjs 會印出來）
//   專業的標準：屁股離「肩膀到腳踝的直線」5 公分就算跑掉（docs/standards.md）。網站現在是往下 9、往上 12 公分：真人只有 10/20 的兩位組員，不知道撐棒式時 AI 會飄多少，先放寬
//   1 月每個人撐三次（做對、故意塌腰、故意屁股太高），量了才知道。怎麼調，錄影以前就寫好：
//     門檻＝做對的人裡偏最多的那一個，再加 1 公分；最嚴到 5 公分；只會變嚴，不會放寬
//     考法：一次留一個人，用其他人算門檻，再拿去考他。做對的最多 1 個人被說錯，才換
import { SAG, PIKE } from '../js/analysis/form.js';
import { percentText } from '../js/data/metrics.js';

export const PLAN = { body: 130, standard: 5, spare: 1, people: 6, wrong: 1 };   // 肩膀到腳踝約 130 公分
const NOW = { down: SAG * PLAN.body, up: PIKE * PLAN.body };
// 身體彎幾度（form.js 的 bendDegrees，資料表存的）→ 屁股離直線幾公分；沒偏到那一邊的是 0
// 捷徑：每個人都當作肩膀到腳踝 130 公分。跪著撐的只到膝蓋、比較短，公分會多算三成左右；比例（門檻真正用的）不受影響
const centimetres = degrees => (typeof degrees === 'number' && Number.isFinite(degrees) ? Math.max(0, Math.tan(degrees * Math.PI / 360) / 2 * PLAN.body) : null);
const KEYS = { good: 'good', sag: 'down', pike: 'up' };

// 資料表的列（js/data/dataset.js）→ 每個人撐三次各偏幾公分；重錄的在前面就挑掉了
export function plankPeople(rows) {
    const people = new Map();
    for (const r of rows) {
        if (r.workout !== 'plank' || !Object.hasOwn(KEYS, r.condition)) continue;
        const at = { down: centimetres(r.features.sag), up: centimetres(r.features.pike) };
        if (at.down === null || at.up === null) continue;
        if (!people.has(r.subject)) people.set(r.subject, { subject: r.subject });
        people.get(r.subject)[r.condition] ||= at;      // 一次撐到一半放下來會變兩次：看第一次
    }
    return [...people.values()].sort((a, b) => a.subject.localeCompare(b.subject));
}

// 做對的人 → 門檻（公分）
export function lineOf(goods) {
    const one = side => Math.min(NOW[side], Math.max(PLAN.standard, Math.max(...goods.map(g => g[side])) + PLAN.spare));
    return { down: one('down'), up: one('up') };
}
const off = (at, line) => at.down >= line.down || at.up >= line.up;
// 一個人的三次：做對的被說錯幾次、故意做錯的抓到幾次（要說得出是哪一種）
const score = (p, line) => ({ wrong: p.good && off(p.good, line) ? 1 : 0, caught: ['sag', 'pike'].filter(c => p[c] && p[c][KEYS[c]] >= line[KEYS[c]]).length });
const add = list => list.reduce((a, b) => ({ wrong: a.wrong + b.wrong, caught: a.caught + b.caught }), { wrong: 0, caught: 0 });

// → { people（三次都有的）, now、tuned（現在的門檻、一次留一個人調的：wrong 做對的被說錯幾人、caught 抓到幾次）, line（全部的人算的門檻）, change }；沒有人時 null
export function plankLine(rows) {
    const people = plankPeople(rows).filter(p => p.good && p.sag && p.pike);
    if (!people.length) return null;
    const now = add(people.map(p => score(p, NOW))), line = lineOf(people.map(p => p.good)), moved = line.down < NOW.down || line.up < NOW.up;
    const tuned = people.length > 1 ? add(people.map(p => score(p, lineOf(people.filter(q => q !== p).map(q => q.good))))) : null;
    return { people, now, tuned, line, change: people.length >= PLAN.people && moved && tuned.wrong <= PLAN.wrong };
}

const cm = v => (Math.round(v * 10) / 10) + ' 公分';
export function plankLines(rows) {
    const r = plankLine(rows);
    if (!r) return [];
    const n = r.people.length, say = s => '做對的 ' + n + ' 人有 ' + s.wrong + ' 人被說錯，故意做錯的抓到 ' + s.caught + '／' + n * 2 + ' 次（' + percentText(s.caught / (n * 2)) + '）';
    const why = n < PLAN.people ? '不換：三次都錄到的只有 ' + n + ' 個人，至少要 ' + PLAN.people + ' 個'
        : !(r.line.down < NOW.down || r.line.up < NOW.up) ? '不換：做對的人裡有人偏得比現在的門檻還多，收不緊'
            : r.change ? '換：往下 ' + cm(NOW.down) + ' → ' + cm(r.line.down) + '，往上 ' + cm(NOW.up) + ' → ' + cm(r.line.up) + '（專業的標準是 5 公分）'
                : '不換：一次留一個人考，做對的有 ' + r.tuned.wrong + ' 人被說錯，最多只能 ' + PLAN.wrong + ' 人';
    return ['屁股離「肩膀到腳踝的直線」最多幾公分（準備、起身不算）：', '', '| 受測者 | 做對：往下／往上 | 故意塌腰：往下 | 故意屁股太高：往上 |', '| --- | --- | --- | --- |',
        ...r.people.map(p => '| ' + [p.subject, cm(p.good.down) + '／' + cm(p.good.up), cm(p.sag.down), cm(p.pike.up)].join(' | ') + ' |'), '',
        '- 現在的門檻（往下 ' + cm(NOW.down) + '、往上 ' + cm(NOW.up) + '）：' + say(r.now),
        ...(r.tuned ? ['- 照錄影前寫好的規則調，一次留一個人考：' + say(r.tuned)] : []), '- ' + why];
}
