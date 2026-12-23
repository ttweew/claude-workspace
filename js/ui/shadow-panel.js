// 鏡頭畫面示範視窗裡的「跟著影子做」（12/1，js/analysis/shadow.js）：開關、節奏
// 記住這台裝置上的選擇（localStorage）；讀不到、存不了（無痕視窗、被擋）就用預設：關、標準節奏
// 預設關：新的功能，使用者自己打開才有影子（不打開的人畫面和以前一樣）
import { TEMPOS, isTempo, hasShadow, TIMED_WORKOUTS } from '../analysis/shadow.js';

const ON_KEY = 'shadowOn';
const TEMPO_KEY = 'shadowTempo';

const NOTE = {
    timed: '畫面上會出現淡藍色的影子做標準動作，側身、面對手機都能跟。先站好停一下，你一往下，影子就一起開始，之後照節奏帶你：低音「嗶↘」往下、高音「嗶↗」起來；你停下來休息，影子也會停下來等你。每一下會打同步分，差得多時寫差在哪（慢幾秒、再低一點）。',
    plank: '棒式：影子是標準的一直線，對著看身體有沒有塌、屁股有沒有翹（不打分）。'
};

// els：{ box（整塊）, toggle（勾選框）, tempo（節奏選單）, note（說明）}；onChange(reason)：'toggle' 或 'tempo'
export function setupShadowPanel({ box, toggle, tempo, note }, onChange) {
    let on = false, tempoId = 'normal', borrowed = false;
    try {
        on = localStorage.getItem(ON_KEY) === '1';
        const saved = localStorage.getItem(TEMPO_KEY);
        if (isTempo(saved)) tempoId = saved;
    } catch (err) { /* 讀不到就用預設 */ }
    const save = (key, value) => {
        try { localStorage.setItem(key, value); } catch (err) { /* 存不了就不記 */ }
    };
    // 節奏選單的字照 TEMPOS 寫（秒數只寫在一個地方）
    tempo.replaceChildren(...Object.entries(TEMPOS).map(([id, t]) => {
        const option = document.createElement('option');
        option.value = id;
        option.textContent = t.name + '（下去 ' + t.down + ' 秒、起來 ' + t.up + ' 秒）';
        return option;
    }));
    toggle.checked = on;
    tempo.value = tempoId;
    toggle.addEventListener('change', () => {
        borrowed = false;
        on = toggle.checked;
        save(ON_KEY, on ? '1' : '0');
        onChange('toggle');
    });
    tempo.addEventListener('change', () => {
        // 選單的值被改過（開發工具）：不是清單裡的就改回原本的
        if (!isTempo(tempo.value)) {
            tempo.value = tempoId;
            return;
        }
        tempoId = tempo.value;
        save(TEMPO_KEY, tempoId);
        onChange('tempo');
    });
    return {
        get on() { return on; },
        get tempo() { return tempoId; },
        // 首頁「影子跟練」（12/22）：這一次先打開、不記住，關鏡頭時還回去（giveBack）；本來就開著的人不受影響
        get borrowed() { return borrowed; },
        borrow() {
            if (on) return;
            borrowed = on = toggle.checked = true;
            onChange('toggle');
        },
        giveBack() {
            if (!borrowed) return;
            borrowed = on = toggle.checked = false;
            onChange('toggle');
        },
        // 換動作：自由模式沒有影子（整塊收起來）；棒式沒有節奏（選單停用）
        show(workoutId) {
            box.hidden = !hasShadow(workoutId);
            const timed = TIMED_WORKOUTS.includes(workoutId);
            tempo.disabled = !timed;
            note.textContent = timed ? NOTE.timed : NOTE.plank;
        }
    };
}
