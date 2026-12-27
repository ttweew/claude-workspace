// 找錯人的時候，把現在跟的那一塊塗掉、再找一次（12/27 試作）：純計算，不碰畫布和模型
//   每一格：plan() 說這一格要給 AI 看什麼 → AI 的結果交給 take() → 回傳網站要用的點
export const LOOK = { HIDDEN_MS: 3000, STILL_MS: 4000, STILL_MOVE: 0.12, BIGGER: 1.25, PAD: 0.18, PAINT: 3, BACK: 2, GAPS_MS: [0, 5000, 10000, 20000] };
const L = { ls: 11, rs: 12, lh: 23, rh: 24, lk: 25, rk: 26, la: 27, ra: 28, lw: 15, rw: 16 };
const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
export function shape(lm, w, h) {
  if (!lm) return null; const px = p => ({ x: p.x * w, y: p.y * h }), s = mid(px(lm[L.ls]), px(lm[L.rs])), hip = mid(px(lm[L.lh]), px(lm[L.rh])), torso = Math.hypot(s.x - hip.x, s.y - hip.y);
  const legs = Math.max(Math.min(lm[L.lk].visibility, lm[L.la].visibility), Math.min(lm[L.rk].visibility, lm[L.ra].visibility)) >= 0.5; let x0 = 1, y0 = 1, x1 = 0, y1 = 0; for (const p of lm) { if (p.visibility < 0.3) continue; x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
  const width = Math.hypot((lm[L.ls].x - lm[L.rs].x) * w, (lm[L.ls].y - lm[L.rs].y) * h); return { torso: Math.max(torso, width), s, hip, wr: [px(lm[L.lw]), px(lm[L.rw])], knee: mid(px(lm[L.lk]), px(lm[L.rk])), legs, box: x1 > x0 ? [x0, y0, x1, y1] : null };
}
export class LookAround {
  constructor(o = {}) { this.o = { ...LOOK, ...o }; this.reset(); }
  reset() { this.done = false; this.tries = 0; this.nextAt = 0; this.hiddenSince = null; this.anchor = null; this.stillSince = null; this.mode = 'watch'; this.log = []; }
  // 做完第一下：跟的就是在運動的人，不再查
  confirmed() { this.done = true; }
  // 這一格給 AI 看什麼：{ kind: 'all' | 'without' | 'only', box }
  plan() { return this.mode === 'watch' ? { kind: 'all' } : { kind: this.mode, box: this.box }; }
  take(lm, t, w, h) {
    const o = this.o, now = shape(lm, w, h);
    if (this.mode === 'without') { this.left--; if (this.left > 0 && !(this.left < o.PAINT - 1 && now)) return this.held; const better = now && now.torso >= o.BIGGER * this.size && now.box; this.log.push([Math.round(t), this.why, Math.round(this.size), now ? Math.round(now.torso) : 0, better ? '換' : '不換']);
      if (better) { this.mode = 'watch'; this.hiddenSince = this.anchor = this.stillSince = null; this.nextAt = t + o.GAPS_MS[Math.min(this.tries, o.GAPS_MS.length - 1)]; return lm; } this.mode = 'only'; this.left = o.BACK; return this.held; }
    if (this.mode === 'only') { if (--this.left <= 0) { this.mode = 'watch'; this.nextAt = t + o.GAPS_MS[Math.min(this.tries, o.GAPS_MS.length - 1)]; this.hiddenSince = null; this.stillSince = null; this.anchor = null; } return now ? lm : this.held; }
    if (this.done || !now) { if (!now) { this.hiddenSince = null; this.stillSince = null; this.anchor = null; } return lm; }
    if (now.legs) this.hiddenSince = null; else this.hiddenSince ??= t;
    const moved = a => Math.max(...[[a.s, now.s], [a.hip, now.hip], [a.knee, now.knee]].map(([p, q]) => Math.hypot(p.x - q.x, p.y - q.y))) / now.torso; if (!this.anchor || moved(this.anchor) > o.STILL_MOVE) { this.anchor = now; this.stillSince = t; }
    const hidden = this.hiddenSince !== null && t - this.hiddenSince >= o.HIDDEN_MS, still = t - this.stillSince >= o.STILL_MS;
    if ((hidden || still) && t >= this.nextAt && this.tries < o.GAPS_MS.length && now.box) { this.why = hidden ? '看不到腳' : '不動'; this.tries++; this.mode = 'without'; this.left = o.PAINT; this.size = now.torso; this.held = lm; const [x0, y0, x1, y1] = now.box, px = o.PAD * Math.max(x1 - x0, 0.05), py = o.PAD * Math.max(y1 - y0, 0.05); this.box = [Math.max(0, x0 - px), Math.max(0, y0 - py * 1.6), Math.min(1, x1 + px), Math.min(1, y1 + py)]; }
    return lm; }
}
