// 彩排的報表對不對（12/31 最後檢查用，run.sh 會叫）：模擬的人真的差幾度、做了幾下都知道，報表要對得上
//   node verdict.mjs day <專案> <報表.md> <幾個人>      四個代號（A B C D）：兩個有提示、兩個沒有
//   node verdict.mjs plank <報表.md> <plank_rehearse 印的.txt>
import { readFileSync } from 'node:fs';
const [what, ...args] = process.argv.slice(2), bad = [], good = [];
const check = (ok, text) => (ok ? good : bad).push(text);
const cell = (md, start) => (md.split('\n').find(l => l.startsWith('| ' + start)) || '').split('|').map(x => x.trim());
if (what === 'day') {
    const [root, file, people] = args, md = readFileSync(file, 'utf8'), n = Number(people), half = n / 2;
    const P = await import(root + '/tests/person.mjs');
    const thigh = knee => { const b = P.squat({ knee }), h = b.LEFT_HIP, k = b.LEFT_KNEE; return Math.max(0, Math.atan2(h[1] - k[1], Math.hypot(h[0] - k[0], h[2] - k[2])) * 180 / Math.PI); };
    const before = (7 * thigh(80) + 3 * thigh(138)) / 10, after = thigh(57);     // rehearse.mjs 排的：第 1 組 3 下很淺、7 下差一截；有提示的人第 3 組蹲到平行
    for (const [name, end] of [['第 2 組有提示', after], ['第 2 組也不提示（對照）', before]]) {
        const c = cell(md, name), [a, b] = (c[3] || '').match(/[\d.]+(?=°)/g)?.map(Number) || [];
        check(Number(c[2]) === half, name + '：' + c[2] + ' 個人（應該 ' + half + '）');
        check(Math.abs(a - before) <= 1 && Math.abs(b - end) <= 1, name + '：報表 ' + a + '° → ' + b + '°，真的 ' + before.toFixed(1) + '° → ' + end.toFixed(1) + '°（要在 1° 以內）');
    }
    const has = (text, label) => check(md.includes(text), label + '：' + (md.includes(text) ? text : '報表裡找不到「' + text + '」'));
    has('次數剛好的 ' + n * 4 + '／' + n * 4 + ' 組', '次數');
    has('做對的被說錯：0／' + n * 10 + ' 下', '做對的沒被說錯');
    has('合計做錯的，有抓到：' + n * 15 + '／' + n * 15 + ' 下', '故意做錯的都抓到');
    has('做到做不動，說得出累：' + n + '／' + n + ' 組', '做到累');
    has('還不累（「做對」的 10 下），卻說累：0／' + n + ' 組', '還不累的沒亂說');
    check(!/讀不出來|檔案壞了/.test(md), '每一個檔案都讀得出來');
} else {
    const [file, log] = args, md = readFileSync(file, 'utf8'), truth = {};
    for (const m of readFileSync(log, 'utf8').matchAll(/^([A-Z]) 真的（換成 130 公分的身體）：做對 (-?[\d.]+)、塌腰 ／翹高 (-?[\d.]+)、塌腰 ／翹高 (-?[\d.]+)/gm)) truth[m[1]] = m.slice(2).map(Number);
    const people = Object.keys(truth);
    check(people.length === 7, '模擬的人 ' + people.length + ' 個（應該 7）');
    let worst = 0;
    for (const p of people) {
        const c = cell(md, p + ' '), n = c.slice(2, 5).map(x => x.match(/[\d.]+/g)?.map(Number) || []);
        const [g, sag, pike] = truth[p], want = [[Math.max(0, g), Math.max(0, -g)], [sag], [pike]], off = n.flatMap((list, i) => want[i].map((w, k) => Math.abs((list[k] ?? NaN) - w)));
        const most = Math.max(...off);
        if (!(most <= 1.5)) bad.push('受測者 ' + p + ' 和真的差 ' + (Number.isFinite(most) ? most.toFixed(1) + ' 公分' : '表裡沒有'));
        else worst = Math.max(worst, most);
    }
    check(!bad.length, '7 個人偏幾公分和真的最多差 ' + worst.toFixed(1) + ' 公分（要在 1.5 以內）');
    check(/做對的 7 人有 0 人被說錯/.test(md), '做對的 7 人沒有人被說錯');
}
for (const t of good) console.log('  ✓ ' + t);
for (const t of bad) console.log('  ✗ ' + t);
process.exit(bad.length ? 1 : 0);
