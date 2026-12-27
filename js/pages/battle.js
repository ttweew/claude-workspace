// 雙人對戰頁（12/1，battle.html）：開鏡頭、載入 YOLO，每一格把畫面裡的人分給左右兩位（js/analysis/battle.js），
// 兩位都站好（js/analysis/lineup.js）就倒數 3、2、1，誰先做到目標的下數誰贏；比完舉起一隻手就再比一次，不用走回來按
// 和首頁（js/pages/main.js）分開一頁：首頁的每一個功能（錄影、實測、雲端、AI 教練…）都是一個人的，雙人對戰只要計次和比賽
import { setupOffline } from '../platform/offline.js';
import { openCamera, stopCamera, shouldMirror, isCameraSupported } from '../platform/camera.js';
import { keepScreenOn, allowScreenOff } from '../platform/screen.js';
import { openSource } from '../ai/pose-source.js';
import { yoloSupported } from '../ai/yolo.js';
import { plainError } from '../platform/plain-error.js';
import { Battle, SIDES, SIDE_NAMES, isBattleWorkout, isTarget, secondsText, tallyText, winText } from '../analysis/battle.js';
import { Lineup, needWords } from '../analysis/lineup.js';
import { RaiseHand, SHOW_AFTER_MS, HOLD_MS } from '../analysis/gesture.js';
import { WORKOUTS } from '../analysis/workouts.js';
import { CONNECTIONS } from '../ui/draw.js';
import { videoRect } from '../ui/labels.js';
import { Sound } from '../ui/sound.js';
import { Voice, loadVoiceMode } from '../ui/voice.js';
import { backStack } from '../ui/back.js';
import { isVisible } from '../skeleton/landmarks.js';

const $ = id => document.getElementById(id);
const page = $('content'), siteNav = document.querySelector('.site-nav');
const setupCard = $('setupCard'), workoutPick = $('battleWorkout'), targetPick = $('battleTarget'), openBtn = $('openBtn'), loadStatus = $('loadStatus');
const arena = $('arena'), stage = $('arenaStage'), video = $('battleVideo'), overlay = $('battleOverlay'), banner = $('arenaBanner');
const status = $('arenaStatus'), againBtn = $('againBtn'), againHint = $('againHint'), stopBtn = $('battleStop');
const topBox = $('arenaTop'), clock = $('arenaClock'), goal = $('arenaGoal');
const bySide = id => ({ left: $(id + 'Left'), right: $(id + 'Right') });
const panels = bySide('side'), counts = bySide('count'), bars = bySide('bar'), states = bySide('state'), missText = bySide('miss'), winsText = bySide('wins');

const MODEL = 'yolo-n';     // YOLO26n：兩個人一格算一次就好（看整個畫面），用小的、快的
const SAY_AFTER_MS = 2500;  // 還差一步持續這麼久才用講的（剛按完按鈕、正在走過去時不要一直唸）
const SAY_EVERY_MS = 6000;  // 同一句最快多久唸一次
const HAND_AFTER_MS = 1500; // 比完多久之後才看舉手（贏的人常常會舉手歡呼）
const MISS_MS = 1500;       // 「太淺，沒有算」寫多久（12/27）；用講的，每一位一場只講一次，不然兩個人比快會一直講
// 等人的時候畫面下面寫的、螢幕閱讀器念的
const READY_TEXT = { stand: '左邊、右邊各一位，都側身站好不動就開始', pushup: '左邊、右邊各一位，都側身撐好不動就開始' };
// 兩位的顏色：左橘、右藍（骨架、次數、進度條都一樣；藍色和首頁的 HIP 曲線同色，和綠色的骨架分得開）
const COLORS = { left: '#FF9F43', right: '#4CC3FF' };

const sound = new Sound();
// 語音照首頁「語音提示」選的：不講話就只有嗶聲；只講錯誤時講「還差哪一步」；完整再加上每 5 下、誰贏
const voice = new Voice(() => sound.level), voiceMode = loadVoiceMode();
let stream = null, detector = null, battle = null, lineup = null, hands = null, mirrored = false;
let state = 'off';          // 'off' 沒開鏡頭、'waiting' 等兩位站好、'countdown' 倒數、'racing' 比賽中、'done' 分出勝負
let need = { text: '', since: 0 }, needSaid = { text: '', at: -Infinity }, doneAt = null;
let missAt = {}, missTold = new Set();   // 兩位最近一次太淺、沒有算是什麼時候（下一下有算就清掉）；這一場講過的是哪幾位
let wins = { left: 0, right: 0 };   // 這次開鏡頭各贏幾場（連續比的時候看得到比數）；關掉鏡頭就歸零
// 手機的「上一頁」：比賽中按了是回到設定，不是離開這一頁（js/ui/back.js）。一載入就準備好：比賽中重新整理的話，多的那一格瀏覽紀錄現在就退掉
const layers = backStack();
let releaseArena = null;
let busy = false, loopId = 0;

function setStatus(text, error = false) {
    loadStatus.textContent = text;
    loadStatus.classList.toggle('error', error);
}
function showBanner(text, kind = '') {
    const cls = 'arena-banner' + (kind ? ' ' + kind : '');
    if (banner.textContent === text && banner.className === cls) return;   // 每一格都會叫：一樣就不動
    banner.textContent = text;
    banner.className = cls;
    banner.hidden = !text;
}
// 給螢幕閱讀器念（倒數、每 5 下、誰贏）；同一句不重複念。more：畫面上別的地方已經有寫的（比數），只用念的
function announce(text, more = '') {
    if (status.textContent === text + more) return;
    status.textContent = text;
    if (!more) return;
    const el = document.createElement('span');
    el.className = 'only-read';
    el.textContent = more;
    status.append(el);
}
// 用講的（人站在 3 公尺外看不清楚字）。kind：'need' 還差哪一步、重新倒數；'news' 每 5 下、誰贏
function say(text, kind) {
    if (voiceMode === 'off' || (voiceMode !== 'full' && kind !== 'need') || !voice.chinese || voice.busy) return false;
    return voice.speak(text);
}

// 等人、倒數、比賽中、比完：寫在畫面上，css/battle.css 照它決定哪些字要出現
function setState(next) {
    state = next;
    if (arena.dataset.state !== next) arena.dataset.state = next;   // 等人的時候每一格都會叫：一樣就不動
}

// 比賽畫面佔滿整個視窗：後面的頁面不能點、鍵盤的 Tab 也不會跳過去（和首頁的鏡頭畫面一樣）
function showArena(on) {
    if (arena.hidden !== on) return;
    arena.hidden = !on;
    setupCard.hidden = on;
    page.inert = siteNav.inert = on;
    if (on) releaseArena = layers.push(closeArena);
    else releaseArena();
    (on ? stopBtn : openBtn).focus({ preventScroll: true });
}

// 新的一場：同樣的動作、目標；兩位的次數歸零，等兩位都站好
function newBattle() {
    const workoutId = workoutPick.value, target = Number(targetPick.value);
    battle = new Battle(isBattleWorkout(workoutId) ? workoutId : 'squat', isTarget(target) ? target : 10);
    lineup = new Lineup(battle);
    hands = { left: new RaiseHand(), right: new RaiseHand() };
    setState('waiting');
    need = { text: '', since: 0 };
    needSaid = { text: '', at: -Infinity };
    doneAt = null;
    missAt = {};
    missTold.clear();
    for (const side of SIDES) {
        showCount(side, 0);
        missText[side].hidden = true;
        panels[side].classList.remove('winner', 'loser');
        winsText[side].hidden = !(wins.left + wins.right);
        winsText[side].textContent = '贏 ' + wins[side] + ' 場';
    }
    showStates(lineup.shown);
    againBtn.hidden = againHint.hidden = topBox.hidden = true;
    goal.textContent = '先到 ' + battle.target + ' 下';
    showBanner('');
    announce(READY_TEXT[battle.workoutId === 'pushup' ? 'pushup' : 'stand']);
}

function showCount(side, n) {
    counts[side].textContent = String(n);
    bars[side].style.width = Math.min(100, n / battle.target * 100) + '%';
    // 每多一下跳一下（CSS 的動畫）：重新加 class 才會再跳
    counts[side].classList.remove('bump');
    if (n) {
        void counts[side].offsetWidth;
        counts[side].classList.add('bump');
    }
}

// 等人的時候，兩邊上角寫他還差哪一步；開始比賽就換回次數
function showStates(shown) {
    for (const side of SIDES) {
        const el = states[side], s = shown ? shown[side] : null;
        el.hidden = !s;
        counts[side].hidden = bars[side].parentElement.hidden = !!s;
        if (!s) continue;
        const text = s.ok ? '✓ ' + s.say : s.say;
        if (el.textContent !== text) el.textContent = text;
        el.classList.toggle('ok', s.ok);
    }
}

// ---------- 開鏡頭、載入模型 ----------

async function openArena() {
    // 選單的值被改過（開發工具）：不是清單裡的就改回預設
    if (!isBattleWorkout(workoutPick.value)) workoutPick.value = 'squat';
    if (!isTarget(Number(targetPick.value))) targetPick.value = '10';
    if (!isCameraSupported()) {
        setStatus('這個瀏覽器不能用鏡頭，請改用新版 Chrome、Safari 或 Edge', true);
        return;
    }
    if (!yoloSupported()) {
        setStatus('這個瀏覽器跑不了 YOLO（雙人對戰要一次找到兩個人），請改用新版 Chrome、Safari 或 Edge', true);
        return;
    }
    // 按的當下喚醒聲音（iPhone 一定要在按的當下）
    sound.unlock();
    if (voiceMode !== 'off') voice.unlock();
    openBtn.disabled = workoutPick.disabled = targetPick.disabled = true;
    try {
        setStatus('開鏡頭…');
        stream = await openCamera();
        video.srcObject = stream;
        await video.play();
        mirrored = shouldMirror(stream);
        stage.classList.toggle('flip-video', mirrored);
        if (!detector) {
            setStatus('載入 YOLO…');
            detector = await openSource(MODEL, p => {
                if (p.stage === 'download') setStatus('下載 YOLO… ' + Math.round(p.fraction * 100) + '%');
                else setStatus('YOLO 準備中…');
            });
        }
    } catch (err) {
        console.error(err);
        closeArena();
        setStatus('開不了：' + (err && err.name === 'NotAllowedError' ? '沒有允許使用鏡頭（網址列旁邊的鎖頭可以改）' : plainError(err)), true);
        return;
    }
    setStatus('');
    wins = { left: 0, right: 0 };
    showArena(true);
    // 手機放著沒人碰，30 秒就會自己關螢幕、鏡頭跟著停（12/23：首頁早就有，這一頁漏了）
    keepScreenOn();
    // 鏡頭被別的程式拿走（來電、別的 App）：說清楚，不要停在最後一格
    const track = stream.getVideoTracks()[0], opened = stream;
    if (track) track.addEventListener('ended', () => {
        if (stream !== opened) return;
        closeArena();
        setStatus('鏡頭停了（可能被別的程式拿去用），再按一次「開鏡頭」', true);
    });
    newBattle();
    loop(++loopId);
}

function closeArena() {
    loopId++;
    setState('off');
    const closing = stream;
    stream = null;
    if (closing) stopCamera(closing);
    allowScreenOff();
    voice.stop();
    video.srcObject = null;
    openBtn.disabled = workoutPick.disabled = targetPick.disabled = false;
    showArena(false);
}

// ---------- 每一格 ----------

// 上一格還沒算完就不送下一格（手機慢的時候不會越積越多）
function loop(id) {
    if (id !== loopId) return;
    requestAnimationFrame(() => loop(id));
    if (busy || !detector || video.readyState < 2 || !video.videoWidth) return;
    busy = true;
    const now = performance.now();
    detector.detect(video, now, { all: true })
        .then(r => { if (id === loopId) step(now, r && Array.isArray(r.people) ? r.people : []); })
        .catch(err => console.warn('這一格偵測出錯（當作沒有人）：', err))
        .finally(() => { busy = false; });
}

function step(now, people) {
    // 分左右看的是畫面上看到的位置：前鏡頭的畫面是鏡像的，框先左右翻過來（點不翻：骨架處理、角度用原本的畫面）
    const list = people.map(p => ({ landmarks: p.landmarks, box: mirrored ? [1 - p.box[2], p.box[1], 1 - p.box[0], p.box[3]] : p.box }));
    for (const e of battle.update(now, list, video.videoWidth, video.videoHeight)) {
        if (e.type === 'miss') {
            missAt[e.side] = now;
            if (!missTold.has(e.side) && say(SIDE_NAMES[e.side] + '太淺，沒有算', 'news')) missTold.add(e.side);
        } else if (e.type === 'rep') {
            delete missAt[e.side];
            showCount(e.side, e.n);
            sound.play(e.side === 'left' ? 'battleLeft' : 'battleRight');
            if (e.n % 5 === 0 && e.n < battle.target) {
                announce(SIDE_NAMES[e.side] + ' ' + e.n + ' 下');
                say(SIDE_NAMES[e.side] + ' ' + e.n + ' 下', 'news');
            }
        } else if (e.type === 'win') {
            setState('done');
            showBanner(winText(e.side), 'win ' + e.side);
            // 平手：兩位都框起來，比數不動
            for (const side of SIDES) panels[side].classList.add(side === e.side || e.side === 'tie' ? 'winner' : 'loser');
            if (e.side !== 'tie') wins[e.side]++;
            doneAt = now;
            clock.textContent = secondsText(e.ms);
            announce(battle.resultLine(), tallyText(wins));
            sound.play('battleWin');
            voice.stop();
            say(battle.resultLine().replace('；', '，') + tallyText(wins), 'news');
            againBtn.hidden = againHint.hidden = false;
        }
    }
    for (const side of SIDES) missText[side].hidden = !(state === 'racing' && now - missAt[side] < MISS_MS);
    advance(now);
    draw();
}

// 等兩位站好 → 倒數 → 比賽 → 比完等舉手（或按「再比一次」）
function advance(now) {
    if (state === 'waiting' || state === 'countdown') {
        const r = lineup.update(now);
        if (r.event === 'cancel') {
            const who = SIDE_NAMES[r.side], text = r.why === 'early' ? who + '偷跑，重新倒數' : who + '不見了，重新等兩位站好';
            announce(text);
            say(text, 'need');
        }
        if (r.state === 'go') {
            battle.start(now);
            setState('racing');
            showStates(null);
            topBox.hidden = false;
            showBanner('開始！', 'go');
            announce('開始！先做到 ' + battle.target + ' 下的贏');
            sound.play('long');
            setTimeout(() => { if (state === 'racing') showBanner(''); }, 900);
            return;
        }
        setState(r.state);
        showStates(r.shown);
        if (state === 'countdown') {
            if (r.event !== 'count') return;
            showBanner(String(r.count), 'count');
            announce(String(r.count));
            sound.play('count');
            return;
        }
        // 倒數到一半有人離開：大大的數字要拿掉
        showBanner('');
        remind(r.shown, now);
    } else if (state === 'racing') {
        clock.textContent = secondsText(now - battle.startAt);
    } else if (state === 'done' && now - doneAt >= HAND_AFTER_MS) {
        const up = SIDES.map(side => hands[side].update(battle.players[side].processed, now));
        if (up.some(u => u.fired)) {
            sound.play('ok');
            newBattle();
            return;
        }
        const held = Math.max(...up.map(u => u.holding));
        if (held >= SHOW_AFTER_MS) showBanner('再舉 ' + ((HOLD_MS - held) / 1000).toFixed(1) + ' 秒', 'win');
        else showBanner(winText(battle.winner), 'win ' + battle.winner);
    }
}

// 還差哪一步，用講的：同一步卡了一下才講（正在走過去、一步一步變好的時候不要催）、同一句不要一直講
function remind(shown, now) {
    const text = needWords(shown);
    if (text !== need.text) need = { text, since: now };
    if (!text || now - need.since < SAY_AFTER_MS || (text === needSaid.text && now - needSaid.at < SAY_EVERY_MS)) return;
    if (say(text, 'need')) needSaid = { text, at: now };
}

// ---------- 畫骨架 ----------

function draw() {
    const rect = videoRect(stage.clientWidth, stage.clientHeight, video.videoWidth, video.videoHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const w = Math.max(1, Math.round(rect.width * dpr)), h = Math.max(1, Math.round(rect.height * dpr));
    if (overlay.width !== w || overlay.height !== h) {
        overlay.width = w;
        overlay.height = h;
    }
    Object.assign(overlay.style, { left: rect.left + 'px', top: rect.top + 'px', width: rect.width + 'px', height: rect.height + 'px' });
    const ctx = overlay.getContext('2d');
    ctx.clearRect(0, 0, w, h);
    // 鏡像在這裡算（畫布本身不翻）：頭上的數字才不會左右顛倒
    const at = q => [(mirrored ? 1 - q.x : q.x) * w, q.y * h];
    for (const side of SIDES) {
        const p = battle.players[side].processed;
        if (!p) continue;
        const lm = p.landmarks;
        ctx.strokeStyle = ctx.fillStyle = COLORS[side];
        ctx.lineWidth = 4 * dpr;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (const [a, b] of CONNECTIONS) {
            if (a < 11 || b < 11 || !isVisible(lm[a]) || !isVisible(lm[b])) continue;
            ctx.moveTo(...at(lm[a]));
            ctx.lineTo(...at(lm[b]));
        }
        ctx.stroke();
        // 頭上寫這一位現在幾下（站遠也看得到是誰幾下）
        const head = lm[0];
        if (isVisible(head)) {
            const [x, y] = at(head);
            ctx.font = 'bold ' + Math.round(Math.max(28, Math.min(stage.clientWidth, stage.clientHeight) * 0.08) * dpr) + 'px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'bottom';
            ctx.lineWidth = 5 * dpr;
            ctx.strokeStyle = 'rgba(0, 0, 0, 0.7)';
            const label = state === 'racing' || state === 'done' ? String(battle.players[side].count) : SIDE_NAMES[side];
            ctx.strokeText(label, x, y - 18 * dpr);
            ctx.fillText(label, x, y - 18 * dpr);
        }
    }
}

// ---------- 事件 ----------

openBtn.addEventListener('click', openArena);
againBtn.addEventListener('click', () => {
    sound.unlock();
    newBattle();
});
stopBtn.addEventListener('click', closeArena);
// 標題寫目前的動作（選單旁邊看得到要比什麼）
workoutPick.addEventListener('change', () => {
    if (!isBattleWorkout(workoutPick.value)) workoutPick.value = 'squat';
    document.title = '雙人對戰（' + WORKOUTS[workoutPick.value].name + '） · AI 智慧運動分析系統';
});
// 切到別的 App 再回來：螢幕常亮會被瀏覽器解除，重新要一次；iPhone 的影像可能停在最後一格，繼續播
document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !stream) return;
    keepScreenOn();
    if (video.paused) video.play().catch(() => {});
});
// 離開這一頁（或手機切到別的 App 太久）：關鏡頭
window.addEventListener('pagehide', () => { if (stream) closeArena(); });
setupOffline();
