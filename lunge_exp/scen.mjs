import { pathToFileURL } from 'node:url'; const { FrontCounter, HIP_RULES } = await import(pathToFileURL(process.argv[2] + '/js/analysis/front-count.js').href);
const PHONES = { 地上: [0.2, 12], 椅子上: [0.5, 5], 桌上: [1, 0], 櫃子上: [1.5, -12] };
function person({ d, dip = 0, lean = 0, kick = 0, step = 0 }, [h, deg]) {
    const a = deg * Math.PI / 180, hip = 0.92 - dip, chest = [hip + 0.5 * Math.cos(lean), d - 0.5 * Math.sin(lean)];
    const body = { 11: [-0.18, ...chest], 12: [0.18, ...chest], 23: [-0.1, hip, d], 24: [0.1, hip, d], 27: [-0.12, 0.08 + kick, d - step], 28: [0.12, 0.08 + step * 0.1, d + step] };
    const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0.9 }));
    for (const [i, [x, y, z]] of Object.entries(body)) {
        const up = y - h, deep = z * Math.cos(a) + up * Math.sin(a), q = 0.5 - 0.9 * (up * Math.cos(a) - z * Math.sin(a)) / deep;
        lm[i] = { x: 0.5 + 1.2 * x / deep, y: q, visibility: q > 1.02 || q < -0.02 ? 0.2 : 0.95 };
    }
    return lm;
}
const half = u => (1 - Math.cos(Math.PI * u)) / 2, hump = u => (1 - Math.cos(2 * Math.PI * u)) / 2;
const stand = (d, sec) => [sec, () => ({ d })];
const walk = (a, b, sec) => [sec, u => ({ d: a + (b - a) * u, step: 0.15 * Math.sin(u * 12) })];
const rep = (d, sec = 1.6, lean = 0.6) => [sec, u => ({ d, dip: 0.42 * hump(u), lean: lean * hump(u) })];
const lunge = (d, side) => [2, u => ({ d: d - 0.3 * hump(u), dip: 0.3 * hump(u), step: side * 0.4 * hump(u) })];
const times = (n, f) => Array.from({ length: n }, (_, i) => f(i)).flat();
// script：一段一段 [幾秒, u（0～1）→ 姿勢]；加上偵測的小晃動（固定的亂數，每次一樣）
function act(workout, phone, script, fps = 30) {
    let seed = 11, t = 0, n = 0;
    const shake = () => ((seed = seed * 16807 % 2147483647) / 2147483647 - 0.5) * 0.006;
    const c = new FrontCounter(HIP_RULES[workout]); const at = [];
    for (const [sec, f] of script) for (let k = 1; k <= Math.round(sec * fps); k++) {
        const lm = person(f(k / Math.round(sec * fps)), phone);
        for (const q of lm) { q.x += shake(); q.y += shake(); }
        const r = c.update(lm, t += 1000 / fps).rep; if (r) { n++; at.push((r.start / 1000).toFixed(1) + '~' + (r.end / 1000).toFixed(1)); }
    }
    globalThis.AT = at.join(' '); return n;
}

function everywhere(name, w, want, script) { const L = []; for (const [k, p] of Object.entries(PHONES)) for (const f of [30, 15]) { const n = act(w, p, script, f); L.push(n === want ? 'OK' : `【${k} ${f} 格 ${n}／${want}：${AT}】`); } console.log(name, w, L.join(' ')); }
{ console.log('## 正面也數：按了開始從手機旁邊走到定位再做，第一下就數得到（手機放四種高度）');
    const go = [stand(1.2, 1), walk(1.2, 3, 2.5)];
    everywhere('停一下再蹲', 'squat', 5, [...go, stand(3, 0.6), ...times(5, () => [rep(3), stand(3, 0.3)])]);
    everywhere('走到就連續蹲', 'squat', 8, [...go, ...times(8, () => [rep(3)]), stand(3, 1)]);
    everywhere('停一下再做弓箭步', 'lunge', 6, [...go, stand(3, 0.6), ...times(6, i => [lunge(3, i % 2 ? 1 : -1), stand(3, 0.3)])]);
    everywhere('從遠的地方走近再蹲', 'squat', 5, [stand(5, 1), walk(5, 3, 2.5), stand(3, 0.6), ...times(5, () => [rep(3), stand(3, 0.3)])]);
}

{ console.log('## 正面也數：走來走去、踢腿、只蹲一點點都不算');
    const pace = [stand(3, 1), ...times(3, () => [walk(3, 1.5, 2), walk(1.5, 3, 2)]), stand(3, 1)];
    const kicks = [stand(3, 1), ...times(6, () => [[1, u => ({ d: 3, kick: 0.45 * hump(u) })], stand(3, 0.3)])];
    for (const w of ['squat', 'lunge']) {
        everywhere('走來走去', w, 0, pace);
        everywhere('踢腿', w, 0, kicks);
    }
    everywhere('蹲 12 公分', 'squat', 0, [stand(3, 1), ...times(5, () => [[1.5, u => ({ d: 3, dip: 0.12 * hump(u) })], stand(3, 0.3)])]);
}

{ console.log('## 正面也數：蹲到底停 4 秒、上身很前傾，不會被當成站在比較遠的地方；每一下往前移一點也照樣數');
    const hold = lean => [[1, u => ({ d: 3, dip: 0.42 * half(u), lean: lean * half(u) })], [4, () => ({ d: 3, dip: 0.42, lean })],
        [1, u => ({ d: 3, dip: 0.42 * (1 - half(u)), lean: lean * (1 - half(u)) })], stand(3, 1)];
    everywhere('停 4 秒', 'squat', 3, [stand(3, 1), ...times(3, () => hold(0.9))]);
    everywhere('往前移', 'squat', 8, [stand(3.4, 1), ...times(8, i => [[1.5, u => ({ d: 3.4 - 0.12 * (i + u), dip: 0.42 * hump(u), lean: 0.6 * hump(u) })]]), stand(2.44, 1)]);
}

