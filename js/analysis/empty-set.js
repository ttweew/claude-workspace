// 一下都沒數到時，說出為什麼、下次怎麼做（第二輪打磨 6，12/22）
//   以前按「結束」直接回首頁，什麼都沒說：不知道是沒拍到、蹲不夠低，還是網站壞了
//   運動中每一格記下看到什麼（SetWatch），結束時照「先看不看得到人 → 有沒有全身 → 方向 → 動作」的順序找第一個卡住的地方（whyEmpty）
//   只在這台裝置的畫面上寫，不存、不上傳
import { TOO_FAR } from './framing.js';
import { WORKOUTS } from './workouts.js';

const MIN_MS = 8000;      // 開鏡頭不到這麼久就結束：按錯、改變主意，不多說
const STEP_MS = 300;      // 兩格之間最多算這麼久（切到別的 App、AI 卡住的時間不算）
const LITTLE = 0.3;       // 不到這麼多比例的時間算「大部分時間沒有」

export class SetWatch {
    constructor() {
        this.reset();
    }
    reset() {
        this.last = null;
        // 各有多少毫秒：total 有在看、seen 有人、body 全身入鏡、posed 趴好（站著的動作一直算）、flat 趴好但是沒撐起來（棒式）、angled 側面或斜側面、square 正對手機
        this.ms = { total: 0, seen: 0, body: 0, posed: 0, flat: 0, angled: 0, square: 0 };
        this.hints = new Map();     // 站位提示各出現多久
        this.low = null;            // 側面看到的角度：最彎、最直
        this.high = null;
    }
    // person：這一格有沒有人；hint：入鏡提示（framing.js）；view：拍攝方向；posed：趴好了沒；flat：趴平在地上（棒式）；value：計次看的那個角度（沒有是 null）
    // square：正對手機（12/24，front-count.js 的 facing：看得到膝蓋有沒有內夾）
    add({ person, hint = null, view = null, posed = true, flat = false, value = null, square = false }, now) {
        const dt = this.last === null ? 0 : Math.max(0, Math.min(STEP_MS, now - this.last));
        this.last = now;
        this.ms.total += dt;
        if (!person) return;
        this.ms.seen += dt;
        if (hint && hint.kind === 'warn') this.hints.set(hint.text, (this.hints.get(hint.text) || 0) + dt);
        if (!hint || hint.kind !== 'ok') return;
        this.ms.body += dt;
        if (!posed) return;
        this.ms.posed += dt;
        if (flat) this.ms.flat += dt;
        if (square) this.ms.square += dt;
        if (view !== 'side' && view !== 'oblique') return;
        this.ms.angled += dt;
        if (typeof value === 'number' && Number.isFinite(value)) {
            this.low = this.low === null ? value : Math.min(this.low, value);
            this.high = this.high === null ? value : Math.max(this.high, value);
        }
    }
    get topHint() {
        return [...this.hints].reduce((best, x) => (!best || x[1] > best[1] ? x : best), null)?.[0] ?? '';
    }
}

const DOWN = { squat: '蹲', lunge: '蹲', pushup: '彎手肘' };

// watch：SetWatch；config：這個動作計次的門檻（{ up, down }，棒式沒有）；hintText(提示)：短一點的寫法（語音用的那一句）
// auto：AI 全自動，一直沒有認出來（還在自由模式，12/27）
// misses：太淺、沒有算的幾下（12/27，reps.js 的 tried）：運動中每一下都說過了，這裡寫一共幾下；正面、側面一樣
// 回傳 { id, title, text, steps }；太短、自由模式（沒開 AI 全自動）回傳 null
export function whyEmpty(watch, workoutId, config = {}, hintText = t => t, auto = false, misses = 0) {
    const w = WORKOUTS[workoutId], { total, seen, body, posed, angled } = watch.ms;
    if (!w || (!w.kind && !auto) || total < MIN_MS) return null;
    const lying = workoutId === 'pushup' || workoutId === 'plank', hold = w.kind === 'hold';
    if (seen < total * LITTLE) return {
        id: 'nobody', title: '沒有看到人', text: '大部分時間畫面裡找不到人。',
        steps: ['整個人站進畫面，離手機 2～3 公尺', '房間亮一點，不要背對窗戶']
    };
    // 全身都看得到、只是太小（12/27）：以前也寫「沒有拍到全身，往後退」，方向剛好相反
    if (body < seen * LITTLE && watch.topHint === TOO_FAR.text) return {
        id: 'far', title: '站得太遠了', text: '人在畫面裡太小，AI 看不清楚。',
        steps: ['往前走，站在手機前面 2～3 公尺', '手機立直，放在椅子上（膝蓋的高度）']
    };
    if (body < seen * LITTLE) return {
        id: 'cut', title: '沒有拍到全身', text: watch.topHint ? '最常出現的提示是「' + hintText(watch.topHint) + '」。' : '頭到腳都要在畫面裡才數得到。',
        steps: ['往後退，到頭和腳都在畫面裡', '手機立直，放在椅子上（膝蓋的高度）']
    };
    if (!w.kind) return {
        id: 'unknown', title: '沒有認出你在做什麼', text: 'AI 全自動認得深蹲、伏地挺身、棒式、弓箭步，這次看不出是哪一個。',
        steps: [angled < body * LITTLE ? '側面對著鏡頭做，比較好認' : '動作做大一點：下去、回來，一下約 2～3 秒', '或在首頁直接選動作，一開始就會數']
    };
    if (lying && posed < body * LITTLE) return {
        // 手撐在桌子、椅子上（12/27，incline.js）面對手機時看起來像站著
        id: 'stand', title: '沒有看到你趴下', text: '趴下撐好之後才開始' + (hold ? '計時。' : '數。手撐在桌子、椅子上做，要從側面拍才看得出來。'),
        steps: ['側面對著鏡頭趴下，手撐好', '手機放低一點，整個身體都要拍到']
    };
    // 棒式趴平在地上不算（12/23，prop.js）
    if (hold && watch.ms.flat > posed / 2) return {
        id: 'flat', title: '沒有看到你撐起來', text: '整個人趴在地上不算，身體離開地面才開始計時。',
        steps: ['手肘放在肩膀正下方，把身體撐起來', '撐不久沒關係，膝蓋著地做也會計時']
    };
    // 側面看到的最低還沒到門檻：寫幾度（正面看不出角度）
    const lowest = !hold && watch.low !== null && watch.low > config.down && watch.low < config.up ? '最低到 ' + Math.round(watch.low) + '°，彎到 ' + config.down + '° 以下、再伸直才算一下。' : '';
    if (misses > 0 && !hold) return {
        id: 'misses', title: '做了 ' + misses + ' 下，都太淺，沒有算', text: lowest || '要蹲得夠低、再站直，才算一下。',
        steps: [DOWN[workoutId] + '低一點，圈會跟著填滿', '不用快，每一下約 2 秒']
    };
    // 面對鏡頭也會數（config.front）：深蹲、弓箭步看屁股往下多少，要蹲得明顯；伏地挺身看肩膀離手的高度，兩隻手要拍到
    if (angled < posed * LITTLE) return {
        id: 'front', title: config.front ? '面對鏡頭比較難' + (hold ? '計時' : '數到') : '要側面對著鏡頭',
        text: config.front ? (lying ? '面對鏡頭要拍得到兩邊肩膀和撐在地上的手，側身比較準。' : '面對鏡頭要蹲得更低才看得出來，側身比較準。') : '面對鏡頭時看不出' + (hold ? '身體有沒有一直線' : '彎了多少') + '。',
        steps: ['轉 90 度，讓鏡頭看到你的側面', '一整組都維持同一個方向']
    };
    if (hold) return {
        id: 'bent', title: '身體沒有一直線', text: '肩膀、髖部、腳踝排成一直線才計時。',
        steps: ['屁股不要翹高，也不要塌下去', '腿伸直，用腳尖撐著']
    };
    // 有往下、但沒到門檻；一直站著沒動（最低還在伸直的範圍）是最下面那一種
    if (lowest) return {
        id: 'shallow', title: '還不夠低，沒有算進去', text: lowest,
        steps: [DOWN[workoutId] + '低一點，圈會跟著填滿、變綠', '不用快，每一下約 2 秒']
    };
    if (watch.high !== null && watch.high < config.up) return {
        id: 'bent-top', title: '沒有完全伸直，沒有算進去', text: '最直到 ' + Math.round(watch.high) + '°，回到 ' + config.up + '° 以上才算一下。',
        steps: [workoutId === 'pushup' ? '撐起來時手伸直' : '起來時膝蓋打直', '伸直之後再開始下一下']
    };
    return {
        id: 'none', title: '沒有看到完整的一下', text: '有看到你站好，但沒有看到「下去再起來」。',
        steps: ['先' + (lying ? '撐直' : '站直') + '，往下，再回到' + (lying ? '撐直' : '站直') + '，算一下', '每一下約 2 秒，太快的不算']
    };
}
