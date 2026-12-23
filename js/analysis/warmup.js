// 課表先暖身 2 分鐘（12/24，docs/benchmark.md 第 7 項）：五個站在原地就能做的動作，時間到自動換下一個，用講的帶
//   為什麼暖身：32 個研究裡，暖過身的有 79% 的項目表現比較好（Fradkin 等人，2010）
//   為什麼是動一動、不是拉筋：做之前先動一動，表現好一點（平均 +1.3%）；拉住不動反而差一點（−3.7%）（Behm 等人，2016；docs/standards.md「暖身和收操」）
//   為什麼不做收操：研究說收操不會比較不痠，也不太會恢復得比較快（Van Hooren、Peake，2018），所以不排進課表，不浪費你的時間
// 捷徑：做哪五個、各做幾秒是我們自己排的（心跳、肩膀、腳踝、髖、膝蓋各動一動），沒有研究直接試過這一套；
//   只計時，不看你有沒有跟著做（AI 認得的是深蹲那四個動作）
import { setNumber } from './set-number.js';
import { restText } from './sets.js';

// id：會動的圖（js/ui/figures.js）；sec：做幾秒；how：畫面上寫的做法；say：換到這一個時講的；half：做到一半講的（換腳、反過來）
export const WARMUP = [
    { id: 'march', name: '原地踏步', sec: 30, how: '膝蓋抬高，手跟著擺', say: '原地踏步，膝蓋抬高' },
    { id: 'circles', name: '手繞大圈', sec: 20, how: '兩手伸直往前繞，一半的時候反過來', say: '手繞大圈，往前繞', half: '反過來，往後繞' },
    { id: 'heels', name: '踮腳尖', sec: 20, how: '腳跟抬高再放下；站不穩就扶牆', say: '踮腳尖，腳跟抬高再放下' },
    { id: 'swings', name: '前後擺腿', sec: 20, how: '一腳站穩，另一腳前後擺；站不穩就扶牆', say: '前後擺腿，站不穩就扶牆', half: '換腳' },
    { id: 'half', name: '慢慢半蹲', sec: 30, how: '蹲一半就起來，不用蹲到底', say: '最後，慢慢半蹲' }
];
export const WARM_SECONDS = WARMUP.reduce((sum, m) => sum + m.sec, 0);
export const WARM_TEXT = '暖身 ' + restText(WARM_SECONDS);      // 「暖身 2 分鐘」

export class WarmUp {
    constructor(moves = WARMUP) {
        this.moves = moves;
        this.index = 0;
        this.end = 0;          // 這一個做到什麼時候（毫秒）；0 是還沒開始
        this.turned = false;   // 「換腳」講過了沒
        this.done = !moves.length;
    }

    // 現在這一個；做完了是 null
    get move() {
        return this.done ? null : this.moves[this.index];
    }

    // 每一格問一次，回傳這一格要講的：換到下一個（第一個也是）、做到一半（換腳）、全部做完；沒有是 null
    //   切到別的 App 再回來：時間到了就換下一個，不會一次跳過好幾個
    tick(now) {
        if (this.done) return null;
        const start = say => {
            this.end = now + this.move.sec * 1000;
            this.turned = false;
            return { kind: 'move', say };
        };
        if (!this.end) return start(WARM_TEXT + '，先' + this.move.say);
        if (now >= this.end) {
            this.index++;
            if (this.index < this.moves.length) return start(this.move.say);
            this.done = true;
            return { kind: 'done', say: '暖身完成' };
        }
        if (this.move.half && !this.turned && now >= this.end - this.move.sec * 500) {
            this.turned = true;
            return { kind: 'half', say: this.move.half };
        }
        return null;
    }

    // 這一個還剩幾秒（無條件進位，和休息倒數一樣）
    left(now) {
        return this.done ? 0 : this.end ? Math.max(0, Math.ceil((this.end - now) / 1000)) : this.move.sec;
    }

    skip() {
        const was = !this.done;
        this.done = true;
        return was;
    }
}

// 要不要先暖身（存在這台裝置上；預設要）。15 分鐘內才剛運動完，身體還是熱的，不用再暖（set-number.js 的同一個時間）
const KEY = 'planWarm';
export function loadWarm() {
    try { return localStorage.getItem(KEY) !== '0'; } catch (err) { return true; }
}
export function saveWarm(on) {
    try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (err) { /* 不能存就這次有效 */ }
}
export function stillWarm(history, now = Date.now()) {
    const last = Array.isArray(history) && history.length ? history[history.length - 1] : null;
    return !!last && setNumber({ workout: last.workout, date: now }, [last]) > 1;
}
