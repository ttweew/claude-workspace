// 用真人的誤差重算（MM-Fit 21 人、三組、沒有提示：一組裡每一下差 2.0°，第 3 組和第 1 組平均差 2.5°）：兩把尺各要幾個人才看得出來
import { luckChance } from '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/wt_power/js/data/trial-report.js';
let s = 20261228; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }, norm = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
const RUNS = +(process.argv[2] || 400), LINE = 5, SD_SET = 2.5 / Math.SQRT2, SD_REP = 2, OTHER = 0.1;
const set = mu => { const day = mu + SD_SET * norm(), l = Array.from({ length: 10 }, () => day + SD_REP * norm()); return { share: l.filter(v => v <= LINE && rnd() > OTHER).length / 10, deg: l.reduce((a, b) => a + Math.max(0, b), 0) / 10 }; };
for (const [who, base, spread] of [['平常不太練（平均差 20°，人和人差 12°）', 20, 12], ['普通（平均差 10°，人和人差 10°）', 10, 10], ['常健身（MM-Fit：平均 -1°，人和人差 7°）', -1, 7]]) for (const n of [8, 12, 16]) {
    const row = [];
    for (const gain of [0, 5, 8, 12]) { let a = 0, b = 0, up = 0, dn = 0;
        for (let r = 0; r < RUNS; r++) {
            // 提示的效果每個人不一樣（平均 gain，差一半）；已經夠低的人不會再低
            const one = coached => { const mu = base + spread * norm(), first = set(mu), eff = coached ? Math.max(0, gain + gain / 2 * norm()) : 0, last = set(Math.min(mu, Math.max(mu - eff, -5))); return [last.share - first.share, first.deg - last.deg]; };
            const k = n / 2, x = Array.from({ length: k }, () => one(true)), y = Array.from({ length: k }, () => one(false)); up += (x.reduce((q, v) => q + v[0], 0) - y.reduce((q, v) => q + v[0], 0)) / k; dn += (x.reduce((q, v) => q + v[1], 0) - y.reduce((q, v) => q + v[1], 0)) / k;
            if (luckChance(x.map(v => v[0]), y.map(v => v[0])) <= 0.05) a++; if (luckChance(x.map(v => v[1]), y.map(v => v[1])) <= 0.05) b++; }
        row.push(gain + '°（低 ' + (dn / RUNS).toFixed(1) + '°、多做對 ' + Math.round(up / RUNS * 100) + '）比例 ' + Math.round(a / RUNS * 100) + '%、度數 ' + Math.round(b / RUNS * 100) + '%'); }
    console.log(who, n + ' 人：', row.join('｜'));
}
