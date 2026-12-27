// 計算次數、計時（深蹲、弓箭步、伏地挺身、棒式共用）
//
// RepCounter：看一個角度（膝蓋、手肘…）「伸直 → 彎下去 → 再伸直」算一下
//   伸直和「有彎下去」用兩個不同的門檻，角度在門檻附近抖動時才不會多算；太快（不到 0.5 秒）的不算，通常是偵測跳動
//   深蹲、弓箭步太淺又太快（不到 0.8 秒）的也不算：通常是換姿勢（轉身、兩下之間很快的小蹲）
//   每一下記錄最小的角度，判斷深度：≤ good 到位、≤ close 再低一點、更大是太淺
//     深蹲的深度不看計次的膝蓋角度，另外看大腿離水平幾度（config.level，12/23，squat.js），記在 rep.level
//   只在側面、斜側面拍時計算：正面拍的角度誤差太大（見 view.js），會提示使用者側身
//   有設 config.front 的動作（12/14 起，見 front-count.js）：正面拍時改看屁股往下多少，只數次數（rep.front，沒有角度、深度）
// HoldTimer：撐好就算開始這一次（棒式），姿勢對（一直線）的時候才計時；姿勢跑掉時暫停，起身、趴平在地上就結束這一次
//   面對手機撐著時看不出身體直不直：只計時（hold.front，12/23），和計次的 rep.front 同一個意思

import { P, isVisible, clearerSide, poseSide } from '../skeleton/landmarks.js';
import { FrontCounter, VIEW_KEEP_MS } from './front-count.js';
import { onFloor, pressPoints } from './press-count.js';

export const REP_DEFAULTS = {
    minRepMs: 500,    // 一下至少要這麼久（伏地挺身：10/20 實測受測者 B 故意屁股太高時一下只要 0.67 秒）
    lostMs: 1500,     // 看不到人（或那個角度）超過這麼久，這一下作廢，重新從伸直開始
    frontMs: 700,     // 判斷成正面拍持續這麼久，才作廢這一下、提示側身（短暫跳一下不算）
    positionMs: 700   // 姿勢不對（例如伏地挺身沒有趴下）持續這麼久才作廢這一下
};

export function depthOf(min, config) {
    return min <= config.good ? 'good' : min <= config.close ? 'close' : 'shallow';
}

// 判斷深度的尺：{ top（伸直，深度計的圈從這裡開始填）, good, close, aim（可省略，見 toGo）}，越小越深；深蹲看大腿離水平幾度，其他動作看計次的角度
// 深度計、影子跟練、每一下的提示、圖表、AI 評分都用這一把，不會兩邊不一樣
export const depthScale = config => config.level || { top: config.up, good: config.good, close: config.close };
// 做完的一下在這把尺上是多少（正面數的、被改壞的是 null）
export const depthValue = (rep, config) => {
    const v = rep ? (config.level ? rep.level : rep.min) : null;
    return typeof v === 'number' && Number.isFinite(v) ? v : null;
};
// 還差幾度，取整數、至少 1（畫面上每個地方寫的「再低 N°」都是這個）；已經到位是 0
//   差到哪裡：aim。伏地挺身、弓箭步就是到位的門檻（手肘 95°、膝蓋 100°）；深蹲是大腿平行（0°），差 5° 以內就算到位，
//   所以寫的是「離平行幾度」，和圖表、表格的「差 15°」同一個數字
export const toGo = (value, scale) => (value <= scale.good ? 0 : Math.max(1, Math.round(value) - (scale.aim ?? scale.good)));

// 身體和地面的夾角（度）：0 是躺平（伏地挺身、棒式），90 是站直；看不到肩膀或髖部時回傳 null
// 用看得比較清楚那一側的肩、髖（側面拍時兩側幾乎重疊）
export function bodyTilt(landmarks, width, height, side = clearerSide(landmarks)) {
    const s = landmarks[P[side + '_SHOULDER']], h = landmarks[P[side + '_HIP']];
    if (!isVisible(s) || !isVisible(h)) return null;
    const dx = Math.abs(s.x - h.x) * width, dy = Math.abs(s.y - h.y) * height;
    if (dx + dy < 1) return null;
    return Math.atan2(dy, dx) * 180 / Math.PI;
}

// 選一側的角度（和大字儀表板同一側：靠近鏡頭、看得比較清楚的那側）；那一側算不出來時用另一側
// counter.side 會記住目前用哪一側，兩側差不多清楚時不會一直換；用 YOLO 時照頭朝哪邊（poseSide，11/22）
export function clearerAngle(pose, counter, joint) {
    counter.side = poseSide(pose, counter.side);
    const other = counter.side === 'LEFT' ? 'RIGHT' : 'LEFT';
    const a = pose.angles[counter.side + '_' + joint];
    return a !== null && a !== undefined ? a : pose.angles[other + '_' + joint] ?? null;
}

// 這一下花幾秒（12/24）：開始、結束的時間相減會多出很小的誤差（1.85 變成 1.8499999），剛好在四捨五入邊上時
//   運動中寫 1.8 秒、重播寫 1.9 秒。先取到 0.01 毫秒（錄製檔的位數）再拿去用
const exact = seconds => Math.round(seconds * 1e5) / 1e5;
// 從角度過了門檻（深蹲 150°）到伸直：AI 模型訓練時看的是這個，不能換算法
export const bentSeconds = rep => exact(rep.end - rep.start);
// 畫面上寫的：從開始往下到回到最高（phases.js）。只看門檻的話，站直到 150° 那一段沒算到，真人一下 1.6 秒會寫成 1.2 秒
//   面對手機數的那幾下沒有角度，用計次的開始、結束（屁股離開站直的高度算起，本來就幾乎是整下）
export const repSeconds = rep => (rep.phases && Number.isFinite(rep.phases.total) ? exact(rep.phases.total) : bentSeconds(rep));

// 屁股（伏地挺身是肩膀）回到上面一大半時，關節多半還在伸直的路上：再等這麼久。等到一半又往下了就不等
export const WAIT_MS = 600;
// 屁股回到上面，不到這麼久又往下：是骨架跳了一下，不是又蹲一下，這一下還沒做完
//   Mendeley 的側面深蹲，真的又蹲下去的最快 0.4 秒，骨架跳的 0.07、0.27 秒（12/27）
//   只回來一半就又往下的（front-count.js 的 AGAIN），數到的那一格本來就已經在往下了，不算跳
const BOUNCE_MS = 300;
// 身體最低的前後這麼久量得到關節，才判斷這一下多深
const SEEN_MS = 200;
// 停在上面時關節的角度會上下跳幾度：第一次到「最直 − 這麼多」就算伸到最直了，後面停著的時間不算進這一下
const STRAIGHT_NEAR = 3;

// 膝蓋彎成幾度，屁股就該往下腿長的幾成：大腿、小腿一樣長，兩段各斜一半（90° 是 0.29、130° 是 0.09）
const sinkFor = knee => 1 - Math.cos((180 - knee) * Math.PI / 360);
// 屁股往下不到該有的這麼多，就不是蹲下去：是腿抬起來了。側面拍時把腿往旁邊抬、把腳往後拉、踏步，膝蓋在畫面上都會彎，屁股不會動（12/27）
//   真的蹲的 2,300 多下（REHAB 兩份、EC3D、ALEX-GYM-1、MM-Fit）最少是 0.49 倍，只有一下不到 0.65；
//   REHAB24-6 抬腿 420 下，以前選深蹲會多數 12 下、選弓箭步 11 下，裡面 21 下不到 0.28 倍
const LIFTED = 0.4;
// 「太淺，沒有算」的那一下（tried）：至少這麼久（毫秒）、比伸直的門檻多彎這麼多度，才算有要做；換腳、晃一下的不說
//   少彎一點（5 度）抓到的真人一樣多，沒有好處，取嚴的
const TRY = { MS: 400, BEND: 10 };
// 面對手機時看屁股：往下腿長的這麼多、還不到算一下的深度（HIP_RULES 的 drop），就是有蹲、可是太淺（dipped）
//   另外開一個門檻比較低的 FrontCounter 來看：走動、彎腰、換腳、骨架亂掉，本來就會擋的一樣會擋
const SHY_DROP = 0.09;

// config：{ up, down, good, close, metric(pose, counter), level?, aux(pose, counter)?, position(pose)?, shallowMs?, quick?, frontPrompt, decorate(rep)? }
//   up：角度 ≥ 這個算伸直；down：≤ 這個才算有彎下去；good／close：判斷深度
//   level：判斷深度改看別的 { of(pose, counter), top, good, close }（深蹲看大腿），有這個就不用 good／close
//   shallowMs：太淺（角度沒有低過 quick，沒寫是 close）又不到這麼久的一下不算，可省略（見 SHALLOW_QUICK_MS）
//   metric：這一格要看的角度（算不出來回傳 null）；aux：另外記錄最小值的角度（例如深蹲的髖部），可省略
//   position：姿勢對不對（例如伏地挺身要趴下），不對時回傳提示文字，可省略
//   front：正面也數的門檻（front-count.js 的 HIP_RULES），可省略；frontInfo：正面數的時候的說明（不是警告），可省略
//   anyView：不管從哪個方向拍都看屁股（弓箭步，12/27），可省略
export class RepCounter {
    constructor(config) {
        this.config = { ...REP_DEFAULTS, ...config };
        this.front = this.createFront();
        this.shy = this.config.front ? new FrontCounter({ ...this.config.front, drop: SHY_DROP }) : null;      // 面對手機蹲太淺的（見 SHY_DROP）
        this.reset();
    }

    // 不看角度的那一種數法：深蹲、弓箭步看屁股往下多少；伏地挺身看肩膀（pushup.js 換掉這個）；沒有的動作是 null
    createFront() {
        return this.config.front ? new FrontCounter(this.config.front) : null;
    }

    reset() {
        this.reps = [];           // 每一下：{ n, start, bottom, end（秒）, min, minAux, depth, oblique }
        this.misses = [];         // 太淺、沒有算的每一下 { start, end（秒）, front（面對手機的）, level（深蹲側面的：大腿最低時離水平幾度） }（見 tried）；弓箭步多 lead、drop（tracker.js）
        this.state = 'wait';      // wait：等伸直；stand：伸直；down：彎下去中（還沒到 down）；squat：已經彎夠
        this.side = 'LEFT';
        this.tilt = 0;            // 手機歪了幾度（tracker.js 校正好時填上，看大腿時用）
        this.current = null;      // 進行中的這一下
        this.lastSeen = null;
        this.frontSince = null;   // 從什麼時候開始判斷成正面拍
        this.offSince = null;     // 從什麼時候開始姿勢不對
        this.lastTop = null;      // 最近一格伸直的角度 { t, v }：每一下的曲線從這裡開始（算動作相似度用）
        this.views = [];          // 正面也數：最近幾秒每一格是不是正面拍、手是不是撐在地上 { t, front, floor }（看出拍攝角度的格子才記）
        this.due = null;          // 身體已經回到上面、等關節伸直的那一下 { rep（front-count.js、press-count.js 的）, until }
        for (const c of [this.front, this.shy]) if (c) c.reset();
    }

    // pose：pipeline.process 的結果（沒有人時為 null）；timeMs：時間
    // 回傳 { reps（次數）, state, value（現在的角度）, prompt（要提醒的話）, promptKind（'warn' 要使用者調整、'' 只是說明）, rep（這一格剛完成的一下）,
    //   missed（這一格剛站直，可是剛才那一下太淺，沒有算：{ start, end }，秒；見 tried）,
    //   level（現在做到哪裡，depthScale 那把尺）、low、hip、off：深度計用（depth-gauge.js） }
    update(pose, timeMs) {
        // 正面也數：每一格都看屁股的位置（側面拍時也一路記站直的地方，轉成正面時馬上能數）
        const [fr, dip] = [this.front, this.shy].map(c => (c ? c.update(pose ? pose.landmarks : null, timeMs, pose ? pose.width / pose.height : 1) : null));
        if (this.front) this.noteView(pose, timeMs);
        const out = this.angleUpdate(pose, timeMs);
        // 深度計（12/22，depth-gauge.js）要的：這一下到目前最低的角度（還沒開始彎是 null）；
        // 正面拍（持續 frontMs 才算）時看屁股往下多少 { ratio, low（蹲下去、等站起來）}，不是正面拍是 null
        out.low = this.lowest();
        out.hip = fr && this.frontSince !== null && timeMs - this.frontSince >= this.config.frontMs
            ? { ratio: fr.ratio, low: this.front.deep } : null;
        // 正面也數：屁股回到站直的高度、數到一下。站起來的那一格是什麼角度都可以，只要這一下過程中有被判成正面的格子（frontFrames）：
        //   12/14 MM-Fit 的弓箭步（MediaPipe）左右腳輪流做，一隻腳那一下判成斜側面、另一隻判成正面，正面那一下站起來的那一格
        //   常常剛好跳成斜側面、或量不到膝蓋，以前只在正面的格子數，兩邊都不數（w15 一組 10 下只數到 7 下）
        //   比過四種條件（MM-Fit、Zenodo、Mendeley，docs/devlog.md 12/14）：只在正面的格子數、正面的格子要佔 3 成、5 成、有就算；
        //   有就算最好（MM-Fit 弓箭步 MediaPipe 正面 43 組數對 34 組，其他三種 27～30 組），側面拍的組三份資料都沒有多數；
        //   正面的格子不到 3 成的那幾下（MM-Fit 弓箭步 14 下），12 下在數對的組裡
        // 不重複數：角度那邊這一格剛數了、或蹲到底的那一下還在進行（等它數），正面這邊就不數；角度那邊數了的那一下 finish 會 clearLow
        // 兩下之間沒有完全站直的人（12/27，REHAB24-6 的弓箭步有兩位膝蓋最直只到 136～148°）：以前一直等 150°，好幾下併成一下。
        //   屁股回到上面就等 WAIT_MS，膝蓋還沒伸直、或又往下了，就在膝蓋最直的那一格結束（split）。伏地挺身 12/22 起就是這樣（pushup.js）
        //   側面的深蹲同一天也照做：Mendeley 有一位做了 14 下，以前只數到 8 下。知道次數的深蹲（REHAB 兩份）一下都沒有多，休息時也沒有
        // 弓箭步（anyView）還有一種：遠的那隻腳被擋住時常常讀得太直 10～20°，膝蓋這邊看不出有彎下去：屁股有往下就算，只數次數
        //   深蹲不要：兩腳並排，看得到膝蓋；沒彎到 135° 是真的太淺，要說「太淺，沒有算」（tried），不是只數次數
        const any = this.config.anyView, down = !!this.current && this.current.reachedDown;
        let rep = null;
        if (out.rep || !down) this.due = null;
        if (fr && fr.rep && !out.rep && !this.grounded(fr.rep.start, fr.rep.end)) {
            if (down) this.due = { rep: fr.rep, at: timeMs };
            else if (any || this.frontFrames(fr.rep) > 0) {
                rep = this.finishFront(fr.rep);
                // 屁股回來一大半就算了，膝蓋可能還沒伸直：角度那邊要先看到伸直，才能開始下一下（不然同一次站起來會再算一次）
                if (out.value === null || out.value < this.config.up) this.state = 'wait';
            }
        }
        const wait = this.due ? timeMs - this.due.at : 0;
        if (this.due && this.front.low && wait > 0 && wait < BOUNCE_MS) this.due = null;
        if (this.due && (wait >= WAIT_MS || this.front.low)) {
            rep = this.split(this.due.rep);
            this.due = null;
        }
        if (rep) {
            out.rep = rep;
            out.reps = this.reps.length;
            out.state = this.state;
        }
        if (dip && dip.rep && !out.rep && this.dipped(dip.rep)) this.miss(out, dip.rep.start, dip.rep.end, { front: true });
        return out;
    }

    // 正面也數：記下這一格是不是正面拍（看不出拍攝角度的格子不記），只留最近 VIEW_KEEP_MS
    noteView(pose, timeMs) {
        const view = pose && pose.view ? pose.view.view : null;
        if (view) this.views.push({ t: timeMs, front: view === 'front', floor: !this.config.position && this.handsDown(pose) });
        while (this.views.length && timeMs - this.views[0].t > VIEW_KEEP_MS) this.views.shift();
    }

    // 正面數到的那一下（start～end，毫秒）裡有幾格判成正面拍
    frontFrames(rep) {
        let n = 0;
        for (const v of this.views) if (v.front && v.t >= rep.start && v.t <= rep.end) n++;
        return n;
    }

    // 這一格手撐在地上（或桌子、椅子上）嗎，和伏地挺身用同一個判斷（press-count.js）
    handsDown(pose) {
        const p = pressPoints(pose.landmarks, pose.width / pose.height);
        return !!p && p.height > 0 && onFloor([p], p.height);
    }

    // 這段時間（毫秒）手大多撐在地上：在做伏地挺身，不是蹲。選了深蹲、弓箭步，接著去做伏地挺身的人（12/27）
    //   趴著往下時屁股也會往下，看起來像蹲：MM-Fit 的伏地挺身 130 段，以前選深蹲有 72 段、選弓箭步有 122 段會亂數，共 1,316 下，現在 17 下
    //   真的蹲的 6,886 下（MM-Fit、Mendeley、REHAB24-6）只少 21 下，都是 Mendeley：臉被模糊掉，骨架上下顛倒的
    grounded(from, to) {
        const list = this.views.filter(v => v.t >= from && v.t <= to);
        return list.filter(v => v.floor).length * 2 > list.length;
    }

    // 身體已經回到上面、關節沒有伸到門檻（by：屁股或肩膀那邊數到的這一下）：最低（by.bottom）之後，關節第一次伸到最直
    // （差不到 STRAIGHT_NEAR）時結束這一下，之後的格子是下一下的開頭
    split(by) {
        const cur = this.current, all = cur.samples;
        const after = all.filter(s => s.t >= by.bottom), most = Math.max(...after.map(s => s.v));
        const k = after.length ? all.findIndex(s => s.t >= by.bottom && s.v >= most - STRAIGHT_NEAR) : all.length - 1;
        const own = all.slice(0, k + 1), rest = all.slice(k), at = rest[0];
        const least = list => list.reduce((a, b) => (b.v < a.v ? b : a));
        const bottom = least(own), next = least(rest);
        // 身體最低的時候剛好看不到關節，或沒量到彎：不知道有多深，只數次數，不要說他太淺
        const seen = bottom.v <= this.config.down && own.some(s => Math.abs(s.t - by.bottom) <= SEEN_MS);
        // 關節常常只看得到一部分的格子：頭尾照身體的時間，秒數才對
        Object.assign(cur, { samples: own, min: bottom.v, bottom: bottom.t, start: Math.min(cur.start, by.start) });
        // 深蹲：兩下的大腿各看各的，不然淺的那一下會借到另一下的深度
        const early = cur.levels.filter(x => x.t <= at.t), later = cur.levels.filter(x => x.t >= at.t);
        if (early.length) cur.level = least(early).v;
        const rep = seen ? this.finish(Math.max(at.t, by.end), true) : this.finishFront(by);
        this.lastTop = at;
        // 身體比關節晚一點到最高：下一下從這一下結束的地方開始，兩下才不會重疊
        // 捷徑：伏地挺身照舊從手肘那一格開始（648 下有 3 下重疊，最多 0.27 秒）：AI 訓練用的秒數是這樣量的，下次重新訓練時再一起改
        const from = ms => (this.config.position ? ms : Math.max(ms, rep.end * 1000));
        this.current = rest.length > 1 ? {
            start: from(rest[1].t), min: next.v, level: later.length ? least(later).v : next.v, levels: later, minAux: null, bottom: next.t,
            reachedDown: next.v <= this.config.down, views: new Set(cur.views), samples: rest, after: by.end
        } : null;
        this.state = this.current ? (this.current.reachedDown ? 'squat' : 'down') : 'stand';
        return rep;
    }

    // 角度那邊（側面、斜側面拍）：伸直 → 彎下去 → 伸直算一下；正面拍時只等進行中的那一下、記站直
    angleUpdate(pose, timeMs) {
        const c = this.config;
        const out = { reps: this.reps.length, state: this.state, value: null, level: null, prompt: null, promptKind: '', rep: null };
        const value = pose ? c.metric(pose, this) : null;
        if (value === null) {
            // 暫時看不到（例如手擋住、偵測跳一下）先等等；太久就作廢這一下
            if (this.lastSeen !== null && timeMs - this.lastSeen > c.lostMs) this.abandon();
            out.state = this.state;
            return out;
        }
        out.value = value;
        const level = out.level = c.level ? c.level.of(pose, this) : value;
        // 中間隔太久沒看到人（例如手機切到背景、AI 重新啟動，這段時間完全沒有畫面進來）：那一下作廢
        if (this.lastSeen !== null && timeMs - this.lastSeen > c.lostMs) this.abandon();
        const view = pose.view.view;
        // 正面拍：角度不準，不計算。要持續 frontMs 才作廢這一下並提示側身：
        // 斜側面（約 30°）在分界附近，偶爾一個關節跳一下就會短暫被判斷成正面，以前會把正在做的這一下整個作廢、漏算
        if (view === 'front') {
            const before = this.state;
            if (this.frontSince === null) this.frontSince = timeMs;
            const front = timeMs - this.frontSince >= c.frontMs;
            // 已經在側面彎到底（最小的角度量好了），起身時轉成正面：伸直了就算這一下
            // 伸直不管從哪個方向拍都看得出來；第一次真實錄影有人蹲完轉身面向手機，以前這一下會被作廢
            // 正面拍的角度不拿來更新最小角度，也不會因為正面而開始新的一下
            // 大腿離水平幾度（深蹲，config.level）照樣記：斜前面拍、蹲到最低時上身往前倒，常常暫時看起來像正面，不記的話深度少算
            //   （12/23 Zenodo 做對的有 2 下因此變成沒到位）。從斜的方向看，平行的大腿還是平的，只會顯得比較淺、不會比較深：
            //   Mendeley 三支手機同時拍，側面看沒到位的 447 下，斜側面、正面那兩支只有 8 下說到位
            // 只限站著做的動作（沒有 position，例如深蹲）：伏地挺身做完起身時（已經不是趴著）常常轉成正面、手撐一下地，
            // 10/20 實測受測者 B 的兩組都因此多算一下；伏地挺身轉成正面拍時照舊等 frontMs 作廢
            const cur = this.current;
            if (cur && c.level) this.noteLevel(cur, level, timeMs);
            if (cur && cur.reachedDown && !c.position) {
                this.lastSeen = timeMs;
                // 伸直了：這一下結束。太快的作廢，和側面拍一樣（見 counts）；
                // 以前正面時太快的會留著，等夠久再伸直一次才算（教練影片 2 轉場時 0.5 秒亂掉的骨架因此被算成一下）
                if (value >= c.up) {
                    if (this.counts(cur, timeMs)) out.rep = this.finish(timeMs);
                    this.abandon();
                    out.reps = this.reps.length;
                }
            } else if (front) {
                this.abandon();
            }
            // 站直不管從哪個方向拍都看得出來：沒有進行中的一下時，正面拍的格子站直也記成站直（只改狀態，不開始新的一下、不量深度）
            // 10/19 教練影片：斜側面（約 45°）拍時，站直的那幾格常被判斷成正面，網站一直等站直，下一下就沒算（一段影片漏 2 下）
            // 本來站直、還沒明顯蹲下去（角度 > down）時維持站直；正面拍時蹲下去就不算站直，要回到側面站直再開始（深度量不到）
            // 記成站直時也算「看到人」：正面拍超過 1.5 秒再轉回側面時，才不會被當成看不到人太久而作廢
            if (!this.current && (value >= c.up || (before === 'stand' && value > c.down))) {
                this.state = 'stand';
                this.lastSeen = timeMs;
                if (value >= c.up) this.lastTop = { t: timeMs, v: value };
            }
            if (front) {
                // 正面也數的動作：說明「只數次數」（不是要使用者調整）；不數的動作照舊提示側身
                out.prompt = this.front ? c.frontInfo || c.frontPrompt : c.frontPrompt;
                out.promptKind = this.front ? '' : 'warn';
            }
            out.state = this.state;
            return out;
        }
        this.frontSince = null;
        // 還看不出從哪個方向拍（一次都沒看到肩膀）：站直照樣看得出來，先記著（和正面拍一樣，只改狀態、不開始新的一下）。
        //   手機橫放在地上、站 2 公尺：站著的時候頭和肩膀在畫面外，蹲下去才看得到。以前一直等，第一下白做
        //   （12/24 模擬的人照論文的 12 種擺法做深蹲，1.8、2 公尺的 6 種都是 5 下數到 4 下）
        //   趴著的動作（有 position）不記：還沒趴好就記成伸直，站起來、蹲下去準備會被算進去
        if (view === null) {
            if (!c.position && !this.current && value >= c.up) {
                this.state = 'stand';
                this.lastSeen = timeMs;
                this.lastTop = { t: timeMs, v: value };
            }
            out.state = this.state;
            return out;
        }
        this.lastSeen = timeMs;
        // 姿勢不對（例如伏地挺身還站著）：不是做錯，只說明怎麼開始；持續 positionMs 才作廢進行中的這一下
        const off = c.position ? c.position(pose) : null;
        if (off) {
            if (this.offSince === null) this.offSince = timeMs;
            if (timeMs - this.offSince >= c.positionMs) {
                this.abandon();
                out.prompt = off;
                out.off = true;   // 姿勢還沒擺好（例如伏地挺身還站著），深度計寫「先趴下」
            }
            out.state = this.state;
            return out;
        }
        this.offSince = null;
        const aux = c.aux ? c.aux(pose, this) : null;

        if (this.straight(value)) {
            if (this.current && this.current.reachedDown && this.counts(this.current, timeMs)) {
                this.current.samples.push({ t: timeMs, v: value });
                out.rep = this.finish(timeMs);
            } else if (this.current && this.tried(this.current, timeMs)) this.miss(out, this.current.start, timeMs, c.level && Number.isFinite(this.current.level) ? { level: this.current.level } : {});
            this.current = null;
            this.state = 'stand';
            this.lastTop = { t: timeMs, v: value };
        } else if (this.state === 'stand' || this.state === 'down' || this.state === 'squat') {
            if (!this.current) {
                this.current = { start: timeMs, min: value, level, levels: [], minAux: aux, bottom: timeMs, reachedDown: false, views: new Set(),
                    samples: this.lastTop ? [this.lastTop] : [] };
            }
            const cur = this.current;
            cur.views.add(view);
            cur.samples.push({ t: timeMs, v: value });
            if (value < cur.min) {
                cur.min = value;
                cur.bottom = timeMs;
            }
            if (c.level) this.noteLevel(cur, level, timeMs);
            if (aux !== null && (cur.minAux === null || aux < cur.minAux)) cur.minAux = aux;
            if (value <= c.down) cur.reachedDown = true;
            this.state = cur.reachedDown ? 'squat' : 'down';
        }
        out.reps = this.reps.length;
        out.state = this.state;
        return out;
    }

    // 深蹲（config.level）：大腿最低時離水平幾度，每一格也留著，兩下分開時（split）各算各的
    noteLevel(cur, level, timeMs) {
        cur.levels.push({ t: timeMs, v: level });
        if (level < cur.level) cur.level = level;
    }

    // 這個角度算不算伸直（伏地挺身多看肩膀，見 pushup.js）
    straight(value) {
        return value >= this.config.up;
    }

    // 這一下到目前最低做到哪裡（depthScale 那把尺）；還沒開始彎是 null
    lowest(cur = this.current) {
        return !cur ? null : this.config.level ? cur.level : cur.min;
    }

    // 膝蓋彎了、屁股卻沒有跟著往下：是把腿抬起來（LIFTED）。量不到屁股、腿長時不知道，不擋；伏地挺身不看這個
    lifted(cur, timeMs) {
        const sank = this.front && this.front.sank ? this.front.sank(cur.start, timeMs) : null;
        return sank !== null && sank < LIFTED * sinkFor(cur.min);
    }

    // 這一下夠不夠久、可以算：不到 minRepMs 的不算（通常是偵測跳動）；
    // 有設 shallowMs 的動作（深蹲、弓箭步），太淺又不到 shallowMs 的也不算（換姿勢，見 SHALLOW_QUICK_MS）
    counts(cur, timeMs) {
        const c = this.config, ms = timeMs - cur.start;
        if (ms < c.minRepMs || this.lifted(cur, timeMs) || this.grounded(cur.start, timeMs)) return false;
        return !(c.shallowMs && ms < c.shallowMs && cur.min > (c.quick ?? c.close));
    }

    // 有蹲下去、又起來了，可是太淺（或太淺又太快），沒有算一下（12/27）：畫面和語音要說。以前次數不動、也不說話，新手會以為網站壞了
    //   真人試過會不會亂說：MM-Fit 深蹲 639 下 0 次、弓箭步 626 下 1 次、休息 48 分鐘 2 次；Mendeley 故意蹲淺的 75 段說了 47 次。YOLO 差不多
    //   沒拿來調的 REHAB24-6：深蹲 390 下 0 次；弓箭步漏數的 24 下說了 18 次；選了深蹲卻去抬手、抬腿，111 分鐘 6 次
    // 捷徑：伏地挺身不說：撐在上面時手肘本來就會量到 130 幾度，肩膀下去兩成就已經算一下了，中間那一小段分不出來
    tried(cur, timeMs) {
        const c = this.config;
        // 起來時膝蓋還彎著的人（split 分出來的那一段），最後站直的時候不是又蹲了一下：要比那時候再多彎一點
        const top = Math.min(c.up, cur.samples[0].v);
        if (c.position || timeMs - cur.start < TRY.MS || cur.min > top - TRY.BEND || cur.min <= (c.quick ?? c.close)) return false;
        if (this.lifted(cur, timeMs) || this.grounded(cur.start, timeMs)) return false;
        // 屁股那邊正在數這一下：有算
        const hips = c.anyView || this.frontFrames({ start: cur.start, end: timeMs }) > 0;
        return !(hips && this.front && this.front.low) && !this.due;
    }

    // 面對手機的（this.shy 數到的一下，毫秒）：比算一下的深度淺，一半以上的時間是正面拍，角度那邊沒有在數
    dipped(rep) {
        const own = this.views.filter(v => v.t >= rep.start && v.t <= rep.end);
        return 1 - rep.minRatio < this.config.front.drop && own.filter(v => v.front).length * 2 > own.length
            && !(this.current && this.current.reachedDown) && !this.grounded(rep.start, rep.end);
    }

    // 記下太淺、沒有算的這一下（毫秒）；剛數過、剛說過的是同一下，不再說
    miss(out, start, end, more = {}) {
        if ([this.reps, this.misses].some(list => list.length && list[list.length - 1].end * 1000 > start)) return;
        out.missed = { start: start / 1000, end: end / 1000, ...more };
        this.misses.push(out.missed);
    }

    // counted：屁股（肩膀）那邊已經數過這一下、可能正在往下（split），照原來的繼續
    finish(timeMs, counted = false) {
        const cur = this.current;
        const rep = {
            n: this.reps.length + 1,
            start: cur.start / 1000,
            bottom: cur.bottom / 1000,
            end: timeMs / 1000,
            min: cur.min,
            minAux: cur.minAux,
            depth: depthOf(this.lowest(cur), depthScale(this.config)),
            // 深蹲：大腿最低時離水平幾度（0 是平行、負的是屁股比膝蓋低）
            ...(this.config.level ? { level: cur.level } : {}),
            // 這一下有沒有斜側面拍的格子（角度誤差約 10°，僅供參考）
            oblique: cur.views.has('oblique'),
            // 這一下的角度曲線（算動作相似度用，見 similarity.js；算完就丟掉）
            samples: cur.samples
        };
        if (this.config.decorate) this.config.decorate(rep);
        this.reps.push(rep);
        // 角度那邊數了這一下：正面也數那邊同一次蹲下去不要再數
        if (!counted) for (const c of [this.front, this.shy]) if (c) c.clearLow();
        return rep;
    }

    // 正面數到的一下（front-count.js 的 rep，時間是毫秒）：沒有角度、深度（正面量不準），進行中的角度那一下作廢
    finishFront(r) {
        const rep = {
            n: this.reps.length + 1,
            start: r.start / 1000,
            bottom: r.bottom / 1000,
            end: r.end / 1000,
            min: null,
            minAux: null,
            depth: null,
            oblique: false,
            front: true,
            minRatio: r.minRatio,   // 屁股最低時是站直的幾成
            samples: []
        };
        if (this.config.decorate) this.config.decorate(rep);
        this.reps.push(rep);
        this.current = null;
        this.state = 'stand';
        return rep;
    }

    // 這一下作廢（看不到人太久、轉成正面拍、姿勢不對），要重新伸直才開始算
    abandon() {
        this.current = null;
        this.state = 'wait';
    }

    // 鏡頭中斷（換每秒格數、換鏡頭時會重開鏡頭）：進行中的這一下作廢，已經做完的保留
    interrupt() {
        this.abandon();
        this.lastSeen = null;
        this.frontSince = null;
        this.offSince = null;
        this.views = [];
        this.due = null;
        for (const c of [this.front, this.shy]) if (c) c.reset();
    }
}

// 站著做的動作（深蹲、弓箭步）：太淺又不到這麼久的一下不算
// 10/20 實測 A、B 的深蹲、弓箭步 120 下真的動作，最快 1.02 秒；多算的 3 下都是換姿勢（倒數完從正面轉成側面、兩下之間很快的小蹲），
// 0.55～0.62 秒，而且都太淺（膝蓋 129～139°）。只看秒數擋不行：快速深蹲（下去、起來各 0.5 秒）一下只要 0.67～0.70 秒，
// 但是蹲得深，要算到（深蹲的測試；10/21 先試過「一律不到 0.8 秒不算」，這個測試沒過）
// 取 0.62 和 1.02 中間的 0.8 秒；蹲到「再低一點」以上的照舊只要 0.5 秒（minRepMs）
export const SHALLOW_QUICK_MS = 800;

export const HOLD_DEFAULTS = {
    graceMs: 1000,   // 姿勢跑掉不到這麼久：畫面上還是「撐住中」（偵測跳一下不會一直閃），但這段時間不算秒數
    endMs: 3000,     // 起身、趴平在地上超過這麼久：這一次結束
    minHoldMs: 3000, // 趴不到這麼久的不記成一次（例如剛趴下就起來）
    frontMs: 700,
    unsureMs: 2500,  // 面對手機也計時的：看不出撐好了沒，持續這麼久才說「請側身」（趴下去準備要 1～2 秒）
    lostMs: 1500,
    maxStepMs: 200   // 兩格之間最多算這麼久（中間漏掉的畫面不算秒數）
};

// config：{ position(pose)（不對時回傳提示文字）, good(pose)（姿勢對時回傳 true）, frontPrompt, front(pose)（太偏正面、看不出姿勢；可省略，照 view.js）,
//   upright(pose)（正面拍時人還站著，看不出來是 null；可省略）,
//   下面這幾個 12/23 起，都可省略：
//   createProp()（撐起來了沒，prop.js）, flatPrompt（趴平在地上時的提示）, faced(pose)（面對手機、手撐在地上）, frontInfo（面對手機計時的說明）,
//   createKneel()、kneeling(pose)（跪著做，form.js 的 KneelState；good 的第二個參數是「現在是跪姿」） }
export class HoldTimer {
    constructor(config) {
        this.config = { ...HOLD_DEFAULTS, ...config };
        this.prop = this.config.createProp ? this.config.createProp() : null;
        this.kneel = this.config.createKneel ? this.config.createKneel() : null;
        this.front = !!this.config.faced;   // 正面也計時（站位引導用，和計次的 counter.front 一樣）
        this.reset();
    }

    reset() {
        this.holds = [];          // 每一次：{ n, start, end（秒）, seconds, front（面對手機、只計時） }
        this.current = null;      // 這一次：{ start, ms（一直線、有計時的毫秒）, frontMs（其中面對手機的）, lyingMs（撐著的毫秒） }
        if (this.prop) this.prop.reset();
        if (this.kneel) this.kneel.reset();
        this.lastGood = null;
        this.lastFaced = false;   // 最後一次計時是面對手機的
        this.posed = false;
        this.lastLying = null;
        this.lastTime = null;
        this.offSince = null;     // 從什麼時候開始沒有撐著
        this.frontSince = null;
        this.unsureSince = null;  // 從什麼時候開始面對手機、看不出撐好了沒
    }

    get best() {
        return this.holds.reduce((m, h) => Math.max(m, h.seconds), this.current ? this.current.ms / 1000 : 0);
    }

    // 回傳 { seconds（這一次撐了幾秒）, holding（現在姿勢對、正在計時）, prompt, promptKind, hold（這一格剛結束的一次）,
    //   lying（撐好了，深度計用）, flat（趴平在地上，還沒撐起來）, front（現在是面對手機計時的，看不到姿勢） }
    update(pose, timeMs) {
        const c = this.config;
        const dt = this.lastTime === null ? 0 : Math.min(Math.max(timeMs - this.lastTime, 0), c.maxStepMs);
        this.lastTime = timeMs;
        const out = { seconds: 0, holding: false, prompt: null, promptKind: '', hold: null, flat: false, front: false };
        let good = false;
        const view = pose ? pose.view.view : null;
        const front = c.front ? !!pose && c.front(pose) : view === 'front';
        // 撐起來了沒：false 是趴平在地上；看不到手肘是 null，照以前的只看身體直不直
        const prop = this.prop ? this.prop.update(pose, timeMs) : null;
        // 面對手機、手撐在地上、身體撐起來了：看不出身體直不直，只計時
        const faced = front && prop === true && !!c.faced && c.faced(pose);
        // 趴好了沒（站位提示、語音用，和伏地挺身的 counter.posed 一樣）：面對手機時看不準身體的角度，會一下趴好一下沒有，改看是不是還站著
        this.posed = !!pose && (front ? !!c.upright && c.upright(pose) === false : !c.position(pose));
        if (front && !faced) {
            if (this.frontSince === null) this.frontSince = timeMs;
            if (timeMs - this.frontSince >= c.frontMs) {
                // 看不出來時：這次已經撐過了，多半是做完站起來、走回手機
                const off = c.position(pose), up = !!off && ((c.upright ? c.upright(pose) : false) ?? (!!this.current || this.holds.length > 0));
                out.flat = !up && prop === false;
                if (up || out.flat) this.unsureSince = null;
                else if (this.unsureSince === null) this.unsureSince = timeMs;
                const warn = this.unsureSince !== null && timeMs - this.unsureSince >= (c.faced ? c.unsureMs : 0);
                out.prompt = warn ? c.frontPrompt : (up && off) || c.flatPrompt || c.frontPrompt;
                out.promptKind = warn ? 'warn' : '';
            }
        } else {
            this.frontSince = null;
            this.unsureSince = null;
        }
        if (pose && view !== null && (!front || faced)) {
            const away = faced ? null : c.position(pose);
            // 趴平在地上和起身一樣，不算撐著（12/23）：撐完累了，大多數人是直接趴下來休息，以前會一直算下去
            out.flat = !away && prop === false;
            const off = away || (out.flat ? c.flatPrompt : null);
            const kneel = !!this.kneel && this.kneel.update(off || faced ? null : c.kneeling(pose), timeMs) === true;
            if (off) {
                if (this.offSince === null) this.offSince = timeMs;
                // 起身、趴平超過 endMs：這一次結束；還沒開始撐就說明怎麼開始
                if (this.current && timeMs - this.offSince >= c.endMs) out.hold = this.end(timeMs);
                if (!this.current) out.prompt = off;
            } else {
                // 撐好了：這一次開始（還沒一直線也算，只是不計時）
                // 以前要一直線才開始：10/20 實測受測者 B 故意屁股太高的那組一直沒開始，紀錄裡沒有這一次（畫面上有紅字）
                this.offSince = null;
                good = faced || c.good(pose, kneel);
                if (faced) out.prompt = c.frontInfo;
                if (!this.current) this.current = { start: timeMs, ms: 0, frontMs: 0, lyingMs: 0 };
                else this.current.lyingMs += dt;
                this.lastLying = timeMs;
            }
        } else if (this.current && this.lastLying !== null && timeMs - this.lastLying > c.endMs + c.lostMs) {
            // 很久看不到人：這一次結束
            out.hold = this.end(timeMs);
        }
        if (good) {
            if (this.lastGood !== null && timeMs - this.lastGood <= c.graceMs) {
                this.current.ms += dt;
                if (faced) this.current.frontMs += dt;
            }
            this.lastGood = timeMs;
            this.lastFaced = faced;
        }
        out.holding = !!this.current && this.lastGood !== null && timeMs - this.lastGood <= c.graceMs;
        out.front = out.holding && this.lastFaced;
        out.seconds = this.current ? this.current.ms / 1000 : 0;
        out.lying = !!this.current;   // 撐好了（這一次開始了），深度計用
        return out;
    }

    // 鏡頭中斷：撐到現在的這一次算結束（撐夠久才記）
    interrupt() {
        const hold = this.current ? this.end(this.lastTime ?? 0) : null;
        this.lastTime = null;
        this.offSince = null;
        this.frontSince = null;
        this.unsureSince = null;
        return hold;
    }

    end(timeMs) {
        const cur = this.current;
        const lying = this.lastLying;
        this.current = null;
        this.lastGood = null;
        this.lastLying = null;
        if (cur.lyingMs < this.config.minHoldMs) return null;
        // lying：最後一格趴著的時間（秒）。起身 3 秒才算結束（endMs），鏡頭關掉、檔案結束時 end 是最後一格；
        // 重播分析用 lying 看「停止錄製時還在撐」（11/1 保養），不是用 end
        const hold = { n: this.holds.length + 1, start: cur.start / 1000, end: timeMs / 1000, lying: (lying ?? timeMs) / 1000, seconds: cur.ms / 1000 };
        // 一半以上的時間是面對手機計的：這一次只計時（沒有判斷姿勢）
        if (cur.frontMs * 2 > cur.ms) hold.front = true;
        this.holds.push(hold);
        return hold;
    }
}
