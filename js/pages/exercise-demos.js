// 鏡頭畫面右上角「選擇動作」按鈕打開的小視窗：四個動作的示範動畫（js/ui/demo.js），也是選運動模式的地方（js/analysis/workouts.js；也可以選「自由」，只看角度）
// 首頁「支援的運動」四張卡片 12/22 拿掉：上面四個大按鈕已經有火柴人，按了進選 AI 的畫面也看得到示範動畫，同樣的東西不用放兩次

import { EXERCISES, DemoFigure } from '../ui/demo.js';
import { WORKOUTS, getWorkout, setWorkout, onWorkoutChange, onWorkoutLock } from '../analysis/workouts.js';

const NS = 'http://www.w3.org/2000/svg';
const stage = document.getElementById('stage');
const stageOpen = () => !!stage && !stage.hidden;
const byId = id => EXERCISES.find(e => e.id === id);

function cueList(list, exercise) {
    list.replaceChildren(...exercise.cues.map(text => {
        const li = document.createElement('li');
        li.textContent = text;
        return li;
    }));
}
function label(svg, exercise) {
    svg.setAttribute('aria-label', exercise.name + '的示範動畫：側面火柴人，標出' + exercise.metric);
}

// ---------- 鏡頭畫面的「示範」視窗 ----------
const button = document.getElementById('demoBtn');
const buttonText = document.getElementById('demoBtnText');
const panel = document.getElementById('demoPanel');
const tabs = panel.querySelector('.demo-tabs');
const art = document.getElementById('demoArt');
const cues = document.getElementById('demoCues');
let current = getWorkout().id;
const figure = new DemoFigure(art, byId(current) ? current : 'squat');

// 「自由」放第一個：只看角度、不計次數
for (const id of ['free', ...EXERCISES.map(e => e.id)]) {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.dataset.exercise = id;
    tab.textContent = WORKOUTS[id].name;
    tab.addEventListener('click', () => setWorkout(id));
    tabs.append(tab);
}

onWorkoutChange(workout => {
    current = workout.id;
    showExercise();
});
// 錄製中不能換動作（js/analysis/workouts.js）：其他動作的按鈕變灰，並說明原因
const lockNote = document.getElementById('demoLock');
onWorkoutLock(on => {
    for (const tab of tabs.children) tab.disabled = on && tab.dataset.exercise !== current;
    lockNote.hidden = !on;
});
function showExercise() {
    const exercise = byId(current);
    const workout = WORKOUTS[current];
    for (const tab of tabs.children) tab.setAttribute('aria-pressed', String(tab.dataset.exercise === current));
    buttonText.textContent = current === 'free' ? '選擇動作' : workout.name;
    // 自由模式沒有示範動畫（art 是 <svg>，要用屬性藏起來）
    art.toggleAttribute('hidden', !exercise);
    if (exercise) {
        figure.setExercise(current);
        label(art, exercise);
        cueList(cues, { cues: [...exercise.cues, '網站計算：' + workout.hint + '（請側面對著鏡頭）'] });
        if (!panel.hidden) figure.start();
    } else {
        figure.stop();
        cueList(cues, { cues: ['只顯示膝、髖角度，不計次數', '選上面的動作，就會計算次數（棒式計時）'] });
    }
}

function setOpen(open) {
    panel.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
    if (open) showExercise();
    else figure.stop();
}
button.addEventListener('click', () => setOpen(panel.hidden));
document.getElementById('demoClose').addEventListener('click', () => {
    setOpen(false);
    button.focus();
});
panel.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
        setOpen(false);
        button.focus();
    }
});
showExercise();

// 關鏡頭時收起示範視窗
if (stage) {
    new MutationObserver(() => {
        if (!stageOpen()) setOpen(false);
    }).observe(stage, { attributes: true, attributeFilter: ['hidden'] });
}
