def edit(p, pairs):
    t=open(p,encoding='utf-8').read()
    for a,b in pairs:
        assert t.count(a)==1,(p,t.count(a),a[:90]); t=t.replace(a,b)
    open(p,'w',encoding='utf-8').write(t)
edit('js/ui/shadow-view.js',[
("const KNEES_OUT = 0.16;            // 深蹲：蹲到底時膝蓋往外多少（腿長的比例），從正面看膝蓋朝腳尖方向打開一點\n",
 "// 深蹲：蹲到底時膝蓋往外多少（腿長的比例），從正面看膝蓋朝腳尖方向打開\n//   12/24 從 0.16 改成真人的樣子：Mendeley 正對手機、標「做對」的 567 下，中間值 MediaPipe 0.12、YOLO 0.09\nconst KNEES_OUT = 0.1;\n"),
])
edit('js/ui/front-figure.js',[
("""// 和側面的示範動畫（demo.js）同一個大小、同一個地板：站直的腿長 85、上身 46；肩膀寬照真人正對手機時和腿的比例（約 0.45，front-count.js 的 FACING）
const LEG = 85, TORSO = 46, SHOULDERS = 38, HIPS = 22, FEET = 34;
""","""// 和側面的示範動畫（demo.js）同一個大小、同一個地板：站直的腿長 85、上身 46
//   肩膀、屁股、兩腳多寬照真人正對手機時和腿長的比例（Mendeley 標「做對」的 567 下，中間值 0.48、0.3、0.54）；站直時膝蓋在腳踝的正上方（差不到 0.02）
const LEG = 85, TORSO = 46, SHOULDERS = 41, HIPS = 25, FEET = 46;
"""),
("        knees: hips.map((h, i) => [(h[0] + ankles[i][0]) / 2, (hip + GROUND) / 2]), elbows: [null, null], wrists: [null, null]","        knees: ankles.map(q => [q[0], (hip + GROUND) / 2]), elbows: [null, null], wrists: [null, null]"),
])
edit('js/ui/rep-pick.js',[
("// 面對手機做的深蹲（12/24）：長條是膝蓋打開多少，虛線以下是往內夾\nconst KNEES = { title: '每一下膝蓋打開多少', hint: '長條低於虛線，就是膝蓋往內夾。點一條，看那一下的姿勢' };\n",
 "// 面對手機做的深蹲（12/24）：長條是膝蓋打開多少，虛線以下是往內夾\nconst KNEES = { title: '每一下膝蓋打開多少', line: '以下是\\n內夾' };\n"),
("el('p', 'rp-hint', knees ? KNEES.hint : '點一條，看那一下的姿勢'));","el('p', 'rp-hint', '點一條，看那一下的姿勢'));"),
("    mark.append(el('span', '', knees ? '內夾' : ","    mark.append(el('span', '', knees ? KNEES.line : "),
])
edit('js/pages/main.js',[
("        hud.update(landmarks, angles, processed.near);","        hud.update(landmarks, anglesHidden(processed) ? {} : angles, processed.near);"),
("""// 要一直顯示的關節角度
function shownAngles() {
    const angles = {};
""","""// 面對手機做動作時不顯示關節角度（12/24）：從正面看，人蹲到底了畫面上的膝蓋還有 170 幾度（js/analysis/view.js），寫出來會誤導
//   次數、膝蓋有沒有內夾照樣顯示；自由模式就是拿來看角度的，照舊
const anglesHidden = pose => !!workout.kind && pose.view.view === 'front';

// 要一直顯示的關節角度
function shownAngles() {
    const angles = {};
    if (anglesHidden(lastPose)) return angles;
"""),
])
print('ok')
