// 2 分鐘動作體檢（12/24，docs/benchmark.md）：先量四件事，找出「先練哪一個」；過兩週再量一次，看有沒有進步
//   前輩怎麼做：Hinge Health、Amazon Halo 都是先帶人做幾個動作、量完再排練習，過幾週重測。我們有課表、成績單，少了第一步
//   四項：側面深蹲（蹲多低、上身、腳跟）→ 面對手機深蹲（膝蓋有沒有往內夾）→ 弓箭步（左右差多少）→ 棒式（撐多久、腰有沒有塌）
//   量的時候只報次數、不糾正：要看的是平常怎麼做，不是提醒了以後怎麼做
//   蹲得太淺、平常不算一下的，這裡一樣當作做了一下（12/27）：太淺也是量到的結果。以前不算、也不說話，膝蓋只彎到 100° 左右的人
//     面對手機做滿 5 下，還是停在第 2 項，不知道發生什麼事；最需要體檢的正是這種人
//   不給一個總分，也不說會不會受傷：研究說這種檢查猜不準誰會受傷（docs/final-report.md 的 [17]）
// 捷徑：深蹲 5 下、棒式最多 30 秒是為了兩分鐘做得完，不是標準；30 秒對常練的人太容易，看不出差別
import { WORKOUTS } from './workouts.js';
import { canSee, errorRule, errorShort } from './form.js';
import { HIP_RULES, hasKnees } from './front-count.js';
import { SQUAT } from './squat.js';
import { compareSides, sidesOf } from './sides.js';
import { drillFor } from './drills.js';
import { PlanRun } from './plan.js';

// say：換到這一項時講的；view：要從哪一邊拍才算（side 側面、front 面對手機）；goal：幾下、幾秒
export const CHECK = [
    { id: 'depth', name: '蹲得夠低', workout: 'squat', view: 'side', goal: 5, short: '側面深蹲 5 下', say: '側面站好，深蹲 5 下' },
    { id: 'knees', name: '膝蓋方向', workout: 'squat', view: 'front', goal: 5, short: '面對手機深蹲 5 下', say: '轉過來面對手機，深蹲 5 下' },
    { id: 'sides', name: '左右平衡', workout: 'lunge', view: '', goal: 6, short: '弓箭步，左右腳各 3 下', say: '轉回側面，弓箭步，左右腳各 3 下' },
    { id: 'core', name: '核心力量', workout: 'plank', view: '', goal: 30, short: '棒式 30 秒，撐不住就停', say: '側面趴好，棒式撐 30 秒，撐不住就停' }
];
// 弓箭步：左右腳各看到 2 下就比得出來（請人各做 3 下，留 1 下看不出是哪隻腳）；做完 6 下還不夠，請他再各做 1 下，8 下就換下一項
//   以前要各 3 下：真人 62 組裡只有 24 組做完 6 下就夠，其他人停在這裡，不知道還要做。現在 6 下夠的 55 組、8 下 58 組（YOLO 56 組；12/27，docs/mmfit.md）
const LUNGE_MAX = 8, EACH_LEG = 2;
// 左右各蹲多深：先看平常會算的那幾下；有一邊不夠，才把太淺的也算進來（弱的那隻腳常常整邊都太淺）
//   一開始就都算的話，偶爾一下試蹲會把一邊拉低：真人 62 組會多冤枉一組
const legsOf = (items, low) => sidesOf(items, EACH_LEG) || sidesOf([...items, ...low], EACH_LEG);
const HOLD_MIN = 3;         // 棒式撐不到 3 秒的不算一次（趴好的時候身體先直了一下）
const NEED = 3;             // 至少看到 3 下才說得出好不好
// 沒有動靜（看得到人，沒有做完一下、也沒有在撐）多久（毫秒）：看到的已經夠了就換下一項；還不夠就再講一次要做什麼，講兩次還是沒有就先跳過
//   人站在 2～3 公尺外，一直停在同一項的話，只能走回來按手機
const IDLE = { next: 10000, again: 20000, skip: 60000, gap: 2000 };

const WRONG_VIEW = { side: '側面做才算', front: '面對手機做才算' };
const REFUSED = 5;          // 站錯邊講了這麼多次還是不對：可能是場地、衣服的關係看不出來，換下一項
// 面對手機的這一下是不是站錯邊：側面做的，或夠低的時候大多斜著站（tracker.js 的 askew）。看不到膝蓋不一定是站錯邊，也可能是蹲得太淺
//   12/27 早上起面對手機蹲得淺一點也算一下（#222），這裡卻把看不到膝蓋的都當成站錯邊：膝蓋彎到 100～126° 的人明明正對手機，每一下都被說「面對手機做才算」
const askew = rep => rep.front !== true || rep.askew === true;
// 太淺，看不到膝蓋：往下不到腿長的這麼多。比開始看膝蓋的深度（front-count.js 的 deep）多一點：剛好到那裡就起來的，看的時間太短
const HIGH = HIP_RULES.squat.deep + 0.03;
const tooHigh = rep => rep.front === true && !hasKnees(rep) && Number.isFinite(rep.minRatio) && 1 - rep.minRatio < HIGH;

const mean = list => list.reduce((a, b) => a + b, 0) / list.length;
const isCount = (v, max = 1000) => Number.isInteger(v) && v >= 0 && v <= max;
// 每一種錯各幾下（只算看得到的）
function errorsOf(workoutId, items) {
    const out = {};
    for (const r of items) for (const id of r.errors || []) if (errorRule(workoutId, id) && canSee(workoutId, id, r)) out[id] = (out[id] || 0) + 1;
    return out;
}
// 最常出現的錯（2 下以上才說，和教練建議一樣：只有一下可能是偵測跳了一下）；沒有是 null
function worst(errors, least = 2) {
    const [top] = Object.entries(errors || {}).filter(([, n]) => n >= least).sort((a, b) => b[1] - a[1]);
    return top ? { id: top[0], n: top[1] } : null;
}

// 做完的一項 → 要記下來的數字；一下都沒有是 null。只存數字，好不好看的時候才判斷（標準改了，以前的也跟著新標準）
//   low：太淺、平常不算的那幾下（reps.js 的 misses）。深度、左右那兩項一起平均；膝蓋看不出來，左右有時候也看不出來，記幾下（shy），結果才說得出為什麼
//   refused：站錯邊、沒有算的有幾下；都是這樣的話記 0 下，寫「看不清楚」，不是「這次沒做」
export function measure(id, items, low = [], refused = 0) {
    if (!items.length && !low.length && !refused) return null;
    const high = low.length + (id === 'knees' ? items.filter(tooHigh).length : 0), shy = high ? { shy: high } : {};
    if (id === 'depth') {
        const seen = [...items, ...low].filter(r => !r.front && Number.isFinite(r.level));
        return seen.length || refused ? { n: seen.length, good: seen.filter(r => r.depth === 'good').length, level: seen.length ? Math.round(mean(seen.map(r => r.level))) : 0, errors: errorsOf('squat', seen) } : null;
    }
    if (id === 'knees') {
        const seen = items.filter(hasKnees);
        return seen.length || high || refused ? { n: seen.length, cave: seen.filter(r => (r.errors || []).includes('cave')).length, ...shy } : null;
    }
    if (id === 'sides') return { n: items.length + low.length, ...(legsOf(items, low) || {}), errors: errorsOf('lunge', items), ...shy };
    if (!items.length) return null;
    const best = items.reduce((a, b) => (b.seconds > a.seconds ? b : a));
    return { sec: Math.floor(best.seconds), ...(best.front ? { front: true } : {}), errors: errorsOf('plank', [best]) };
}

// 進行中的體檢：和智慧課表一樣一項接一項（plan.js 的 PlanRun），差在量完記下來、不糾正
export class CheckRun extends PlanRun {
    constructor() {
        super(CHECK.map(c => ({ ...c, why: '', focus: null })));
        this.check = true;
        this.title = '動作體檢';
        this.rows = {};
        this.low = [];         // 這一項裡太淺、平常不算的那幾下
        this.refused = 0;      // 這一項裡站錯邊、沒有算的有幾下
        this.still = null;     // 沒有動靜：{ since（從什麼時候開始）, last（上一格的時間）, count（那時候做了幾下）, said（再講過幾次） }
    }

    // 這一項做了幾下：平常會算的，加上太淺的
    tries(reps) {
        return reps + this.low.length;
    }

    // 太淺、平常不算的那一下（reps.js 的 missed）：算進這一項；站錯邊的不算，回傳要講的，對的是 ''
    miss(rep) {
        const view = this.step && this.step.view;
        if (view && (view === 'front') !== (rep.front === true)) return this.refuse(view);
        this.low.push(rep);
        return '';
    }

    // 站錯邊、不算的那一下：記一次，回傳要講的
    refuse(view = this.step.view) {
        this.refused++;
        return WRONG_VIEW[view] || '';
    }

    // 這一項做到了沒。弓箭步要左右腳都看得出來；看不出來的做到 8 下就算了
    reached(workoutId, value, items = []) {
        const tries = this.tries(value);
        if (!super.reached(workoutId, tries)) return false;
        return this.step.id !== 'sides' || tries >= LUNGE_MAX || !!legsOf(items, this.low);
    }

    // 弓箭步剛做滿 6 下，還看不出左右：要講的；不用是 ''
    more(value) {
        return !this.waiting && this.step && this.step.id === 'sides' && this.tries(value) === this.step.goal ? '左右腳再各 1 下' : '';
    }

    // 每一格：這一項是不是停住了。seen：看得到人；busy：正在做（膝蓋彎著、正在撐）；count：這一項做了幾下（棒式是撐了幾次）
    //   回傳 { say }（再講一次要做什麼）、{ next: true }（不等了，換下一項）；沒事是 null。看不到人、還沒講要做什麼的時候不算
    idle(now, seen, busy, count) {
        if (this.finished || this.waiting) return null;
        if (this.refused >= REFUSED) return { next: true };
        const s = this.still, hold = this.step.workout === 'plank';
        // 中間斷了一段（切到別的 App、螢幕關掉）也重新算：回來的第一格不能說他停了很久
        if (!s || !seen || !this.introduced || count !== s.count || (hold && busy) || now - s.last > IDLE.gap) {
            this.still = { since: now, last: now, count, said: s && count === s.count ? s.said : 0 };
            return null;
        }
        s.last = now;
        const wait = now - s.since, enough = count >= (hold ? 1 : this.step.id === 'sides' ? this.step.goal : NEED);
        if (busy && wait < IDLE.skip) return null;      // 做到一半不打斷；膝蓋一直微彎的人也不會等到永遠
        if (wait >= (enough ? IDLE.next : IDLE.skip)) return { next: true };
        if (enough || wait < IDLE.again * (s.said + 1)) return null;
        s.said++;
        return { say: count ? '再 ' + (this.step.goal - count) + ' 下' : this.step.short };
    }

    advance(now) {
        this.low = [];
        this.refused = 0;
        this.still = null;
        return super.advance(now);
    }

    // 棒式撐到一半下來了：這一項就結束，不用撐滿
    stopped(hold) {
        return !!this.step && this.step.id === 'core' && !!hold && hold.seconds >= HOLD_MIN;
    }

    // 方向不對的那一下不算：回傳要講的，對的是 ''
    wrongView(rep) {
        const view = this.step && this.step.view;
        if (view === 'side' && rep.front) return WRONG_VIEW.side;
        return view === 'front' && askew(rep) ? WRONG_VIEW.front : '';
    }

    counts(rep) {
        return super.counts(rep) && !this.wrongView(rep);
    }

    // 換動作時：把這一項量到的記下來
    record(items) {
        const row = this.step && this.index !== this.dropped && measure(this.step.id, items, this.low, this.refused);
        if (row) this.rows[this.step.id] = row;
    }

    speech(step, first) {
        return (first ? '動作體檢，一共 ' + this.steps.length + ' 項。' : '') + step.say;
    }

    doneSpeech() {
        return '體檢做完了';
    }

    // 哪裡會痛、這一項不想做：每一項都可以跳過，那一項寫「這次沒做」
    skipText() {
        return this.finished ? '' : '跳過這一項';
    }
    drop() {
        this.dropped = this.index;
    }

    cardText() {
        if (this.finished) return '做完了，馬上看結果';
        return '第 ' + (this.index + 1) + '／' + this.steps.length + ' 項：' + this.step.short;
    }

    // { date, rows }；一項都沒量到是 null
    result(date) {
        return Object.keys(this.rows).length ? { date, rows: this.rows } : null;
    }
}

// ---------- 好不好 ----------
export const LEVELS = { good: '做得好', watch: '差一點', work: '先練這個', none: '沒看到' };
const LEFT_RIGHT = { LEFT: '左腳', RIGHT: '右腳' };
// 差 5° 以內都算平行（squat.js 的 PARALLEL），不要一邊說到位、一邊說差 1°
const thighText = level => (Math.abs(level) <= SQUAT.PARALLEL ? '大腿平均和地面平行' : level > 0 ? '大腿平均差 ' + level + '° 才和地面平行' : '大腿平均比平行低 ' + -level + '°');
const none = (value, note = '') => ({ level: 'none', value, note, fix: null });

// 一項的結果：{ level, value（大字）, note（小字）, fix（{ workout, id }：要練哪一件事，和 drills.js 同一套代號；沒有是 null） }
export function verdict(id, row) {
    if (!row) return none('這次沒做');
    const bad = worst(row.errors), wrong = (workout, note = '') => ({ level: 'work', value: errorShort(bad.id) + ' ' + bad.n + ' 下', note, fix: { workout, id: bad.id } });
    if (id === 'depth') {
        if (row.n < NEED) return none('看不清楚', '側身、全身都拍到再做一次');
        const value = row.n + ' 下裡 ' + row.good + ' 下到位', note = thighText(row.level);
        if (bad) return wrong('squat', value + '，' + note);
        if (row.good >= row.n * 0.8) return { level: 'good', value, note, fix: null };
        return { level: row.level <= 15 ? 'watch' : 'work', value, note, fix: { workout: 'squat', id: 'depth' } };
    }
    if (id === 'knees') {
        if (row.n < NEED) return row.shy ? none('蹲得太淺，看不出來', '再低一點，才看得到膝蓋有沒有往內夾') : none('看不清楚', '要正對手機，兩隻腳都拍到');
        if (!row.cave) return { level: 'good', value: row.n + ' 下都沒有往內夾', note: '', fix: null };
        return { level: row.cave > 1 ? 'work' : 'watch', value: row.n + ' 下裡 ' + row.cave + ' 下往內夾', note: '膝蓋要對著腳尖的方向', fix: { workout: 'squat', id: 'cave' } };
    }
    if (id === 'sides') {
        if (!row.left || !row.right) return row.shy ? none('蹲得太淺，看不出來', '再低一點，才比得出左右') : none('看不出來', '左右腳各要做 3 下');
        const { ratio, shallow } = compareSides(row);
        if (shallow) return { level: 'work', value: LEFT_RIGHT[shallow] + '在前比較淺', note: '只有另一邊的 ' + ratio + '%', fix: { workout: 'lunge', id: 'side' } };
        const note = '比較淺的一邊是另一邊的 ' + ratio + '%';
        return bad ? { ...wrong('lunge', '左右差不多，' + note), level: 'watch' } : { level: 'good', value: '左右差不多', note, fix: null };
    }
    // 棒式只有一次，錯一次就是整次都有
    const sag = worst(row.errors, 1), blind = row.front ? '面對手機，看不到腰有沒有塌' : '';
    if (!row.sec && !sag) return none('沒有撐起來');
    const value = row.sec >= 30 ? '撐滿 30 秒' : '撐了 ' + row.sec + ' 秒';
    if (sag) return { level: 'work', value: errorShort(sag.id), note: value, fix: { workout: 'plank', id: sag.id } };
    if (row.sec >= 30) return { level: 'good', value, note: blind, fix: null };
    return { level: row.sec >= 20 ? 'watch' : 'work', value, note: blind, fix: { workout: 'plank', id: 'short' } };
}

// 先練哪一個：最要緊的一個就好。先看會讓姿勢跑掉的（膝蓋內夾、上身、腳跟），再看深度、左右、力氣；回傳 { id, name, ...verdict, drill }，都好是 null
const ORDER = ['knees', 'depth', 'sides', 'core'];
export function firstFix(rows) {
    const list = ORDER.map(id => ({ id, name: CHECK.find(c => c.id === id).name, ...verdict(id, rows[id]) }));
    const top = list.find(v => v.level === 'work') || list.find(v => v.level === 'watch');
    return top ? { ...top, drill: drillFor(top.fix.workout, top.fix.id) } : null;
}

// 還有幾項沒量到（沒做、看不清楚）；0 才能說「四項都做得好」
const unseen = rows => CHECK.filter(c => verdict(c.id, rows[c.id]).level === 'none');
export const missing = rows => unseen(rows).length;
// 接著開始課表，還是再測一次：四項都量到了；或沒量到的都是因為蹲得太淺，馬上再測還是一樣，先去練
export const canPlan = rows => unseen(rows).every(c => rows[c.id] && rows[c.id].shy) && (!missing(rows) || !!firstFix(rows));

// ---------- 和上次比 ----------
// 同一個人馬上再量一次，本來就會差這麼多，比這個大才說變了（12/24 量的）：
//   大腿 10°：Mendeley 25 人側面的深蹲，單數下和雙數下的平均差 8°（95% 的範圍）；手機高度、方向不一樣再差 5°
//   左右 10%：MM-Fit 同一個人連續兩組弓箭步差 7%
//   膝蓋內夾看幾下：上次 5 下裡 2 下以上、這次一下都沒有才說（和 follow-up.js 一樣）。棒式多撐幾秒就是幾秒
export const CHANGE = { level: 10, ratio: 10 };
export function rowNews(id, now, then) {
    if (!now || !then || verdict(id, now).level === 'none' || verdict(id, then).level === 'none') return null;
    const same = { trend: 'same', text: '和上次差不多' }, say = (d, up, down) => ({ trend: d > 0 ? 'up' : 'down', text: d > 0 ? up : down });
    if (id === 'depth') {
        const d = then.level - now.level;
        return Math.abs(d) < CHANGE.level ? same : say(d, '比上次低 ' + d + '°', '比上次高 ' + -d + '°');
    }
    if (id === 'knees') {
        if (then.cave > 1 && !now.cave) return { trend: 'up', text: '上次 ' + then.cave + ' 下內夾，這次沒有了' };
        return !then.cave && now.cave > 1 ? { trend: 'down', text: '上次沒有往內夾' } : same;
    }
    if (id === 'sides') {
        const d = compareSides(now).ratio - compareSides(then).ratio;
        return Math.abs(d) < CHANGE.ratio ? same : say(d, '左右比上次接近', '左右差得比上次多');
    }
    const d = now.sec - then.sec;
    return d ? say(d, '比上次多 ' + d + ' 秒', '比上次少 ' + -d + ' 秒') : { trend: 'same', text: '和上次一樣久' };
}

// ---------- 存在這台裝置上（只有數字，不上傳） ----------
const KEY = 'checkups', MAX = 30;
const cleanErrors = (workoutId, e) => Object.fromEntries(Object.entries(e && typeof e === 'object' && !Array.isArray(e) ? e : {}).filter(([id, n]) => errorRule(workoutId, id) && isCount(n) && n));
const side = p => !!p && typeof p === 'object' && isCount(p.n) && p.n > 0 && isCount(p.drop, 200) && p.drop > 0;
const shyOf = r => (isCount(r.shy) && r.shy ? { shy: r.shy } : {});
// 紀錄可能被改過：一項一項檢查，不對的那一項不用
const CLEAN = {
    depth: r => (isCount(r.n) && isCount(r.good) && r.good <= r.n && Number.isInteger(r.level) && Math.abs(r.level) <= 90 ? { n: r.n, good: r.good, level: r.level, errors: cleanErrors('squat', r.errors) } : null),
    knees: r => (isCount(r.n) && isCount(r.cave) && r.cave <= r.n ? { n: r.n, cave: r.cave, ...shyOf(r) } : null),
    sides: r => (isCount(r.n) ? { n: r.n, ...(side(r.left) && side(r.right) ? { left: { n: r.left.n, drop: r.left.drop }, right: { n: r.right.n, drop: r.right.drop } } : {}), errors: cleanErrors('lunge', r.errors), ...shyOf(r) } : null),
    core: r => (isCount(r.sec, 3600) ? { sec: r.sec, ...(r.front === true ? { front: true } : {}), errors: cleanErrors('plank', r.errors) } : null)
};
export function cleanCheck(c) {
    if (!c || typeof c !== 'object' || !Number.isFinite(c.date) || !c.rows || typeof c.rows !== 'object') return null;
    const rows = {};
    for (const { id } of CHECK) {
        const row = Object.prototype.hasOwnProperty.call(c.rows, id) && c.rows[id] && typeof c.rows[id] === 'object' ? CLEAN[id](c.rows[id]) : null;
        if (row) rows[id] = row;
    }
    return Object.keys(rows).length ? { date: c.date, rows } : null;
}
export function loadChecks() {
    try {
        const list = JSON.parse(localStorage.getItem(KEY) || '[]');
        return Array.isArray(list) ? list.map(cleanCheck).filter(Boolean).slice(-MAX) : [];
    } catch (err) {
        return [];      // 壞掉、不能讀就當沒量過
    }
}
export function saveCheck(check) {
    const list = [...loadChecks(), check].slice(-MAX);
    try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (err) { /* 不能存（無痕模式）就這次看得到 */ }
    return list;
}
export function clearChecks() {
    try { localStorage.removeItem(KEY); } catch (err) { /* 沒關係 */ }
}

// ---------- 首頁那一列 ----------
// 兩週後再測：練習要一段時間才看得出來（Amazon Halo 叫人練 2～4 週再測，docs/benchmark.md）
export const RETEST_DAYS = 14;
const DAY = 86400000, dayText = ms => { const d = new Date(ms); return d.getMonth() + 1 + '/' + d.getDate(); };
export function homeLine(list, now = Date.now()) {
    const last = list[list.length - 1];
    if (!last) return { title: '先做 2 分鐘動作體檢', text: '看蹲多低、膝蓋、左右、核心，找出先練哪一個', button: '開始體檢', see: false };
    const fix = firstFix(last.rows), left = missing(last.rows), due = last.date + RETEST_DAYS * DAY;
    return { title: '體檢 ' + dayText(last.date) + (fix ? '：先練' + fix.name : left ? '：還有 ' + left + ' 項沒量到' : '：四項都做得好'), text: now >= due ? '過兩週了，再測一次看有沒有進步' : dayText(due) + ' 以後再測一次，看有沒有進步', button: '再測一次', see: true };
}

// 智慧課表的弱點提醒（plan.js 的 focus）：運動紀錄裡看不出弱點時，用一個月內的體檢；沒有是 null
export function checkFocus(list, workoutId, now = Date.now()) {
    const last = list[list.length - 1];
    if (!last || now - last.date > 30 * DAY) return null;
    const errors = CHECK.filter(c => c.workout === workoutId && last.rows[c.id]).map(c => (c.id === 'knees' ? { cave: last.rows.knees.cave } : last.rows[c.id].errors || {}));
    const top = worst(Object.assign({}, ...errors), WORKOUTS[workoutId].kind === 'hold' ? 1 : 2);
    return top ? { id: top.id, count: top.n, sessions: 1, check: true } : null;
}
