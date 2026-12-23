def edit(p, pairs):
    t=open(p,encoding='utf-8').read()
    for a,b in pairs:
        assert t.count(a)==1,(p,t.count(a),a[:90]); t=t.replace(a,b)
    open(p,'w',encoding='utf-8').write(t)

edit('js/analysis/tracker.js',[
("import { FeatureMeter } from './features.js';","import { FeatureMeter, heldMax } from './features.js';"),
("        this.faced = { errors: new Set(), peaks: new Map(), all: 0, seen: 0 };   // all：屁股下去的格子；seen：裡面正對手機、看得到膝蓋的\n",
 "        this.faced = { errors: new Set(), peaks: new Map(), samples: [] };   // samples：屁股下去的每一格，兩膝比兩腳窄幾 %（沒有正對手機、看不到膝蓋的是 null）\n"),
("""        if (low) this.faced.all++;
        if (facing) {
            if (form.m && form.m.cave !== null) this.faced.seen++;
            this.collect(form, seen.filter(e => e.front), this.faced.errors, this.faced.peaks);
        }
""","""        if (low) this.faced.samples.push({ t: timeMs, v: facing && form.m && form.m.cave !== null ? form.m.cave * 100 : null });
        if (facing) this.collect(form, seen.filter(e => e.front), this.faced.errors, this.faced.peaks);
"""),
("        this.faced.all = this.faced.seen = 0;\n","        this.faced.samples = [];\n"),
("""        //   只記面對手機看得到的（12/24，深蹲的膝蓋內夾）。knees：屁股下去的時候一半以上的格子看得到膝蓋，才算有看
""","""        //   只記面對手機看得到的（12/24，深蹲的膝蓋內夾）
"""),
("""        if (faced && (item.errors.length || (faced.all && faced.seen * 2 >= faced.all))) item.knees = true;
""","""        // knees（12/24）：蹲下去時兩膝的距離是兩腳的幾 %（最窄、持續 0.4 秒的那一段，和判斷內夾同一個量法；做對的在 100 以上）
        //   有這個數字＝有看膝蓋。一半以上的格子沒有正對手機、看不到膝蓋的不算有看：真的報了內夾的除外（畫面上已經說了）
        if (faced && faced.samples.length) {
            const held = heldMax(faced.samples), seen = faced.samples.filter(s => s.v !== null).length;
            if (held !== null && (item.errors.length || seen * 2 >= faced.samples.length)) item.knees = Math.round(100 - held);
        }
"""),
])

edit('js/analysis/front-count.js',[
("export const FRONT_INFO = '這個方向只數次數，側身才看得到姿勢';\n","""export const FRONT_INFO = '這個方向只數次數，側身才看得到姿勢';
// 深蹲（12/24）：正對手機還看得到膝蓋有沒有往內夾。說清楚哪個方向看得到什麼，斜著站的人也知道要轉哪一邊
export const KNEE_INFO = '正對手機看膝蓋，側身看蹲多深';
"""),
("export const FRONT_REP_TEXT = '只數次數';\n","""export const FRONT_REP_TEXT = '只數次數';
// 正對手機、看了膝蓋的那一下（rep.knees，12/24）：沒有內夾要說出來，不是「只數次數」
export const KNEES_OK_TEXT = '膝蓋沒有內夾';
export const hasKnees = rep => !!rep && rep.front === true && Number.isFinite(rep.knees);
export const frontText = rep => (!hasKnees(rep) ? FRONT_REP_TEXT : rep.errors && rep.errors.length ? '只看膝蓋' : KNEES_OK_TEXT);
"""),
])
edit('js/analysis/squat.js',[
("import { HIP_RULES, FRONT_INFO } from './front-count.js';","import { HIP_RULES, KNEE_INFO } from './front-count.js';"),
("    // 正面也數（12/14，front-count.js）：面對鏡頭時看屁股往下多少數次數，不判斷深度和姿勢\n    front: HIP_RULES.squat,\n    frontInfo: FRONT_INFO,",
 "    // 正面也數（12/14，front-count.js）：面對鏡頭時看屁股往下多少數次數，不判斷深度；正對手機時看膝蓋有沒有往內夾（12/24，form.js 的 cave）\n    front: HIP_RULES.squat,\n    frontInfo: KNEE_INFO,"),
])
edit('js/analysis/workouts.js',[
("import { HIP_RULES, FRONT_INFO, FRONT_REP_TEXT, FRONT_HOLD_TEXT } from './front-count.js';","import { HIP_RULES, FRONT_INFO, FRONT_HOLD_TEXT, frontText, hasKnees } from './front-count.js';"),
("""// 只數次數的那一下（12/14 正面也數、12/22 伏地挺身）沒有角度：「第 3 下 · 只數次數」
const frontToast = (rep, angled) => (rep.front ? '第 ' + rep.n + ' 下 · ' + FRONT_REP_TEXT : angled(rep));""",
"""// 只數次數的那一下（12/14 正面也數、12/22 伏地挺身）沒有角度：「第 3 下 · 只數次數」
//   看了膝蓋的（12/24）：「第 3 下 · 膝蓋沒有內夾」；內夾的只寫「第 3 下」，下一行會寫「膝蓋內夾」
const frontToast = (rep, angled) => (!rep.front ? angled(rep) : '第 ' + rep.n + ' 下' + (hasKnees(rep) && rep.errors && rep.errors.length ? '' : ' · ' + frontText(rep)));"""),
])
edit('js/analysis/session.js',[
("import { goalLine } from './goal.js';","import { goalLine } from './goal.js';\nimport { hasKnees } from './front-count.js';"),
("export const judgedCount = s => s.count - frontCount(s);\n","""export const judgedCount = s => s.count - frontCount(s);
// 面對手機的那幾下裡，看了膝蓋有沒有內夾的（12/24，深蹲正對手機）；舊的紀錄、雲端的紀錄沒有，當作 0
//   只存在這台裝置，不上傳雲端。不算進「沒有錯誤的比例」：只看了膝蓋，不知道蹲多深、上身有沒有太前傾
export const kneesCount = s => (s && Number.isInteger(s.knees) && s.knees > 0 && s.knees <= frontCount(s) ? s.knees : 0);
"""),
("        if (angled.length < items.length) s.front = items.length - angled.length;\n","""        if (angled.length < items.length) s.front = items.length - angled.length;
        const knees = items.filter(hasKnees).length;
        if (knees) s.knees = knees;
"""),
("""        const front = frontCount(s), judged = judgedCount(s);
        lines.push(w.name + ' ' + s.count + ' 下：' + [judged ? '到位 ' + s.good + '、再低一點 ' + s.close + '、太淺 ' + s.shallow : '',
            front ? '只數次數的 ' + front + ' 下' : ''].filter(Boolean).join('；'));
""","""        //   正對手機看了膝蓋的（12/24）：不是只數次數，寫看得到膝蓋的是幾下
        const front = frontCount(s), judged = judgedCount(s), knees = kneesCount(s);
        lines.push(w.name + ' ' + s.count + ' 下：' + [judged ? '到位 ' + s.good + '、再低一點 ' + s.close + '、太淺 ' + s.shallow : '',
            !front ? '' : !knees ? '只數次數的 ' + front + ' 下' : '面對手機的 ' + front + ' 下' + (knees === front ? '只看膝蓋' : '，看得到膝蓋的 ' + knees + ' 下')].filter(Boolean).join('；'));
"""),
("""    const front = frontCount(s);
    lines.push(errs.length
        ? '要注意：' + errs.map(([id, n]) => errorName(id) + ' ' + n + ' ' + (w.kind === 'hold' ? '次' : '下')).join('、')
        : front && front === s.count ? '看不到姿勢，沒有判斷錯誤'
            : (front ? '看得到姿勢的' : '') + '每一' + (w.kind === 'hold' ? '次' : '下') + '都沒有偵測到錯誤');
""","""    const front = frontCount(s), knees = kneesCount(s);
    lines.push(errs.length
        ? '要注意：' + errs.map(([id, n]) => errorName(id) + ' ' + n + ' ' + (w.kind === 'hold' ? '次' : '下')).join('、')
        : front && front === s.count ? (knees ? '膝蓋都沒有往內夾；側身才看得到蹲多深、上身有沒有太前傾' : '看不到姿勢，沒有判斷錯誤')
            : (front ? '看得到姿勢的' : '') + '每一' + (w.kind === 'hold' ? '次' : '下') + '都沒有偵測到錯誤' + (knees ? '，面對手機的膝蓋也沒有往內夾' : ''));
"""),
("    if (s.front !== undefined && !(isCount(s.front) && s.front > 0 && s.front <= s.count)) return false;\n","""    if (s.front !== undefined && !(isCount(s.front) && s.front > 0 && s.front <= s.count)) return false;
    if (s.knees !== undefined && !kneesCount(s)) return false;     // 看了膝蓋的（12/24）：1～front 的整數
"""),
])
edit('js/analysis/score-card.js',[
("import { judgedCount, frontCount } from './session.js';","import { judgedCount, frontCount, kneesCount } from './session.js';"),
("import { FRONT_HOLD_TEXT } from './front-count.js';","import { FRONT_HOLD_TEXT, KNEES_OK_TEXT, hasKnees } from './front-count.js';"),
("//   g 做對、c 再改一點（有錯誤，或再低一點就到位）、s 太淺、f 只數次數（看不到姿勢）；棒式一次一格：g 做對、c 有錯誤、f 只計時\n",
 "//   g 做對、c 再改一點（有錯誤，或再低一點就到位）、s 太淺、f 只數次數（看不到姿勢）；棒式一次一格：g 做對、c 有錯誤、f 只計時\n//   k 正對手機、膝蓋沒有內夾（12/24）：和 f 一樣是藍色，因為還不知道蹲多深，不能算「做對」；內夾的是 c\n"),
("    f: { name: '只數次數', cls: 'front' }\n};","    k: { name: KNEES_OK_TEXT, cls: 'front' },\n    f: { name: '只數次數', cls: 'front' }\n};"),
("    if (item.front) return 'f';","    if (item.front) return !hasKnees(item) ? 'f' : wrong ? 'c' : 'k';"),
("/^[gcsf]+$/.test(s.marks)","/^[gcsfk]+$/.test(s.marks)"),
("    if (frontCount(s) && judged) out.push({ value: frontCount(s) + ' 下', label: '只數次數' });","    if (frontCount(s) && judged) out.push({ value: frontCount(s) + ' 下', label: kneesCount(s) ? '面對手機' : '只數次數' });"),
])
edit('js/analysis/coach.js',[
("import { frontCount } from './session.js';","import { frontCount, kneesCount } from './session.js';"),
("        f.front = frontCount(s);\n        if (!isNum(f.lowest))","        f.front = frontCount(s);\n        f.knees = kneesCount(s);     // 裡面看了膝蓋有沒有內夾的（12/24，深蹲正對手機）\n        if (!isNum(f.lowest))"),
("""    const top = f.errors[0];
    if (top && (top.count >= COACH.ERROR_REPS || (total && top.count / total >= COACH.ERROR_SHARE))) {
        const rule = errorRule(f.workout, top.id);
""","""    //   比例的分母：膝蓋內夾是面對手機、看了膝蓋的那幾下，其他的錯是側面看得到姿勢的那幾下
    const top = f.errors[0], rule = top && errorRule(f.workout, top.id), seen = rule && rule.front ? f.knees : total;
    if (top && (top.count >= COACH.ERROR_REPS || (seen && top.count / seen >= COACH.ERROR_SHARE))) {
"""),
("""        if (f.front && f.front / f.count >= COACH.FRONT_SHARE) {
            out.push({
                title: '側身對著手機',
                why: '有 ' + f.front + ' 下只數得出次數。""","""        if (f.knees && f.front / f.count >= COACH.FRONT_SHARE) {
            // 正對手機看了膝蓋（12/24）：先說看到什麼，再說換個方向還看得到什麼
            const fine = !f.errors.some(e => (errorRule(f.workout, e.id) || {}).front);
            out.push({
                title: '下一組側身做',
                why: (fine ? '膝蓋都沒有往內夾。' : '') + '側身、手腳都拍到，才看得到蹲多深、上身有沒有太前傾。',
                line: (fine ? '面對手機做的膝蓋都沒有往內夾；' : '') + '下一組側身對著手機，才看得到蹲多深、上身有沒有太前傾。'
            });
        } else if (f.front && f.front / f.count >= COACH.FRONT_SHARE) {
            out.push({
                title: '側身對著手機',
                why: '有 ' + f.front + ' 下只數得出次數。"""),
])
print('ok')
