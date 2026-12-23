def edit(p, pairs):
    t=open(p,encoding='utf8').read()
    for a,b in pairs:
        assert t.count(a)==1,(p,t.count(a),a[:80]); t=t.replace(a,b)
    open(p,'w',encoding='utf8').write(t)
edit('js/analysis/plan.js',[
("""import { SET_RANGE, amountOf, formOf, lastBest, nextTime, savedEffort } from './sets.js';
""","""import { SET_RANGE, amountOf, formOf, lastBest, nextTime, restText, savedEffort } from './sets.js';
"""),
("""const PICKS_KEY = 'planPicks';
""","""const PICKS_KEY = 'planPicks', ROUNDS_KEY = 'planRounds';
// 做幾輪（12/24，docs/benchmark.md 第 10 項）：一輪是勾選的動作各做一次。同一個動作做兩組比一組有效（ACSM 2026，docs/standards.md）；
//   輪著做，不是同一個動作連做兩組：練腿的時候手在休息，總時間比較短
export const PLAN_ROUNDS = [1, 2, 3];
export const ROUND_REST = 60;       // 每一輪中間休息幾秒：手腳輪流練，已經有休息到
const REST_SOON = 10;               // 剩幾秒時講下一項是什麼
const REST_EARLY = 5;               // 最後幾秒就開始看：站好了、提早開始做的那一下也算
"""),
("""// 進行中的課表：現在第幾項、是不是在準備、做完了沒
export class PlanRun {
    constructor(steps) {
        this.steps = (Array.isArray(steps) ? steps : []).filter(Boolean);
        this.index = 0;
""","""// 做幾輪（存在這台裝置上）
export function loadPlanRounds() {
    try {
        const v = JSON.parse(localStorage.getItem(ROUNDS_KEY) || 'null');
        return PLAN_ROUNDS.includes(v) ? v : 1;
    } catch (err) {
        return 1;
    }
}
export function savePlanRounds(value) {
    const rounds = PLAN_ROUNDS.includes(value) ? value : 1;
    try { localStorage.setItem(ROUNDS_KEY, JSON.stringify(rounds)); } catch (err) { /* 不能存就這次有效 */ }
    return rounds;
}
// 後面加「，做 2 輪」；一輪不寫
export const roundsText = rounds => (rounds > 1 ? '，做 ' + rounds + ' 輪' : '');

// 進行中的課表：現在第幾項、是不是在準備、是不是在休息、做完了沒
//   做好幾輪時，steps 是全部排開的：每一項記第幾輪（round），第二輪以後的第一項先休息（rest 秒）
export class PlanRun {
    constructor(steps, rounds = 1) {
        const once = (Array.isArray(steps) ? steps : []).filter(Boolean);
        this.rounds = PLAN_ROUNDS.includes(rounds) ? rounds : 1;
        this.each = once.length;
        this.steps = Array.from({ length: this.rounds }, (_, r) => once.map((s, i) => ({ ...s, round: r + 1, rest: r && !i ? ROUND_REST : 0 }))).flat();
        this.line = planLine(once) + roundsText(this.rounds);
        this.restEnd = 0;        // 休息到什麼時候（毫秒）；0 是沒在休息
        this.called = '';        // 休息時講到哪了：''、'soon'（剩 10 秒）
        this.index = 0;
"""),
("""        this.start = new StepStart(this.steps[this.index - 1].workout, this.steps[this.index].workout, now);
        this.arrived = false;
        return this.steps[this.index];
    }
""","""        this.start = new StepStart(this.steps[this.index - 1].workout, this.steps[this.index].workout, now);
        this.arrived = false;
        this.restEnd = this.steps[this.index].rest ? now + this.steps[this.index].rest * 1000 : 0;
        this.called = '';
        return this.steps[this.index];
    }

    // 還要休息幾秒（無條件進位；沒在休息是 0）
    restLeft(now) {
        return this.restEnd > now ? Math.ceil((this.restEnd - now) / 1000) : 0;
    }

    // 還在休息、人可以走開：不看站位、不數（最後 5 秒開始看，見 REST_EARLY）
    resting(now) {
        return this.restLeft(now) > REST_EARLY;
    }

    // 不休息了：按「跳過休息」、用講的，或已經開始做了
    skipRest() {
        if (!this.restEnd) return false;
        this.restEnd = 0;
        return true;
    }

    // 休息時要講的（每一格問一次，各講一次）：'soon' 剩 10 秒、'go' 休息完了；沒有是 null
    restCall(now) {
        if (!this.restEnd) return null;
        const left = this.restLeft(now);
        if (!left) {
            this.restEnd = 0;
            return 'go';
        }
        if (left > REST_SOON || this.called) return null;
        this.called = 'soon';
        return 'soon';
    }
"""),
("""    counting(pose, now) {
        return !this.start || this.start.update(pose, now);
    }
""","""    counting(pose, now) {
        return !this.resting(now) && (!this.start || this.start.update(pose, now));
    }
"""),
("""    cardText(locked = false) {
        const all = planLine(this.steps);
        if (this.finished) return '課表完成：' + all + '；按「結束」看總結';
        const s = this.step;
        const head = '第 ' + (this.index + 1) + '／' + this.steps.length + ' 項：';
""","""    cardText(locked = false) {
        if (this.finished) return '課表完成：' + this.line + '；按「結束」看總結';
        const s = this.step;
        // 休息：剩幾秒寫在次數框（每秒在變，寫在這裡螢幕閱讀器會一直唸）
        if (this.restEnd) return '休息 ' + restText(s.rest) + '，接著第 ' + s.round + ' 輪：' + stepText(s);
        const head = (this.rounds > 1 ? '第 ' + s.round + ' 輪' : '') + '第 ' + (this.index % this.each + 1) + '／' + this.each + ' 項：';
"""),
])
t=open('js/analysis/plan.js',encoding='utf8').read()
a="""// 勾選要做哪幾項（存在這台裝置上）"""
assert t.count(a)==1
t=t.replace(a,"""// 做完一輪：「第 1 輪完成，休息 1 分鐘」；休息剩 10 秒：「再 10 秒：深蹲 11 下，站好準備」
const READY = { squat: '站好準備', pushup: '趴好準備', plank: '撐好準備', lunge: '站好準備' };
export const restSpeech = step => '第 ' + (step.round - 1) + ' 輪完成，休息 ' + restText(step.rest);
export const soonSpeech = step => '再 ' + REST_SOON + ' 秒：' + stepText(step) + '，' + READY[step.workout];

"""+a)
open('js/analysis/plan.js','w',encoding='utf8').write(t)
edit('js/ui/plan-card.js',[
("""import { PLAN_ORDER, suggestPlan, stepText, planLine, focusText, loadPlanPicks, savePlanPicks } from '../analysis/plan.js';
""","""import { PLAN_ORDER, PLAN_ROUNDS, suggestPlan, stepText, planLine, focusText, loadPlanPicks, savePlanPicks, loadPlanRounds, savePlanRounds, roundsText } from '../analysis/plan.js';
"""),
("""// els：{ line（那一行課表）, list（每一項的清單）, start（開始課表）, hint（下面的說明）}
// getHistory()、getGoals()：這台裝置上的運動紀錄、目標；onStart(steps)：按「開始課表」
""","""// els：{ line（那一行課表）, list（每一項的清單）, rounds（做幾輪的選單，12/24）, start（開始課表）, hint（下面的說明）}
// getHistory()、getGoals()：這台裝置上的運動紀錄、目標；onStart(steps, rounds)：按「開始課表」
"""),
("""    let picks = loadPlanPicks();
""","""    let picks = loadPlanPicks(), rounds = loadPlanRounds();
    els.rounds.replaceChildren(...PLAN_ROUNDS.map(n => new Option(n + ' 輪', String(n))));
    els.rounds.value = String(rounds);
    els.rounds.addEventListener('change', () => {
        rounds = savePlanRounds(Number(els.rounds.value));
        render();
    });
"""),
("""flatMap((s, i) => (i ? [' → ', noBreak(s)] : [noBreak(s)])));
""","""flatMap((s, i) => (i ? [' → ', noBreak(s)] : [noBreak(s)])), roundsText(rounds));
"""),
("""onStart(steps.map(s => ({ ...s })));""","""onStart(steps.map(s => ({ ...s })), rounds);"""),
])
edit('index.html',[
("""                    <ul id="planSteps" class="plan-steps"></ul>
                    <p class="plan-note">照上一次做了幾下、做得好不好來排：做得不錯就多一點，錯誤多就先少做、把動作做好；沒有紀錄的用起步的下數；「目標」卡片設了目標的照你設的。換下一項時會留幾秒讓你換姿勢。</p>
""","""                    <ul id="planSteps" class="plan-steps"></ul>
                    <!-- 做幾輪（12/24，js/analysis/plan.js）：輪和輪中間自動休息 1 分鐘，剩 10 秒時講下一項 -->
                    <p class="plan-rounds"><label for="planRounds">做幾輪<small>同一個動作做兩組比一組有效；每輪中間休息 1 分鐘，剩 10 秒會叫你</small></label><select id="planRounds"></select></p>
                    <p class="plan-note">照上次做了幾下、做得好不好、你說累不累來排：做得不錯就多一點，錯誤多就先少做、把動作做好；沒有紀錄的用起步的下數；設定裡設了目標的照你設的。換下一項時人一到位就開始數。</p>
"""),
("""<div class="advice-actions"><button id="activitySwitch" type="button" hidden></button></div>""","""<div class="advice-actions"><button id="activitySwitch" type="button" hidden></button><button id="restSkip" type="button" hidden>跳過休息</button></div>"""),
])
edit('js/analysis/voice-intent.js',[
("""    ['repeat', /再說一次|再講一次""","""    // 智慧課表輪和輪中間的休息（12/24）：「不休息了」不是要結束，所以放在「結束」前面
    ['skip', /跳過|不(用|要)?休息|開始下一輪/],
    ['repeat', /再說一次|再講一次"""),
("""、'repeat'、'help'、'finish'、'unknown'
""","""、'skip'、'repeat'、'help'、'finish'、'unknown'
"""),
("""開始錄影、停止錄影、換伏地挺身、打開影子、我做得怎樣、結束';""","""開始錄影、停止錄影、換伏地挺身、打開影子、跳過休息、我做得怎樣、結束';"""),
])
