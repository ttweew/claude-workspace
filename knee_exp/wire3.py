def edit(p, pairs):
    t=open(p,encoding='utf-8').read()
    for a,b in pairs:
        assert t.count(a)==1,(p,t.count(a),a[:90]); t=t.replace(a,b)
    open(p,'w',encoding='utf-8').write(t)

edit('js/analysis/rep-series.js',[
("const DEPTHS = ['good', 'close', 'shallow'];","""// 面對手機做的深蹲（12/24）：沒有深度，長條畫膝蓋打開多少（rep.knees：兩膝的距離是兩腳的幾 %）
//   公開資料的真人（正對手機、標「做對」的 567 下）九成在 104～179%，一半在 130～140%；85% 以下是內夾（form.js 的 CAVE）
export const KNEE_BAR = { low: 50, high: 170, line: 100 - CAVE * 100 };
export const kneesHeight = rep => (hasKnees(rep) ? Math.max(DEPTH_BAR.least, Math.min(1, (rep.knees - KNEE_BAR.low) / (KNEE_BAR.high - KNEE_BAR.low))) : DEPTH_BAR.least);
// 這一組的長條畫什麼：有側面做的畫深度；全部面對手機、看了膝蓋的畫膝蓋；都沒有是 null
export const barKind = items => (items.some(r => r && !r.front && isNum(r.min)) ? 'depth' : items.some(hasKnees) ? 'knees' : null);
const DEPTHS = ['good', 'close', 'shallow'];"""),
("import { errorRule } from './form.js';","import { errorRule, CAVE } from './form.js';\nimport { hasKnees } from './front-count.js';"),
])
edit('js/ui/rep-pick.js',[
("import { DEPTH_LINES, depthHeight, goodHeight } from '../analysis/rep-series.js';\nimport { toGo } from '../analysis/reps.js';\n",
 "import { DEPTH_LINES, depthHeight, goodHeight, kneesHeight, barKind, KNEE_BAR } from '../analysis/rep-series.js';\nimport { toGo } from '../analysis/reps.js';\nimport { hasKnees, KNEES_OK_TEXT } from '../analysis/front-count.js';\n"),
("import { userFigure, standardFigure, wrongLines, COMPARED } from './pose-compare.js';\n","import { userFigure, standardFigure, wrongLines, COMPARED } from './pose-compare.js';\nimport { userFront, standardFront } from './front-figure.js';\n"),
("const TITLE = { squat: '每一下蹲多深', pushup: '每一下撐多低', lunge: '每一下蹲多深' };\n",
 "const TITLE = { squat: '每一下蹲多深', pushup: '每一下撐多低', lunge: '每一下蹲多深' };\n// 面對手機做的深蹲（12/24）：長條是膝蓋打開多少，虛線以下是往內夾\nconst KNEES = { title: '每一下膝蓋打開多少', hint: '長條低於虛線，就是膝蓋往內夾。點一條，看那一下的姿勢' };\n"),
("""    if (rep.front) return { title: '第 ' + rep.n + ' 下，只數次數', note: '這一下看不清楚姿勢。側身、手腳都拍到，才看得到有沒有到位、有沒有做錯。' };
""","""    if (hasKnees(rep)) {
        const wide = rep.knees >= 100 ? '兩膝比兩腳寬 ' + (rep.knees - 100) + '%' : '兩膝的距離是兩腳的 ' + rep.knees + '%';
        return { title: '第 ' + rep.n + ' 下，' + (errors.length ? errors.map(r => r.short).join('、') : KNEES_OK_TEXT),
            note: wide + (errors.length ? '。' + errors.map(r => r.text + '。').join('') : '，朝腳尖打開。') };
    }
    if (rep.front) return { title: '第 ' + rep.n + ' 下，只數次數', note: '這一下看不清楚姿勢。側身、手腳都拍到，才看得到有沒有到位、有沒有做錯。' };
"""),
("// 棒式、沒有側面做的（全部是正面數的）不畫，回傳 false\n","// 棒式、只數次數的不畫，回傳 false；全部面對手機、看了膝蓋的（12/24）長條改畫膝蓋打開多少，先選膝蓋最窄的那一下\n"),
("""    const usable = COMPARED.includes(workout) && items.some(r => !r.front && Number.isFinite(r.min));
    box.hidden = !usable;
    if (!usable) return false;
""","""    const kind = COMPARED.includes(workout) ? barKind(items) : null, knees = kind === 'knees';
    box.hidden = !kind;
    if (!kind) return false;
    if (knees) start = items.reduce((best, r, i) => (hasKnees(r) && !(hasKnees(items[best]) && items[best].knees <= r.knees) ? i : best), 0);
"""),
("    field.append(el('legend', 'rp-title', TITLE[workout]), el('p', 'rp-hint', '點一條，看那一下的姿勢'));","    field.append(el('legend', 'rp-title', knees ? KNEES.title : TITLE[workout]), el('p', 'rp-hint', knees ? KNEES.hint : '點一條，看那一下的姿勢'));"),
("""    mark.style.setProperty('--at', goodHeight(workout));
    mark.append(el('span', '', DEPTH_LINES[workout].thigh ? '平行' : DEPTH_LINES[workout].good + '°\\n到位'));
""","""    mark.style.setProperty('--at', knees ? kneesHeight({ front: true, knees: KNEE_BAR.line }) : goodHeight(workout));
    mark.append(el('span', '', knees ? '內夾' : DEPTH_LINES[workout].thigh ? '平行' : DEPTH_LINES[workout].good + '°\\n到位'));
"""),
("        const label = el('label', 'rp-bar ' + (r.front ? 'front' : r.depth) + ((r.errors || []).length ? ' wrong' : ''));","        const wrong = (r.errors || []).length > 0;\n        const label = el('label', 'rp-bar ' + (!r.front ? r.depth : wrong ? 'close' : 'front') + (wrong ? ' wrong' : ''));"),
("        col.style.setProperty('--h', depthHeight(workout, r).toFixed(3));","        col.style.setProperty('--h', (knees ? kneesHeight(r) : depthHeight(workout, r)).toFixed(3));"),
("""        const p = r.pose, figure = p ? userFigure(workout, p.landmarks, p.width, p.height, p.facing) : null;
""","""        // 面對手機的那一下從正面畫（front-figure.js），側面的照舊
        const p = r.pose, facing = r.front === true;
        const figure = !p ? null : facing ? (workout === 'squat' ? userFront(p.landmarks, p.width, p.height) : null) : userFigure(workout, p.landmarks, p.width, p.height, p.facing);
        const standard = !facing ? standardFigure(workout) : workout === 'squat' ? standardFront(figure ? figure.ankles : undefined) : null;
"""),
("""            const feet = [figure.at.ankle,""","""            const feet = facing ? [] : [figure.at.ankle,"""),
("            const wrong = rules.flatMap(x => wrongLines(figure, x.parts));","            const wrong = facing ? (rules.length ? figure.legs : []) : rules.flatMap(x => wrongLines(figure, x.parts));"),
("\n    const standard = standardFigure(workout);\n    function draw","\n    function draw"),
])
edit('js/analysis/share-card.js',[
("import { depthHeight } from './rep-series.js';","import { depthHeight, kneesHeight, barKind } from './rep-series.js';"),
("""    // 長條要有每一下的深度；正面數的沒有深度，全部都是正面數的就不畫
    const bars = matched && w.kind !== 'hold' && /[gcs]/.test(marks) ? items.map((r, i) => ({ mark: marks[i], height: depthHeight(s.workout, r) })) : [];
""","""    // 長條要有每一下的深度；全部都是正面數的沒有深度：看了膝蓋的畫膝蓋打開多少（12/24），只數次數的不畫
    const kind = matched && w.kind !== 'hold' ? barKind(items) : null, height = kind === 'knees' ? kneesHeight : r => depthHeight(s.workout, r);
    const bars = kind ? items.map((r, i) => ({ mark: marks[i], height: height(r) })) : [];
"""),
("        caption: bars.length ? CAPTION[s.workout] : '',","        caption: !bars.length ? '' : kind === 'knees' ? '每一下膝蓋打開多少' : CAPTION[s.workout],"),
])
edit('js/ui/share-card.js',[
("const TONE = { g: GREEN, c: '#D79A1E', s: '#C93A3A', f: '#8C9096' };","const TONE = { g: GREEN, c: '#D79A1E', s: '#C93A3A', k: '#4F7FA8', f: '#8C9096' };"),
])
edit('js/pages/compare.js',[
("import { errorShort, unjudgedRules, errorRule } from '../analysis/form.js';","import { errorShort, unjudgedRules, errorRule, canSee } from '../analysis/form.js';"),
("// 這個模型判斷得了這種錯嗎：要看腳跟、腳尖的規則，沒有腳的模型（YOLO）判斷不了\nconst judgedBy = key => id => { const rule = errorRule(result.workout, id); return !rule || !rule.feet || hasFeet(key); };",
 "// 這個模型、這一下判斷得了這種錯嗎：要看腳跟、腳尖的規則，沒有腳的模型（YOLO）判斷不了；拍的方向看不到的也不算（12/24，canSee）\nconst judgedBy = key => (id, rep) => { const rule = errorRule(result.workout, id); return canSee(result.workout, id, rep) && (!rule || !rule.feet || hasFeet(key)); };"),
])
edit('js/pages/replay.js',[
("import { FRONT_WORKOUTS, FRONT_REP_TEXT, FRONT_HOLD_TEXT } from '../analysis/front-count.js';","import { FRONT_WORKOUTS, FRONT_HOLD_TEXT, frontText } from '../analysis/front-count.js';"),
("(WORKOUTS[id].kind === 'hold' ? FRONT_HOLD_TEXT : FRONT_REP_TEXT)","(WORKOUTS[id].kind === 'hold' ? FRONT_HOLD_TEXT : frontText(r))"),
("                r.front ? FRONT_REP_TEXT : depthText","                r.front ? frontText(r) : depthText"),
("側面、斜側面拍時量角度、判斷姿勢；正面拍時只數次數（看' + (id === 'pushup' ? '肩膀離手' : '屁股') + '的高度），沒有角度、不判斷錯誤'",
 "側面、斜側面拍時量角度、判斷姿勢；' + (id === 'squat' ? '正對手機時看屁股的高度數次數、看膝蓋有沒有往內夾，沒有角度' : '正面拍時只數次數（看' + (id === 'pushup' ? '肩膀離手' : '屁股') + '的高度），沒有角度、不判斷錯誤')"),
])
print('ok')
