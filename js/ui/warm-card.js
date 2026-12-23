// 鏡頭畫面上的暖身卡片（12/24，js/analysis/warmup.js）：第幾個、動作名稱的大字、會動的火柴人、怎麼做、跳過暖身
//   剩幾秒在下面的次數框倒數（js/pages/main.js 的 showWarm）；時間、換動作都由 WarmUp 決定，這裡只放進畫面
import { DemoFigure } from './demo.js';
import { FIGURES } from './figures.js';

// root：#warmCard
export function setupWarmCard(root, { onSkip }) {
    const stage = root.parentElement, part = name => root.querySelector('.warm-' + name);
    const step = part('step'), name = part('name'), how = part('how');
    let figure = null, shown = -1;
    part('skip').addEventListener('click', () => onSkip());
    return {
        // warm：進行中的 WarmUp；每一格都會叫，換動作時才改字
        show(warm) {
            root.hidden = false;
            stage.classList.add('warming');      // 大字儀表板的角度、上面的課表卡片先收起來（css/style.css）
            if (warm.index === shown) return;
            shown = warm.index;
            const move = warm.move;
            step.textContent = '暖身 ' + (warm.index + 1) + '／' + warm.moves.length;
            name.textContent = move.name;
            how.textContent = move.how;
            if (figure) figure.setExercise(move.id);
            else figure = new DemoFigure(part('art'), move.id, FIGURES);
            figure.start();
        },
        // 暖身完、跳過、關鏡頭
        hide() {
            if (root.hidden) return;
            root.hidden = true;
            stage.classList.remove('warming');
            shown = -1;
            if (figure) figure.stop();
        }
    };
}
