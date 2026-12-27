// 實測模式的控制列（js/data/test-mode.js）：鏡頭畫面左上角狀態列裡自己一行（手機橫拿時放在下方中間）
// 主持人每一組選「這組要做的」→ 倒數 → 自動錄製 → 按「這組做完」→ 自動下載。錄製和下載在 main.js，這裡只管畫面
// 錄過的組打勾，主持人看得出這位受測者這個動作還差哪一組。照這支手機裡今天的錄製檔打勾（12/25，recorded）
// 另外兩種考法（12/24，js/data/exams.js）：「提示有沒有用」做完一組倒數休息 1 分鐘；「手機怎麼擺」12 顆按鈕排成一張表
import { EXAMS, nextCode, PLACE_ANGLES, PLACE_CM, TRIAL_REST, metres } from '../data/exams.js';

export class TestBar {
    // root：#testBar；onPick(condition)：選了這組要做的；onAction()：倒數中按「取消」、錄製中按「這組做完」；onPause()：暫停／繼續
    // onRested(n)：休息夠了，可以做第 n 組；onNext(code)：換下一位受測者（12/24）
    constructor(root, { onPick, onAction, onPause, onRested = () => {}, onNext = () => {} }) {
        this.root = root;
        this.title = root.querySelector('#testTitle');
        this.state = root.querySelector('#testState');
        this.clock = root.querySelector('#testClock');
        this.picks = root.querySelector('#testPicks');
        this.action = root.querySelector('#testAction');
        this.pauseBtn = root.querySelector('#testPause');
        this.nextBtn = root.querySelector('#testNext');
        this.file = root.querySelector('#testFile');
        this.warn = root.querySelector('#testWarn');
        this.onPick = onPick;
        this.onRested = onRested;
        this.kept = new Set();    // 錄過、存在這支手機裡的組：「代號|動作|這組要做的」
        this.loose = new Set();   // 存不進錄製檔、直接下載的組：只記在這次打開的網頁裡
        this.key = '';
        this.recKey = '';
        this.conditions = [];
        this.buttons = [];        // 和 conditions 一樣的順序
        this.resting = 0;         // 休息的計時器
        this.action.addEventListener('click', () => onAction());
        this.pauseBtn.addEventListener('click', () => onPause());
        this.nextBtn.addEventListener('click', () => onNext(this.nextBtn.dataset.code));
    }

    // 換人、換動作、開關實測模式時重畫：subject 是 null（沒開實測模式）或這個動作沒有可以選的組（自由模式）就整列藏起來
    // exam：考什麼（exams.js）；note：這種考法不考現在的動作，寫要換成哪個（沒有按鈕，只有這一句）
    setPlan(subject, workout, conditions, { exam = 'basic', note = '' } = {}) {
        this.root.hidden = !subject || !(conditions.length || note);
        this.stopRest();
        if (this.root.hidden) return;
        this.key = subject + '|' + workout.id + '|';
        this.subject = subject;
        this.next = exam === 'trial' ? nextCode(subject) : '';
        this.title.textContent = '實測 · 受測者 ' + subject + ' · ' + workout.name + (exam === 'basic' ? '' : ' · ' + EXAMS[exam]);
        this.buttons = conditions.map(c => {
            const b = document.createElement('button');
            b.type = 'button';
            b.dataset.condition = c.id;
            b.addEventListener('click', () => this.onPick(c));
            return b;
        });
        this.conditions = conditions;
        this.picks.classList.toggle('grid', exam === 'place' && conditions.length > 0);
        this.picks.replaceChildren(...(exam === 'place' && conditions.length ? placeGrid(conditions, this.buttons) : this.buttons));
        this.idle(note || (exam === 'place' && conditions.length ? '選手機擺在哪（公尺），選了就倒數、開始錄' : undefined));
    }

    // items：這支手機的錄製檔（js/data/library.js；打開網頁、存好、刪掉一段都重給一次）
    //   以前只記在網頁裡：重新整理就忘了錄到哪裡；主持人卡叫人先試錄、再刪掉，刪掉以後第一位的 ✓ 卻還在，看起來像錄過了
    //   只算今天的：前一天排練用過同一個代號，不算
    recorded(items) {
        const today = new Date().toDateString();
        this.kept = new Set(items.filter(i => i.test && new Date(i.savedAt).toDateString() === today).map(i => i.test.subject + '|' + i.test.workout + '|' + i.test.condition));
        if (!this.root.hidden && !this.picks.hidden) this.ticks();      // 倒數、錄製中：等回到選組再畫
    }

    has(key) {
        return this.kept.has(key) || this.loose.has(key);
    }

    // 哪幾組打勾、下一組是哪個、可不可以換下一位
    ticks() {
        let next = false;
        this.conditions.forEach((c, i) => {
            const b = this.buttons[i];
            const done = this.has(this.key + c.id);
            // 表格裡的按鈕只寫幾公尺，哪個方向在那一列的最前面；念出來的名字是完整的
            b.textContent = (c.exam === 'place' ? metres(c.cm) : label(c)) + (done ? ' ✓' : '');
            b.classList.toggle('done', done);
            if (done) b.setAttribute('aria-label', label(c) + '，已經錄過');
            else if (c.exam === 'place') b.setAttribute('aria-label', label(c));
            else b.removeAttribute('aria-label');
            // 照順序做的考法：下一組框起來
            const now = !!c.exam && !done && !next;
            next = next || now;
            b.classList.toggle('next', now);
        });
        // 三組都做完了：換下一位
        this.nextBtn.hidden = !this.next || !this.conditions.length || !this.conditions.every(c => this.has(this.key + c.id));
        if (!this.nextBtn.hidden) {
            this.nextBtn.dataset.code = this.next;
            this.nextBtn.textContent = '換下一位（受測者 ' + this.next + '）';
        }
    }

    // 等主持人選下一組；note：上一組的結果（例如「✓ 已下載…」），沒有就是說明怎麼用
    idle(note = '選這組要做的，選了就倒數、開始錄') {
        this.ticks();
        // 用鍵盤操作時：焦點本來在「這組做完」（要藏起來了），移到還沒錄的第一組
        const refocus = document.activeElement === this.action || document.activeElement === this.pauseBtn;
        this.picks.hidden = !this.conditions.length;
        this.action.hidden = true;
        this.pauseBtn.hidden = true;
        this.setState(note, '');
        this.warn.textContent = '';
        if (refocus && this.buttons.length) (this.buttons.find(b => !b.classList.contains('done')) || (this.nextBtn.hidden ? this.buttons[0] : this.nextBtn)).focus();
    }

    // 兩組中間的休息（提示有沒有用）：每個人都休息一樣久，才不會有人比較累。時間到講一聲；沒休息完也按得了下一組
    rest(next) {
        this.stopRest();
        const end = performance.now() + TRIAL_REST * 1000;
        const show = () => {
            const left = Math.ceil((end - performance.now()) / 1000);
            this.clock.textContent = left > 0 ? '休息 ' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0') : '休息好了，做第 ' + next + ' 組';
            if (left > 0) return;
            this.stopRest(true);
            this.onRested(next);
        };
        this.resting = setInterval(show, 250);
        show();
    }

    // keep：時間到，字留著
    stopRest(keep = false) {
        if (!this.resting) return;
        clearInterval(this.resting);
        this.resting = 0;
        if (!keep) this.clock.textContent = '';
    }

    counting(c) {
        const refocus = this.picks.contains(document.activeElement);
        this.stopRest();
        this.nextBtn.hidden = true;
        this.file.hidden = true;
        this.picks.hidden = true;
        this.action.textContent = '✕ 取消';
        this.action.hidden = false;
        this.setState('倒數中：' + label(c), '');
        // 錄過的又按一次：不是重錄，就是換了人忘了改代號（實測報表只認最後一次，前一位的會不見）。錄的時候字還留著
        this.warn.textContent = this.has(this.key + c.id) ? '受測者 ' + this.subject + ' 的這一組錄過了：再錄一次，上一次的就不算。換人了要先到「設定」改代號' : '';
        // 按的那一組藏起來了：焦點移到「取消」，用鍵盤的人不會掉到網頁最上面
        if (refocus) this.action.focus();
    }

    recording(c) {
        this.recKey = this.key;   // 錄的是哪位受測者、哪個動作（存好之前換了動作，也打勾在對的地方）
        this.picks.hidden = true;
        this.action.textContent = '■ 這組做完';
        this.action.classList.add('stop');
        this.action.hidden = false;
        this.pauseBtn.hidden = false;
        this.paused(c, false);
    }

    // 暫停中（10/20）：暫停的時間不錄，網站在暫停時算到的次數也不算進這一組
    paused(c, on) {
        this.pauseBtn.textContent = on ? '▶ 繼續' : '❚❚ 暫停';
        this.setState((on ? '❚❚ 暫停中：' : '● 錄製中：') + label(c), this.clock.textContent);
    }

    // 錄製中每秒更新已錄多久（和數據面板的「錄製中 0:07」同一個數字）、網站數到這一組的第幾下
    tick(text) {
        if (this.clock.textContent !== text) this.clock.textContent = text;
    }

    // 這組存好了：打勾、寫出檔名；count：網站算了幾下（棒式是 null）；how：已存好（存進錄製檔）、已存好、已下載、已下載
    // note：這一組拍得不好的地方（js/analysis/set-check.js），主持人當場就知道要重錄；沒有是空字串
    saved(c, fileName, count, how, note = '') {
        if (!this.kept.has(this.recKey + c.id)) this.loose.add(this.recKey + c.id);
        if (this.recKey !== this.key) return;   // 已經換到別的動作（例如關鏡頭後馬上選下一個）：只打勾
        this.action.classList.remove('stop');
        this.file.textContent = fileName;
        this.file.hidden = false;
        // 「提示有沒有用」數到的比較少：多半是蹲得太淺，報表會當作沒做對。重錄的話，第 1 組就不是他平常的樣子了（12/27）
        const few = c.exam === 'trial' && count < c.amount && !note ? '。有做滿 ' + c.amount + ' 下就不用重錄，太淺的本來就不算' : '';
        this.idle('✓ ' + how + '：' + label(c) + (count === null ? '' : '（網站算 ' + count + ' 下' + few + '）'));
        this.warn.textContent = note;
        if (c.exam === 'trial' && c.trial < 3) this.rest(c.trial + 1);
    }

    // 下載失敗（例如手機記憶體不夠）：資料還在，請主持人從數據面板再匯出一次
    failed(c) {
        this.action.classList.remove('stop');
        this.file.hidden = true;
        this.idle('✕ ' + label(c) + ' 沒有存好也沒有下載成功：按「數據」→「下載 JSON」再試一次');
    }

    // 倒數取消、沒錄到東西就停了：回到選組，不打勾
    cancel(note) {
        this.action.classList.remove('stop');
        this.idle(note);
    }

    setState(text, clock) {
        this.state.textContent = text;
        this.clock.textContent = clock;
    }
}

// 12 種擺法排成一張表：一列一個方向、一欄一種距離（和論文的表一樣）
function placeGrid(conditions, buttons) {
    const cell = (text, cls) => { const el = document.createElement('span'); el.className = cls; el.textContent = text; el.setAttribute('aria-hidden', 'true'); return el; };
    return Object.entries(PLACE_ANGLES).flatMap(([angle, name]) => [
        cell(name, 'pick-row'),
        ...PLACE_CM.map(cm => buttons[conditions.findIndex(c => c.angle === angle && c.cm === cm)])
    ]);
}

// 要面對手機做的那一組寫出來（12/24，故意膝蓋內夾）：其他組都是側面，主持人才會記得請受測者轉過來
//   「做到做不動」沒有幾下（12/27）
const label = c => c.name + (c.amount ? ' ' + c.amount + ' ' + c.unit : '') + (c.facing ? '（面對手機）' : '');
