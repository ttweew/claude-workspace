// 三位專家各自漏按、多按、快慢不同，網站也漏數（太淺的找得到在第幾秒）：對起來以後，看法一樣的比例、專家的下數準不準
// 真的對錯我知道：每一下對或錯隨機；三位專家看法都照真的（所以「看法一樣」應該是 100%）；網站沒數到的是太淺（真的是錯）
const { expertReport } = await import(process.argv[2] + '/js/data/expert-report.js');
let s = 4242; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
const gauss = (m, d) => m + d * Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
for (const [name, miss, extra, siteMiss, vary, shyFound] of [['都沒漏', 0, 0, 0, 0.1, 1], ['每位漏按 3%', 0.03, 0, 0, 0.1, 1], ['漏按 3%、多按 3%', 0.03, 0.03, 0, 0.1, 1], ['網站漏數一成，太淺的都找得到', 0.03, 0.03, 0.1, 0.1, 1], ['網站漏數三成，太淺的都找得到', 0.03, 0.03, 0.3, 0.1, 1], ['網站漏數三成，太淺的一個都找不到', 0.03, 0.03, 0.3, 0.1, 0], ['網站漏數三成，找得到一半、每下長短差 25%', 0.03, 0.03, 0.3, 0.25, 0.5]]) {
    let same = 0, n = 0, reps = 0, off = 0, sets = 0, missedErr = 0;
    for (let t = 0; t < 400; t++) {
        let now = 3; const ends = [], truth = [];
        for (let i = 0; i < 10; i++) { now += Math.max(1.5, gauss(3, 3 * vary)); ends.push(now); truth.push(rnd() < 0.6); }
        const gone = truth.map(ok => !ok && rnd() < siteMiss / 0.4);
        const row = { exam: 'trial', subject: 'A', workout: 'squat', trial: 1, coach: false, redo: false, expected: 10, counted: gone.filter(g => !g).length, errorCounts: {},
            reps: ends.map((end, i) => ({ end, mark: gone[i] ? null : truth[i] ? 'g' : 'c' })).filter(x => x.mark || rnd() < shyFound) };
        const ratings = ['T1', 'T2', 'T3'].map((rater, k) => {
            const marks = [];
            ends.forEach((e, i) => { if (rnd() < miss) return; const at = e + 7 + Math.max(0.1, gauss(0.4 + k * 0.25, 0.25)); marks.push({ t: at, label: truth[i] ? 'good' : 'shallow' }); if (rnd() < extra) marks.push({ t: at + 0.5 + rnd() * 0.6, label: rnd() < 0.5 ? 'good' : 'shallow' }); });
            marks.sort((a, b) => a.t - b.t);
            return { rater, workout: 'squat', savedAt: 1, videos: [{ name: 'A1.mp4', size: 1, marks, who: { subject: 'A', trial: 1 } }] };
        });
        const r = expertReport(ratings, [row]);
        same += r.site.same * r.site.n; n += r.site.n; reps += r.reps.length; sets++; if (r.reps.length !== 10) off++; missedErr += Math.abs(r.missed - gone.filter(Boolean).length);
    }
    console.log(name.padEnd(24), '看法一樣 ' + (100 * same / n).toFixed(1) + '%（應該 100%）', '專家看到的下數不是 10 的 ' + (100 * off / sets).toFixed(1) + '% 的組', '沒數到的下數平均差 ' + (missedErr / sets).toFixed(2));
}
