// 專家按的 10 下、網站漏數幾下：現在的 alignMarks 對得對嗎（每種 2,000 次，時間是亂數，漏的是哪幾下我知道）
const { alignMarks } = await import(process.argv[2] + '/js/data/expert-report.js');
let s = 12345; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
const gauss = (m, d) => m + d * Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
const N = 2000;
for (const vary of [0.1, 0.2, 0.35]) for (const [name, pick] of [
    ['漏第 1 下', () => [0]], ['漏最後 1 下', () => [9]], ['漏中間 1 下', () => [4]], ['漏前 3 下', () => [0, 1, 2]], ['漏後 3 下', () => [7, 8, 9]], ['隨便漏 3 下', () => { const a = [...Array(10).keys()]; for (let i = 9; i; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, 3); }]
]) {
    let right = 0, pairs = 0, ok = 0;
    for (let t = 0; t < N; t++) {
        let now = 3; const ends = [];
        for (let i = 0; i < 10; i++) { now += Math.max(1.5, gauss(3, 3 * vary)); ends.push(now); }
        const marks = ends.map(e => e + 7 + Math.max(0.1, gauss(0.6, 0.3))).sort((a, b) => a - b);
        const gone = new Set(pick()), kept = ends.map((e, i) => [e, i]).filter(([, i]) => !gone.has(i));
        const map = alignMarks(marks, kept.map(([e]) => e));
        const good = kept.filter(([, i], j) => map[j] === i).length;
        ok += good; pairs += kept.length; if (good === kept.length) right++;
    }
    console.log('每下長短差 ' + vary * 100 + '%', name, '整組對的 ' + (100 * right / N).toFixed(1) + '%', '每一下對的 ' + (100 * ok / pairs).toFixed(1) + '%');
}
