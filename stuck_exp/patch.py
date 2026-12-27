W='/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/wt_next/'
def edit(name, pairs):
    p=W+name; s=open(p,encoding='utf-8').read()
    for a,b in pairs:
        assert s.count(a)==1,(name,s.count(a),a[:80]); s=s.replace(a,b)
    open(p,'w',encoding='utf-8').write(s)
edit('js/analysis/auto-mode.js',[("// 換過去時（main.js、auto-segments.js 都在換動作","""// 一直認不出來（12/27）：看得到全身，卻連續這麼久都「還不確定」，就說怎麼辦
//   以前畫面會一直寫「還在看你在做什麼…」，人站在 2～3 公尺外，不知道是要再等、要換方向，還是這個動作它不會；按「結束」也直接回首頁，什麼都沒說
//   為什麼是 8 秒：認得出來的真人（MM-Fit 382 組），最久 7.5 秒就認出來；認不出來的（REHAB24-6 面對手機的分腿蹲、桌邊伏地挺身 14 組），12 組連續 8 秒以上；
//   組間休息、走動 418 段只有 8 段會這樣（tools/data 沒有真人的骨架，數字在 docs/activity.md）
export const STUCK_MS = 8000;
export class StuckMeter {
    constructor() {
        this.reset();
    }

    reset() {
        this.since = null;
    }

    // shown：畫面上的 { label, confidence }（label null 是還不確定）或 null（看不到人、剛開始資料不夠）；inFrame：全身入鏡
    // 回傳現在算不算一直認不出來
    update(shown, now, inFrame) {
        if (!shown || shown.label !== null || !inFrame) this.since = null;
        else if (this.since === null) this.since = now;
        return this.since !== null && now - this.since >= STUCK_MS;
    }
}
// 認不出來時卡片上寫的、用講的：沒有側面對著鏡頭的，先請他側身（兩腳一前一後、手撐在桌子上，從正面都看不出來）
export const stuckHint = view => (view === 'side'
    ? { text: '還認不出來：動作做大一點，或按「結束」自己選動作', say: '還認不出你在做什麼，可以按結束，自己選動作' }
    : { text: '還認不出來：側身對著鏡頭做，或按「結束」自己選動作', say: '還認不出你在做什麼，請側身對著鏡頭做' });

// 換過去時（main.js、auto-segments.js 都在換動作""")])
edit('js/analysis/empty-set.js',[
("// 回傳 { id, title, text, steps }；太短、自由模式回傳 null\nexport function whyEmpty(watch, workoutId, config = {}, hintText = t => t) {","// auto：AI 全自動，一直沒有認出來（還在自由模式，12/27）\n// 回傳 { id, title, text, steps }；太短、自由模式（沒開 AI 全自動）回傳 null\nexport function whyEmpty(watch, workoutId, config = {}, hintText = t => t, auto = false) {"),
("    if (!w || !w.kind || total < MIN_MS) return null;","    if (!w || (!w.kind && !auto) || total < MIN_MS) return null;"),
("    if (lying && posed < body * LITTLE) return {","    if (!w.kind) return {\n        id: 'unknown', title: '沒有認出你在做什麼', text: 'AI 全自動認得深蹲、伏地挺身、棒式、弓箭步，這次一直不確定是哪一個。',\n        steps: [angled < body * LITTLE ? '側面對著鏡頭做，比較好認' : '動作做大一點：下去、回來，一下約 2～3 秒', '或到「設定」關掉「AI 全自動」，自己選動作，馬上就會數']\n    };\n    if (lying && posed < body * LITTLE) return {")])
edit('js/pages/main.js',[
("    // AI 自動辨識動作（11/8）：自由模式才猜（選了動作就不用猜）\n    showActivity(processed, now);","    // AI 自動辨識動作（11/8）：自由模式才猜（選了動作就不用猜）\n    showActivity(processed, now, inFrame);"),
("        planTick(hint.kind === 'ok');\n        strictTick(","        inFrame = hint.kind === 'ok';\n        planTick(hint.kind === 'ok');\n        strictTick("),
("const aiAutoSwitch = new AutoSwitch();\n","const aiAutoSwitch = new AutoSwitch();\nconst aiAutoStuck = new StuckMeter();   // 一直認不出來（12/27）\nlet aiAutoTold = false;                 // 這次開鏡頭講過了：只講一次，字留在卡片上\n"),
("function showActivity(processed, now) {","// inFrame：這一格全身入鏡（一直認不出來時才說怎麼辦；沒拍到全身的先處理站位）\nfunction showActivity(processed, now, inFrame) {"),
("        setActivityCard('AI 全自動', aiAutoText(shown, now), '', null);\n        return;","        const stuck = aiAutoStuck.update(shown, now, inFrame && workout.id === 'free' && !workoutLocked) ? stuckHint(processed.view.view) : null;\n        if (stuck && !aiAutoTold) {\n            aiAutoTold = true;\n            if (canSpeak('setup')) speech.offer('setup', stuck.say, performance.now());\n            else sound.play('wrong');\n        }\n        setActivityCard('AI 全自動', stuck ? stuck.text : aiAutoText(shown, now), '', null);\n        return;"),
("    aiAutoSwitch.reset();\n    aiAutoNote = null;","    aiAutoSwitch.reset();\n    aiAutoStuck.reset();\n    aiAutoNote = null;"),
("import { AutoSwitch, dropRecounted } from '../analysis/auto-mode.js';","import { AutoSwitch, dropRecounted, StuckMeter, stuckHint } from '../analysis/auto-mode.js';"),
("    aiAutoDone = [];\n","    aiAutoDone = [];\n    aiAutoTold = false;\n"),
("    const silent = quiet || demo || testMode.on || plan || aiAutoDone.length || !currentStream || !tracker.counter;\n    const why = silent ? null : pose ? whyEmpty(setWatch, workout.id, tracker.counter.config, spokenHint)","    const guessing = workout.id === 'free' && aiAutoAllowed();      // AI 全自動，一直沒有認出來（12/27）\n    const silent = quiet || demo || testMode.on || plan || aiAutoDone.length || !currentStream || (!tracker.counter && !guessing);\n    const why = silent ? null : pose ? whyEmpty(setWatch, workout.id, tracker.counter ? tracker.counter.config : {}, spokenHint, guessing)"),
])
