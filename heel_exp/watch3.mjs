// 第三版：樣板用最近 1.2 秒裡膝蓋最直的那一刻；一下裡影像確認過 N 次有轉就不再否決
import { bank, angle } from './grad.mjs'; const E = (k, d) => +(process.env[k] || d);
export const RULE = { flat: E('FLAT', 7.5), same: E('SAME', 0.6), from: 0.08, everyMs: 200, keepMs: 1200, need: E('NEED', 1) };
export function makeWatch({ P, isVisible, poseSide, HEEL_BASE, HEEL_SPREAD }) { let list = [], sure = 0, down = null, lastLook = -1e9, last = null;
    return { update(pose, frame, t) { if (!pose || !frame) return null; const side = poseSide(pose), at = k => pose.landmarks[P[side + '_' + k]], knee = pose.angles[side + '_KNEE'];
        if (knee === null || knee === undefined || ![at('HEEL'), at('ANKLE'), at('KNEE')].every(isVisible) || (pose.view && (pose.view.view === 'front' || pose.view.spread >= HEEL_SPREAD))) return null;
        const { img, w, h } = frame, px = q => ({ x: q.x * w, y: q.y * h }), H = px(at('HEEL')), Tt = px(at('FOOT_INDEX')), K = px(at('KNEE')), A = px(at('ANKLE')), shank = Math.hypot(K.x - A.x, K.y - A.y);
        if (knee > HEEL_BASE.standKnee) { if (down) { list = []; down = null; } sure = 0; if (list.length && (list[0].side !== side || t < list.at(-1).t)) list = []; if (!list.length || t - list.at(-1).t >= RULE.everyMs) if (shank >= 1 && Math.abs(Tt.x - H.x) > 0.2 * shank) list.push({ side, t, knee, y: H.y, shank, b: bank(img, w, h, H, Tt, shank) }); while (list.length && t - list[0].t > RULE.keepMs) list.shift(); return null; }
        if (!down) down = list.length ? list.reduce((a, b) => (b.knee > a.knee + 1 ? b : a)) : null; const k = down; if (!k || k.side !== side) return null; if ((k.y - H.y) / k.shank < RULE.from && !sure) return null; if (sure >= RULE.need) return null;
        const a = angle(k.b, img, w, h); if (a.s >= RULE.same && a.A >= RULE.flat) sure++; return { flat: sure < RULE.need && a.s >= RULE.same && a.A < RULE.flat, A: +a.A.toFixed(1), s: +a.s.toFixed(2), s0: +a.s0.toFixed(2) }; } }; }
