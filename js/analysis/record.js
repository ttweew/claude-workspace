// 運動中破紀錄當場說（12/24，docs/benchmark.md 第 11 項：Tonal 破紀錄當場恭喜）
//   「目前最多」和成績單那一句同一個（score-card.js 的 bestBefore）：要有兩次以上的紀錄才算
//   看得到姿勢的有一半以上沒做好時不說：不要為了破紀錄亂做
const DECENT = 0.5;
const decent = items => {
    const judged = items.filter(r => r && !r.front);
    return !judged.length || judged.filter(r => !(r.errors || []).length && r.depth !== 'shallow').length / judged.length >= DECENT;
};

export class RecordWatch {
    constructor() {
        this.start(null);
    }

    // 開始新的一組。best：以前最多幾下（棒式最久幾秒）；沒有、或這一組不存紀錄（示範、實測）是 null
    start(best) {
        this.best = Number.isFinite(best) ? best : null;
        this.broken = false;    // 破了沒（破了就一直是 true）
        this.said = false;
    }

    // value：現在幾下、撐了幾秒（無條件捨去，和畫面一樣）；items：做完的每一下
    update(value, items = []) {
        if (this.best !== null && value > this.best && decent(items)) this.broken = true;
        return this.broken;
    }

    // 拿來說：一組只說一次，說過了是 false
    take() {
        if (!this.broken || this.said) return false;
        this.said = true;
        return true;
    }
}
