// 使用說明頁：離線功能（打開過的頁面沒有網路也能看）、實測任務卡、「檢查這支手機」、驗證實驗 A 的比對表
import { setupOffline } from '../platform/offline.js';
import { checkSupport, unsupportedAdvice } from '../platform/support.js';
import { loadSnapshots, saveSnapshots, clearSnapshots, stats, toCSV, JOINT_NAMES, MEASURE_RANGE, validMeasure, statsByModel, duels } from '../analysis/validate.js';
import { profileOf } from '../ai/models.js';
import { downloadBlob } from '../data/recorder.js';
import { setupTaskCard } from '../ui/task-card.js';
import { copyText } from '../ui/copy.js';

setupOffline();

const $ = id => document.getElementById(id);

// 從別的頁面連到某一題常見問題（例如首頁的「雲端同步是什麼？」→ help.html#cloudFaq）：直接打開那一題
function openFromHash() {
    let id;
    try { id = decodeURIComponent(location.hash.slice(1)); } catch (err) { return; }   // 網址被改壞（例如 #%E0）：不理它
    const target = document.getElementById(id);
    if (target && target.tagName === 'DETAILS') target.open = true;
}
window.addEventListener('hashchange', openFromHash);
openFromHash();

// 實測任務卡：做完的項目打勾（只存在這台裝置上）
setupTaskCard({ root: $('tryCard'), progress: $('tryProgress'), reset: $('tryReset'), key: 'tryTasks', finished: '全部試完了！把截圖和想法傳到群組' });
setupTaskCard({ root: $('dayCard'), progress: $('dayProgress'), reset: $('dayReset'), key: 'dayTasks', finished: '全部做完了，辛苦了！' });
setupTaskCard({ root: $('taskCard'), progress: $('taskProgress'), reset: $('taskReset') });
setupTaskCard({ root: $('trialTasksCard'), progress: $('trialProgress'), reset: $('trialReset'), key: 'trialTasks' });
setupTaskCard({ root: $('tiredTasksCard'), progress: $('tiredProgress'), reset: $('tiredReset'), key: 'tiredTasks' });
setupTaskCard({ root: $('placeTasksCard'), progress: $('placeProgress'), reset: $('placeReset'), key: 'placeTasks' });
const MARK = { true: '✓', false: '✕' };
let report = '';

$('checkBtn').addEventListener('click', () => {
    const r = checkSupport();
    $('checkResult').hidden = false;
    $('checkVerdict').textContent = r.verdict;
    $('checkVerdict').dataset.level = r.level;
    $('checkList').replaceChildren(...r.items.map(item => {
        const div = document.createElement('div');
        const dt = document.createElement('dt');
        const dd = document.createElement('dd');
        dt.textContent = item.name;
        dd.textContent = (item.ok === undefined ? '' : MARK[item.ok] + ' ') + item.value;
        if (item.ok === false) dd.className = item.soft ? 'soft' : 'bad';
        div.append(dt, dd);
        return div;
    }));
    $('checkAdvice').hidden = r.level !== 'no' || r.device.inApp;
    $('checkAdvice').textContent = r.level === 'no' ? unsupportedAdvice(r.device) : '';
    // 複製用的文字：貼給開發團隊，就知道這支手機的情況
    report = ['【手機檢查結果】' + r.verdict]
        .concat(r.items.map(i => i.name + '：' + (i.ok === undefined ? '' : MARK[i.ok] + ' ') + i.value))
        .concat(['螢幕：' + screen.width + '×' + screen.height + '（像素密度 ' + (window.devicePixelRatio || 1) + '）', '識別字串：' + navigator.userAgent])
        .join('\n');
    $('copyStatus').textContent = '';
});

$('copyBtn').addEventListener('click', () => copyText(report, $('copyBtn'), $('copyStatus')));

// ---------- 驗證實驗 A：網站角度和量角器比對（js/analysis/validate.js） ----------
function showValidation() {
    const list = loadSnapshots();
    $('valEmpty').hidden = list.length > 0;
    $('valWrap').hidden = $('valActions').hidden = !list.length;
    $('valRows').replaceChildren(...list.map((s, i) => {
        const tr = document.createElement('tr');
        const td = text => { const c = document.createElement('td'); c.textContent = text; return c; };
        const d = new Date(s.time);
        const time = (d.getMonth() + 1) + '/' + d.getDate() + ' ' + d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0') + ':' + String(d.getSeconds()).padStart(2, '0');
        // 比對哪個關節：預設是記下時主要的關節，可以改
        const pick = document.createElement('select');
        pick.setAttribute('aria-label', '第 ' + (i + 1) + ' 筆比對的關節');
        for (const [key, name] of Object.entries(JOINT_NAMES)) {
            const o = document.createElement('option');
            o.value = key;
            o.textContent = name;
            pick.append(o);
        }
        pick.value = s.joint;
        // 照片量角器量的：量的就是這個關節，不能換（換了量角器那欄就對不上）
        pick.disabled = s.source === 'photo';
        const site = td('');
        const input = document.createElement('input');
        input.type = 'number';
        input.inputMode = 'decimal';
        input.min = String(MEASURE_RANGE[0]);
        input.max = String(MEASURE_RANGE[1]);
        input.step = '1';
        input.placeholder = '量到的';
        input.setAttribute('aria-label', '第 ' + (i + 1) + ' 筆量角器的角度');
        if (validMeasure(s.measured)) input.value = s.measured;
        const diff = td('');
        // 網站角度寫到小數第 1 位（記下時就是這個精度）：寫成整數的話，92.4° 對 90° 會看到「92°」卻差「+2.4°」
        const refresh = () => {
            const a = s.angles[s.joint];
            site.textContent = a === null || a === undefined ? '—' : a.toFixed(1) + '°';
            const ok = validMeasure(s.measured) && a !== null && a !== undefined;
            const d = ok ? Math.round((a - s.measured) * 10) / 10 : null;
            diff.textContent = ok ? (d > 0 ? '+' : '') + d.toFixed(1) + '°' : '';
        };
        pick.addEventListener('change', () => { s.joint = pick.value; saveSnapshots(list); refresh(); showStats(list); });
        input.addEventListener('input', () => {
            const v = parseFloat(input.value);
            // 0～180° 以外（打錯字，例如 900）不算進統計，框變紅提醒
            s.measured = validMeasure(v) ? v : null;
            input.setAttribute('aria-invalid', String(input.value !== '' && s.measured === null));
            saveSnapshots(list);
            refresh();
            showStats(list);
        });
        refresh();
        const jointCell = document.createElement('td');
        jointCell.append(pick);
        const inputCell = document.createElement('td');
        inputCell.append(input);
        // 哪個模型算的（11/22）：寫在時間後面（照片量角器的「照片」也是）；11/22 以前記的沒有
        const tags = [s.source === 'photo' ? '照片' : '', s.model ? profileOf(s.model).label : ''].filter(Boolean);
        tr.append(td(String(i + 1)), td(time + (tags.length ? '（' + tags.join('・') + '）' : '')), jointCell, site, inputCell, diff);
        return tr;
    }));
    showStats(list);
}
function showStats(list) {
    const r = stats(list);
    $('valStats').hidden = !list.length;
    $('valStats').textContent = r.n
        ? '已填 ' + r.n + ' 筆：平均誤差 ' + r.mae + '°（平均差 ' + (r.bias > 0 ? '+' : '') + r.bias + '°，標準差 ' + r.sd + '°，最大 ' + r.max + '°）；'
            + r.within5 + '% 在 ±5° 以內、' + r.within10 + '% 在 ±10° 以內'
        : '填入量角器的角度後，這裡會算出平均差幾度';
    // 準確度比賽（11/22）：每個模型各自的平均誤差（照片量角器「也用另一個模型算」的也算），同一張照片兩個模型誰比較準
    // 只有一個模型、而且沒有另一個模型的資料時不寫（和以前一樣只有上面那一句）
    const models = statsByModel(list);
    const fights = duels(list);
    const name = m => (m ? profileOf(m).label : '沒寫模型（11/22 以前記的）');
    const lines = (models.length > 1 || fights.length ? models.map(m => name(m.model) + '：' + m.n + ' 筆，平均誤差 ' + m.mae + '°（平均差 '
        + (m.bias > 0 ? '+' : '') + m.bias + '°），' + m.within5 + '% 在 ±5° 以內') : [])
        .concat(fights.map(f => '同一張照片兩個模型都算了 ' + f.n + ' 張：' + name(f.a) + ' 比較準 ' + f.wins.a + ' 張、' + name(f.b) + ' 比較準 '
            + f.wins.b + ' 張' + (f.wins.tie ? '、一樣 ' + f.wins.tie + ' 張' : '') + '；平均誤差 ' + name(f.a) + ' ' + f.maeA + '°、' + name(f.b) + ' ' + f.maeB + '°'));
    $('valModels').hidden = !lines.length;
    $('valModels').replaceChildren(...lines.map(text => {
        const li = document.createElement('li');
        li.textContent = text;
        return li;
    }));
}
$('valCsv').addEventListener('click', () => {
    const d = new Date();
    const name = 'angle_check_' + d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') + '.csv';
    downloadBlob(name, new Blob([toCSV(loadSnapshots())], { type: 'text/csv' }));
});
$('valClear').addEventListener('click', () => {
    if (!confirm('清除全部記下的角度？（清除後無法復原，建議先下載 CSV）')) return;
    clearSnapshots();
    showValidation();
});
showValidation();
