def edit(p, pairs):
    t=open(p,encoding='utf-8').read()
    for a,b in pairs:
        assert t.count(a)==1,(p,t.count(a),a[:90]); t=t.replace(a,b)
    open(p,'w',encoding='utf-8').write(t)

edit('js/analysis/form.js',[
("// 用沒有腳跟、腳尖的模型時，這個動作哪些錯誤判斷不了","""// 這一下看得到這種錯嗎（12/24）：面對手機的錯（膝蓋內夾）要正對手機、看了膝蓋的那一下；其他的錯要側面看得到姿勢的那一下
//   id 是 'good'（這一下應該是做對的）時：至少看了一種才算數
//   實測報表、模型對照用：看不到的不算漏掉，也不算「沒有說錯」
export function canSee(workoutId, id, rep) {
    const knees = hasKnees(rep), side = !!rep && rep.front !== true;
    if (id === 'good') return side || knees;
    const rule = errorRule(workoutId, id);
    return !!rule && (rule.front ? knees : side);
}

// 用沒有腳跟、腳尖的模型時，這個動作哪些錯誤判斷不了"""),
])
t=open('js/analysis/form.js',encoding='utf-8').read()
if 'hasKnees } from' not in t:
    i=t.index('import '); t=t[:i]+"import { hasKnees } from './front-count.js';\n"+t[i:]
    open('js/analysis/form.js','w',encoding='utf-8').write(t)

edit('js/analysis/model-compare.js',[
("// judged(id)：這個模型判斷得了這種錯嗎（YOLO 沒有腳跟、腳尖，「腳跟離地」判斷不了：那一下不算，不是漏掉，skipped）\n",
 "// judged(id, rep)：這一下判斷得了嗎，判斷不了的不算（skipped），不是漏掉、也不是「沒有說錯」：\n//   YOLO 沒有腳跟、腳尖，「腳跟離地」判斷不了；面對手機的那一下看不到上身前傾，側面的看不到膝蓋內夾（12/24，form.js 的 canSee）\n"),
("        if (truth !== 'good' && !judged(truth)) {","        if (!judged(truth, done[i])) {"),
])
edit('js/pages/compare.js',[
("的錯誤判斷不了（沒有腳跟、腳尖的點），不算');","判斷不了（沒有腳跟、腳尖的點，或那個方向看不到），不算');"),
])

edit('js/analysis/empty-set.js',[
("        // 各有多少毫秒：total 有在看、seen 有人、body 全身入鏡、posed 趴好（站著的動作一直算）、flat 趴好但是沒撐起來（棒式）、angled 側面或斜側面\n        this.ms = { total: 0, seen: 0, body: 0, posed: 0, flat: 0, angled: 0 };",
 "        // 各有多少毫秒：total 有在看、seen 有人、body 全身入鏡、posed 趴好（站著的動作一直算）、flat 趴好但是沒撐起來（棒式）、angled 側面或斜側面、square 正對手機\n        this.ms = { total: 0, seen: 0, body: 0, posed: 0, flat: 0, angled: 0, square: 0 };"),
("posed：趴好了沒；flat：趴平在地上（棒式）；value：計次看的那個角度（沒有是 null）\n    add({ person, hint = null, view = null, posed = true, flat = false, value = null }, now) {",
 "posed：趴好了沒；flat：趴平在地上（棒式）；value：計次看的那個角度（沒有是 null）\n    // square：正對手機（12/24，front-count.js 的 facing：看得到膝蓋有沒有內夾）\n    add({ person, hint = null, view = null, posed = true, flat = false, value = null, square = false }, now) {"),
("        if (flat) this.ms.flat += dt;\n","        if (flat) this.ms.flat += dt;\n        if (square) this.ms.square += dt;\n"),
])
edit('js/analysis/set-check.js',[
("// watch：SetWatch；short(提示)：短一點的寫法（js/ui/speech-plan.js 的 spokenHint）。拍得好回傳空字串\nexport function setNote(watch, short = text => text) {\n    const { total, seen, body, posed, angled } = watch.ms;",
 "// watch：SetWatch；short(提示)：短一點的寫法（js/ui/speech-plan.js 的 spokenHint）。拍得好回傳空字串\n// facing：這組要面對手機做（12/24，故意膝蓋內夾）：看的是有沒有正對手機，不是有沒有側身\nexport function setNote(watch, short = text => text, facing = false) {\n    const { total, seen, body, posed, angled, square } = watch.ms;"),
("        [angled, posed, '不是側面，看不到姿勢']","        facing ? [square, posed, '沒有正對手機，看不到膝蓋'] : [angled, posed, '不是側面，看不到姿勢']"),
])
edit('js/data/test-mode.js',[
("// { id（檔名用的代號：good 或錯誤代號）, name（按鈕上的字）, amount（做幾下或撐幾秒）, unit（下／秒） }",
 "// { id（檔名用的代號：good 或錯誤代號）, name（按鈕上的字）, amount（做幾下或撐幾秒）, unit（下／秒）, facing（要面對手機做，12/24；其他都是側面，沒有這一欄） }"),
("amount: plan.error, unit: plan.unit })));","amount: plan.error, unit: plan.unit, ...(r.front ? { facing: true } : {}) })));"),
])
edit('js/ui/test-bar.js',[
("            b.textContent = c.name + ' ' + c.amount + ' ' + c.unit + (done ? ' ✓' : '');","            b.textContent = label(c) + (done ? ' ✓' : '');"),
("            if (done) b.setAttribute('aria-label', c.name + ' ' + c.amount + ' ' + c.unit + '，已經錄過');","            if (done) b.setAttribute('aria-label', label(c) + '，已經錄過');"),
("const label = c => c.name + ' ' + c.amount + ' ' + c.unit;","// 要面對手機做的那一組寫出來（12/24，故意膝蓋內夾）：其他組都是側面，主持人才會記得請受測者轉過來\nconst label = c => c.name + ' ' + c.amount + ' ' + c.unit + (c.facing ? '（面對手機）' : '');"),
])
edit('js/data/test-report.js',[
("import { errorShort, errorRule } from '../analysis/form.js';","import { errorShort, errorRule, canSee } from '../analysis/form.js';"),
("""    // front：正面數的下數（12/14 正面也數）：只數次數、沒判斷錯誤，不算漏掉、也不算沒事（四個指標、誤報的分母都扣掉）
    row.front = items.filter(i => i && i.front === true).length;
""","""    // front：正面數的下數（12/14 正面也數）；unseen：看不到這組要看的錯誤的下數，不算漏掉、也不算沒事（四個指標、誤報的分母都扣掉）
    //   做對的組：只數次數、什麼都沒看的那幾下；故意膝蓋內夾的組（12/24）：沒有正對手機的；其他故意做錯的組：面對手機的
    row.front = items.filter(i => i && i.front === true).length;
    row.unseen = items.filter(i => !canSee(info.workout, info.condition, i)).length;
"""),
("""// 正面數的下數（12/14）：舊的報表資料沒有 front，當作 0
const frontOf = r => (Number.isInteger(r.front) && r.front > 0 ? r.front : 0);
// 故意做錯的組應該抓到幾下：應該做的下數扣掉正面數的（沒判斷），但不少於抓到的
const judgedExpected = r => Math.max(r.caught, r.expected - frontOf(r));""",
"""// 正面數的、看不到這種錯的下數（12/14、12/24）：舊的報表資料沒有，當作 0
const countOf = v => (Number.isInteger(v) && v > 0 ? v : 0);
const frontOf = r => countOf(r.front), unseenOf = r => countOf(r.unseen);
// 故意做錯的組應該抓到幾下：應該做的下數扣掉看不到這種錯的（沒判斷），但不少於抓到的
const judgedExpected = r => Math.max(r.caught, r.expected - unseenOf(r));"""),
("of: goodReps.reduce((s, r) => s + r.counted - frontOf(r), 0),","of: goodReps.reduce((s, r) => s + r.counted - unseenOf(r), 0),"),
("c.tn += r.counted - frontOf(r) - r.falseAlarms;","c.tn += r.counted - unseenOf(r) - r.falseAlarms;"),
("""        : r.counted + ' 下' + (frontOf(r) ? '（只數次數的 ' + frontOf(r) + ' 下沒判斷錯誤）' : '');""",
"""        : r.counted + ' 下' + (!unseenOf(r) ? '' : (errorRule(r.workout, r.condition) || {}).front ? '（沒有正對手機的 ' + unseenOf(r) + ' 下看不到膝蓋）' : '（只數次數的 ' + unseenOf(r) + ' 下沒判斷錯誤）');"""),
])
edit('js/analysis/voice-reply.js',[
("import { FRONT_HOLD_TEXT, FRONT_REP_TEXT } from './front-count.js';","import { FRONT_HOLD_TEXT, FRONT_REP_TEXT, KNEES_OK_TEXT, hasKnees } from './front-count.js';"),
("""    const only = hold ? FRONT_HOLD_TEXT : FRONT_REP_TEXT;
    if (front) parts.push(judged ? front + (hold ? ' 次' : ' 下') + only : only);
    parts.push(worst ? '最常出現的是' + names(worst.id) + ' ' + worst.n + (hold ? ' 次' : ' 下') : judged ? '沒有動作錯誤' : '側身才看得到姿勢');""",
"""    // 正對手機看了膝蓋的（12/24）：不說「只數次數」；都沒有內夾就說出來
    const knees = list.some(hasKnees), only = hold ? FRONT_HOLD_TEXT : knees ? '面對手機' : FRONT_REP_TEXT;
    if (front && (judged || !knees)) parts.push(judged ? front + (hold ? ' 次' : ' 下') + only : only);
    parts.push(worst ? '最常出現的是' + names(worst.id) + ' ' + worst.n + (hold ? ' 次' : ' 下') : judged ? '沒有動作錯誤' : knees ? KNEES_OK_TEXT + '，側身才看得到蹲多深' : '側身才看得到姿勢');"""),
])
edit('js/analysis/plan.js',[
("    if (!judged) return { workout: workoutId, goal: clamp(done, range), why: '上次 ' + done + ' 下都只數次數、看不到姿勢；這次側身做，網站才能判斷', focus };",
 "    if (!judged) return { workout: workoutId, goal: clamp(done, range), why: '上次 ' + done + ' 下都' + (kneesCount(last) ? '面對手機做；這次側身，才看得到蹲多深' : '只數次數、看不到姿勢；這次側身做，網站才能判斷'), focus };"),
])
t=open('js/analysis/plan.js',encoding='utf-8').read()
import re
m=re.search(r"import \{([^}]*judgedCount[^}]*)\} from './session.js';",t); assert m, 'plan import'
t=t.replace(m.group(0),"import {"+m.group(1).rstrip()+", kneesCount } from './session.js';"); open('js/analysis/plan.js','w',encoding='utf-8').write(t)
edit('js/cloud/ai-coach.js',[
("        if (f.front) data['只數次數的（看不到姿勢）'] = f.front;","        // 正對手機看了膝蓋的（12/24）：說清楚看了什麼、沒看什麼，Gemini 才不會誇他蹲得夠深\n        if (f.knees) data['面對手機、只看得到膝蓋有沒有往內夾的'] = f.knees;\n        if (f.front - (f.knees || 0) > 0) data['只數次數的（看不到姿勢）'] = f.front - (f.knees || 0);"),
])
edit('firestore.rules',[
("      && e.keys().hasOnly(['lean', 'heel', 'sag', 'pike', 'knee'])\n","      && e.keys().hasOnly(['lean', 'heel', 'sag', 'pike', 'knee', 'cave'])\n"),
("      && (!('knee' in e) || isCount(e.knee, count));","      && (!('knee' in e) || isCount(e.knee, count))\n      && (!('cave' in e) || isCount(e.cave, count));"),
])
edit('js/pages/main.js',[
("    const kind = shorts.length && depth === 'good' ? 'close' : depth;","    const kind = shorts.length && (depth === 'good' || depth === 'front') ? 'close' : depth;"),
("        watchFrame({ person: true, hint, view: processed.view.view, posed: isPosed(processed), flat: !!count && count.flat === true, value: count ? count.value : null }, now);",
 "        watchFrame({ person: true, hint, view: processed.view.view, posed: isPosed(processed), flat: !!count && count.flat === true, value: count ? count.value : null, square: isSquare(processed) }, now);"),
("        // 智慧課表這一格剛換下一項（workout 換了）：這一格的錯誤是上一項的，不顯示\n        showForm(hint.kind === 'ok' && !prompt && workout === counting ? tracked.form : null);",
 "        // 智慧課表這一格剛換下一項（workout 換了）：這一格的錯誤是上一項的，不顯示\n        // 面對手機數的時候，計次一直有一句說明：只顯示面對手機看得到的錯（12/24，膝蓋內夾）\n        showForm(hint.kind !== 'ok' || workout !== counting ? null : prompt ? facingErrors(tracked.form) : tracked.form);"),
("    if (set) set.note = setNote(set.watch, spokenHint);","    if (set) set.note = setNote(set.watch, spokenHint, !!set.condition.facing);"),
("// 每一格：hint 是入鏡提示、pose 是這一格的骨架","""// 正對手機、看得到膝蓋有沒有內夾（12/24，js/analysis/front-count.js 的 facing）；不看膝蓋的動作一直是 false
function isSquare(pose) {
    const front = tracker.counter && tracker.counter.front;
    return !!front && !!front.facing && pose.view.view === 'front' && front.facing(pose.width / pose.height);
}
// 面對手機看得到的錯誤（form.js 的 front）；沒有就是 null
const facingErrors = form => (form.errors.some(e => e.front) ? { ...form, errors: form.errors.filter(e => e.front) } : null);

// 每一格：hint 是入鏡提示、pose 是這一格的骨架"""),
])
print('ok')
