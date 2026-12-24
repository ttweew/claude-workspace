// 測驗 1 分鐘：不到位的不算，當場說為什麼（12/24，docs/benchmark.md「測驗模式」）
// 為什麼：中國哈爾濱 2026 年的中考體育用 AI 計數，引體向上下巴沒過槓那一下不算（docs/final-report.md 的 [14]）；
//   我們平常練習，太淺也照樣算一下。考一次才知道「做得好的」有幾下，下次再考看有沒有進步
// 怎樣才算：到位，而且沒有任何錯誤，和成績單圓環的綠色一樣（marks.js 的 markOf），標準在 docs/standards.md
//   看不到姿勢的（面對手機）也不算：沒看到就不能說做對
// 流程：站好（看得到全身、側面；伏地挺身是撐好）→ 倒數 3、2、1 → 60 秒 → 時間到，合格幾下
// 這裡只有規則和時間；講話、畫面在 js/pages/main.js
import { WORKOUTS, isWorkout } from './workouts.js';
import { errorShort } from './form.js';
import { markOf } from './marks.js';

export const STRICT = {
    seconds: 60,
    readyMs: 800,      // 站好這麼久才開始倒數（走過來、還在轉身時會有一兩格看起來站好了）
    count: 3,          // 倒數幾秒
    warn: 10,          // 剩幾秒時提醒
    last: 3            // 最後幾秒每秒一聲
};

// 可以考的動作：一下一下的（棒式本來就只算撐得直的時間，沒有「不算」）
export const canTest = id => isWorkout(id) && WORKOUTS[id].kind === 'reps';

// 這一下為什麼不算：{ id（統計用）, say（講的、寫的） }；算的話是 null
export function whyNot(workoutId, rep) {
    const mark = markOf(workoutId, rep);
    if (mark === 'g') return null;
    // 面對手機看得到膝蓋內夾：說錯在哪；其他面對手機的，只知道看不到
    const wrong = (rep.errors || [])[0];
    if (wrong) return { id: wrong, say: errorShort(wrong) };
    if (mark === 'f' || mark === 'k') return { id: 'unseen', say: '看不到姿勢，請側身' };
    return { id: 'depth', say: '不夠低' };
}

export class StrictRun {
    constructor(workoutId, seconds = STRICT.seconds) {
        this.workout = workoutId;
        this.seconds = seconds;
        this.phase = 'wait';       // wait 等人站好 → count 倒數 → run 考試中 → done 時間到
        this.readyAt = null;
        this.startAt = this.endAt = null;
        this.valid = 0;
        this.missed = new Map();   // 不算的各幾下
        this.said = new Set();     // 講過的時間（剩 10 秒、3、2、1）
    }

    get tried() {
        return this.valid + [...this.missed.values()].reduce((a, b) => a + b, 0);
    }

    // 還剩幾秒（無條件進位：剩 0.4 秒寫 1，歸零就是時間到）
    left(now) {
        return this.phase === 'run' ? Math.max(0, Math.ceil((this.endAt - now) / 1000)) : this.phase === 'done' ? 0 : this.seconds;
    }

    // 每一格：ready 是現在站好了沒。回傳要做的事：
    //   'count' 開始倒數、'cancel' 倒數到一半人走掉了、{ kind: 'warn'／'tick'／'end', text }；沒事是 null
    tick(now, ready) {
        if (this.phase === 'wait') {
            this.readyAt = ready ? this.readyAt ?? now : null;
            if (this.readyAt === null || now - this.readyAt < STRICT.readyMs) return null;
            this.phase = 'count';
            this.readyAt = null;
            return 'count';
        }
        // 倒數中離開超過半秒：重新等他站好（偶爾一兩格偵測不到不算）
        if (this.phase === 'count') {
            this.readyAt = ready ? null : this.readyAt ?? now;
            if (this.readyAt === null || now - this.readyAt < 500) return null;
            this.phase = 'wait';
            this.readyAt = null;
            return 'cancel';
        }
        if (this.phase !== 'run') return null;
        const left = this.left(now);
        if (now >= this.endAt) {
            this.phase = 'done';
            return { kind: 'end', text: '時間到，合格 ' + this.valid + ' 下' };
        }
        const once = (kind, text) => { if (this.said.has(left)) return null; this.said.add(left); return { kind, text }; };
        if (left <= STRICT.last) return once('tick', String(left));
        return left === STRICT.warn ? once('warn', '剩 ' + left + ' 秒') : null;
    }

    // 倒數完：開始算時間
    go(now) {
        this.phase = 'run';
        this.startAt = now;
        this.endAt = now + this.seconds * 1000;
    }

    // 做完的一下要不要看：考試中才看；開始以前就蹲下去的那一下不看
    covers(rep) {
        return this.phase === 'run' && rep.start * 1000 >= this.startAt;
    }

    // 考試中做完一下：{ ok, n（合格第幾下）, why（不算的原因） }
    judge(rep) {
        const why = whyNot(this.workout, rep);
        if (!why) return { ok: true, n: ++this.valid, why: '' };
        this.missed.set(why.id, (this.missed.get(why.id) || 0) + 1);
        return { ok: false, n: this.valid, why: why.say };
    }

    // 存進運動紀錄的（只存在這台裝置，js/cloud/sync.js 的白名單沒有）
    get result() {
        return { seconds: this.seconds, valid: this.valid };
    }
}

// 紀錄裡的測驗成績：{ seconds, valid }；平常的運動、被改過對不起來的是 null
export function savedStrict(s) {
    const t = s && s.strict;
    const ok = t && typeof t === 'object' && Number.isInteger(t.valid) && t.valid >= 0 && t.valid <= s.count && Number.isInteger(t.seconds) && t.seconds > 0 && t.seconds <= 600;
    return ok && canTest(s.workout) ? { seconds: t.seconds, valid: t.valid } : null;
}

// 平常的一組和測驗分開比、分開排：測驗是一分鐘做越多越好，拿來說「比上次少 15 下」、排下次的課表都不對
export const isTest = s => savedStrict(s) !== null;
export const sameSort = (s, x) => !!x && x.workout === s.workout && isTest(x) === isTest(s);
// 都做對了，下次測驗的小目標：多一成，至少多 1 下
export const nextValid = valid => valid + Math.max(1, Math.round(valid * 0.1));

export const strictName = s => WORKOUTS[s.workout].name + '測驗';
export const minuteText = seconds => (seconds % 60 ? seconds + ' 秒' : seconds / 60 + ' 分鐘');

// 和以前的測驗比（同一個動作、一樣長的才比）：{ trend, record, text }，成績單「和上次比」那一句
export function strictNews(s, earlier) {
    const now = savedStrict(s);
    const same = (Array.isArray(earlier) ? earlier : []).filter(x => sameSort(s, x)).map(savedStrict).filter(t => t.seconds === now.seconds);
    if (!same.length) return { trend: 'first', record: false, text: '第一次測驗，下次就有得比了' };
    const last = same[same.length - 1].valid, best = Math.max(...same.map(t => t.valid)), d = now.valid - last;
    const record = same.length > 1 && now.valid > best;
    if (d > 0) return { trend: 'up', record, text: '比上次測驗多 ' + d + ' 下' + (record ? '，是目前最好的一次' : '') };
    return d < 0 ? { trend: 'down', record: false, text: '比上次測驗少 ' + -d + ' 下' } : { trend: 'same', record: false, text: '和上次測驗一樣 ' + now.valid + ' 下' };
}
