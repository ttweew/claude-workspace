def edit(p, pairs):
    t=open(p,encoding='utf8').read()
    for a,b in pairs:
        assert t.count(a)==1,(p,t.count(a),a[:80]); t=t.replace(a,b)
    open(p,'w',encoding='utf8').write(t)
t=open('js/analysis/score-card.js',encoding='utf8').read()
a=t.index("// 最近 7 天（今天在最後）哪幾天有運動"); b=t.index("export function lastedText(minutes) {")
t=t[:a]+t[b:]
open('js/analysis/score-card.js','w',encoding='utf8').write(t)
edit('js/ui/score-card.js',[
("savedMarks, savedScore, activeDays, setText } from '../analysis/score-card.js';","savedMarks, savedScore, setText } from '../analysis/score-card.js';\nimport { weekOf } from '../analysis/week.js';"),
("""// 首頁「上次的成績」小卡片：最近一次的圓環（小的）、幾分、下次先改什麼；右邊七個小圓點是最近 7 天哪幾天有運動。沒有紀錄就收起來
export function setupLastCard({ card, ring, title, sub, week }, { onOpen }) {""","""// 首頁「上次的成績」小卡片：最近一次的圓環（小的）、幾分、下次先改什麼；右邊七個小圓點是最近 7 天哪幾天有運動、做到每週目標了沒。沒有紀錄就收起來
export function setupLastCard({ card, ring, title, sub, week, weekText }, { onOpen }) {"""),
("""        show(s, fix, history = []) {""","""        // goal：每週想運動幾天（js/analysis/week.js）
        show(s, fix, history = [], goal) {"""),
("""            const days = activeDays(history);
            week.setAttribute('aria-label', '最近 7 天有 ' + days.filter(Boolean).length + ' 天運動');
            week.replaceChildren(...days.map((on, i) => {""","""            const w = weekOf(history, goal);
            week.setAttribute('aria-label', w.text);
            weekText.textContent = '近 7 天 ' + w.short + (w.done ? ' ✓' : '');
            weekText.classList.toggle('done', w.done);
            week.replaceChildren(...w.days.map((on, i) => {"""),
("""        show({ s, marks, score, earlier = [], fix = null, demo = false, sway = null, when = null }) {""","""        // week：這一次剛好做到每週的目標時那一句（week.js 的 weekNews）
        show({ s, marks, score, earlier = [], fix = null, demo = false, sway = null, when = null, week = '' }) {"""),
("""            cancelAnimationFrame(frame);
            els.count.textContent = big.value;
""","""            if (els.week) {
                els.week.hidden = !week;
                els.week.textContent = week;
            }
            cancelAnimationFrame(frame);
            els.count.textContent = big.value;
"""),
])
edit('index.html',[
("""<span class="last-week"><small>近 7 天</small>""","""<span class="last-week"><small id="lastWeekText" aria-hidden="true">近 7 天</small>"""),
("""                    <p id="rsWhen"></p>
""","""                    <p id="rsWhen"></p>
                    <p id="rsWeek" class="rs-week" hidden></p>
"""),
])
edit('css/home.css',[(""".last-week svg {
    display: block;""",""".last-week small {
    font-size: 12px;
    white-space: nowrap;
}
.last-week small.done {
    color: var(--accent);
}
.last-week svg {
    display: block;""")])
edit('css/score.css',[("""/* AI 全自動、智慧課表：這次做了哪些 */""","""/* 這一次剛好做到每週的目標（12/24，js/analysis/week.js） */
.rs-head .rs-week {
    color: var(--accent);
    font-weight: 600;
}
/* AI 全自動、智慧課表：這次做了哪些 */""")])
edit('js/ui/speech-plan.js',[
("""//     有分數時，分數不到 80""","""//   record（12/24）：這一下破紀錄（js/analysis/record.js；做錯的那一下不會有）：「11 下，新紀錄」
//     有分數時，分數不到 80"""),
("""export function repLine(mode, n, depth, errorWords, score = null) {""","""export function repLine(mode, n, depth, errorWords, score = null, record = false) {"""),
("""    if (error) return { kind: 'form', text: count + '，' + error };
""","""    if (error) return { kind: 'form', text: count + '，' + error };
    if (record) return { kind: 'count', text: count + '，新紀錄' };
"""),
])
edit('js/ui/goal-pick.js',[
("""import { GOAL_PRESETS, GOAL_RANGE, loadGoals, saveGoal, parseGoal, goalKind } from '../analysis/goal.js';
""","""import { GOAL_PRESETS, GOAL_RANGE, loadGoals, saveGoal, parseGoal, goalKind } from '../analysis/goal.js';
import { WEEK_GOALS, loadWeekGoal, saveWeekGoal } from '../analysis/week.js';
"""),
("""// onChange(goals)：改了目標（main.js 換成新的目標）
export function setupGoalPick(onChange) {
    const rows = document.getElementById('goalRows');
    let goals = loadGoals();
    rows.replaceChildren(...ORDER.map(id => makeRow(id)));
""","""// onChange(goals)：改了目標（main.js 換成新的目標）；onWeek(幾天)：改了每週想運動幾天（12/24，js/analysis/week.js）
export function setupGoalPick(onChange, onWeek) {
    const rows = document.getElementById('goalRows');
    let goals = loadGoals();
    rows.replaceChildren(weekRow(), ...ORDER.map(id => makeRow(id)));

    function weekRow() {
        const row = document.createElement('div'), label = document.createElement('label'), select = document.createElement('select');
        row.className = 'goal-row';
        label.htmlFor = select.id = 'goal-week';
        label.textContent = '每週運動';
        select.append(...WEEK_GOALS.map(n => new Option(n + ' 天', String(n))));
        select.value = String(loadWeekGoal());
        select.addEventListener('change', () => onWeek(saveWeekGoal(Number(select.value))));
        row.append(label, select);
        return row;
    }
"""),
])
edit('js/pages/main.js',[
("""import { lastBest, saveEffort } from '../analysis/sets.js';
""","""import { lastBest, saveEffort } from '../analysis/sets.js';
import { loadWeekGoal, weekNews } from '../analysis/week.js';
import { RecordWatch } from '../analysis/record.js';
"""),
("""// 成績單排的下一組（12/24，js/ui/next-set.js）""","""// 每週想運動幾天（12/24，js/analysis/week.js）；破紀錄當場說（js/analysis/record.js）
let weekGoal = loadWeekGoal();
const recordWatch = new RecordWatch();
// 成績單排的下一組（12/24，js/ui/next-set.js）"""),
("""setupGoalPick(next => {
    goals = next;
    showGoal(null);
    planCard.refresh();
});""","""setupGoalPick(next => {
    goals = next;
    showGoal(null);
    planCard.refresh();
}, days => {
    weekGoal = days;
    showHistory();
});"""),
("""    lastCard.show(last, last ? topFix(factsOf(last, null, list.slice(0, -1))) : null, list);
""","""    lastCard.show(last, last ? topFix(factsOf(last, null, list.slice(0, -1))) : null, list, weekGoal);
"""),
("""week: byId('lastWeek') }, { onOpen: openLast });""","""week: byId('lastWeek'), weekText: byId('lastWeekText') }, { onOpen: openLast });"""),
("""    name: byId('rsName'), when: byId('rsWhen'), ring:""","""    name: byId('rsName'), when: byId('rsWhen'), week: byId('rsWeek'), ring:"""),
("""fix: topFix(facts, items), demo: fromDemo, sway: shortStability(stabilityOf(series, s.workout)) });
    // AI 全自動做了""","""fix: topFix(facts, items), demo: fromDemo, sway: shortStability(stabilityOf(series, s.workout)), week: old || fromDemo ? '' : weekNews(loadHistory(), weekGoal) });
    // AI 全自動做了"""),
])
