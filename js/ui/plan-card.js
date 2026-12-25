// 首頁的「智慧課表」卡片（11/14，js/analysis/plan.js）：一行寫這次排的（「深蹲 11 下 → 伏地挺身 8 下 → …」）、
// 一顆「開始課表」；點開「怎麼排的」看每一項的理由（上次做了幾下、做得好不好、弱點），勾選要做哪幾項（會記住）
// 運動紀錄、目標變了（做完一次運動、改了「目標」卡片）就重新排一次
import { PLAN_ORDER, PLAN_ROUNDS, suggestPlan, stepText, planLine, focusText, loadPlanPicks, savePlanPicks, loadPlanRounds, savePlanRounds, roundsText } from '../analysis/plan.js';
import { WARM_TEXT, loadWarm, saveWarm, stillWarm } from '../analysis/warmup.js';
import { noBreak } from './nowrap.js';

// els：{ line（那一行課表）, list（每一項的清單）, warm（先暖身的勾選，12/24）, rounds（做幾輪的選單，12/24）, start（開始課表）, hint（下面的說明）}
// getHistory()、getGoals()：這台裝置上的運動紀錄、目標；getChecked(id)：動作體檢看到的弱點（12/24）；onStart(steps, rounds, warm)：按「開始課表」；warm 是要不要先暖身
// 回傳 { refresh()（重新排）, setDisabled(on, why)（不能開鏡頭、實測模式開著時不能按，why 寫在下面） }
export function setupPlanCard(els, { getHistory, getGoals, getChecked = () => null, onStart }) {
    let picks = loadPlanPicks(), rounds = loadPlanRounds();
    els.rounds.replaceChildren(...PLAN_ROUNDS.map(n => new Option(n + ' 輪', String(n))));
    els.rounds.value = String(rounds);
    els.rounds.addEventListener('change', () => {
        rounds = savePlanRounds(Number(els.rounds.value));
        render();
    });
    els.warm.checked = loadWarm();
    els.warm.addEventListener('change', () => {
        saveWarm(els.warm.checked);
        render();
    });
    // 剛運動完，身體還是熱的：這次不用暖身
    const warm = () => els.warm.checked && !stillWarm(getHistory());
    let steps = [];
    let blocked = '';

    function render() {
        // 四項都排出來（沒勾的也寫，勾了就知道會排多少）；steps 只有勾選的
        const all = suggestPlan(getHistory(), getGoals(), PLAN_ORDER, getChecked);
        steps = all.filter(s => picks.includes(s.workout));
        // 每一項（「棒式 20 秒」）不拆成兩行，只在箭頭的地方換行
        els.line.replaceChildren(...[...(warm() ? [WARM_TEXT] : []), ...planLine(steps).split(' → ')].flatMap((s, i) => (i ? [' → ', noBreak(s)] : [noBreak(s)])), roundsText(rounds));
        els.line.classList.add('ready');
        els.list.replaceChildren(...all.map(step => {
            const li = document.createElement('li');
            const label = document.createElement('label');
            const box = document.createElement('input');
            box.type = 'checkbox';
            box.checked = picks.includes(step.workout);
            box.dataset.workout = step.workout;
            // 至少要做一項：只剩一項時不能再取消
            box.disabled = box.checked && picks.length === 1;
            box.addEventListener('change', () => {
                const next = PLAN_ORDER.filter(id => (id === step.workout ? box.checked : picks.includes(id)));
                picks = savePlanPicks(next.length ? next : picks);
                render();
            });
            const name = document.createElement('span');
            name.className = 'plan-name';
            name.textContent = stepText(step);
            label.append(box, ' ', name);
            const why = document.createElement('small');
            why.className = 'plan-why';
            const focus = focusText(step);
            why.textContent = [step.why, focus, step.easy].filter(Boolean).join('；');
            li.append(label, why);
            return li;
        }));
        els.start.disabled = !!blocked || !steps.length;
        els.hint.textContent = blocked;
        els.hint.hidden = !blocked;
    }

    els.start.addEventListener('click', () => {
        if (!blocked && steps.length) onStart(steps.map(s => ({ ...s })), rounds, warm());
    });
    render();
    return {
        refresh: render,
        setDisabled(on, why = '') {
            blocked = on ? why || '現在不能開始課表' : '';
            render();
        }
    };
}
