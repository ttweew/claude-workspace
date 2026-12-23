// 身體一直線（hipSag，正的＝腰往下、負的＝屁股往上；1 ＝ 肩到腳踝的長度，約 130 公分）：
//   EC3D 的棒式（三種標籤）、真人伏地挺身撐在上面不動的時候（手肘 ≥ 150°，拿來當棒式的替身）
import { analyzeRecording, parseRecording, pose, ec, men, q, S, W } from './lib.mjs';
import { readFileSync, readdirSync } from 'node:fs';
const { hipSag } = await import(W + '/js/analysis/form.js'); const { poseSide } = await import(W + '/js/skeleton/landmarks.js');
const { ANGLE_KEYS, VIEW_CODES } = await import(W + '/js/data/replay-core.js');
const med = a => q(a.filter(Number.isFinite), .5), cm = v => Math.round(v * 130 * 10) / 10;
const show = (name, l) => console.log(name.padEnd(34), String(l.length).padStart(4), '中位數', [.05, .25, .5, .75, .95].map(p => cm(q(l, p))).join(' / '), '公分');
function sags(r, w, h, ok) { const out = []; let side = 'LEFT'; for (let i = 0; i < r.n; i++) { const lm = pose(r, i); if (!lm) continue; const p = { landmarks: lm, width: w, height: h }; side = poseSide(p, side) || side; if (!ok(i, lm, side)) continue; const s = hipSag(p, side); if (s !== null) out.push(s); } return out; }
{   const by = new Map();
    for (const s of JSON.parse(readFileSync(S + '/ec3d-data2/ec3d.json', 'utf8')).sequences) {
        if (s.exercise !== 'PLANK' && s.exercise !== 'Plank' && !/plank/i.test(s.exercise)) continue; if (ec.checkSequence(s)) continue;
        const r = await analyzeRecording(ec.toRecording(s, { mirror: false }), ec.VIEW.width, ec.VIEW.height, { workout: 'plank' });
        const v = med(sags(r, ec.VIEW.width, ec.VIEW.height, () => true)); const k = s.label + ' ' + ({ 1: '做對', 7: '腰往下凹', 8: '拱背、屁股高' }[s.label] || ''); if (!by.has(k)) by.set(k, []); by.get(k).push(v); }
    for (const [k, l] of by) show('EC3D 棒式 ' + k, l);
}
const E = ['LEFT_ELBOW', 'RIGHT_ELBOW'].map(k => ANGLE_KEYS.indexOf(k)), A = ANGLE_KEYS.length;
const top = r => (i, lm, side) => { const e = r.angles[i * A + E[side === 'LEFT' ? 0 : 1]], sh = lm[side === 'LEFT' ? 11 : 12], an = lm[side === 'LEFT' ? 27 : 28]; return e >= 150 && VIEW_CODES[r.view[i]] === 'side' && Math.abs(sh.x - an.x) * r.width > 1.5 * Math.abs(sh.y - an.y) * r.height; };
const groups = {};
const dirM = S + '/datasets/mendeley/rec/';
for (const name of readdirSync(dirM).sort()) { if (!/push_up_(good|bad)_side_[AB]\.json$/.test(name)) continue; const info = men.parseName(name); if (!info || men.misfiled(info)) continue;
    const rec = parseRecording(readFileSync(dirM + name, 'utf8')), w = rec.meta.videoWidth, h = rec.meta.videoHeight, r = await analyzeRecording(rec, w, h, { workout: 'pushup' });
    const l = sags(r, w, h, top(r)); if (l.length < 8) continue; const k = 'Mendeley 伏地挺身 ' + (info.quality === 'good' ? '做對 ' : '做錯 ') + (info.side === 'A' ? 'MediaPipe' : 'YOLO'); (groups[k] ||= []).push({ m: med(l), sp: (q(l, .9) - q(l, .1)) / 2 }); }
for (const [k, l] of Object.entries(groups)) { show(k + '（每支）', l.map(x => x.m)); console.log('   同一支影片裡上下晃（10～90% 的一半）', cm(med(l.map(x => x.sp))), '公分'); }
