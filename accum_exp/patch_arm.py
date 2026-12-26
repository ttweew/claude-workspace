import sys
p=sys.argv[1]+'/tools/real-activity.mjs'; s=open(p,encoding='utf-8').read()
s=s.replace("export const KINDS = ['set', 'rest', 'hold', 'sim', 'split'];","export const KINDS = ['set', 'rest', 'hold', 'sim', 'split', 'arms'];")
fn='''
// 真人的深蹲、弓箭步，手換個位置（12/27）：手放哪裡不影響是哪個動作，可是公開資料的人大多手往前伸，手垂著蹲的人就認不出來
//   how：垂著、叉腰、抱胸。身體、腿、AI 的雜訊都是真人的，只有手肘、手腕照肩膀和屁股的位置重放，再加一點晃動。長度照這份錄影最長的軀幹
export const ARMS = ['垂著', '叉腰', '抱胸'];
export function rearm(frames, how, aspect, rnd) {
    const mid = (r, a, b) => ({ x: (r[a].x + r[b].x) / 2, y: (r[a].y + r[b].y) / 2 }), seen = frames.filter(f => f.raw), normal = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
    const long = seen.map(f => { const s = mid(f.raw, P.LEFT_SHOULDER, P.RIGHT_SHOULDER), h = mid(f.raw, P.LEFT_HIP, P.RIGHT_HIP); return Math.hypot((s.x - h.x) * aspect, s.y - h.y); }).sort((a, b) => a - b), T = long[Math.floor(long.length * 0.95)];
    if (!T) return null;
    const turn = seen.map(f => f.raw[P.LEFT_FOOT_INDEX].x - f.raw[P.LEFT_HEEL].x + f.raw[P.RIGHT_FOOT_INDEX].x - f.raw[P.RIGHT_HEEL].x).sort((a, b) => a - b)[seen.length >> 1], ahead = turn >= 0 ? 1 : -1;
    const swing = u => 0.02 + 0.06 * u, size = swing(rnd()), sway = { LEFT: [0, 0, 0, 0], RIGHT: [0, 0, 0, 0] }, tilt = { LEFT: 0.12 * rnd() - 0.04, RIGHT: 0.12 * rnd() - 0.04 };
    return frames.map(f => {
        if (!f.raw) return f;
        const raw = f.raw.map(q => ({ ...q })), s0 = mid(raw, P.LEFT_SHOULDER, P.RIGHT_SHOULDER), h0 = mid(raw, P.LEFT_HIP, P.RIGHT_HIP);
        for (const side of ['LEFT', 'RIGHT']) {
            const w = sway[side].map((v, i) => (sway[side][i] = v * 0.9 + 0.44 * size * normal())), s = raw[P[side + '_SHOULDER']], h = raw[P[side + '_HIP']], out = (s.x - s0.x) * aspect;
            const wide = Math.abs(out) > 0.12 * T, o = wide ? Math.sign(out) : -ahead;      // 看得到兩邊肩膀：手肘往外；側面：手肘往後
            let e, a;
            if (how === '垂著') { e = [out * 0.15 + tilt[side] * 0.6 * T, 0.56 * T]; a = [out * 0.2 + tilt[side] * 1.1 * T, 1.06 * T]; }
            else if (how === '叉腰') { const y = (h.y - s.y), x = (h.x - s.x) * aspect; a = [x + o * 0.06 * T, y - 0.08 * T]; e = [x / 2 + o * 0.34 * T, y * 0.5]; }
            else { const x = (h0.x - s0.x) * aspect, y = h0.y - s0.y; a = [-out * 0.9 + x * 0.35 + ahead * (wide ? 0 : 0.2 * T), y * 0.35]; e = [out * 0.2 + x * 0.55 + ahead * (wide ? 0 : 0.12 * T), y * 0.6]; }
            for (const [k, v, i] of [['_ELBOW', e, 0], ['_WRIST', a, 2]]) { const q = raw[P[side + k]]; raw[P[side + k]] = { ...q, x: s.x + (v[0] + w[i] * T) / aspect, y: s.y + v[1] + w[i + 1] * T, visibility: Math.max(q.visibility, 0.7) }; }
        }
        return { ...f, raw };
    });
}
'''
a=s.index("async function readRecording(path)"); s=s[:a]+fn.lstrip('\n')+'\n'+s[a:]
s=s.replace("        if (j.l === 'lunge') for (const how of SPLITS) {","        if (j.k === 'set' && j.l !== 'pushup') { const again = rearm(p.frames, ARMS[rows.length % 3], W / H, random(rows.length + 7)); if (again) add('arms', j.l, within(windowsOfFrames(again, W, H), from, to, every * ARM_EVERY)); }\n        if (j.l === 'lunge') for (const how of SPLITS) {")
s=s.replace("export const SPLITS =","const ARM_EVERY = +(process.env.ARM_EVERY || 2);\nexport const SPLITS =")
open(p,'w',encoding='utf-8').write(s)
