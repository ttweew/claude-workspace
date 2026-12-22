// 深度計的畫面（第二輪打磨 2，12/22）：次數外面那一圈、下面的字；算法在 js/analysis/depth-gauge.js
//   每一格都會呼叫，所以有變才動畫面：圈的長度分成 200 格、字一樣就不寫
//   AI 每秒只算 10～60 格，圈一格一格跳會很明顯：用 0.12 秒的直線過渡接起來（css/style.css 的 .gauge-fill），比人的動作快，看不出落後
//   數到一下：數字放大一點再縮回來，整圈亮一下這一下的顏色（綠＝到位、黃＝再低一點、紅＝太淺、藍＝正面數的）——站遠也知道剛剛那一下算了、好不好
//   系統設定「減少動態效果」：數字、圈都直接換，不放大也不閃

const STEPS = 200;
const TONES = ['close', 'good', 'front'];
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export class Gauge {
    // box：#hudRepsBox；裡面有 .gauge-fill、.gauge-flash（兩個圓）、#hudReps（數字）、#hudDepth（字）
    constructor(box) {
        this.box = box;
        this.flash = box.querySelector('.gauge-flash');
        this.count = box.querySelector('.metric-value');
        this.word = box.querySelector('.gauge-word');
        this.reset();
    }

    reset() {
        this.show({ fill: 0, tone: '', word: '' });
        this.flash.getAnimations().forEach(a => a.cancel());
    }

    // g：depth-gauge.js 的結果；null 是暫時看不到，維持上一格的樣子
    show(g) {
        if (!g) return;
        const fill = Math.round(g.fill * STEPS) / STEPS;
        if (fill !== this.fill) {
            this.fill = fill;
            this.box.style.setProperty('--fill', fill);
        }
        const tone = TONES.includes(g.tone) ? g.tone : '';
        if (tone !== this.box.dataset.tone) this.box.dataset.tone = tone;
        if (this.word.textContent !== g.word) this.word.textContent = g.word;
    }

    // 中間的數字：字越多越小，三位數、「10:00」都放得進圈裡
    number(text) {
        if (this.count.textContent === text) return;
        this.count.textContent = text;
        this.box.dataset.len = Math.min(text.length, 5);
    }

    // 數到一下：depth 是這一下的結果（'good'、'close'、'shallow'、'front'）
    bank(depth) {
        if (calm()) return;
        const style = getComputedStyle(document.documentElement), ease = style.getPropertyValue('--ease').trim() || 'ease-out';
        this.flash.dataset.depth = depth;
        this.flash.animate([{ opacity: 1, strokeWidth: '13' }, { opacity: 0, strokeWidth: '8' }], { duration: 400, easing: ease });
        this.count.animate([{ scale: 1.22 }, { scale: 1 }], { duration: 280, easing: ease });
    }
}
