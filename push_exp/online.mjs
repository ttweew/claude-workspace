// 邊做邊數：看肩膀離手腕多高，從最高點掉下去、再回來算一下
import { pt, pctl } from './lib.mjs';
const near = (q, m) => q.x >= -m && q.x <= 1 + m && q.y >= -m && q.y <= 1 + m;
export const DEFAULT = { drop: .3, back: .5, smooth: 5, windowMs: 20000, min: 15, minMs: 500, maxMs: 12000, hands: Infinity, vis: .65, margin: .1, floor: true, legV: .5, ankle: -.1, knee: -.2, hip: .3 };
export class Swing {
    constructor(o = {}) { this.o = { ...DEFAULT, ...o }; this.recent = []; this.hist = []; this.down = false; this.peak = null; this.valley = null; this.trace = []; }
    legs(row) { const m = (i, j) => { const p = pt(row, i), q = pt(row, j), v = [p, q].filter(x => x.v >= this.o.legV); return v.length ? v.reduce((s, x) => s + x.y, 0) / v.length : null; }; return { ankle: m(27, 28), knee: m(25, 26), hip: m(23, 24) }; }
    // 這一下裡「手腕比腳踝（膝蓋、屁股）低多少 ÷ H0」的中位數；看得到的格子要過半才用那個部位
    onFloor(part, h0) {
        const o = this.o;
        for (const k of ['ankle', 'knee', 'hip']) { const v = part.filter(x => x.leg[k] !== null).map(x => (x.w - x.leg[k]) / h0).sort((a, b) => a - b); if (v.length * 2 >= part.length) return { k, v: v[v.length >> 1], ok: v[v.length >> 1] >= o[k] }; }
        return { k: null, v: null, ok: false };
    }
    update(row, t) {
        const o = this.o; if (!row) return null;
        const a = pt(row, 11), b = pt(row, 12), ws = [pt(row, 15), pt(row, 16)].filter(q => q.v >= o.vis && near(q, o.margin));
        if (a.v < o.vis || b.v < o.vis || !near(a, 0) || !near(b, 0) || !ws.length) return null;
        const w = ws.reduce((s, q) => s + q.y, 0) / ws.length, s = (a.y + b.y) / 2;
        this.recent.push([w - s, w, s]); if (this.recent.length > o.smooth) this.recent.shift();
        const avg = i => this.recent.reduce((x, r) => x + r[i], 0) / this.recent.length, h = avg(0), wy = avg(1), sy = avg(2);
        this.hist.push({ t, h }); while (this.hist[0].t < t - o.windowMs) this.hist.shift();
        this.trace.push({ t, wy, sy, w, leg: this.legs(row) }); while (this.trace[0].t < t - o.windowMs) this.trace.shift();
        if (this.hist.length < o.min) return null;
        const h0 = pctl(this.hist.map(x => x.h).sort((x, y) => x - y), .95); if (!(h0 > 0)) return null;
        if (!this.down) {
            if (!this.peak || h >= this.peak.h) this.peak = { h, t };
            else if (h < this.peak.h - o.drop * h0) { this.down = true; this.valley = { h, t }; }
            return null;
        }
        if (h < this.valley.h) { this.valley = { h, t }; return null; }
        if (h <= this.valley.h + Math.max(o.drop * h0, o.back * (this.peak.h - this.valley.h))) return null;
        const rep = { start: this.peak.t, bottom: this.valley.t, end: t, drop: (this.peak.h - this.valley.h) / h0, h0 };
        // 手撐著不動：這一下裡手腕上下動多少、肩膀上下動多少
        const part = this.trace.filter(x => x.t >= rep.start && x.t <= t), range = k => Math.max(...part.map(x => x[k])) - Math.min(...part.map(x => x[k]));
        rep.hands = range('wy') / Math.max(1e-6, range('sy'));
        this.down = false; this.peak = { h, t }; this.valley = null;
        rep.floor = this.onFloor(part, h0);
        const ms = rep.end - rep.start; if (ms < o.minMs || ms > o.maxMs || rep.hands > o.hands || (o.floor && !rep.floor.ok)) return null;
        return rep;
    }
}
export function run(d, o) { const c = new Swing(o), out = []; for (let i = 0; i < d.pts.length; i++) { const r = c.update(d.pts[i], d.t[i]); if (r) out.push(r); } return out; }
