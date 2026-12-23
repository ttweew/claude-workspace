// 教人擺手機、站好（第二輪打磨 4，12/22）：開鏡頭後還沒站好時，畫面上出現人形框和幾步檢查，站好就變綠、收起來
//   照使用者做的順序：手機立直（platform/tilt.js，有感測器才有這一步）→ 全身入鏡（framing.js）→ 側身（view.js）
//     手機排第一：剛按「開始」時人還在手機旁邊，走遠了才說手機斜了，要再走回來一趟
//   一次只說一件事，而且和語音講的同一句（main.js 把這一句也交給上方的大字和語音）
//   不擋計次、不用倒數：本來就站好的人（第二組）完全看不到；已經開始做了也馬上收起來
//   不勉強：全身入鏡後過了 giveUpMs，手機還是斜的、還是面對手機（正面也數次數的動作），就當作他想這樣做
//     四個動作都可以（伏地挺身 12/22、棒式 12/23 起正面也數）；不數的動作這一項不能略過
//   影子跟練（12/23）：要看著螢幕跟，沒有「側身」這一步（anyView）
// 每次開鏡頭只教一次：站好過之後，走出畫面、太近照舊只有上方的大字提示
import { upright } from '../platform/tilt.js';
import { LIE_DOWN } from './framing.js';

export const PLACING = {
    waitMs: 800,     // 不到這麼久就站好的不出現（剛開鏡頭那一下、偵測跳一下）
    okMs: 500,       // 每一步都好持續這麼久才算站好
    cheerMs: 900,    // 變綠之後多久收起來
    giveUpMs: 6000   // 全身入鏡之後，另外兩步最多等這麼久
};

const SAY = {
    down: '手機往下斜了，立直一點',
    up: '手機往上仰太多，立直一點',
    body: '站進框裡',
    lie: LIE_DOWN,
    side: '側身站，才看得出蹲多深',
    sideLying: '轉成側面，才看得到姿勢',
    sideMust: '轉成側面，才數得到',
    ready: '站好了，開始吧',
    readyLying: '趴好了，開始吧'
};

export class Placing {
    constructor() {
        this.stop();
    }
    // frontCounts：正面也數次數（計時）的動作；lying：趴著做的動作（伏地挺身、棒式）
    // changed：開著鏡頭換動作（12/23）。站著換成趴著的，一定還沒趴好，人形框馬上出現；
    //   等 waitMs 的話，上方的狀態列會先閃一下長長的說明又收起來
    start({ frontCounts = false, lying = false, changed = false } = {}) {
        this.frontCounts = frontCounts;
        this.lying = lying;
        this.changed = changed;
        this.state = 'wait';     // wait：還沒出現；show：出現中；cheer：站好了、綠色；done：收起來（這次開鏡頭不再出現）
        this.since = null;
        this.okSince = null;
        this.bodySince = null;
    }
    stop() {
        this.state = 'done';
    }
    // advice：入鏡提示（framing.js；沒有人是 NO_PERSON）；tell：入鏡提示的短句（「太近了，請往後退」，和語音唸的一樣）
    // view：'side'、'oblique'、'front'、null；posed：趴著做的動作趴好了沒；pitch：鏡頭往上拍幾度（沒有感測器是 null）；started：已經開始做了；anyView：面對手機也可以
    // 回傳 { state, checks: [{ id, state: 'done' | 'now' | 'next' }], say, tilted }；tilted：現在說的是手機斜了（這一句入鏡提示不知道，語音要另外講）
    update({ advice, tell = '', view, posed = true, pitch = null, started = false, anyView = false }, now) {
        if (started && this.state !== 'cheer') this.stop();
        if (this.state === 'done') return { state: 'done', checks: [], say: '', tilted: false };
        const seen = advice.kind === 'ok', body = seen && posed, side = body && (anyView || (view !== 'front' && view !== null)), straight = upright(pitch);
        this.bodySince = body ? this.bodySince ?? now : null;
        const waited = body && now - this.bodySince >= PLACING.giveUpMs;
        const steps = anyView ? [['body', body]] : [['body', body], ['side', side]];
        if (straight !== null) steps.unshift(['upright', straight]);
        const next = steps.findIndex(([, done]) => !done);
        const checks = steps.map(([id, done], i) => ({ id, state: done ? 'done' : i === next ? 'now' : 'next' }));
        const ok = body && (side || (waited && this.frontCounts)) && (straight !== false || waited);
        this.since = this.since ?? now;
        if (this.state !== 'cheer') {
            this.okSince = ok ? this.okSince ?? now : null;
            if (ok && now - this.okSince >= PLACING.okMs) {
                // 本來就站好的：不出現，直接結束；有出現過的：變綠一下再收
                if (this.state === 'wait') this.stop();
                else {
                    this.state = 'cheer';
                    this.since = now;
                }
            } else if (this.state === 'wait' && !ok && (now - this.since >= PLACING.waitMs || (this.changed && this.lying && !posed))) this.state = 'show';
        } else if (now - this.since >= PLACING.cheerMs) this.stop();
        if (this.state === 'done') return { state: 'done', checks: [], say: '', tilted: false };
        // 照他的（手機還是斜的、還是面對手機）：那一步灰的，不要一邊說「站好了」一邊叫他看那一步
        if (this.state === 'cheer') for (const c of checks) if (c.state === 'now') c.state = 'next';
        if (this.state === 'cheer') return { state: 'cheer', checks, say: this.lying ? SAY.readyLying : SAY.ready, tilted: false };
        const tilted = straight === false && !waited;
        const say = tilted ? (pitch < 0 ? SAY.down : SAY.up)
            : !seen ? tell || SAY.body
            : !posed ? SAY.lie
            : view === 'front' && !anyView && !ok ? (!this.frontCounts ? SAY.sideMust : this.lying ? SAY.sideLying : SAY.side) : '';
        return { state: this.state, checks, say, tilted: tilted && this.state === 'show' };
    }
}
