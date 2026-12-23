def edit(p, pairs):
    t=open(p,encoding='utf8').read()
    for a,b in pairs:
        assert t.count(a)==1,(p,t.count(a),a[:90]); t=t.replace(a,b)
    open(p,'w',encoding='utf8').write(t)
edit('js/pages/main.js',[
("""import { PlanRun, stepSpeech } from '../analysis/plan.js';
""","""import { PlanRun, stepSpeech, restSpeech, soonSpeech } from '../analysis/plan.js';
"""),
("""import { marksOf, savedMarks, savedScore, shortFatigue,""","""import { bestBefore, marksOf, savedMarks, savedScore, shortFatigue,"""),
# 開始課表
("""function startPlan(steps) {
    plan = new PlanRun(steps);
""","""function startPlan(steps, rounds) {
    plan = new PlanRun(steps, rounds);
"""),
("""    list: document.getElementById('planSteps'),
    start:""","""    list: document.getElementById('planSteps'),
    rounds: document.getElementById('planRounds'),
    start:"""),
# 換下一項、休息時講的
("""    planSay((next ? stepSpeech(next, false) : '課表完成，一共 ' + plan.steps.length + ' 項') + result);
    return true;
}
""","""    planSay((!next ? '課表完成，一共 ' + (plan.rounds > 1 ? plan.rounds + ' 輪' : plan.steps.length + ' 項') : next.rest ? restSpeech(next) : stepSpeech(next, false)) + result);
    return true;
}
// 輪和輪中間的休息（12/24）：不提醒站位、不數，次數框倒數；人可以走開喝水。剩 10 秒講下一項是什麼，時間到講「開始」
const RESTING = { text: '休息中', kind: 'ok' };
function showRest(left) {
    gauge.number(formatSeconds(left));
    if (hudRepsName.textContent !== '休息') hudRepsName.textContent = '休息';
    hudRepsBox.classList.remove('holding', 'goal-done');
    hudRoot.classList.add('keep');      // 沒有人在畫面裡，倒數也看得到
    gauge.show({ fill: left / plan.step.rest, tone: 'front', word: '' });
    return null;
}
// 「跳過休息」：按卡片上的按鈕，或叫「教練，跳過休息」
function skipRest() {
    if (!plan || !plan.skipRest()) return false;
    sessionStart = Date.now();
    planSay(stepSpeech(plan.step, false));
    return true;
}
const restSkip = document.getElementById('restSkip');
restSkip.addEventListener('click', skipRest);
"""),
("""    const now = performance.now();
    if (plan.waiting) {
        if (!workoutLocked) planAdvance();
        return;
    }
""","""    const now = performance.now();
    if (plan.waiting) {
        if (!workoutLocked) planAdvance();
        return;
    }
    const call = plan.restCall(now);
    if (call === 'soon') {
        if (canSpeak('plan')) speech.offer('plan', soonSpeech(plan.step), now);
        else sound.play('count');
    } else if (call === 'go') {
        sessionStart = Date.now();       // 「做了幾分鐘」不算休息
        planSay('開始');
    }
    if (plan.resting(now)) return;
"""),
("""        setActivityCard('智慧課表', plan.cardText(workoutLocked), '', null);
        return;
    }
""","""        setActivityCard('智慧課表', plan.cardText(workoutLocked), '', null);
        restSkip.hidden = !plan.restEnd;
        return;
    }
    restSkip.hidden = true;
"""),
# 次數框
("""    if (!result) return null;
    lastCount = result;
    let text;
""","""    if (!result) return null;
    lastCount = result;
    // 智慧課表輪和輪中間（12/24）：次數框倒數；最後幾秒提早開始做的，馬上換成次數
    const left = plan ? plan.restLeft(performance.now()) : 0;
    if (left && !result.reps && !result.holding) return showRest(left);
    if (left) plan.skipRest();
    let text;
"""),
# 每一格
("""        const tracked = tracker.update(plan && !plan.counting(processed, now) ? null : processed, now);
        if (plan && tracked.done && !plan.counts(tracked.done)) tracker.undo(tracked);
        const ghost = shadowTick(tracked, processed, now);
""","""        const resting = !!plan && plan.resting(now);
        const tracked = tracker.update(plan && !plan.counting(processed, now) ? null : processed, now);
        if (plan && tracked.done && !plan.counts(tracked.done)) tracker.undo(tracked);
        const ghost = resting ? null : shadowTick(tracked, processed, now);
        if (resting && shadowCoach) shadowTick(null, null, now);
"""),
("""        const hint = readyHint(framing.update(framingAdvice(landmarks, processed.width / processed.height), now), !!tracker.counter && tracker.counter.posed === true);
""","""        const framed = readyHint(framing.update(framingAdvice(landmarks, processed.width / processed.height), now), !!tracker.counter && tracker.counter.posed === true);
        const hint = resting ? RESTING : framed;
"""),
("""        const told = placeTick(hint, processed, count, now) || (prompt && hint.kind === 'ok' ? prompt : hint);
        showHint(told.text, told.kind, now, hint.kind !== 'ok' || !lyingWorkout() ? null : isPosed(processed) ? 'down' : 'up');
""","""        const told = resting ? hint : placeTick(hint, processed, count, now) || (prompt && hint.kind === 'ok' ? prompt : hint);
        if (resting) setPoseStatus(told.text, told.kind);
        else showHint(told.text, told.kind, now, hint.kind !== 'ok' || !lyingWorkout() ? null : isPosed(processed) ? 'down' : 'up');
"""),
("""        const hint = framing.update(NO_PERSON, now);
        watchFrame({ person: false }, now);
        const told = placeTick(hint, null, null, now) || hint;
        showHint(told.text, told.kind, now);
""","""        const hint = framing.update(NO_PERSON, now);
        watchFrame({ person: false }, now);
        if (plan && plan.resting(now)) {
            setPoseStatus(RESTING.text, RESTING.kind);      // 走開喝水：不叫他回來、不逼逼叫
        } else {
            const told = placeTick(hint, null, null, now) || hint;
            showHint(told.text, told.kind, now);
        }
"""),
("""        case 'repeat': reply = lastVoiceReply""","""        case 'skip': reply = skipRest() ? stepSpeech(plan.step, false) : '現在沒有在休息'; break;
        case 'repeat': reply = lastVoiceReply"""),
])
edit('css/style.css',[("""#repToast .shadow-toast {
    display: block;
    color: #6ED7FF;
    font-size: 0.6em;
    font-weight: 700;
}
""","""#repToast .shadow-toast {
    display: block;
    color: #6ED7FF;
    font-size: 0.6em;
    font-weight: 700;
}
/* 破紀錄（12/24）：綠底深色字的小標籤，站遠也看得到 */
#repToast .record-toast {
    order: 3;
    justify-self: center;
    margin: 0.35em 0 0.1em;
    padding: 0.15em 0.8em;
    border-radius: 8px;
    background: var(--accent);
    color: var(--accent-ink);
    font-size: 0.7em;
}
""")])
edit('css/home.css',[(""".plan-note, .plan-hint {
    margin: 8px 0 0;""","""/* 做幾輪（12/24） */
.plan-rounds {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin: 8px 0 0;
    padding-top: 8px;
    border-top: 1px solid var(--line);
}
.plan-rounds label {
    color: var(--text);
    font-size: 16px;
}
.plan-rounds small {
    display: block;
    color: var(--muted);
    font-size: 14px;
    line-height: 1.5;
}
.plan-rounds select {
    flex: none;
    min-width: 5.5em;
    min-height: 44px;
    padding: 0 10px;
    border: 1px solid var(--line);
    border-radius: 12px;
    background: var(--surface-2);
    color: var(--text);
    font: inherit;
    font-size: 16px;
}
.plan-note, .plan-hint {
    margin: 8px 0 0;""")])
