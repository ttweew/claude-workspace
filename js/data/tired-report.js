// 實測報表的「做到累」（12/27，js/data/exams.js 的第四種考法）：疲勞分析（js/analysis/fatigue.js）說不說得出人真的累了
// 為什麼要：計畫書的目標 4 是疲勞預警，以前只檢查過「正常做的不會亂說」，沒有一組是真的做到做不動的，等於只考了一半
//   做到做不動的那一組：應該要說累；同一批人「做對」的 10 下（還不累）：不應該說累
import { fatigueOf, fatigueSeries } from '../analysis/fatigue.js';
import { WORKOUTS } from '../analysis/workouts.js';
import { percentText } from './metrics.js';

// 一組 → { signs: [跡象的字], from, to（前段、後段每下幾秒） }；不到 6 下、不是計次的動作：null（比不出來）
export function tiredOf(workout, reps) {
    const f = fatigueOf(fatigueSeries(workout, reps));
    return f && f.enough ? { signs: f.signs.map(s => s.text), from: f.front.seconds, to: f.back.seconds } : null;
}

// rows：實測報表的每一組（test-report.js 的 setResult，fatigue 是上面 tiredOf 的結果）
// 回傳 { sets（做到做不動的每一組）, judged（比得出來的）, caught（說得出累的）, fresh（還不累的、比得出來的）, wrong（還不累卻說累的） }；沒有這種考法是 null
export function tiredSummary(rows) {
    const sets = rows.filter(r => r.exam === 'tired' && !r.redo);
    if (!sets.length) return null;
    const judged = sets.filter(r => r.fatigue), fresh = rows.filter(r => !r.exam && !r.redo && r.condition === 'good' && r.fatigue);
    return { sets, judged, caught: judged.filter(r => r.fatigue.signs.length), fresh, wrong: fresh.filter(r => r.fatigue.signs.length) };
}

const share = (a, b) => a + '／' + b + ' 組' + (b ? '（' + percentText(a / b) + '）' : '');
const who = r => '受測者 ' + r.subject + ' ' + WORKOUTS[r.workout].name + ' ' + r.counted + ' 下';
// 每一組一句；沒有說累的寫前後段各幾秒，看得出差多少
const line = r => who(r) + '：' + (!r.fatigue ? '不到 6 下，比不出來' : r.fatigue.signs.join('、') || '看不出來（每下 ' + r.fatigue.from + ' → ' + r.fatigue.to + ' 秒）');

// 結論一句、細節幾句（報表的卡片、tools/exam-report.mjs 都用）
export function tiredText(s) {
    if (!s) return null;
    const head = !s.judged.length ? '還看不出來：每一組都不到 6 下' : s.caught.length === s.judged.length ? '做到做不動的，每一組都說得出累'
        : '做到做不動的 ' + s.judged.length + ' 組，說得出累的 ' + s.caught.length + ' 組';
    return {
        head,
        lines: ['做到做不動，說得出累：' + share(s.caught.length, s.judged.length),
            s.fresh.length ? '還不累（「做對」的 10 下），卻說累：' + share(s.wrong.length, s.fresh.length) : '還沒有「做對」的組可以比：不知道會不會亂說人累',
            ...s.sets.map(line), ...s.wrong.map(r => '說錯的：' + line(r))]
    };
}
