// AI 自動辨識動作（11/8）：看最近 3 秒的骨架，AI 模型猜你在做哪一個動作（站著、深蹲、伏地挺身、棒式、弓箭步）
// 首頁自由模式寫出猜的動作、一鍵切換過去；重播分析寫出這段錄影 AI 猜是什麼動作
// 模型和 ai-judge.js 同一套 Random Forest（forest.js），模型檔 activity-model.js 是 tools/train-activity.mjs 訓練的：
//   12/23 起用公開資料的真人（MM-Fit、Mendeley）、模擬的人（各種方向、步伐、快慢）、火柴人一起訓練。
//   以前只用火柴人，考火柴人 100%，考真人幾乎都說「還不確定」：AI 全自動遇到真人，MM-Fit 深蹲 64 組、弓箭步 62 組一組都不會自己開始數。
//   換成真人訓練後，拿沒看過的人考，三個動作 191 組都自己開始數（docs/activity.md）
//   12/27 練習題再補分腿蹲（兩腳一直一前一後）、手撐在桌子上的伏地挺身、手換個位置的深蹲，還有站著抬腿、從地上站起來（算休息）；看的數字、門檻都沒改
//
// 為什麼看「一段時間」：一格看不出深蹲和站著（深蹲站直的那一格和站著一樣），要看膝蓋有沒有一直彎下去又起來
// 為什麼是 3 秒：合成資料一下（下去、停、起來、站直休息）是 2.5～4 秒，3 秒裡一定看得到一部分的動作。
// 11/7 試過（A～H 訓練、沒看過的合成受測者 I、J、K 測試）：1 秒 1734／1814 段（96%：兩下之間站直休息的那段，
// 深蹲、弓箭步被猜成站著 67 段，伏地挺身撐著的那段被猜成棒式 13 段）、2 秒 1616／1617、3 秒 1492／1492。
// 真人一下可能更慢，用 3 秒；代價是換動作之後約 1.5～3 秒才跟著換
import { P, isVisible } from '../skeleton/landmarks.js';
import { predictModel } from './forest.js';
import MODEL from './activity-model.js';

// 猜的種類（模型檔的 classes 也是這個順序）和中文。
export const ACTIVITIES = ['stand', 'squat', 'pushup', 'plank', 'lunge'];
//   stand 是「沒在做動作」：站著、走動、坐著、趴著休息都算（12/23；以前只學過站著不動，休息時常被猜成伏地挺身、棒式）
export const ACTIVITY_NAMES = { stand: '休息', squat: '深蹲', pushup: '伏地挺身', plank: '棒式', lunge: '弓箭步' };
export const WINDOW_MS = 3000;   // 看最近 3 秒
export const STEP_MS = 500;      // 每 0.5 秒猜一次（每一格都猜沒有必要：3 秒裡只多了一格，猜的結果幾乎一樣）
const MIN_SPAN = 0.9;            // 這一段至少有 2.7 秒的資料（剛開鏡頭的前 2.7 秒不猜）
const MIN_PRESENT = 0.7;         // 這一段至少 7 成的格子看得到人

// 模型用的特徵（順序就是模型檔的 features）
//   tilt：身體（肩膀中間 → 髖部中間）和垂直線差幾度：站著約 0°、趴著約 70～90°；tiltRange：這段時間變了多少
//   tiltEnd、legsEnd：最後半秒的 tilt、legs（下面）。趴下去準備時先蹲下、手撐地，前半段和深蹲一樣，最後是趴著還是站著才分得出來
//   knee、hip、elbow：膝、髖、手肘角度（左右平均）的平均；kneeRange、elbowRange：這段時間變了多少
//   hipDiff、hipDiffMax：左右髖差幾度的平均、最大（弓箭步前腳、後腳差很多）
//   spread：兩腳踝前後（畫面左右）分開多遠；step：這個距離變了多少（弓箭步腳會踩出去、收回來，深蹲從頭到尾一樣）
//   hipMove、shoulderMove、handsMove：髖部、肩膀、手腕上下移動多少（伏地挺身手不動、肩膀動；深蹲髖部動）
//   legs、legsMin：髖部比腳踝高多少的平均、最低（站著約 1.3、蹲下去變小、趴著接近 0）；hands：手腕比肩膀低多少
//   kneeGap：兩個膝蓋一高一低最多差多少；kneeTurn、ankleTurn：這個高低差、腳踝的高低差變了多少
//     弓箭步蹲下去才一高一低。斜著拍的深蹲兩個膝蓋也一高一低，但從頭到尾一樣，所以要看「變了多少」，只看差多少會認錯
// 後面這幾個（12/23）從哪個方向拍都看得到；角度面對鏡頭時會被壓扁，只靠角度認不出正面的動作
// 「變了多少」「最大」「最低」看第 5～95 百分位：真人的點偶爾跳一下，取最大最小會被那一格帶走
export const ACTIVITY_FEATURES = ['tilt', 'tiltRange', 'tiltEnd', 'knee', 'kneeRange', 'hip', 'elbow', 'elbowRange', 'hipDiff', 'hipDiffMax', 'spread', 'step',
    'hipMove', 'shoulderMove', 'handsMove', 'legs', 'legsMin', 'legsEnd', 'hands', 'kneeGap', 'kneeTurn', 'ankleTurn'];
const END_MS = 500;              // 最後這麼久的平均（tiltEnd、legsEnd）
const LOOSE = 0.5;               // 膝蓋、腳踝、手腕只看大概在哪裡，可信度放寬（和 press-count.js 一樣）
const WIDE = 1.25;               // 量長度用身體長或肩寬的 1.25 倍（大約一樣長），取大的：面對手機趴著時身體在畫面上只剩一點點長

const round1 = v => Math.round(v * 10) / 10;
const round3 = v => Math.round(v * 1000) / 1000;
const finite = v => typeof v === 'number' && Number.isFinite(v);

// 左右兩邊的平均（只有一邊看得到就用那一邊）、左右差（兩邊都看得到才算）
function pair(angles, joint) {
    const l = angles['LEFT_' + joint], r = angles['RIGHT_' + joint];
    const ok = [l, r].filter(finite);
    return { mean: ok.length ? ok.reduce((a, b) => a + b, 0) / ok.length : null, diff: ok.length === 2 ? Math.abs(l - r) : null };
}
// 兩個點的中間（像素）；有一個看不到就用另一個，都看不到是 null
function middle(lm, a, b, w, h) {
    const pts = [lm[a], lm[b]].filter(q => q && isVisible(q)).map(q => ({ x: q.x * w, y: q.y * h }));
    if (!pts.length) return null;
    return { x: pts.reduce((s, q) => s + q.x, 0) / pts.length, y: pts.reduce((s, q) => s + q.y, 0) / pts.length };
}

// 一格的數字：p 是 js/skeleton/pipeline.js 的結果 { landmarks, angles, width, height }；看不到身體（肩膀、髖部）時 null
export function frameValues(p) {
    if (!p || !Array.isArray(p.landmarks) || p.landmarks.length < 33 || !p.angles) return null;
    const w = p.width > 0 ? p.width : 1, h = p.height > 0 ? p.height : 1;
    const lm = p.landmarks;
    const shoulder = middle(lm, P.LEFT_SHOULDER, P.RIGHT_SHOULDER, w, h);
    const hip = middle(lm, P.LEFT_HIP, P.RIGHT_HIP, w, h);
    if (!shoulder || !hip) return null;
    const body = Math.hypot(shoulder.x - hip.x, shoulder.y - hip.y);
    if (!(body > 0)) return null;
    const knee = pair(p.angles, 'KNEE'), hipAngle = pair(p.angles, 'HIP'), elbow = pair(p.angles, 'ELBOW');
    const la = lm[P.LEFT_ANKLE], ra = lm[P.RIGHT_ANKLE], ls = lm[P.LEFT_SHOULDER], rs = lm[P.RIGHT_SHOULDER];
    const spread = la && ra && isVisible(la) && isVisible(ra) ? Math.abs(la.x - ra.x) * w / body : null;
    const wide = ls && rs && isVisible(ls) && isVisible(rs) ? Math.hypot((ls.x - rs.x) * w, (ls.y - rs.y) * h) : 0;
    const ankle = loose(lm, P.LEFT_ANKLE, P.RIGHT_ANKLE, h), wrist = loose(lm, P.LEFT_WRIST, P.RIGHT_WRIST, h), knees = loose(lm, P.LEFT_KNEE, P.RIGHT_KNEE, h);
    return {
        // 畫面的 y 往下：肩膀在髖部上面時 shoulder.y − hip.y 是負的
        tilt: Math.atan2(Math.abs(shoulder.x - hip.x), hip.y - shoulder.y) * 180 / Math.PI,
        knee: knee.mean, hip: hipAngle.mean, elbow: elbow.mean, hipDiff: hipAngle.diff,
        hipY: hip.y, shoulderY: shoulder.y, wristY: wrist.y, spread,
        scale: Math.max(body, WIDE * wide),
        legs: ankle.y === null ? null : ankle.y - hip.y, hands: wrist.y === null ? null : wrist.y - shoulder.y,
        // 左邊減右邊，留正負號：只有「誰高」換了邊，或從一樣高變成一高一低時才會變
        kneeTurn: knees.turn, ankleTurn: ankle.turn, step: ankle.turn === null ? null : (la.x - ra.x) * w
    };
}
// 左右兩個點（可信度放寬）：y 看得到的平均高度、turn 左邊比右邊低多少（兩邊都看得到才有）；像素
function loose(lm, a, b, h) {
    const ok = q => !!q && finite(q.x) && finite(q.y) && q.visibility >= LOOSE;
    const seen = [lm[a], lm[b]].filter(ok);
    return { y: seen.length ? seen.reduce((s, q) => s + q.y, 0) / seen.length * h : null, turn: seen.length === 2 ? (lm[a].y - lm[b].y) * h : null };
}

// 一段時間的特徵：samples 是 [{ t（毫秒）, v（frameValues 的結果或 null） }]，照時間排好
// 資料不夠（不到 2.7 秒、看得到人的格子不到 7 成）回傳 null；看不到的數字（例如整段都看不到手肘）是 null
export function windowFeatures(samples) {
    if (!Array.isArray(samples) || samples.length < 2) return null;
    const span = samples[samples.length - 1].t - samples[0].t;
    if (!(span >= WINDOW_MS * MIN_SPAN)) return null;
    const seen = samples.filter(s => s && s.v);
    if (seen.length < samples.length * MIN_PRESENT) return null;
    const list = key => seen.map(s => s.v[key]).filter(finite);
    const mean = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
    const at = (a, q) => (a.length ? [...a].sort((x, y) => x - y)[Math.round((a.length - 1) * q)] : null);
    const range = a => (a.length ? at(a, 0.95) - at(a, 0.05) : null);
    const from = samples[samples.length - 1].t - END_MS, last = key => mean(seen.filter(s => s.t >= from).map(s => s.v[key]).filter(finite));
    const scale = mean(list('scale'));
    const deg = v => (v === null ? null : round1(v)), part = v => (v === null || !(scale > 0) ? null : round3(v / scale));
    const spread = mean(list('spread'));
    return {
        tilt: deg(mean(list('tilt'))), tiltRange: deg(range(list('tilt'))), tiltEnd: deg(last('tilt')),
        knee: deg(mean(list('knee'))), kneeRange: deg(range(list('knee'))), hip: deg(mean(list('hip'))),
        elbow: deg(mean(list('elbow'))), elbowRange: deg(range(list('elbow'))),
        hipDiff: deg(mean(list('hipDiff'))), hipDiffMax: deg(at(list('hipDiff'), 0.95)),
        spread: spread === null ? null : round3(spread), step: part(range(list('step'))),
        hipMove: part(range(list('hipY'))), shoulderMove: part(range(list('shoulderY'))), handsMove: part(range(list('wristY'))),
        legs: part(mean(list('legs'))), legsMin: part(at(list('legs'), 0.05)), legsEnd: part(last('legs')), hands: part(mean(list('hands'))),
        kneeGap: part(at(list('kneeTurn').map(Math.abs), 0.95)), kneeTurn: part(range(list('kneeTurn'))), ankleTurn: part(range(list('ankleTurn')))
    };
}

// 模型檔被改壞（不是這個格式）就不猜
const valid = m => !!m && m.type === 'random-forest' && m.version === 1 && m.task === 'activity' && Array.isArray(m.trees) && m.trees.length > 0
    && Array.isArray(m.features) && m.features.join() === ACTIVITY_FEATURES.join() && Array.isArray(m.classes) && m.classes.join() === ACTIVITIES.join();
export const hasActivityModel = () => valid(MODEL);
// 模型的來歷（重播分析寫出來）：用了幾位真人；沒有真人的資料是示範
export function activitySource(model = MODEL) {
    const real = model && model.real, count = v => Number.isInteger(v) && v > 0;
    return real && count(real.people) && count(real.sessions)
        ? '模型用公開資料的真人（' + real.people + ' 位，加上 ' + real.sessions + ' 段錄影）和火柴人訓練' : '示範：模型是用合成資料訓練的，不是真人';
}

// 一段時間的特徵 → { label, confidence（投這一種的比例 0～1） }；沒有模型、特徵是 null 時回傳 null
export function guessActivity(features, model = MODEL) {
    if (!valid(model) || !features || typeof features !== 'object') return null;
    const { label, probs } = predictModel(model, features);
    return { label, confidence: Math.max(...probs) };
}

// 一格一格餵進來，每 0.5 秒猜一次（首頁、重播分析同一套，同一個錄影猜的一樣）
export class ActivityMeter {
    constructor(model = MODEL) {
        this.model = model;
        this.reset();
    }

    reset() {
        this.samples = [];
        this.next = -Infinity;
    }

    // p：pipeline.process 的結果（沒有人時 null）；timeMs：這一格的時間
    // 回傳 undefined：這一格不猜（還沒到 0.5 秒）；null：資料不夠；不然最近 3 秒的特徵（訓練時也用這個，和網站取的段一樣）
    features(p, timeMs) {
        if (!finite(timeMs)) return undefined;
        // 時間倒退（例如兩份錄製檔接在一起）：重新開始
        if (this.samples.length && timeMs < this.samples[this.samples.length - 1].t) this.reset();
        this.samples.push({ t: timeMs, v: frameValues(p) });
        while (this.samples.length > 1 && timeMs - this.samples[0].t > WINDOW_MS) this.samples.shift();
        if (timeMs < this.next) return undefined;
        this.next = timeMs + STEP_MS;
        return windowFeatures(this.samples);
    }

    // 同上，再猜：undefined 這一格不猜；null 猜不出來（資料不夠、沒有模型）；不然 { label, confidence, features }
    update(p, timeMs) {
        const features = this.features(p, timeMs);
        if (features === undefined) return undefined;
        const guess = features ? guessActivity(features, this.model) : null;
        return guess ? { ...guess, features } : null;
    }
}

// 畫面上的猜測（首頁）：同一個動作連續猜到 2 次（1 秒）才換上去，免得在兩個動作之間跳來跳去；
// 把握不到 6 成時寫「還不確定」。回傳 { label（null：還不確定）, confidence, like（這一次最像哪一個，不確定時也有，auto-mode.js 用）}，
// 看不到人、資料不夠時 null
export const SURE = 0.6;
export class ActivityDisplay {
    constructor() {
        this.reset();
    }

    reset() {
        this.shown = null;
        this.pending = null;
        this.count = 0;
    }

    // guess：ActivityMeter.update 的結果（undefined：這一格沒有猜，畫面不變）
    update(guess) {
        if (guess === undefined) return this.shown;
        if (guess === null) {
            this.reset();
            return null;
        }
        const label = guess.confidence >= SURE ? guess.label : null, like = guess.label;
        if (this.shown && label === this.shown.label) {
            this.shown = { label, confidence: guess.confidence, like };
            this.pending = null;
            this.count = 0;
            return this.shown;
        }
        this.count = this.pending === label ? this.count + 1 : 1;
        this.pending = label;
        if (!this.shown || this.count >= 2) {
            this.shown = { label, confidence: guess.confidence, like };
            this.pending = null;
            this.count = 0;
        } else this.shown = { ...this.shown, like };
        return this.shown;
    }
}

// 一段錄影（重播分析）：每 0.5 秒猜的結果統計成「各猜幾秒」，最多的在前面（休息放最後）
// guesses：[{ label, confidence } 或 null]；回傳 { total（秒）, list: [{ label, seconds }], top（最多的動作，不算休息；沒有時 null） }
export function activitySummary(guesses) {
    const counts = new Map(ACTIVITIES.map(a => [a, 0]));
    let total = 0;
    for (const g of Array.isArray(guesses) ? guesses : []) {
        if (!g || !counts.has(g.label) || !(g.confidence >= SURE)) continue;
        counts.set(g.label, counts.get(g.label) + 1);
        total++;
    }
    const list = ACTIVITIES.map(label => ({ label, seconds: counts.get(label) * STEP_MS / 1000 })).filter(x => x.seconds > 0)
        .sort((a, b) => (a.label === 'stand') - (b.label === 'stand') || b.seconds - a.seconds);
    const moving = list.filter(x => x.label !== 'stand');
    return { total: total * STEP_MS / 1000, list, top: moving.length ? moving[0].label : null };
}
