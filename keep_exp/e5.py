def edit(p, pairs):
    t=open(p,encoding='utf8').read()
    for a,b in pairs:
        assert t.count(a)==1,(p,t.count(a),a[:80]); t=t.replace(a,b)
    open(p,'w',encoding='utf8').write(t)
t=open('js/analysis/sets.js',encoding='utf8').read()
a=t.index("// ---------- 第幾組 ----------"); b=t.index("// ---------- 那一天做得最多的一組 ----------")
t=t[:a]+t[b:]
open('js/analysis/sets.js','w',encoding='utf8').write(t)
edit('js/analysis/sets.js',[
("""// 問的那一句和三個答案（由累到輕鬆）。計次問幾下；棒式問還能不能撐；課表一次做了好幾個動作，問整套的感覺
export const ASK = {
    reps: { text: '還能再做幾下？', hard: '0～1 下', right: '2～3 下', easy: '4 下以上' },
    hold: { text: '還能再撐嗎？', hard: '撐不住了', right: '再一下下', easy: '還很輕鬆' },
    plan: { text: '這套做起來怎樣？', hard: '很累', right: '剛好', easy: '還很輕鬆' }
};
""","""// 問的那一句和三個答案（由累到輕鬆；短到手機上一行放得下）。計次問還剩幾下；棒式、課表（一次做了好幾個動作）沒有「幾下」，問感覺
const FEEL = { hard: '很累', right: '剛好', easy: '很輕鬆' };
export const ASK = {
    reps: { text: '還能再做幾下？', hard: '0～1', right: '2～3', easy: '4 以上' },
    hold: { text: '撐完覺得怎樣？', ...FEEL },
    plan: { text: '做完覺得怎樣？', ...FEEL }
};
// 課表做完回答之後寫的：下次怎麼排（plan.js 的 suggestStep 照這個答案排）
export const PLAN_NOTED = { hard: '記下了：下次不加，照今天的量做', right: '記下了：下次做得好的那幾項多一點', easy: '記下了：下次做得好的那幾項多加一些' };
"""),
("""    const out = { rest: REST[effort], why: '' };
    if (goal !== null)""","""    const out = { rest: REST[effort] };
    if (goal !== null)"""),
])
edit('js/analysis/plan.js',[("'、你說撐不住了，這次 '","'、你說很累，這次 '"),("'、你說還很輕鬆，這次 '","'、你說很輕鬆，這次 '"),("'、你說還很輕鬆，多 '","'、你說還有力氣，多 '")])
edit('js/analysis/coach.js',[("'你說撐不住了。留一點力氣就好，不用每次撐到沒力。'","'你說很累。留一點力氣就好，不用每次撐到沒力。'")])
edit('tests/plan.test.mjs',[("'上次 10 下、你說還很輕鬆，多 2 下'","'上次 10 下、你說還有力氣，多 2 下'"),("'上次最久 23 秒、你說還很輕鬆，這次 30 秒'","'上次最久 23 秒、你說很輕鬆，這次 30 秒'"),("'上次最久 23 秒、你說撐不住了，這次 20 秒就好'","'上次最久 23 秒、你說很累，這次 20 秒就好'")])
edit('js/analysis/score-card.js',[
("""import { changed } from './progress.js';
""","""import { changed } from './progress.js';
import { setNumber, lastWord } from './set-number.js';
import { amountOf } from './sets.js';
"""),
("""export const amount = s => (WORKOUTS[s.workout].kind === 'hold' ? Math.floor(s.best) : s.count);
""","""export const amount = amountOf;
"""),
("""// 和以前比的一句話。earlier：這一次以前的全部紀錄（舊的在前面）
//   record：是不是目前最好的一次（要有兩次以上的紀錄才說，只比過一次時「比上次多」就夠了）
export function news(s, earlier) {""","""// 目前最多的一次是幾下（棒式最久幾秒）：要有兩次以上的紀錄才算數，只比過一次時「比上次多」就夠了；沒有是 null
//   運動中破紀錄當場說（js/analysis/record.js）和成績單用同一個
export function bestBefore(workoutId, earlier) {
    const same = (Array.isArray(earlier) ? earlier : []).filter(x => x && x.workout === workoutId);
    return same.length > 1 ? Math.max(...same.map(amount)) : null;
}
// 今天連著做的第幾組：「第 2 組」；第一組不寫
export function setText(s, earlier) {
    const n = setNumber(s, earlier);
    return n > 1 ? '第 ' + n + ' 組' : '';
}
// 和以前比的一句話。earlier：這一次以前的全部紀錄（舊的在前面）；幾分鐘前剛做完的叫「上一組」（set-number.js）
//   record：是不是目前最好的一次
export function news(s, earlier) {"""),
("""    const last = same[same.length - 1], d = amount(s) - amount(last);
    const record = same.length > 1 && amount(s) > Math.max(...same.map(amount));
    if (d > 0) return { trend: 'up', record, text: (hold ? '比上次多撐 ' : '比上次多 ') + d + unit + (record ? '，是目前最' + (hold ? '久' : '多') + '的一次' : '') };
    if (d < 0) return { trend: 'down', record: false, text: (hold ? '比上次少撐 ' : '比上次少 ') + -d + unit };
""","""    const last = same[same.length - 1], d = amount(s) - amount(last), word = lastWord(s, last), best = bestBefore(s.workout, earlier);
    const record = best !== null && amount(s) > best;
    if (d > 0) return { trend: 'up', record, text: '比' + word + (hold ? '多撐 ' : '多 ') + d + unit + (record ? '，是目前最' + (hold ? '久' : '多') + '的一次' : '') };
    if (d < 0) return { trend: 'down', record: false, text: '比' + word + (hold ? '少撐 ' : '少 ') + -d + unit };
"""),
("""text: (hold ? '和上次撐一樣久' : '和上次一樣 ' + s.count + ' 下')""","""text: '和' + word + (hold ? '撐一樣久' : '一樣 ' + s.count + ' 下')"""),
])
