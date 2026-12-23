// 雙人對戰開賽前（12/23）：兩位都站好才倒數 3、2、1；還沒站好的說他差哪一步
// 為什麼：以前只看「畫面裡有沒有兩個人」。照真的用法（在手機旁邊按開始、走到 3 公尺外）用模擬的兩個人走一遍，
//   144 種擺法有 39 種還在走就開始比了；手機放桌上、站 2.5 公尺時腳在畫面外，兩個人都做完 5 下弓箭步，網站一下都沒數
// 一位算站好（三項都要）：
//   1. 拍得到：入鏡提示和首頁同一套（framing.js）；「站到畫面中間」不看，兩個人本來就站在兩邊
//   2. 姿勢對：深蹲、弓箭步站直；伏地挺身趴下、手撐好（和首頁一樣看 counter.posed、position）
//   3. 停下來了：最近 0.8 秒屁股移動、上身長短的變化都很小。朝著手機走的時候位置幾乎不動，但是人會變大變小，所以兩樣都看
//    腳踝要在畫面裡、離下緣一點點：剛好在邊上時，每秒 6 格的慢手機 5 下只數到 1～4 下，比賽不公平
// 不勉強（和首頁的站位引導一樣）：次數數得到、只差站得有點遠或腳被東西擋住，等 6 秒就照他們的意思開始
import { framingAdvice, readyHint, LEGS_BLOCKED } from './framing.js';
import { P, isVisible } from '../skeleton/landmarks.js';

const SIDES = ['left', 'right'];
export const LINEUP = {
    readyMs: 1500,     // 兩位都站好這麼久才倒數（還在調位置時不會一直開始倒數）
    countMs: 3000,     // 3、2、1
    awayMs: 500,       // 倒數中看不到其中一位超過這麼久：重新等（AI 漏掉一兩格不算）
    earlyMs: 300,      // 倒數中已經蹲下去這麼久：偷跑，重新倒數
    giveUpMs: 6000,
    sayMs: 400,        // 畫面上的字：新的狀態持續這麼久才換（點跳一下不要跟著閃）
    stillMs: 800, moved: 0.12, grown: 0.1    // 停下來：屁股移動不到上身長的 12%、上身長的變化不到 10%（走路 0.8 秒會差 30% 以上）
};
const FOOT_LINE = 0.97;  // 腳踝在畫面上的位置（上緣 0、下緣 1）超過這裡就是快出畫面了
const STRAIGHT = 150;   // 膝蓋幾度以上算站直（和深蹲「站起來」的門檻一樣）
export const SAY = {
    ok: '站好了', away: '站進畫面', wait: '偵測中', back: '往後退', feet: '往後退，拍到腳', blocked: '看不到腳', shoulder: '看不到肩膀',
    near: '往前一點', stand: '站直', lie: '趴下，手撐好', still: '站好不動', hold: '撐好不動'
};

const mid = (lm, ids) => {
    const pts = ids.map(i => lm[i]).filter(q => q && isVisible(q));
    return pts.length ? { x: pts.reduce((s, q) => s + q.x, 0) / pts.length, y: pts.reduce((s, q) => s + q.y, 0) / pts.length } : null;
};
const degrees = v => typeof v === 'number' && Number.isFinite(v);

// 一位的狀態 → { ok, say, enough（次數數得到，只差拍得更好）, bent（已經蹲下去） }
//   pose：骨架處理的結果（js/skeleton/pipeline.js）；trail：最近的屁股位置和上身長
export function standing(workoutId, pose, counter, trail, now) {
    if (!pose) return { ok: false, enough: false, bent: false, say: SAY.wait };
    const lm = pose.landmarks, w = pose.width, h = pose.height, lying = workoutId === 'pushup';
    const posed = lying && !!counter && (counter.posed === true || (!!counter.config && typeof counter.config.position === 'function' && counter.config.position(pose) === null));
    const hint = readyHint(framingAdvice(lm, w / h), posed).text;
    const hips = mid(lm, [P.LEFT_HIP, P.RIGHT_HIP]), chest = mid(lm, [P.LEFT_SHOULDER, P.RIGHT_SHOULDER]);
    // 膝蓋：兩腳裡比較直的那一隻（弓箭步站好時兩腳都直）；正面量不準是 null，當作站直
    const knees = [pose.angles.LEFT_KNEE, pose.angles.RIGHT_KNEE].filter(degrees), bent = !lying && knees.length > 0 && Math.max(...knees) < STRAIGHT;
    const low = !lying && [P.LEFT_ANKLE, P.RIGHT_ANKLE].some(i => lm[i] && lm[i].y > FOOT_LINE);
    let say = '', enough = true;
    if (!hips || hint.startsWith('太近')) [say, enough] = [SAY.back, false];
    else if (!chest) [say, enough] = [SAY.shoulder, false];
    else if (lying && !posed) [say, enough] = [SAY.lie, false];
    else if (low || hint.startsWith('看不到腳，請')) [say, enough] = [SAY.feet, false];
    else if (hint === LEGS_BLOCKED.text) [say, enough] = [SAY.blocked, workoutId !== 'lunge'];
    else if (hint.startsWith('偵測中')) [say, enough] = [SAY.wait, false];
    else if (bent) [say, enough] = [SAY.stand, false];
    else if (hint.startsWith('離太遠')) say = SAY.near;
    // 停下來了嗎（拍得到才量得準）
    let still = false;
    if (hips && chest) {
        const at = { t: now, x: hips.x * w, y: hips.y * h, len: Math.hypot((chest.x - hips.x) * w, (chest.y - hips.y) * h) };
        while (trail.length && now - trail[0].t > LINEUP.stillMs + 400) trail.shift();
        trail.push(at);
        const old = trail.filter(q => now - q.t <= LINEUP.stillMs), long = Math.max(1, at.len);
        still = now - trail[0].t >= LINEUP.stillMs
            && old.every(q => Math.hypot(q.x - at.x, q.y - at.y) <= LINEUP.moved * long && Math.abs(q.len - at.len) <= LINEUP.grown * long);
    } else trail.length = 0;
    if (!still) return { ok: false, enough: false, bent, say: say || (lying ? SAY.hold : SAY.still) };
    return { ok: !say, enough: enough && !bent, bent, say: say || SAY.ok };
}

// 語音那一句：兩位差一樣的說「兩位」，不一樣的各說各的；都站好了是空字串
export function needWords(sides) {
    const need = SIDES.filter(s => !sides[s].ok && sides[s].say !== SAY.wait);
    if (!need.length) return '';
    if (need.length === 2 && sides.left.say === sides.right.say) return '兩位，' + sides.left.say;
    return need.map(s => (s === 'left' ? '左邊，' : '右邊，') + sides[s].say).join('。');
}

// 開賽前的流程：等兩位站好 → 倒數 → 開始
//   update 每一格叫一次（battle.update 之後）→ { state: 'waiting' | 'countdown' | 'go', count（倒數到幾，只有倒數中）,
//     sides: { left, right }（standing 的結果）, shown: 同左，給畫面和語音用的（穩一點，不會閃）,
//     event: ''、'count'（換一個數字）、'cancel'（重新等，why 說原因）、'go'（開始） }
export class Lineup {
    constructor(battle) {
        this.battle = battle;
        this.trails = { left: [], right: [] };
        const away = () => ({ ok: false, enough: false, bent: false, say: SAY.away });
        this.last = { left: away(), right: away() };
        this.shown = { left: away(), right: away() };
        this.next = { left: null, right: null };
        this.state = 'waiting';
        this.restart();
    }
    restart() {
        this.state = 'waiting';
        this.readySince = this.enoughSince = this.countAt = this.tick = null;
        this.away = { left: null, right: null };
        this.early = { left: null, right: null };
    }
    show(side, got, now) {
        const next = this.next[side];
        if (got.say === this.shown[side].say) this.next[side] = null;
        else if (!next || next.say !== got.say) this.next[side] = { say: got.say, since: now };
        else if (now - next.since >= LINEUP.sayMs) {
            this.shown[side] = got;
            this.next[side] = null;
        }
    }
    update(now) {
        const sides = {};
        for (const side of SIDES) {
            const p = this.battle.players[side];
            if (!this.battle.present(side, now)) {
                this.trails[side].length = 0;
                sides[side] = { ok: false, enough: false, bent: false, say: SAY.away };
            } else sides[side] = p.processed ? standing(this.battle.workoutId, p.processed, p.tracker.counter, this.trails[side], now) : this.last[side];   // AI 漏掉一格：照上一格的
            this.last[side] = sides[side];
            this.show(side, sides[side], now);
        }
        const out = (event, more = {}) => ({ state: this.state, count: this.state === 'countdown' ? this.tick : null, sides, shown: { ...this.shown }, event, ...more });
        if (this.state === 'waiting') {
            const all = key => SIDES.every(s => sides[s][key]);
            this.readySince = all('ok') ? this.readySince ?? now : null;
            this.enoughSince = SIDES.every(s => sides[s].ok || sides[s].enough) ? this.enoughSince ?? now : null;
            const ready = (this.readySince !== null && now - this.readySince >= LINEUP.readyMs) || (this.enoughSince !== null && now - this.enoughSince >= LINEUP.giveUpMs);
            if (!ready) return out('');
            this.state = 'countdown';
            this.countAt = now;
            this.tick = null;
        }
        if (this.state !== 'countdown') return out('');
        for (const side of SIDES) {
            this.away[side] = sides[side].say === SAY.away ? this.away[side] ?? now : null;
            this.early[side] = sides[side].bent ? this.early[side] ?? now : null;
            const why = this.away[side] !== null && now - this.away[side] > LINEUP.awayMs ? 'away' : this.early[side] !== null && now - this.early[side] > LINEUP.earlyMs ? 'early' : '';
            if (why) {
                this.restart();
                return out('cancel', { why, side });
            }
        }
        const left = LINEUP.countMs - (now - this.countAt);
        if (left <= 0) {
            this.state = 'go';
            return out('go');
        }
        const n = Math.ceil(left / 1000);
        if (n === this.tick) return out('');
        this.tick = n;
        return out('count');
    }
}
