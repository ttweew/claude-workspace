// 還有哪幾組沒錄到（12/24）：錄影那天最後 15 分鐘看實測報表，人還在就能馬上補錄（使用說明「錄影那天怎麼排」）
//   只看這個人做過的考法：錄過「提示有沒有用」的才算他缺第幾組；「手機怎麼擺」「做到累」只算他做的那個動作（一個人選一種就好）
//   錄到了、但是網站一下都沒數到的也列出來：多半是人不在畫面裡、按錯按鈕。「手機怎麼擺」不列，太近本來就可能數不到
//     「提示有沒有用」從頭到尾都看得到腿的也不列（12/27）：每一下都太淺，就是 0／10，重錄反而不是他平常的樣子了
//   「做對、故意做錯」只撐了棒式的人，只看棒式的三次（12/28）：每個人都撐，其他三個動作只有 3～4 個人做
import { WORKOUTS } from '../analysis/workouts.js';
import { conditionsFor } from './test-mode.js';
import { EXAMS } from './exams.js';
import { WORKOUT_ORDER } from './test-report.js';
import { TRIAL } from './trial-report.js';

const SHOW = 4;      // 同一個動作缺很多組時，寫出前幾組就好

const quote = name => '「' + name + '」';
const some = names => names.slice(0, SHOW).map(quote).join('') + (names.length > SHOW ? '等 ' + names.length + ' 組' : '');
const label = (subject, exam) => '受測者 ' + subject + (exam === 'basic' ? '' : quote(EXAMS[exam]));

// rows：實測報表的每一組（test-report.js 的 setResult）
// 回傳每個人、每種考法缺哪些：[{ subject, exam, missing: [{ workout, names（哪幾組）, all（這個動作一組都沒有） }], empty: [{ workout, name }] }]；都錄到了是空陣列
export function missingSets(rows) {
    const out = [];
    for (const subject of [...new Set(rows.map(r => r.subject))].sort((a, b) => a.localeCompare(b))) for (const exam of Object.keys(EXAMS)) {
        const took = rows.filter(r => r.subject === subject && (r.exam || 'basic') === exam);
        if (!took.length) continue;
        const missing = [], plankOnly = exam === 'basic' && took.every(r => r.workout === 'plank');
        for (const workout of plankOnly ? ['plank'] : WORKOUT_ORDER) {
            const mine = took.filter(r => r.workout === workout);
            if ((exam === 'place' || exam === 'tired') && !mine.length) continue;
            const sets = conditionsFor(workout, exam, subject), names = sets.filter(c => !mine.some(r => r.condition === c.id)).map(c => c.name);
            if (names.length) missing.push({ workout, names, all: names.length === sets.length });
        }
        const empty = exam === 'place' ? [] : took.filter(r => !r.redo && r.counted === 0 && !(r.seen >= TRIAL.seen)).map(r => ({ workout: r.workout, name: r.conditionName }));
        if (missing.length || empty.length) out.push({ subject, exam, missing, empty });
    }
    return out;
}

// 一個人一句：「受測者 B：深蹲「故意膝蓋內夾」；伏地挺身、棒式整個沒錄」
export function missingLines(rows) {
    const name = id => WORKOUTS[id].name;
    return missingSets(rows).flatMap(({ subject, exam, missing, empty }) => {
        const none = missing.filter(m => m.all).map(m => name(m.workout));
        const parts = [...missing.filter(m => !m.all).map(m => name(m.workout) + some(m.names)), ...(none.length ? [none.join('、') + '整個沒錄'] : [])];
        return [
            ...(parts.length ? [label(subject, exam) + '：' + parts.join('；')] : []),
            ...(empty.length ? [label(subject, exam) + '：' + empty.map(e => name(e.workout) + quote(e.name)).join('、') + '有錄，但一下都沒數到。人在不在畫面裡？要的話重錄'] : [])
        ];
    });
}
