// 手機放多高，量到的角度最準（12/27，docs/phone-placement.md「放多高」）：模擬的人＋針孔鏡頭，沒有雜訊，只看幾何
//   人一定不會站得剛剛好正側面。手機放得越高，身體稍微轉一點，膝蓋比屁股靠近（或遠離）手機，在畫面上就會偏低（偏高），量到的大腿跟著差好幾度；
//   蹲到最低時大腿離地約 45～50 公分，手機放在一樣的高度（椅面）平平地看過去，轉一點也不會差
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { lunge, shoot, squat, BONE } from './person.mjs';
import { LANDMARKS } from '../js/skeleton/landmarks.js';

const KEYS = LANDMARKS.map(([key]) => key), W = 480, H = 640, deg = r => r * 180 / Math.PI;
// 畫面上的點（像素）；yaw：0 正側面，正的是往手機這邊轉；pitch：手機往後仰幾度（靠在椅背上）
const seen = (pose, h, d, yaw, pitch = 0) => Object.fromEntries(shoot(pose, { x: 0, z: d, yaw }, { h, pitch }, { noise: 0 }).map(([x, y], i) => [KEYS[i], [x * W, y * H]]));
const angle = (a, b, c) => { const u = a.map((x, i) => x - b[i]), v = c.map((x, i) => x - b[i]); return deg(Math.acos(u.reduce((s, x, i) => s + x * v[i], 0) / Math.hypot(...u) / Math.hypot(...v))); };
// 靠近手機那一側（面向畫面右邊時是右腳）的大腿離水平幾度、弓箭步前膝幾度：畫面上的減真的
const thigh = (knee, h, d, yaw, pitch) => {
    const pose = squat({ knee }), p = seen(pose, h, d, yaw, pitch), true3d = deg(Math.asin((pose.RIGHT_HIP[1] - pose.RIGHT_KNEE[1]) / Math.hypot(...pose.RIGHT_HIP.map((x, i) => x - pose.RIGHT_KNEE[i]))));
    return deg(Math.atan2(p.RIGHT_KNEE[1] - p.RIGHT_HIP[1], Math.abs(p.RIGHT_HIP[0] - p.RIGHT_KNEE[0]))) - true3d;
};
const frontKnee = (h, d, yaw) => { const pose = lunge({ u: 1, front: 'RIGHT' }), k = ['RIGHT_HIP', 'RIGHT_KNEE', 'RIGHT_ANKLE'], p = seen(pose, h, d, yaw); return angle(...k.map(n => p[n])) - angle(...k.map(n => pose[n])); };
export const HEIGHTS = [['地上', 0.2], ['椅子上', 0.45], ['矮桌', 0.6], ['書桌', 0.75], ['腰', 1], ['櫃子上', 1.5]];
const one = x => { const r = Math.round(x * 10) / 10; return (r > 0 ? '+' : r < 0 ? '−' : '') + Math.abs(r) + '°'; };

test('放在椅子的高度，身體轉 20° 以內，深蹲的大腿最多差 2.5°；放在腰的高度會差到 6°，櫃子上更多', () => {
    const worst = h => Math.max(...[60, 75, 90].flatMap(knee => [2.5, 3].flatMap(d => [-20, -10, 0, 10, 20].map(yaw => Math.abs(thigh(knee, h, d, yaw))))));
    assert.ok(worst(0.45) < 2.5, '椅子 ' + worst(0.45).toFixed(1));
    assert.ok(worst(1) > 5 && worst(1.5) > 9, '腰 ' + worst(1).toFixed(1) + '、櫃子 ' + worst(1.5).toFixed(1));
    // 靠在椅背上會往後仰一點：仰 15° 也一樣準（大腿和手機一樣高，仰不仰都是平平地看過去）
    const lean = Math.max(...[-20, 0, 20].map(yaw => Math.abs(thigh(90, 0.45, 3, yaw, 15))));
    assert.ok(lean < 3, '仰 15°：' + lean.toFixed(1));
    const lungeWorst = h => Math.max(...[2.5, 3].flatMap(d => [-20, -10, 0, 10, 20].map(yaw => Math.abs(frontKnee(h, d, yaw)))));
    assert.ok(lungeWorst(0.45) < 2 && lungeWorst(0.6) < 1.5 && lungeWorst(1) > 3, [0.45, 0.6, 1].map(h => lungeWorst(h).toFixed(1)).join(' '));
    // 為什麼是這個高度：蹲到最低時，大腿中間離地幾公分
    const low = squat({ knee: 60 }), mid = (low.RIGHT_HIP[1] + low.RIGHT_KNEE[1]) / 2;
    assert.ok(mid > 0.4 && mid < 0.52 && BONE.thigh === 0.43, String(mid));
});

test('椅子的高度，站 2 公尺還拍得到眼睛和腳踝（手機立直）', () => {
    const p = seen(squat(), 0.45, 2, 0);
    assert.ok(p.NOSE[1] > 0 && p.LEFT_EYE[1] > 0 && Math.max(p.LEFT_ANKLE[1], p.RIGHT_ANKLE[1], p.RIGHT_FOOT_INDEX[1]) < H, JSON.stringify([p.NOSE, p.RIGHT_ANKLE]));
});

test('docs/phone-placement.md 的表是這樣算的（站 3 公尺，蹲到大腿還差 25°）', async () => {
    const doc = await readFile(new URL('../docs/phone-placement.md', import.meta.url), 'utf8');
    for (const [name, h] of HEIGHTS) {
        const cells = [0, 10, 20, -20].map(yaw => one(thigh(90, h, 3, yaw))), row = '| ' + name + '（' + (h < 1 ? Math.round(h * 100) + ' 公分' : h + ' 公尺') + '） | ' + cells.join(' | ') + ' |';
        assert.ok(doc.includes(row), '要有這一列：' + row);
    }
});

test('網站、說明、README 都叫人放在椅子的高度，不再說腰的高度', async () => {
    const read = f => readFile(new URL('../' + f, import.meta.url), 'utf8'), all = await Promise.all(['index.html', 'help.html', 'README.md', 'js/analysis/empty-set.js'].map(read));
    for (const [i, text] of all.entries()) {
        assert.doesNotMatch(text, /、腰的高度|大約腰的高度|放在腰的高度(?!會?差)|高度約在腰/, '第 ' + (i + 1) + ' 個檔案');
        assert.match(text, /椅子上/);
    }
});
