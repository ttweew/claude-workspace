// 專家評分頁（rate.html，12/24）：選影片 → 打亂順序一段一段播 → 每做完一下按一個 → 下載評分檔
// 評分檔長什麼樣子、看檔名是誰的在 js/data/ratings.js；和網站怎麼比在 js/data/expert-report.js（實測報表）
// 影片只用 createObjectURL 在這個分頁播放，不上傳、不存；按過的（只有時間和對錯）存在這台裝置，關掉再打開接著評
import { looksLikeVideo } from '../platform/video-source.js';
import { setupOffline } from '../platform/offline.js';
import { WORKOUTS } from '../analysis/workouts.js';
import { downloadText } from '../data/recorder.js';
import { subjectCode } from '../data/test-mode.js';
import { RATE_STANDARD, RATE_WORKOUTS, rateChoices, rateName, ratingText, shuffled, videoKey, videoWho } from '../data/ratings.js';

const $ = id => document.getElementById(id);
const video = $('rateVideo'), seek = $('seek'), status = $('rateStatus');
const KEY = 'expertRatings';
const BACK_S = 3;          // 倒回幾秒：剛好回到這一下開始（一下約 2～4 秒）

let list = [];             // 選的影片 [{ file, name, size, marks: [{ t, label }], seen, added（按的先後，取消上一個用） }]
let order = [], at = 0;    // 播放的順序（shuffled）、現在第幾段
let picked = null;         // 點了哪一下（要改或刪）；沒有是 null
let url = '';

const say = (el, text, error = false) => { el.textContent = text; el.classList.toggle('error', error); };
const rater = () => subjectCode($('rater').value);
const workout = () => $('workoutPick').value;
const now = () => list[order[at]];

// ---------- 準備 ----------
$('workoutPick').replaceChildren(...RATE_WORKOUTS.map(id => new Option(WORKOUTS[id].name, id)));
$('workoutPick').addEventListener('change', showStandard);
function showStandard() { $('standard').textContent = RATE_STANDARD[workout()]; }
showStandard();

function takeFiles(files) {
    const good = [...files].filter(looksLikeVideo), names = new Set();
    list = good.filter(f => !names.has(videoKey(f)) && names.add(videoKey(f))).map(file => ({ file, name: file.name, size: file.size, marks: [], seen: false, added: [] }));
    const lost = list.filter(v => !videoWho(v.name)).length;
    say($('loadStatus'), !list.length ? '沒有影片：請選 MP4、MOV 或 WebM' : list.length + ' 段影片'
        + (good.length < files.length ? '（' + (files.length - good.length) + ' 個不是影片，跳過）' : '')
        + (lost ? '；其中 ' + lost + ' 段檔名看不出是誰的第幾組，之後會對不起來（例如 A1、A3）' : ''), !list.length);
    ready();
}
const ready = () => { $('startBtn').disabled = !list.length || !rater(); };
$('fileInput').addEventListener('change', () => { if ($('fileInput').files.length) takeFiles($('fileInput').files); $('fileInput').value = ''; });
$('rater').addEventListener('change', () => { $('rater').value = rater(); ready(); });
$('rater').addEventListener('input', ready);
$('drop').addEventListener('dragover', e => { e.preventDefault(); $('drop').classList.add('over'); });
$('drop').addEventListener('dragleave', () => $('drop').classList.remove('over'));
$('drop').addEventListener('drop', e => { e.preventDefault(); $('drop').classList.remove('over'); if (e.dataTransfer.files.length) takeFiles(e.dataTransfer.files); });

// 存在這台裝置的進度：{ '代號|動作': { '檔名|大小': [[秒, 代號], …] } }；可能被改過，看不懂的就當作沒有
const saved = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (err) { return {}; } };
const mine = all => { const k = rater() + '|' + workout(); return Object.prototype.hasOwnProperty.call(all, k) && all[k] && typeof all[k] === 'object' ? all[k] : {}; };
function restore() {
    const old = mine(saved()), ids = new Set(rateChoices(workout()).map(c => c.id));
    for (const v of list) {
        const m = Object.prototype.hasOwnProperty.call(old, videoKey(v)) ? old[videoKey(v)] : null;
        v.marks = (Array.isArray(m) ? m : []).filter(x => Array.isArray(x) && Number.isFinite(x[0]) && x[0] >= 0 && ids.has(x[1])).map(([t, label]) => ({ t, label }));
        v.seen = v.marks.length > 0;
    }
}
// 只動這次選的影片：上次評的別批影片要留著（分兩天評，第二天選的是另外幾段）
function save() {
    const all = saved(), kept = { ...mine(all) };
    for (const v of list) { if (v.marks.length) kept[videoKey(v)] = v.marks.map(m => [m.t, m.label]); else delete kept[videoKey(v)]; }
    all[rater() + '|' + workout()] = kept;
    try { localStorage.setItem(KEY, JSON.stringify(all)); } catch (err) { /* 不能存（無痕模式）：這次照樣能評 */ }
}

$('startBtn').addEventListener('click', () => {
    if ($('startBtn').disabled) return;
    $('rater').value = rater();
    restore();
    // 照檔名排好再洗牌：每一台電腦選檔案的順序不一樣，同一位專家的順序才會一樣
    list.sort((a, b) => a.name.localeCompare(b.name));
    order = shuffled(list.length, rater());
    $('choices').replaceChildren(...rateChoices(workout()).map((c, i) => {
        const b = document.createElement('button'), n = document.createElement('kbd');
        b.type = 'button';
        b.dataset.label = c.id;
        b.classList.toggle('good', c.id === 'good');
        n.textContent = String(i + 1);
        n.setAttribute('aria-hidden', 'true');
        b.append(n, c.name);
        b.addEventListener('click', () => tap(c.id));
        return b;
    }));
    $('setupCard').hidden = true;
    const next = order.findIndex(i => !list[i].seen);
    open(next < 0 ? 0 : next);
    $('rateTitle').scrollIntoView({ block: 'start' });
});

// ---------- 一段一段看 ----------
function open(i) {
    at = i;
    picked = null;
    $('rateCard').hidden = false;
    $('doneCard').hidden = true;
    // 換影片時，瀏覽器先把影片的高度縮掉、讀到新的再撐開，下面的按鈕會跳一下（12/26 量到 81～93 像素、約 0.05 秒，
    //   剛好按下去會按空）：先照上一段的高度撐著，讀到新的尺寸再放開
    if (video.videoHeight) video.style.minHeight = video.offsetHeight + 'px';
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(now().file);
    video.src = url;
    video.playbackRate = slow() ? 0.5 : 1;
    video.play().catch(() => {});        // 瀏覽器不讓自動播：按「播放」
    $('rateAt').textContent = '第 ' + (at + 1) + '／' + order.length + ' 段';
    $('prevBtn').disabled = at === 0;
    $('nextBtn').textContent = at === order.length - 1 ? '評完了' : '下一段';
    say(status, now().marks.length ? '這一段之前按過 ' + now().marks.length + ' 下' : '');
    showMarks();
}
const slow = () => $('slowBtn').getAttribute('aria-pressed') === 'true';

function showMarks() {
    $('marks').replaceChildren(...now().marks.map((m, i) => {
        const li = document.createElement('li'), b = document.createElement('button');
        b.type = 'button';
        b.className = m.label === 'good' ? 'good' : 'wrong';
        b.textContent = (i + 1) + ' ' + rateName(workout(), m.label);
        b.setAttribute('aria-pressed', String(i === picked));
        b.addEventListener('click', () => pick(i === picked ? null : i));
        li.append(b);
        return li;
    }));
    $('undoBtn').disabled = !now().marks.length;
    $('dropBtn').hidden = picked === null;
    $('rateHint').textContent = picked === null ? '每做完一下按一次。一下有好幾個錯，按最該先改的那一個' : '改第 ' + (picked + 1) + ' 下：按下面的按鈕換成別的';
}

// 點了按過的一下：倒回去看那一下，按別的就是改
function pick(i) {
    picked = i;
    say(status, '');
    if (i !== null) {
        video.currentTime = Math.max(0, now().marks[i].t - BACK_S);
        video.play().catch(() => {});
    }
    showMarks();
}

function tap(label) {
    const marks = now().marks;
    if (picked !== null) {
        marks[picked].label = label;
        say(status, '第 ' + (picked + 1) + ' 下改成：' + rateName(workout(), label));
        picked = null;
    } else {
        // 倒回去補按的：照影片的時間插在對的地方
        const m = { t: Math.round(video.currentTime * 100) / 100, label };
        marks.push(m);
        marks.sort((a, b) => a.t - b.t);
        now().added.push(m);
        say(status, '第 ' + (marks.indexOf(m) + 1) + ' 下：' + rateName(workout(), label));
    }
    save();
    showMarks();
}
function remove(i) {
    if (i < 0) return;
    now().marks.splice(i, 1);
    picked = null;
    say(status, '拿掉了，現在 ' + now().marks.length + ' 下');
    save();
    showMarks();
}
// 上一個按的（不一定是時間最後面的：可能剛倒回去補按）；接著上次評的沒有先後，就拿最後一下
const undo = () => {
    let i = -1;
    while (i < 0 && now().added.length) i = now().marks.indexOf(now().added.pop());
    remove(i < 0 ? now().marks.length - 1 : i);
};
const back = () => { video.currentTime = Math.max(0, video.currentTime - BACK_S); video.play().catch(() => {}); };
const toggle = () => { if (video.paused || video.ended) video.play().catch(() => {}); else video.pause(); };

$('undoBtn').addEventListener('click', undo);
$('dropBtn').addEventListener('click', () => remove(picked));
$('backBtn').addEventListener('click', back);
$('playBtn').addEventListener('click', toggle);
$('slowBtn').addEventListener('click', () => {
    $('slowBtn').setAttribute('aria-pressed', String(!slow()));
    video.playbackRate = slow() ? 0.5 : 1;
});
for (const name of ['play', 'pause', 'ended']) video.addEventListener(name, () => { $('playBtn').textContent = video.paused || video.ended ? '播放' : '暫停'; });
for (const name of ['loadedmetadata', 'error']) video.addEventListener(name, () => { video.style.minHeight = ''; });
video.addEventListener('loadedmetadata', () => { if (Number.isFinite(video.duration)) seek.max = String(video.duration); });
video.addEventListener('timeupdate', () => { seek.value = String(video.currentTime); });
video.addEventListener('ended', () => { now().seen = true; say(status, '這一段播完了：你按了 ' + now().marks.length + ' 下' + (now().marks.length ? '' : '。漏按的話，按「倒回 3 秒」或拉上面的橫條再看一次')); });
video.addEventListener('error', () => { if (video.src) say(status, '這一段打不開：iPhone 錄的影片在電腦的 Chrome 有時打不開，換 Safari，或先轉成 MP4', true); });
seek.addEventListener('input', () => { video.currentTime = Number(seek.value); });

$('prevBtn').addEventListener('click', () => { if (at > 0) open(at - 1); });
$('nextBtn').addEventListener('click', () => { now().seen = true; if (at < order.length - 1) open(at + 1); else finish(); });

// 鍵盤：正在打字、選選單、拉橫條時不管
document.addEventListener('keydown', e => {
    if ($('rateCard').hidden || e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input, select, textarea')) return;
    const choice = rateChoices(workout())[Number(e.key) - 1];
    if (choice) tap(choice.id);
    else if (e.key === ' ' && !e.target.closest('button, a, summary')) toggle();
    else if (e.key === 'ArrowLeft') back();
    else if (e.key === 'Backspace') undo();
    else return;
    e.preventDefault();
});

// ---------- 評完 ----------
function finish() {
    video.pause();
    const done = list.filter(v => v.marks.length), empty = list.length - done.length;
    $('rateCard').hidden = true;
    $('doneCard').hidden = false;
    $('doneText').textContent = '評了 ' + done.length + ' 段、共 ' + done.reduce((n, v) => n + v.marks.length, 0) + ' 下' + (empty ? '；還有 ' + empty + ' 段一下都沒按' : '');
    $('saveBtn').disabled = !done.length;
    $('doneTitle').scrollIntoView({ block: 'start' });
}
$('againBtn').addEventListener('click', () => open(0));
$('saveBtn').addEventListener('click', () => {
    const d = new Date(), pad = n => String(n).padStart(2, '0');
    downloadText('ratings_' + rater() + '_' + workout() + '_' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '_' + pad(d.getHours()) + pad(d.getMinutes()) + '.json',
        ratingText({ rater: rater(), workout: workout(), videos: list.filter(v => v.marks.length) }), 'application/json');
});

setupOffline();
