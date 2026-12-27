// 95% 範圍（12/27，docs/baseline.md）：換一批人來，這個比例會差多少
//   同一個人的好幾下很像，不能當成好幾百個獨立的答案，所以照「人」重抽：每一份資料各自從它的人裡抽出一樣多人（可以重複），
//     合起來算一次；抽 2,000 次，中間的 95% 就是範圍。亂數固定，每次印出來一樣
//   全部都對的重抽也永遠是 100%，看不出範圍：改用「3 ÷ 幾下」估，寫成「至少約幾 %」（把每一下當成獨立的，偏樂觀）
// tools/totals.mjs（大數字）、tools/train.mjs（AI 沒看過的人猜對多少）、tools/exam-report.mjs（錄影日的結果）用
import { percentText } from '../js/data/metrics.js';

// rows：[{ source（哪一份資料）, person, ok（對的幾下）, all（幾下） }]
export const sum = rows => ({ ok: rows.reduce((n, r) => n + r.ok, 0), all: rows.reduce((n, r) => n + r.all, 0) });
// 95% 範圍 { lo, hi, least（全部都對：只有「至少約」） }；沒有資料是 null
export function spanOf(rows, { times = 2000, seed = 27 } = {}) {
    const { ok, all } = sum(rows), sources = new Map();
    if (!all) return null;
    if (ok === all) return { lo: Math.max(0, 1 - 3 / all), hi: 1, least: true };
    for (const r of rows) {
        const people = sources.get(r.source) || sources.set(r.source, new Map()).get(r.source), p = people.get(r.person) || people.set(r.person, { ok: 0, all: 0 }).get(r.person);
        p.ok += r.ok;
        p.all += r.all;
    }
    const groups = [...sources.values()].map(m => [...m.values()]), out = [];
    let s = seed;
    const pick = n => (s = (s * 16807) % 2147483647) % n;
    for (let i = 0; i < times; i++) { const c = sum(groups.flatMap(g => g.map(() => g[pick(g.length)]))); if (c.all) out.push(c.ok / c.all); }
    out.sort((a, b) => a - b);
    return { lo: out[Math.floor(0.025 * out.length)], hi: out[Math.min(out.length - 1, Math.floor(0.975 * out.length))], least: false };
}
// 兩邊的人各自重抽，平均差多少的 95% 範圍 [最低, 最高]（「提示有沒有用」：有提示的人比沒提示的多進步多少）；有一邊不到 2 個人是 null
export function gapSpan(a, b, { times = 2000, seed = 27 } = {}) {
    if (a.length < 2 || b.length < 2) return null;
    let s = seed;
    const pick = list => list[(s = (s * 16807) % 2147483647) % list.length], again = list => list.reduce(n => n + pick(list), 0) / list.length;
    const out = Array.from({ length: times }, () => again(a) - again(b)).sort((x, y) => x - y);
    return [out[Math.floor(0.025 * times)], out[Math.floor(0.975 * times)]];
}
export const spanText = s => (!s ? '—' : s.least ? '至少約 ' + percentText(s.lo) : percentText(s.lo) + '～' + percentText(s.hi));
