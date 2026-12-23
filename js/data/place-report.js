// 「手機怎麼擺」的報表（12/24，實測報表 report.html）：和論文考同一張考卷，排成同一張表
// 論文：Oliosi 等人 2026（docs/final-report.md 的 [16]）的表 2、表 3，數字照抄。深蹲、伏地挺身各 22 位大學生，手機橫放在地上，每種擺法約 5 下
//   ok：次數剛好數對的比例（%）；off：平均差幾下。四個數字照距離 0.9、1.8、2、3.6 公尺排
import { PLACE_ANGLES, PLACE_CM, PLACE_WORKOUTS } from './exams.js';

export const PAPER = {
    people: 22,
    squat: {
        ok: { side: [0, 28.6, 36.4, 23.8], diag: [45.5, 90.9, 95.5, 90.9], front: [86.4, 81, 90, 70] },
        off: { side: [5, 0.714, 0.636, 3.095], diag: [1.318, 0.091, 0.045, 0.091], front: [0.318, 0.571, 0.4, 1.1] },
        mean: { ok: 61.5, off: 1.11 }
    },
    pushup: {
        ok: { side: [68.4, 77.3, 66.7, 73.7], diag: [85.7, 85.7, 81.8, 55], front: [36.8, 26.7, 33.3, 20] },
        off: { side: [0.842, 0.409, 1.095, 0.789], diag: [0.286, 0.286, 0.227, 1.5], front: [1.684, 2.067, 1.733, 2.7] },
        mean: { ok: 61.1, off: 1.08 }
    }
};

const mean = list => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);

// rows：實測報表的每一組（test-report.js 的 setResult；exam 是 place 的才用，重錄的不算）
// 回傳每個動作一張表：[{ workout, people（受測者代號）, sets, ok（剛好數對幾組）, off（平均差幾下）, paper: { ok, off }（論文同樣幾種擺法的平均）,
//   lines: [{ angle, name, cells: [{ cm, sets, ok, off, counts（每一組數到幾下）, paperOk, paperOff }] }] }]；沒錄的格子 sets 是 0
export function placeTables(rows) {
    const used = rows.filter(r => r.exam === 'place' && !r.redo);
    return PLACE_WORKOUTS.filter(w => used.some(r => r.workout === w)).map(workout => {
        const mine = used.filter(r => r.workout === workout);
        const lines = Object.entries(PLACE_ANGLES).map(([angle, name]) => ({
            angle, name,
            cells: PLACE_CM.map((cm, i) => {
                const sets = mine.filter(r => r.angle === angle && r.cm === cm);
                return {
                    cm, sets: sets.length, ok: sets.filter(r => r.countOk).length, off: mean(sets.map(r => Math.abs(r.counted - r.expected))),
                    counts: sets.map(r => r.counted), paperOk: PAPER[workout].ok[angle][i], paperOff: PAPER[workout].off[angle][i]
                };
            })
        }));
        // 和論文比平均時，只比有錄的那幾種擺法：只錄了好拍的幾種就和論文 12 種的平均比，不公平
        const done = lines.flatMap(l => l.cells).filter(c => c.sets);
        return {
            workout, lines, sets: mine.length, kinds: done.length,
            people: [...new Set(mine.map(r => r.subject))].sort(),
            ok: mine.filter(r => r.countOk).length,
            off: mean(mine.map(r => Math.abs(r.counted - r.expected))),
            paper: { ok: mean(done.map(c => c.paperOk)), off: mean(done.map(c => c.paperOff)) }
        };
    });
}

// 一格的字：一組寫「5 下」「4 下」（應該 5 下），好幾組寫「3／4 對」
export function placeCell(c) {
    if (!c.sets) return '—';
    return c.sets === 1 ? c.counts[0] + ' 下' : c.ok + '／' + c.sets + ' 對';
}

const one = x => String(Math.round(x * 10) / 10);

// 表格上面的一句話：「12 種擺法剛好數對 10 組（83.3%），平均差 0.3 下；論文同樣的擺法是 61.5%、差 1.1 下」
export function placeLine(t, percent) {
    return (t.kinds < 12 ? '錄了 ' + t.kinds + ' 種擺法，' : '12 種擺法都錄了，') + t.sets + ' 組裡 ' + t.ok + ' 組次數剛好（' + percent(t.ok / t.sets) + '），平均差 ' + one(t.off)
        + ' 下。論文同樣的擺法：' + percent(t.paper.ok / 100) + '，平均差 ' + one(t.paper.off) + ' 下';
}
