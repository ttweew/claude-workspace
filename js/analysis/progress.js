// 進步要大過誤差才說進步（12/24，docs/benchmark.md 第 13 項：Hinge Health 也這樣檢查自己量得準不準）
//   同一個人、同一次運動連續做兩組，中間只隔幾分鐘，不可能真的進步。MM-Fit 側面拍的弓箭步、伏地挺身 69 對，兩組之間本來就會差：
//     AI 評分 18～21 分、和示範動作相似 8～11 分（95% 的範圍）；到位比例 23～42%（一組約 10 下，多一兩下到位就差兩成）
//   比這個小的，可能只是量測的誤差，或這次剛好做得順一點
//   次數、撐幾秒不用看：次數 99.5% 剛好數對，多 2 下就是多 2 下
export const NOISE = { score: 20, similarity: 11 };

// 分數、相似度：差夠多才算真的變了
export const changed = (metric, before, after) => Math.abs(after - before) >= NOISE[metric];

// 比例（before、after 都是 { k（幾下到位）, n（看了幾下） }）：做的下數越多，要差的越少。統計上的兩個比例檢定，95% 的把握
//   10 下對 10 下要差四成左右，和上面真人量到的一樣；50 下對 50 下差兩成就算
export function rateChanged(before, after) {
    if (!(before.n > 0 && after.n > 0)) return false;
    const p = (before.k + after.k) / (before.n + after.n), spread = Math.sqrt(p * (1 - p) * (1 / before.n + 1 / after.n));
    return spread > 0 && Math.abs(after.k / after.n - before.k / before.n) > 1.96 * spread;
}
