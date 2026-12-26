// 伏地挺身的計次（12/22）：手肘的角度＋肩膀離手的高度（press-count.js），同一下只算一次
//   側面、斜側面、趴著：照手肘的角度，深度、錯誤、AI 判斷都照舊
//     真人連續做常常手肘還沒伸到 140° 就往下了，以前那一下不算、還和下一下黏在一起；
//     現在肩膀回到上面就算撐起來了：等 WAIT_MS 看手肘會不會自己伸直，沒有就在手肘最直的那一格結束，下一下從那一格開始
//   正面、斜前面，或手肘量不到：看肩膀數，只數次數（rep.front，和深蹲、弓箭步的正面也數一樣）

import { RepCounter, WAIT_MS } from './reps.js';
import { PressCounter, PRESS } from './press-count.js';

// 手撐好了、可是手肘這麼久都量不到：說明只數次數、怎麼拍才看得到（畫面上的說明，不是警告）
const BLIND_MS = 1500;
// 說明出現之後至少留這麼久：斜前面拍時，每做一下原因就消失又出現，字會一直閃
const INFO_MS = 3000;
export const NO_ELBOW = '看不清楚手肘，只數次數；手機放遠一點，整隻手臂都要拍到';

export class PushupCounter extends RepCounter {
    createFront() {
        return new PressCounter();
    }

    reset() {
        super.reset();
        this.forget();
    }

    // 鏡頭中斷：進行中的這一下作廢（已經做完的保留）
    interrupt() {
        super.interrupt();
        this.forget();
    }

    forget() {
        this.soft = false;    // 現在的「撐直」是看肩膀判斷的（手肘沒有到伸直的門檻）
        this.posed = false;   // 這一格手撐在地上（main.js 的站位引導也用這個：斜前面拍時身體看起來不是躺平的）
        this.elbowAt = null;  // 最近一次量得到手肘（側面、斜側面、趴著）的時間
        this.posedAt = null;  // 從什麼時候開始手撐在地上
        this.info = null;     // 只數次數的說明 { text, until }
    }

    // 手撐著、肩膀還很低的時候手肘不可能是直的：斜前面拍時手肘的角度會亂跳（YOLO 在最低點跳到 140° 以上，一下算成兩下）
    straight(value) {
        return super.straight(value) && !(this.current && (this.front.stillLow(this.current.start) || this.front.leaningLow()));
    }

    update(pose, timeMs) {
        const press = this.front.update(pose ? pose.landmarks : null, timeMs, pose ? pose.width / pose.height : 1);
        if (press.posed && !this.front.low && press.ratio >= 1 - PRESS.TOP) this.shouldersUp();
        const out = this.angleUpdate(pose, timeMs);
        if (out.value !== null && this.straight(out.value)) this.soft = false;
        const down = !!this.current && this.current.reachedDown;
        if (out.rep) this.due = null;
        else if (press.rep) this.due = { rep: press.rep, until: down ? timeMs + WAIT_MS : timeMs };
        if (this.due && (timeMs >= this.due.until || this.front.low || !down)) {
            out.rep = down ? this.split(this.due.rep) : this.finishFront(this.due.rep);
            this.due = null;
            out.reps = this.reps.length;
            out.state = this.state;
        }
        this.explain(out, press, pose, timeMs);
        out.low = this.lowest();
        return out;
    }

    // 畫面上的說明、深度計：手撐在地上就是擺好了，看不到手肘時深度計改跟著肩膀的高度（out.hip，和深蹲正面拍一樣）
    explain(out, press, pose, timeMs) {
        const c = this.config, front = this.frontSince !== null && timeMs - this.frontSince >= c.frontMs;
        this.posed = press.posed || !!this.front.low;
        if (!this.posed) this.posedAt = null;
        else if (this.posedAt === null) this.posedAt = timeMs;
        if (out.value !== null && !front && !out.off) this.elbowAt = timeMs;
        const blind = this.elbowAt === null || timeMs - this.elbowAt >= c.frontMs;
        // 只數次數的原因：面對鏡頭；或斜前面拍（身體和地面的夾角看起來很大，手肘那邊以為還沒趴下，不要再叫他趴下）；或手肘沒拍清楚
        if (this.posed && (front || out.off)) this.info = { text: c.frontInfo, until: timeMs + INFO_MS };
        else if (this.posed && blind && timeMs - Math.max(this.posedAt, this.elbowAt ?? 0) >= BLIND_MS) this.info = { text: NO_ELBOW, until: timeMs + INFO_MS };
        else if (out.rep && !out.rep.front) this.info = null;
        if (this.posed && this.info && timeMs < this.info.until) {
            out.off = false;
            out.prompt = this.info.text;
            out.promptKind = '';
        } else if (front && out.prompt) {
            // 面對鏡頭、還沒趴下（手沒有撐在地上）：先說怎麼開始
            out.off = true;
            out.prompt = c.position(pose) ?? c.frontPrompt;
        }
        out.hip = this.posed && blind && press.ratio !== null ? { ratio: press.ratio, low: !!this.front.low } : null;
    }

    // 手腕動得比肩膀多：手在動，不是伏地挺身（休息、起身時手肘也會一彎一直）
    // 上一下已經照肩膀算完、手肘這時候才伸直（after，見 split）：肩膀沒有再往下就是同一下，不要再算（12/23，MM-Fit w00 最後一下）
    counts(cur, timeMs) {
        return super.counts(cur, timeMs) && this.front.handsStill(cur.start, timeMs) && (cur.after === undefined || this.front.dropped(cur.after));
    }

    // 肩膀在最高點：手肘差一點沒到伸直的門檻也當作撐直了；停在上面休息的時間不算進下一下
    shouldersUp() {
        if (this.state === 'wait') {
            this.state = 'stand';
            this.soft = true;
        } else if (this.soft && this.current && !this.current.reachedDown) {
            this.current = null;
            this.state = 'stand';
        }
    }

    // 肩膀回到上面、手肘沒有伸到門檻（reps.js 的 split）
    split(press) {
        const rep = super.split(press);
        this.soft = true;
        return rep;
    }

    finishFront(rep) {
        const done = super.finishFront(rep);
        this.soft = true;
        return done;
    }
}
