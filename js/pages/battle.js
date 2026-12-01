// 雙人對戰頁（12/1，battle.html）：開鏡頭、載入 YOLO，每一格把畫面裡的人分給左右兩位（js/analysis/battle.js），
// 兩位都站好就倒數 3、2、1，誰先做到目標的下數誰贏
// 和首頁（js/pages/main.js）分開一頁：首頁的每一個功能（錄影、實測、雲端、AI 教練…）都是一個人的，雙人對戰只要計次和比賽
import { setupOffline } from '../platform/offline.js';
import { openCamera, stopCamera, shouldMirror, isCameraSupported } from '../platform/camera.js';
import { openSource } from '../ai/pose-source.js';
import { yoloSupported } from '../ai/yolo.js';
import { Battle, SIDES, SIDE_NAMES, isBattleWorkout, isTarget } from '../analysis/battle.js';
import { WORKOUTS } from '../analysis/workouts.js';
import { CONNECTIONS } from '../ui/draw.js';
import { videoRect } from '../ui/labels.js';
import { Sound } from '../ui/sound.js';
import { isVisible } from '../skeleton/landmarks.js';

const $ = id => document.getElementById(id);
const setupCard = $('setupCard'), workoutPick = $('battleWorkout'), targetPick = $('battleTarget'), openBtn = $('openBtn'), loadStatus = $('loadStatus');
const arena = $('arena'), stage = $('arenaStage'), video = $('battleVideo'), overlay = $('battleOverlay'), banner = $('arenaBanner');
const status = $('arenaStatus'), againBtn = $('againBtn'), stopBtn = $('stopBtn');
const counts = { left: $('countLeft'), right: $('countRight') }, bars = { left: $('barLeft'), right: $('barRight') };

const MODEL = 'yolo-n';     // YOLO26n：兩個人一格算一次就好（看整個畫面），用小的、快的
const READY_MS = 1500;      // 兩位都在畫面裡 1.5 秒才倒數（剛走進來、還在調位置時不會一直開始倒數）
const COUNTDOWN_MS = 3000;  // 3、2、1
const AWAY_MS = 500;        // 倒數中有一位離開超過 0.5 秒：取消倒數，重新等
// 兩位的顏色：左橘、右藍（骨架、次數、進度條都一樣；藍色和首頁的 HIP 曲線同色，和綠色的骨架分得開）
const COLORS = { left: '#FF9F43', right: '#4CC3FF' };

const sound = new Sound();
let stream = null, detector = null, battle = null, mirrored = false;
let state = 'off';          // 'off' 沒開鏡頭、'waiting' 等兩位站好、'countdown' 倒數、'racing' 比賽中、'done' 分出勝負
let readySince = null, countdownAt = null, lastTick = null, awaySince = null;
let busy = false, loopId = 0;

function setStatus(text, error = false) {
    loadStatus.textContent = text;
    loadStatus.classList.toggle('error', error);
}
function showBanner(text, kind = '') {
    banner.textContent = text;
    banner.className = 'arena-banner' + (kind ? ' ' + kind : '');
    banner.hidden = !text;
}
// 給螢幕閱讀器念（倒數、每 5 下、誰贏）；同一句不重複念
function announce(text) {
    if (status.textContent !== text) status.textContent = text;
}

// 新的一場：同樣的動作、目標；兩位的次數歸零，等兩位都站好
function newBattle() {
    const workoutId = workoutPick.value, target = Number(targetPick.value);
    battle = new Battle(isBattleWorkout(workoutId) ? workoutId : 'squat', isTarget(target) ? target : 10);
    state = 'waiting';
    readySince = countdownAt = lastTick = awaySince = null;
    for (const side of SIDES) showCount(side, 0);
    againBtn.hidden = true;
    showBanner('');
    announce('等兩位都站進畫面：左邊、右邊各一位，側身站好不動');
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
        setStatus('開不了：' + (err && err.name === 'NotAllowedError' ? '沒有允許使用鏡頭（網址列旁邊的鎖頭可以改）' : (err && err.message) || err), true);
        return;
    }
    setStatus('');
    setupCard.hidden = true;
    arena.hidden = false;
    newBattle();
    loop(++loopId);
}

function closeArena() {
    loopId++;
    state = 'off';
    if (stream) stopCamera(stream);
    stream = null;
    video.srcObject = null;
    arena.hidden = true;
    setupCard.hidden = false;
    openBtn.disabled = workoutPick.disabled = targetPick.disabled = false;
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
        if (e.type === 'rep') {
            showCount(e.side, e.n);
            sound.play(e.side === 'left' ? 'battleLeft' : 'battleRight');
            if (e.n % 5 === 0 && e.n < battle.target) announce(SIDE_NAMES[e.side] + ' ' + e.n + ' 下');
        } else if (e.type === 'win') {
            state = 'done';
            showBanner(SIDE_NAMES[e.side] + '贏！', 'win ' + e.side);
            announce(battle.resultLine());
            sound.play('battleWin');
            againBtn.hidden = false;
        }
    }
    advance(now);
    draw();
}

// 等人 → 倒數 → 比賽
function advance(now) {
    const here = side => battle.present(side, now);
    const both = SIDES.every(here);
    if (state === 'waiting') {
        readySince = both ? (readySince ?? now) : null;
        showBanner('等兩位都站好：' + SIDES.map(s => SIDE_NAMES[s] + (here(s) ? ' ✓' : ' …')).join('　'), 'wait');
        if (both && now - readySince >= READY_MS) {
            state = 'countdown';
            countdownAt = now;
            lastTick = awaySince = null;
        }
    }
    if (state === 'countdown') {
        if (!both) {
            awaySince = awaySince ?? now;
            if (now - awaySince > AWAY_MS) {
                state = 'waiting';
                readySince = null;
                announce('有人離開畫面，重新等兩位都站好');
                return;
            }
        } else {
            awaySince = null;
        }
        const left = COUNTDOWN_MS - (now - countdownAt);
        if (left <= 0) {
            battle.start(now);
            state = 'racing';
            showBanner('開始！', 'go');
            announce('開始！先做到 ' + battle.target + ' 下的贏');
            sound.play('long');
            setTimeout(() => { if (state === 'racing') showBanner(''); }, 900);
            return;
        }
        const n = Math.ceil(left / 1000);
        if (n !== lastTick) {
            lastTick = n;
            showBanner(String(n), 'count');
            announce(String(n));
            sound.play('count');
        }
    }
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
            ctx.font = 'bold ' + Math.round(28 * dpr) + 'px system-ui, sans-serif';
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
// 離開這一頁（或手機切到別的 App 太久）：關鏡頭
window.addEventListener('pagehide', () => { if (stream) closeArena(); });
setupOffline();
