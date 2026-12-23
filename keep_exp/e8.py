def edit(p, pairs):
    t=open(p,encoding='utf8').read()
    for a,b in pairs:
        assert t.count(a)==1,(p,t.count(a),a[:80]); t=t.replace(a,b)
    open(p,'w',encoding='utf8').write(t)
edit('js/ui/score-card.js',[
("lastedText, ringPaths, ringPlan, legend, shortScore, savedMarks, savedScore, activeDays } from","lastedText, ringPaths, ringPlan, legend, shortScore, savedMarks, savedScore, activeDays, setText } from"),
("""    return {
        // s：總結；marks：""","""    // 「下次先改這一件事」那一塊；回答「還能再做幾下」之後下次做幾下會變，只換這一塊（圓環不用重播）
    function showFix(fix) {
        els.fix.hidden = !fix;
        els.fix.className = 'rs-fix ' + (fix ? fix.kind : '');
        if (!fix) return;
        els.fixHead.textContent = fix.kind === 'fix' ? '下次先改這一件事' : '下次可以試試';
        setLine(els.fixTitle, fix.title);
        setLine(els.fixWhy, fix.why);
    }

    return {
        fix: showFix,
        // s：總結；marks："""),
("""[whenText(s.date), lastedText(s.minutes)].filter(Boolean).join('，'));""","""[whenText(s.date), setText(s, earlier), lastedText(s.minutes)].filter(Boolean).join('，'));"""),
("""            els.fix.hidden = !fix;
            els.fix.className = 'rs-fix ' + (fix ? fix.kind : '');
            if (fix) {
                els.fixHead.textContent = fix.kind === 'fix' ? '下次先改這一件事' : '下次可以試試';
                setLine(els.fixTitle, fix.title);
                setLine(els.fixWhy, fix.why);
            }
""","""            showFix(fix);
"""),
])
edit('js/pages/main.js',[
("""import { setupScoreCard, setupLastCard, setRow as setRowOf } from '../ui/score-card.js';
""","""import { setupScoreCard, setupLastCard, setRow as setRowOf } from '../ui/score-card.js';
import { setupNextSet } from '../ui/next-set.js';
import { lastBest, saveEffort } from '../analysis/sets.js';
"""),
("""let holdCaller = new HoldCaller(null);
// 智慧課表（11/14""","""let holdCaller = new HoldCaller(null);
// 成績單排的下一組（12/24，js/ui/next-set.js）：{ workout, goal }，按「再做一組」才有，做完那一組就清掉
let setGoal = null;
// 智慧課表（11/14"""),
("""    if (!Object.prototype.hasOwnProperty.call(goals, workout.id)) return null;
    return goals[workout.id];
}
""","""    if (setGoal && setGoal.workout === workout.id) return setGoal.goal;
    return ownGoal(workout.id);
}
// 首頁「目標」卡片設的；沒設是 null
const ownGoal = id => (Object.prototype.hasOwnProperty.call(goals, id) ? goals[id] : null);
"""),
("""    if (s && goal !== null) s.goal = goal;
""","""    if (s && goal !== null) s.goal = goal;
    setGoal = null;
"""),
("""    const previous = saveSession(s);
    showSummary(s, previous,""","""    const previous = saveSession(s);
    runSessions.push(s);
    showSummary(s, previous,"""),
("""let resultReady = false;     // 這次開鏡頭有沒有做出成績""","""// 還能再做幾下（12/24）：答案記進這次開鏡頭做的每一筆（智慧課表一次好幾筆），「下次可以試試」、固定的教練建議、課表跟著換成同一個數字
let runSessions = [];
const nextSetRow = setupNextSet({
    box: byId('rsNext'), ask: byId('rsAsk'), text: byId('rsAskText'), picks: byId('rsPicks'), next: byId('rsPlan'), line: byId('rsPlanLine'),
    why: byId('rsPlanWhy'), rest: byId('rsRest'), restTime: byId('rsRestTime'), again: byId('rsRepick')
}, {
    onAnswer(effort) {
        saveEffort(runSessions, effort);
        const { s, series, card } = shownSummary, facts = factsOf(s, series, card.earlier);
        scoreCard.fix(topFix(facts, card.items));
        if (!coach.enabled()) coach.show(facts, { quiet: true });
        planCard.refresh();
        showHistory();
    },
    // 休息夠了：人可能走開喝水，出個聲；切到別的 App 時不吵
    onRested() {
        if (document.hidden) return;
        if (canSpeak('setup') && !voice.busy) voice.speak('休息夠了，可以做下一組');
        else sound.play('ok');
    }
});
// 這一組要給教練看的數字；「下次做幾下」照今天做得最多的那一組算（js/analysis/sets.js 的 lastBest），和智慧課表一樣
const factsOf = (s, series, earlier) => coachFacts(s, series, lastBest(s.workout, [...earlier, s]) || undefined);
let resultReady = false;     // 這次開鏡頭有沒有做出成績"""),
("""    const facts = coachFacts(s, series), items = card ? card.items : [];
""","""    const facts = factsOf(s, series, card && !fromDemo ? card.earlier : []), items = card ? card.items : [];
    nextSetRow.hide();   // 剛做完的由 closeCamera 再放上來
"""),
("""    lastCard.show(last, last ? topFix(coachFacts(last, null)) : null, list);
""","""    lastCard.show(last, last ? topFix(factsOf(last, null, list.slice(0, -1))) : null, list);
"""),
("""    askAdvice(resultReady ? advice : null);
    if (resultReady) resultScreen.open();
""","""    askAdvice(resultReady ? advice : null);
    // 剛做完（不是示範影片、不是實測：實測那天每一組做什麼由主持人排）：問還能再做幾下
    if (resultReady && asking) nextSetRow.show({ s: shownSummary.s, plan: runSessions.length > 1, goal: ownGoal(shownSummary.s.workout), ended: Date.now() });
    if (resultReady) resultScreen.open();
"""),
("""    const silent = quiet || demo || testMode.on ||""","""    const asking = !demo && !testMode.on;
    const silent = quiet || demo || testMode.on ||"""),
("""    aiAutoDone = [];
    // 不是按「開始課表」""","""    aiAutoDone = [];
    runSessions = [];
    // 不是按「開始課表」"""),
("""    onClose: refocus => {
        scoreCard.settle();
        if (!refocus) return;
""","""    onClose: refocus => {
        scoreCard.settle();
        nextSetRow.hide();
        if (!refocus) return;
        setGoal = null;
"""),
("""    onAgain: () => {
        resultAgain = true;
        startBtn.click();
""","""    onAgain: () => {
        resultAgain = true;
        setGoal = nextSetRow.target();
        showGoal(null);
        startBtn.click();
"""),
])
