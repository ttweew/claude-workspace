// 試用的特徵：原本的 16 個 ＋ 從哪個方向拍都看得到的（膝蓋、腳踝一高一低，屁股離腳踝多高，手離肩膀多低）
import { pathToFileURL } from 'node:url'; import { join } from 'node:path';
const W = process.argv[2], imp = p => import(pathToFileURL(join(W, p)).href);
const { P, isVisible } = await imp('js/skeleton/landmarks.js'); const { frameValues, windowFeatures } = await imp('js/analysis/activity.js');
const fin = v => typeof v === 'number' && Number.isFinite(v), r3 = v => (v === null ? null : Math.round(v * 1000) / 1000);
const LOOSE = 0.5, ok = (q, v) => q && fin(q.x) && fin(q.y) && q.visibility >= v;
export function values2(p) {
    const v = frameValues(p); if (!v) return null;
    const lm = p.landmarks, w = p.width || 1, h = p.height || 1, at = i => ({ x: lm[i].x * w, y: lm[i].y * h });
    const ls = lm[P.LEFT_SHOULDER], rs = lm[P.RIGHT_SHOULDER];
    const wide = isVisible(ls) && isVisible(rs) ? Math.hypot((ls.x - rs.x) * w, (ls.y - rs.y) * h) : 0;
    const both = (a, b, least = LOOSE) => (ok(lm[a], least) && ok(lm[b], least) ? [at(a), at(b)] : null);
    const mid = (a, b, least = LOOSE) => { const q = [a, b].filter(i => ok(lm[i], least)).map(at); return q.length ? q.reduce((s, o) => s + o.y, 0) / q.length : null; };
    const k = both(P.LEFT_KNEE, P.RIGHT_KNEE), a = both(P.LEFT_ANKLE, P.RIGHT_ANKLE), wrist = mid(P.LEFT_WRIST, P.RIGHT_WRIST), ankle = mid(P.LEFT_ANKLE, P.RIGHT_ANKLE);
    v.scale = Math.max(v.body, 1.25 * wide); v.kneeGap = k ? Math.abs(k[0].y - k[1].y) : null; v.ankleGap = a ? Math.abs(a[0].y - a[1].y) : null;
    v.kneeTurn = k ? k[0].y - k[1].y : null; v.ankleTurn = a ? a[0].y - a[1].y : null; v.step = a ? a[0].x - a[1].x : null;
    v.legs = ankle === null ? null : ankle - v.hipY; v.hands = wrist === null ? null : wrist - v.shoulderY; v.wristY = wrist;
    return v;
}
const pct = (s, q) => s[Math.min(s.length - 1, Math.max(0, Math.round((s.length - 1) * q)))];
export function window2(samples) {
    const x = windowFeatures(samples); if (!x) return null;
    const seen = samples.filter(s => s.v), list = key => seen.map(s => s.v[key]).filter(fin), sorted = key => list(key).sort((a, b) => a - b);
    const scale = list('scale').reduce((a, b) => a + b, 0) / Math.max(1, seen.length), mean = a => (a.length ? a.reduce((p, q) => p + q, 0) / a.length : null);
    const span = key => { const s = sorted(key); return s.length < 5 ? null : pct(s, .95) - pct(s, .05); }, of = v => (v === null || !(scale > 0) ? null : r3(v / scale));
    const top = (key, q) => { const s = sorted(key); return s.length < 5 ? null : pct(s, q); };
    return { ...x, hipMove2: of(span('hipY')), shoulderMove2: of(span('shoulderY')), handsMove: of(span('wristY')), kneeRange2: r3(span('knee')), elbowRange2: r3(span('elbow')), hipRange2: r3(span('hip')),
        legs: of(mean(list('legs'))), legsMin: of(top('legs', .05)), kneeGap: of(top('kneeGap', .95)), kneeGapMid: of(mean(list('kneeGap'))), ankleGap: of(mean(list('ankleGap'))), kneeTurn: of(span('kneeTurn')), ankleTurn: of(span('ankleTurn')), step: of(span('step')), hipDiffMax: r3(top('hipDiff', .95)), kneeDiffMax: r3(top('kneeDiff', .95)), hands: of(mean(list('hands'))), handsMin: of(top('hands', .05)) };
}
export class Meter2 {
    constructor() { this.samples = []; this.next = -Infinity; }
    features(p, t) { this.samples.push({ t, v: values2(p) }); while (this.samples.length > 1 && t - this.samples[0].t > 3000) this.samples.shift(); if (t < this.next) return undefined; this.next = t + 500; return window2(this.samples); }
}
