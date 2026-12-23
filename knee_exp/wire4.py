def edit(p, pairs):
    t=open(p,encoding='utf-8').read()
    for a,b in pairs:
        assert t.count(a)==1,(p,t.count(a),a[:90]); t=t.replace(a,b)
    open(p,'w',encoding='utf-8').write(t)
edit('js/analysis/form.js',[
("// 這一下看得到這種錯嗎（12/24）：","""// 側面看得到的錯誤：AI 只判斷側面拍的那一下，特徵、標記、訓練資料都用這一份
//   面對手機才看得到的（front，12/24 膝蓋內夾）不放進去：多一欄、多一種標記，現在的模型就讀不懂；AI 也沒有這種例子可以學
export const sideRules = workoutId => (Object.prototype.hasOwnProperty.call(FORM_RULES, workoutId) ? FORM_RULES[workoutId].filter(r => !r.front) : []);

// 這一下看得到這種錯嗎（12/24）："""),
])
edit('js/analysis/features.js',[
("import { FORM_RULES, FORM_HOLD } from './form.js';","import { sideRules, FORM_HOLD } from './form.js';"),
("// AI 模型看的規則：面對手機才看得到的（front，12/24）不放。AI 只判斷側面拍的那一下，欄位多一格現在的模型就讀不懂\nconst ruleFeatures = workoutId => (FORM_RULES[workoutId] || []).filter(r => !r.front);\n\n",""),
("        this.rules = isWorkout(workoutId) ? ruleFeatures(workoutId) : [];","        this.rules = isWorkout(workoutId) ? sideRules(workoutId) : [];"),
("    const rules = ruleFeatures(workoutId).map(r => ({","    const rules = sideRules(workoutId).map(r => ({"),
])
edit('js/analysis/forest.js',[
("import { FORM_RULES } from './form.js';","import { sideRules } from './form.js';"),
("    return isWorkout(workout) && Object.prototype.hasOwnProperty.call(FORM_RULES, workout) ? ['good', ...FORM_RULES[workout].map(r => r.id)] : [];",
 "    const rules = isWorkout(workout) ? sideRules(workout) : [];\n    return rules.length ? ['good', ...rules.map(r => r.id)] : [];"),
("// classes：做對在第一個，錯誤照 form.js 的規則順序\n","// classes：做對在第一個，錯誤照 form.js 的規則順序（側面看得到的，sideRules）\n"),
])
edit('js/analysis/ai-judge.js',[
("import { errorRule, errorShort, FORM_RULES } from './form.js';","import { errorRule, errorShort, sideRules } from './form.js';"),
("    if (!hasAiModel(workoutId) || !Object.prototype.hasOwnProperty.call(FORM_RULES, workoutId)) return [];\n    return FORM_RULES[workoutId].filter(r => r.feet)","    if (!hasAiModel(workoutId)) return [];\n    return sideRules(workoutId).filter(r => r.feet)"),
("    if (!FORM_RULES[workoutId].some(r => measured(features, r.id))) return null;","    if (!sideRules(workoutId).some(r => measured(features, r.id))) return null;"),
("    const kinds = FORM_RULES[workoutId].filter(r => which.some(","    const kinds = sideRules(workoutId).filter(r => which.some("),
])
edit('tools/train.mjs',[
("import { FORM_RULES } from '../js/analysis/form.js';","import { sideRules } from '../js/analysis/form.js';"),
("    const limits = FORM_RULES[workout].map(rule","    const limits = sideRules(workout).map(rule"),
("    const feet = w => (Object.prototype.hasOwnProperty.call(FORM_RULES, w) ? FORM_RULES[w].filter(r => r.feet).map(r => r.id) : []);","    const feet = w => sideRules(w).filter(r => r.feet).map(r => r.id);"),
])
edit('tests/synthetic-sets.mjs',[
("    workouts.forEach((w, i) => conditionsFor(w).forEach((c, j) =>","    // 要面對手機做的那一組（膝蓋內夾，12/24）不做：這些是側面拍的，給 AI 訓練用\n    workouts.forEach((w, i) => conditionsFor(w).filter(c => !c.facing).forEach((c, j) =>"),
])
edit('js/analysis/coach.js',[
("        f.knees = kneesCount(s);     // 裡面看了膝蓋有沒有內夾的（12/24，深蹲正對手機）\n","        if (kneesCount(s)) f.knees = kneesCount(s);     // 裡面看了膝蓋有沒有內夾的（12/24，深蹲正對手機；有才寫）\n"),
])
edit('tests/report.test.mjs',[
("    // 舊的報表資料沒有 front：和以前一樣\n    const old = { ...lean, front: undefined };","    // 舊的報表資料沒有 front、unseen：和以前一樣\n    const old = { ...lean, front: undefined, unseen: undefined };"),
])
print('ok')
