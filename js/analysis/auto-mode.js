// AI 全自動（11/9）：不用選動作，AI 自動辨識動作（activity.js）認出你在做什麼，就自動換過去開始計次；換動作也跟著換
// 這裡只決定「什麼時候換、換成什麼、從哪一格開始重算」，main.js 照著做（換動作、把最近幾秒的骨架交給新的動作重算）
//
// 什麼時候換：兩種證據一起看，AI 看最近 3 秒像哪一個，計次（tracker.js）照那個動作先試數，真的做了幾下（12/27）
//   AI 有把握（畫面上的動作 ActivityDisplay 穩定一段時間：還沒在數 1.5 秒，已經在數別的動作 3 秒）：真的做完 1 下才換；棒式要真的撐著
//     3 秒是因為真的換動作中間會停一下；棒式起身、趴下去那幾秒常被猜成伏地挺身
//     以前有把握就換：弓箭步拉筋停在下面、坐下再站起來、手撐著桌子休息，都會自己開始數（模擬的人每種 56 種放法，有 34、43、33 種；現在 0）。
//     真人組間休息從還沒開始數放一次，418 段自己開始的 30 → 11 段；真的在做的 382 組（MM-Fit），沒有一組變慢、少數
//   AI 沒把握（不到 6 成），但是照最像的那一個數得到 2 下：也開始數。只在還沒開始數的時候（在數深蹲時，弓箭步的計次也數得到，分不出來）
//     沒看過的人（REHAB24-6）手撐桌子側面 91 → 97／107 下、分腿蹲側面 83 → 85／88 下；MM-Fit 的弓箭步最慢的一組 11.5 → 5.3 秒就開始數
//     有把握的也等 2 下的話，REHAB24-6 斜著拍的深蹲會少 14 下，不用
//   休息、錄製中都不換（錄製檔只記一個動作，換了重播會算錯）
// 為什麼要重算：AI 看最近 3 秒才猜得出來，再等一下確定，認出來時已經做了 1～2 下。
//   所以留最近 8 秒的骨架（在等他真的做完的時候最多 20 秒），換過去時從這個動作大概開始的時候交給新的動作重算，認出來之前做的那幾下也算
//   從哪裡開始：畫面上第一次出現這個動作時，AI 看的是前 3 秒，再加兩次猜的間隔 1 秒
//     （12/23 以前只加 0.5 秒：真人訓練的模型要整整 3 秒都是新的動作才有把握，重算的第一格剛好在第 1 下開始之後，
//      那一下兩邊都算錯：前一個動作多一下、新的動作少一下。真人換動作 126 組試過，加 1 秒差的下數比較少）
//   11/7 試過（合成受測者 K、I、J）：深蹲、伏地挺身、弓箭步從自由模式開始，每一下都數到（和一開始就選對的一樣多）
// 同一下不能兩個動作都算（11/8 保養，dropRecounted）：AI 還沒認出換了動作的那幾秒，原本的動作照樣在數
//   （深蹲、弓箭步都是彎膝蓋：示範動畫弓箭步接深蹲，深蹲的前 2 下也被數成弓箭步），新的動作又重算一次。
//   換過去時，原本的動作拿掉「新的動作重算的第一格之後才開始的」那幾下，留給新的動作算；
//   新的動作重算時一下都沒數到（例如 AI 認錯動作、新的動作還沒開始做）、換成棒式時不拿，原本的動作數到的不會不見
//   （11/8 試過 38 種換法：示範動畫深蹲、弓箭步、伏地挺身兩兩互換，中間停 0～6 秒；合成受測者 K、I、J：沒有一種變差，
//   深蹲、弓箭步互換本來前一個多 2 下，改了都對）。
//   以前（11/9）的做法是重算不早於 AI 最後一次猜成原本那個動作的時候，但首頁沒有照做；同樣 38 種換法試過反而比較常漏掉新動作的第一下，拿掉
import { WINDOW_MS, STEP_MS } from './activity.js';
import { isWorkout } from './workouts.js';
import { WorkoutTracker } from './tracker.js';

export const AUTO_HOLD_MS = 1500;      // 自由模式（還沒在數）：畫面上的動作穩定 1.5 秒就開始數
export const SWITCH_HOLD_MS = 3000;    // 已經在數別的動作：穩定 3 秒才換
export const BACKFILL_MS = 8000;
export const WAIT_MS = 20000;          // 正在等他真的做完：最多留這麼久
export const MAYBE_REPS = 2;           // AI 沒把握時，真的數得到這麼多下才算
export const SHY_REPS = 2;             // 有把握、可是每一下都太淺沒有算（reps.js 的 tried）：蹲了這麼多下也開始數，才會說「太淺，沒有算」
const LEAD_MS = WINDOW_MS + 2 * STEP_MS;

// 可以自動換過去的：會計次、計時的動作（休息、自由模式不算）
const countable = label => typeof label === 'string' && label !== 'stand' && label !== 'free' && isWorkout(label);

export class AutoSwitch {
    constructor() {
        this.reset();
    }

    reset() {
        this.frames = [];       // 最近 8 秒（在等的時候最多 20 秒）的每一格 { processed, now }
        this.forget();
    }

    // 不等了：沒有在做另一個動作
    forget() {
        this.candidate = null;  // 可能是哪一個動作
        this.since = 0;         // 從什麼時候開始像它
        this.sureSince = null;  // 從什麼時候開始有把握（畫面上寫出來了）
        this.trial = null;      // 照這個動作試數
    }

    // 每一格呼叫：processed（pipeline 的結果，沒有人時 null）、now（這一格的時間）、
    //   shown（ActivityDisplay.update 的結果：畫面上的 { label, confidence, like } 或 null）、current（現在的動作）、canSwitch（錄製中 false）
    // 回傳 null（不換），或 { workout（換成哪個）, from（從什麼時候開始重算）, frames（要重算的格子，照時間順序） }
    update(processed, now, shown, current, canSwitch) {
        this.frames.push({ processed, now });
        const keep = this.candidate === null ? BACKFILL_MS : WAIT_MS;
        while (this.frames.length && now - this.frames[0].now > keep) this.frames.shift();
        // 有把握的動作；還沒開始數的時候，沒把握就先拿最像的那一個試數
        const free = !countable(current), sure = shown ? shown.label : null, label = sure ?? (free && shown ? shown.like : null);
        if (!countable(label) || label === current) {
            this.forget();
            return null;
        }
        if (this.candidate !== label) {
            this.forget();
            this.candidate = label;
            this.since = now;
        }
        if (sure === null) this.sureSince = null;
        else this.sureSince ??= now;
        const steady = this.sureSince !== null && now - this.sureSince >= (free ? AUTO_HOLD_MS : SWITCH_HOLD_MS);
        if (!steady && !free) return null;
        const from = this.since - LEAD_MS;
        if (this.trial) this.trial.update(processed, now);
        else {
            this.trial = new WorkoutTracker(label);
            for (const f of this.frames) if (f.now >= from) this.trial.update(f.processed, f.now);
        }
        const { workout, counter, items } = this.trial;
        const doing = workout.kind === 'hold' ? steady && (!!counter.current || items.length > 0)
            : items.length >= (steady ? 1 : MAYBE_REPS) || (steady && counter.misses.length >= SHY_REPS);
        if (!doing || !canSwitch) return null;
        const out = { workout: label, from, frames: this.frames.filter(f => f.now >= from) };
        this.reset();
        return out;
    }

    // 畫面上寫「你在做深蹲，做完這一下就開始數」：有把握、在等他做完的那個動作，沒有時 null
    get pending() {
        return this.sureSince === null ? null : this.candidate;
    }
}

// 一直認不出來（12/27）：看得到全身，卻連續 8 秒都「還不確定」，就說怎麼辦
//   以前畫面會一直寫「還在看你在做什麼…」，人站在 2～3 公尺外，不知道是要再等、要換方向，還是這個動作它不會；按「結束」也直接回首頁，什麼都沒說
//   為什麼是 8 秒：認得出來的真人（MM-Fit 382 組），最久不確定 3 秒就開始數；從頭到尾認不出來的（REHAB24-6 面對手機的分腿蹲、手撐桌子 9 組）每一組都會說；
//   組間休息、走動 418 段有 13 段會說，改成 5 秒就有 28 段（docs/activity.md「一直認不出來」）
export const STUCK_MS = 8000;
const STUCK_STEP_MS = 300;    // 兩格最多算 0.3 秒：切到別的 App 再回來，中間的時間不算
export class StuckMeter {
    constructor() {
        this.reset();
    }

    reset() {
        this.ms = 0;          // 連續多久都不確定（只算看得到全身的時間）
        this.last = null;
        this.side = false;    // 這段時間側過身了
    }

    // shown：畫面上的 { label, confidence }（label null 是還不確定）或 null（看不到人、剛開始資料不夠）；inFrame：全身入鏡；side：側面對著鏡頭
    // 回傳現在算不算一直認不出來。照著提示側身以後重新算 8 秒（AI 看的是最近 3 秒）；只重算一次，方向跳來跳去才不會永遠不說
    update(shown, now, inFrame, side = false) {
        if (!shown || shown.label !== null) {
            this.reset();
            return false;
        }
        if (side && !this.side) {
            this.side = true;
            this.ms = 0;
        } else if (inFrame && this.last !== null) this.ms += Math.max(0, Math.min(STUCK_STEP_MS, now - this.last));
        this.last = now;
        return this.ms >= STUCK_MS;
    }
}
// 認不出來時卡片上寫的、用講的：沒有側面對著鏡頭的，先請他側身（兩腳一前一後、手撐在桌子上，從正面都看不出來）；側面還是認不出來，就請他自己選動作
//   指鏡頭畫面右上角的「選擇動作」（選了馬上開始數），不用按「結束」回首頁重來
export const stuckHint = side => (side
    ? { text: '還認不出來：動作做大一點，或按右上角「選擇動作」', say: '還認不出你在做什麼，可以按右上角，自己選動作' }
    : { text: '還認不出來：側身對著鏡頭做，或按右上角「選擇動作」', say: '還認不出你在做什麼，請側身對著鏡頭做' });

// 換過去時（main.js、auto-segments.js 都在換動作、存好原本的動作之前呼叫）：原本的動作（tracker）拿掉新的動作會重算到的那幾下
// （change.frames 第一格之後才開始的），回傳拿掉幾下。change.frames 先給新的動作數一次（和換過去之後重算的一樣）：
// 一下都沒數到就不拿（例如 AI 認錯動作：11/8 的長時間測試，弓箭步做完站著時被認成伏地挺身，換過去又換回深蹲）；新的動作是棒式也不拿（一次是撐著的一段時間，不是一下）
export function dropRecounted(tracker, change) {
    if (!change.frames.length) return 0;
    const next = new WorkoutTracker(change.workout);
    if (next.workout.kind !== 'reps') return 0;
    for (const f of change.frames) next.update(f.processed, f.now);
    return next.items.length ? tracker.dropFrom(change.frames[0].now) : 0;
}
