def edit(p, pairs):
    t=open(p,encoding='utf8').read()
    for a,b in pairs:
        assert t.count(a)==1,(p,t.count(a),a[:80]); t=t.replace(a,b)
    open(p,'w',encoding='utf8').write(t)
edit('js/analysis/coach.js',[
("""import { savedSides, compareSides } from './sides.js';
""","""import { savedSides, compareSides } from './sides.js';
import { amountOf, nextTime, savedEffort } from './sets.js';
"""),
("""// 回傳 null（不是計次、計時的動作）或給教練看的數字
export function coachFacts(s, series) {""","""// best、sets：今天這個動作做得最多的一組、做了幾組（sets.js 的 lastBest）；「下次做幾下」照最多的那一組算，和智慧課表一樣。沒給就照這一組
// 回傳 null（不是計次、計時的動作）或給教練看的數字
export function coachFacts(s, series, { best = s, sets = 1 } = {}) {"""),
("""    const f = { workout: s.workout, name: w.name, kind: w.kind, count: s.count, clean: s.clean, errors };
""","""    const f = { workout: s.workout, name: w.name, kind: w.kind, count: s.count, clean: s.clean, errors };
    f.next = { goal: nextTime(best), now: amountOf(best), sets, effort: savedEffort(best) };
"""),
("""    if (f.kind === 'hold') {
        return { kind: 'next', title: '多撐 5 秒', why: '最久撐了 ' + formatSeconds(f.best) + (f.count && f.clean === f.count ? '，每一次都沒有偵測到錯誤。' : '。') };
    }
""","""    if (f.kind === 'hold') return { kind: 'next', title: nextStep(f), why: nextWhy(f) || '最久撐了 ' + formatSeconds(f.best) + (f.count && f.clean === f.count ? '，每一次都沒有偵測到錯誤。' : '。') };
"""),
("""    const good = goodPoints(f);
    return { kind: 'next', title: '多做 2 下', why: good.length ? '這組' + good.join('、') + '。' : '姿勢穩了再慢慢加。' };
}
""","""    const good = goodPoints(f);
    return { kind: 'next', title: nextStep(f), why: nextWhy(f) || (good.length ? '這組' + good.join('、') + '。' : '姿勢穩了再慢慢加。') };
}

// 下次做幾下、撐幾秒（sets.js 的 nextTime，和智慧課表同一個數字）：「做 11 下」「撐到 30 秒」；不用加的寫「一樣做 10 下」
//   今天做了好幾組：照最多的那一組算，寫清楚是第一組（後面幾組累了，本來就會少幾下）
function nextStep(f) {
    const { goal, now, sets } = f.next, more = goal > now, first = sets > 1 ? '第一組' : '';
    return f.kind === 'hold' ? (more ? first + '撐到 ' : first + '一樣撐 ') + goal + ' 秒' : first + (more ? '做 ' : '一樣做 ') + goal + ' 下';
}
// 沒有叫人多做的原因：自己說快做到底了、已經做很多了；其他的情形是 ''
function nextWhy(f) {
    const { goal, now, effort } = f.next, hold = f.kind === 'hold';
    if (goal > now) return '';
    if (effort === 'hard') return hold ? '你說撐不住了。留一點力氣就好，不用每次撐到沒力。' : '你說快做到底了。留 2～3 下的力氣就夠有效，不用每次做到沒力。';
    return now >= SET_RANGE[f.kind][1] ? '一組' + (hold ? '撐 ' + now + ' 秒' : ' ' + now + ' 下') + '很多了，不用再加；每一' + (hold ? '次' : '下') + '一樣好更重要。' : '';
}
"""),
("""        return (f.count && f.clean === f.count ? '做得好：每一次都沒有偵測到錯誤。' : '') + '最久撐了 ' + formatSeconds(f.best) + '，下次試試多撐 5 秒。';
""","""        return (f.count && f.clean === f.count ? '做得好：每一次都沒有偵測到錯誤。' : '') + '最久撐了 ' + formatSeconds(f.best) + '，下次' + nextStep(f) + '。';
"""),
("""    return (good.length ? '做得好：' + good.join('、') + '。' : '') + '下次可以多做 2 下，或每一下放慢一點。';
""","""    return (good.length ? '做得好：' + good.join('、') + '。' : '') + '下次' + nextStep(f) + '。';
"""),
])
t=open('js/analysis/coach.js',encoding='utf8').read()
t=t.replace("import { amountOf, nextTime, savedEffort } from './sets.js';","import { SET_RANGE, amountOf, nextTime, savedEffort } from './sets.js';")
open('js/analysis/coach.js','w',encoding='utf8').write(t)
edit('js/cloud/ai-coach.js',[
("""    if (f.errors.length) data.錯誤 =""","""    // 下次做幾下（12/24，js/analysis/sets.js）：和成績單、智慧課表寫的同一個數字，Gemini 不要自己另外想一個
    data[f.kind === 'hold' ? '下次撐幾秒' : '下次做幾下'] = f.next.goal;
    if (f.errors.length) data.錯誤 ="""),
("""        '每句不超過 30 個字；不要列點、標題、表情符號、英文、網址；不要做醫療診斷；數字只能用下面有的。',""","""        '每句不超過 30 個字；不要列點、標題、表情符號、英文、網址；不要做醫療診斷；數字只能用下面有的，要說下次做多少就用下面寫的。',"""),
])
