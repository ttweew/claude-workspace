// 成績單最下面：「還能再做幾下？」→ 下一組做幾下、休息倒數（12/24，docs/benchmark.md 第 9、10 項）
//   放在「再做一組」上面：看完成績，下一個決定就是要不要再一組。不回答也可以直接按「再做一組」或「完成」
//   休息從做完的那一刻算起，不是從回答的時候；看時鐘算剩幾秒，切到別的 App 再回來也對
// 問什麼、下一組做幾下、休息多久在 js/analysis/sets.js；這裡只管畫面和倒數
import { ASK, EFFORTS, PLAN_NOTED, nextSet } from '../analysis/sets.js';
import { WORKOUTS, formatSeconds } from '../analysis/workouts.js';
import { goalText } from '../analysis/goal.js';
import { setLine } from './nowrap.js';

// els：{ root（整張成績單：多了這一列，圓環要小一點）, box, ask（問的那一塊）, text（問句）, picks（三個答案）, next（回答之後）, line（下一組做幾下）, why, rest（倒數那一塊）, restTime, again（重選） }
// onAnswer(effort)：記進紀錄、改「下次可以試試」；onRested(goal)：休息夠了（嗶一聲或用講的）
export function setupNextSet(els, { onAnswer, onRested }) {
    let on = null, timer = 0;      // on：{ s, kind, goal（自己設的目標）, ended（做完的時間）, plan（下一組：{ goal, rest }） }
    const buttons = EFFORTS.map(effort => {
        const b = document.createElement('button');
        b.type = 'button';
        b.addEventListener('click', () => answer(effort));
        return b;
    });
    els.picks.replaceChildren(...buttons);

    function stop() {
        clearInterval(timer);
        timer = 0;
    }
    function answer(effort) {
        onAnswer(effort);
        els.ask.hidden = true;
        els.next.hidden = false;
        if (on.kind === 'plan') {
            on.plan = null;
            setLine(els.line, PLAN_NOTED[effort]);
            els.why.textContent = '';
            els.rest.hidden = true;
        } else {
            on.plan = nextSet(on.s, effort, on.goal);
            setLine(els.line, '下一組' + (on.kind === 'hold' ? '撐 ' : '做 ') + goalText(on.s.workout, on.plan.goal));
            els.why.textContent = on.plan.why;
            els.rest.hidden = false;
            stop();
            timer = setInterval(tick, 250);
            tick();
        }
        els.again.focus({ preventScroll: true });
    }
    // 剩幾秒：無條件進位，寫 0:01 的那一秒過完才算休息夠了
    function tick() {
        const left = Math.ceil(on.plan.rest - (Date.now() - on.ended) / 1000);
        const text = left > 0 ? formatSeconds(Math.min(left, on.plan.rest)) : '休息夠了';
        if (els.restTime.textContent !== text) els.restTime.textContent = text;
        els.rest.classList.toggle('done', left <= 0);
        if (left > 0) return;
        stop();
        onRested(on.plan.goal);
    }
    els.again.addEventListener('click', () => {
        stop();
        els.ask.hidden = false;
        els.next.hidden = true;
        buttons[0].focus({ preventScroll: true });
    });

    return {
        // 剛做完一組。s：這一組；plan：一次做了好幾個動作（智慧課表、AI 全自動），問整套的感覺；goal：自己設的目標（沒有是 null）；ended：做完的時間
        show({ s, plan = false, goal = null, ended }) {
            stop();
            const kind = plan ? 'plan' : WORKOUTS[s.workout].kind;
            on = { s, kind, goal, ended, plan: null };
            els.text.textContent = ASK[kind].text;
            buttons.forEach((b, i) => {
                b.textContent = ASK[kind][EFFORTS[i]];
                b.setAttribute('aria-label', ASK[kind].text + b.textContent + (kind === 'reps' ? ' 下' : ''));
            });
            els.ask.hidden = false;
            els.next.hidden = true;
            els.box.hidden = false;
            els.root.classList.add('has-next');
        },
        // 看以前的紀錄、示範影片、收起成績單：不問，倒數也停
        hide() {
            stop();
            on = null;
            els.box.hidden = true;
            els.root.classList.remove('has-next');
        },
        // 按「再做一組」時：下一組的目標 { workout, goal }；沒回答、或照自己設的目標是 null（main.js 本來就會用）
        target: () => (on && on.plan && on.plan.goal !== on.goal ? { workout: on.s.workout, goal: on.plan.goal } : null)
    };
}
