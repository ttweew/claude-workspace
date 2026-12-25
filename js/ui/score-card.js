// 成績單的上半部（第二輪打磨 1，12/22）：一格一下的圓環、中間的大數字、三格數字、和上次比、下次先改哪一件事
// 要寫什麼由 js/analysis/score-card.js 算好，這裡只放進畫面；首頁「上次的成績」那張小卡片也用同一個圓環
import { WORKOUTS, formatSeconds } from '../analysis/workouts.js';
import { MARKS, amount, bigText, goalState, tiles, news, whenText, lastedText, ringPaths, ringPlan, legend, savedMarks, savedScore, setText } from '../analysis/score-card.js';
import { savedStrict, strictName } from '../analysis/strict.js';
import { weekOf } from '../analysis/week.js';
import { setLine } from './nowrap.js';

const NS = 'http://www.w3.org/2000/svg';
const RING = { cx: 120, cy: 120, r: 104 };      // viewBox 240×240，線寬 16（css/score.css）
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// 圓環：每一下一段（顏色是這一下做得怎樣），還沒做到目標的是灰的空格；棒式設了目標時是一條弧（撐到目標的幾分之幾）
// 回傳進場要幾毫秒（數字數上來和它同時結束）
function drawRing(svg, s, marks, geo) {
    svg.replaceChildren();
    const plan = ringPlan(s, marks);
    const add = (d, cls, delay) => {
        const path = document.createElementNS(NS, 'path');
        path.setAttribute('d', d);
        path.setAttribute('class', 'seg ' + cls);
        path.style.animationDelay = Math.round(delay) + 'ms';
        svg.append(path);
        return path;
    };
    if (plan.fill !== undefined) {
        const [full] = ringPaths(1, geo);
        add(full, 'none', 0);
        const arc = add(full, 'arc ' + MARKS[plan.mark].cls, 0);
        arc.setAttribute('pathLength', '1');
        arc.style.setProperty('--fill', plan.fill.toFixed(3));
        return 500;
    }
    const step = Math.min(45, 500 / plan.cells.length);   // 一段一段出現，全部不超過 0.5 秒
    ringPaths(plan.cells.length, geo).forEach((d, i) => add(d, plan.cells[i] ? MARKS[plan.cells[i]].cls : 'none', plan.cells[i] ? i * step : 0));
    return Math.min(500, plan.cells.length * step);
}

// els：成績單上半部的元素（index.html 的 #rs…）
export function setupScoreCard(els) {
    let shown = null, frame = 0;

    // 大數字從 0 數上來，和圓環一段一段出現同時結束；最後一格一定是真的數字
    function countUp(s, ms) {
        cancelAnimationFrame(frame);
        const hold = WORKOUTS[s.workout].kind === 'hold', test = savedStrict(s), end = test ? test.valid : amount(s);
        const write = v => { els.count.textContent = hold ? formatSeconds(v) : String(v); };
        if (reduced() || end <= 1) { write(end); return; }
        const t0 = performance.now(), total = Math.max(300, ms);
        const step = now => {
            const p = Math.min(1, (now - t0) / total);
            write(p < 1 ? Math.floor(end * p) : end);
            if (p < 1) frame = requestAnimationFrame(step);
        };
        write(0);
        frame = requestAnimationFrame(step);
    }

    // 「下次先改這一件事」那一塊；回答「還能再做幾下」之後下次做幾下會變，只換這一塊（圓環不用重播）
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
        // s：總結；marks：每一下一個字母（沒有是 null）；score：AI 評分平均（沒有是 null）；earlier：以前的紀錄；
        // fix：下次先改哪一件事（coach.js 的 topFix，沒有是 null）；demo：示範影片（不是自己運動，不和以前比）
        // sway：身體晃動的短字（棒式只撐一次時放在三格數字裡）
        // when：什麼時候做的那一行自己寫（重播分析：錄製檔的時間、長度；給了就不和以前比）
        // week：這一次剛好做到每週的目標時那一句（week.js 的 weekNews）
        show({ s, marks, score, earlier = [], fix = null, demo = false, sway = null, when = null, week = '' }) {
            const w = WORKOUTS[s.workout], unit = w.kind === 'hold' ? '次' : '下', big = bigText(s);
            shown = { s, marks };
            const name = savedStrict(s) ? strictName(s) : w.name;
            els.name.textContent = name;
            setLine(els.when, when !== null ? when : demo ? '示範影片的結果，不存進運動紀錄' : [whenText(s.date), setText(s, earlier), lastedText(s.minutes)].filter(Boolean).join('，'));
            if (els.week) {
                els.week.hidden = !week;
                els.week.textContent = week;
            }
            cancelAnimationFrame(frame);
            els.count.textContent = big.value;
            els.unit.textContent = big.unit;
            // 棒式「0:26」、三位數的下數：字縮小才放得進圓環
            els.big.classList.toggle('wide', big.value.length > 2);
            const goal = goalState(s);
            els.goal.hidden = !goal;
            els.goal.className = 'rs-goal' + (goal && goal.done ? ' done' : '');
            els.goalText.textContent = goal ? goal.text : '';
            drawRing(els.ring, s, marks, RING);
            const keys = marks ? legend(marks, unit) : [];
            // 圓環是圖：螢幕閱讀器念這一句（顏色看不到，念幾下做對、幾下要改）
            els.ring.setAttribute('aria-label', name + ' ' + big.value + (big.unit ? ' ' + big.unit : '') + (keys.length ? '：' + keys.map(k => k.text).join('、') : ''));
            els.legend.hidden = !keys.length;
            els.legend.replaceChildren(...keys.map(k => {
                const li = document.createElement('li'), dot = document.createElement('i');
                dot.className = k.cls;
                dot.setAttribute('aria-hidden', 'true');
                li.append(dot, k.text);
                return li;
            }));
            const cells = tiles(s, score, sway);
            els.tiles.hidden = !cells.length;
            els.tiles.style.setProperty('--n', cells.length);
            els.tiles.replaceChildren(...cells.map(c => {
                const div = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd');
                dt.textContent = c.label;
                dd.textContent = c.value;
                div.append(dt, dd);
                return div;
            }));
            const n = demo || when !== null ? null : news(s, earlier);
            els.news.hidden = !n;
            els.news.className = 'rs-news ' + (n ? n.trend + (n.record ? ' record' : '') : '');
            setLine(els.newsText, n ? n.text : '');
            showFix(fix);
        },
        // 打開成績單時播一次進場：圓環一段一段出現、數字數上來
        play() {
            if (!shown) return;
            countUp(shown.s, drawRing(els.ring, shown.s, shown.marks, RING));
        },
        // 收起來：數到一半的直接停在真的數字
        settle() {
            cancelAnimationFrame(frame);
            if (shown) els.count.textContent = bigText(shown.s).value;
        }
    };
}

// 成績單下面的一列（詳細分析）：value 是右邊短短的結果；null 表示這次沒有這一項，整列不出現。換了一次成績，打開的列都收起來
export function setRow(row, value) {
    row.hidden = value === null;
    row.open = false;
    row.querySelector('.rs-val').textContent = value || '';
}

// 首頁「上次的成績」小卡片：最近一次的圓環（小的）、幾分、下次先改什麼；右邊七個小圓點是最近 7 天哪幾天有運動、做到每週目標了沒。沒有紀錄就收起來
export function setupLastCard({ card, ring, title, sub, week, weekText }, { onOpen }) {
    card.addEventListener('click', () => onOpen());
    // 記下這張卡片多高：下次打開先留一樣高（js/ui/first-paint.js），「今天要做什麼運動？」才不會往下跳
    //   大小一變就記：做完一組時首頁是藏起來的，回到首頁才量得到；手機轉成橫的也會變
    if (typeof ResizeObserver === 'function') new ResizeObserver(() => {
        const h = Math.round(card.getBoundingClientRect().height);
        try { if (h) localStorage.setItem('lastCardSize', innerWidth + ':' + h); } catch (err) { /* 不能存就算了 */ }
    }).observe(card);
    return {
        // goal：每週想運動幾天（js/analysis/week.js）
        show(s, fix, history = [], goal) {
            // 主程式接手了：不用再留位置（以前清除紀錄以後，這裡會留一塊空白）
            document.documentElement.classList.remove('has-last');
            document.documentElement.style.removeProperty('--last-h');
            card.hidden = !s;
            if (!s) return;
            drawRing(ring, s, savedMarks(s), { cx: 26, cy: 26, r: 21 });
            const score = savedScore(s), big = bigText(s);
            // 有分數寫分數（幾下看圓環有幾格），沒有就寫幾下、撐多久
            const test = savedStrict(s);
            title.textContent = test ? '上次' + strictName(s) + '合格 ' + test.valid + ' 下' : '上次' + WORKOUTS[s.workout].name + ' ' + (score !== null ? score + ' 分' : big.value + (big.unit ? ' ' + big.unit : ''));
            setLine(sub, fix ? (fix.kind === 'fix' ? '先改：' : '下次試試：') + fix.title : whenText(s.date));
            const w = weekOf(history, goal);
            week.setAttribute('aria-label', w.text);
            weekText.textContent = '近 7 天 ' + w.short + (w.done ? ' ✓' : '');
            weekText.classList.toggle('done', w.done);
            week.replaceChildren(...w.days.map((on, i) => {
                const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
                for (const [k, v] of Object.entries({ cx: 5 + i * 11, cy: 5, r: 3.6, class: on ? 'on' : '' })) dot.setAttribute(k, v);
                return dot;
            }));
        }
    };
}
