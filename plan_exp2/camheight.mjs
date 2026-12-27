// 估每份側面影片的手機高度：站著的時候，近的腳踝在畫面上比遠的低多少（手機越高、差越多）
import { readFileSync, readdirSync, existsSync } from 'node:fs'; import { join } from 'node:path';
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/', W = S + 'wt_power/';
const { parseRecording } = await import(W + 'js/data/replay-core.js'), { P } = await import(W + 'js/skeleton/landmarks.js');
const med = l => { const b = l.filter(Number.isFinite).sort((a, b) => a - b); return b.length ? b[b.length >> 1] : NaN; };
const SHOULDER = 1.39, STANCE = 0.32;
function height(rec) {
    const { videoWidth: w, videoHeight: h } = rec.meta, f = Math.max(w, h) / 2 / Math.tan(32.5 * Math.PI / 180), out = [];
    for (const fr of rec.frames) { const p = fr.raw; if (!p) continue; const y = k => p[P[k]].y * h, x = k => p[P[k]].x * w, v = k => p[P[k]].visibility;
        if (['LEFT_ANKLE', 'RIGHT_ANKLE', 'LEFT_SHOULDER', 'RIGHT_SHOULDER', 'LEFT_HIP', 'RIGHT_HIP', 'LEFT_KNEE', 'RIGHT_KNEE'].some(k => !(v(k) > 0.4))) continue;
        const la = y('LEFT_ANKLE'), ra = y('RIGHT_ANKLE'), sh = (y('LEFT_SHOULDER') + y('RIGHT_SHOULDER')) / 2, an = (la + ra) / 2, body = an - sh, hip = (y('LEFT_HIP') + y('RIGHT_HIP')) / 2;
        if (body < 100 || (an - hip) / body < 0.55) continue;             // 站直的格子才算
        if (Math.abs(x('LEFT_SHOULDER') - x('RIGHT_SHOULDER')) / body > 0.12 || Math.abs(x('LEFT_ANKLE') - x('RIGHT_ANKLE')) / body > 0.15) continue;   // 正側面、兩腳並排
        const z = f * SHOULDER / body; out.push({ z, h: 0.08 + SHOULDER * Math.abs(la - ra) / body * z / STANCE, mid: (an - h / 2) / body * SHOULDER }); }
    return out.length > 15 ? { z: med(out.map(o => o.z)), h: med(out.map(o => o.h)), mid: med(out.map(o => o.mid)) } : null;
}
const show = (name, l) => { l = l.filter(Boolean); if (l.length) console.log(name, l.length + ' 段', '距離', med(l.map(x => x.z)).toFixed(1), '公尺', '手機高度（腳踝差）中間值', med(l.map(x => x.h)).toFixed(2), '範圍', [0.1, 0.9].map(q => l.map(x => x.h).sort((a, b) => a - b)[Math.floor(q * (l.length - 1))].toFixed(2)).join('～'), '｜假如放正：畫面中線在離地', med(l.map(x => x.mid + 0.08)).toFixed(2)); };
const M = S + 'datasets/mendeley/rec';
for (const side of ['side']) show('Mendeley ' + side, readdirSync(M).filter(n => new RegExp('_squat_(good|bad)_' + side + '_A\\.json$').test(n)).map(n => height(parseRecording(readFileSync(join(M, n), 'utf8')))));
const D = S + 'datasets/rehab24/';
show('REHAB24-6 側面', JSON.parse(readFileSync(D + 'sets.json')).filter(s => s.view === 'side' && existsSync(D + 'rec/' + s.name + '.json')).map(s => height(parseRecording(readFileSync(D + 'rec/' + s.name + '.json', 'utf8')))));
const MM = S + 'datasets/mmfit/';
for (const d of ['rec', 'rec2']) show('MM-Fit ' + d + ' 弓箭步、伏地挺身', readdirSync(MM + d).filter(n => /_(lunges)_\d+_A\.json$/.test(n)).map(n => height(parseRecording(readFileSync(join(MM + d, n), 'utf8')))));
