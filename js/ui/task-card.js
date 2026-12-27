// 使用說明「實測任務卡」：組員實測那天照著做，每一項做完打勾（10/19）
// 勾選只存在這台裝置上（localStorage），重新整理、隔天再打開都還在
// 12/23 多一張「先自己試 5 分鐘」、12/24 又多三張（錄影那天怎麼排、另外兩種考法）、12/27 再一張（做到累）：每張各記各的（key），全部做完時說的話也不一樣（finished）
const KEY = 'testdayTasks';
const FINISHED = '全部做完了！記得把檔案放到 Google Drive';

// 存的資料可能被改過或壞掉：只留還在卡片上的項目代號（先比對清單，不直接拿去查物件）
export function cleanDone(raw, known) {
    let list;
    try {
        list = JSON.parse(raw);
    } catch (err) {
        return new Set();
    }
    if (!Array.isArray(list)) return new Set();
    return new Set(list.filter(id => typeof id === 'string' && known.includes(id)));
}

export function progressText(done, total, finished = FINISHED) {
    if (!done) return '還沒開始：共 ' + total + ' 項';
    if (done >= total) return finished;
    return '做完 ' + done + '／' + total + ' 項';
}

// root：卡片（裡面的 input[data-task]）；progress：顯示做完幾項；reset：全部取消勾選的按鈕
export function setupTaskCard({ root, progress, reset, key = KEY, finished = FINISHED }) {
    const boxes = [...root.querySelectorAll('input[data-task]')];
    const known = boxes.map(b => b.dataset.task);
    let raw = null;
    try { raw = localStorage.getItem(key); } catch (err) { /* 不能讀：從沒勾過開始 */ }
    const done = cleanDone(raw, known);
    const show = () => { progress.textContent = progressText(done.size, boxes.length, finished); };
    const save = () => {
        try { localStorage.setItem(key, JSON.stringify([...done])); } catch (err) { /* 存不了：這次打開有效 */ }
    };
    for (const box of boxes) {
        box.checked = done.has(box.dataset.task);
        box.addEventListener('change', () => {
            if (box.checked) done.add(box.dataset.task);
            else done.delete(box.dataset.task);
            save();
            show();
        });
    }
    reset.addEventListener('click', () => {
        if (!done.size || !confirm('全部取消勾選？')) return;
        done.clear();
        for (const box of boxes) box.checked = false;
        save();
        show();
    });
    show();
}
