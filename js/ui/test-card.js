// 首頁「實測模式」卡片：開關、受測者代號、每組做完要不要馬上下載（存在這台裝置上，js/data/test-mode.js）
// 10/21 從進階設定拿出來（使用者回饋：收在裡面不容易發現）；開著時卡片變黃、首頁最上面一條黃色提醒（用完忘了關，平常運動也會一直錄）
// 10/22 從 main.js 搬出來；鏡頭畫面上每一組的按鈕在 js/ui/test-bar.js
import { saveTestMode, cleanSubject } from '../data/test-mode.js';
import { EXAMS, examHint } from '../data/exams.js';
import { isPrivate } from '../platform/private.js';

// mode：目前的設定 { on, subject, autoDownload, exam（這次考什麼，12/24） }；onChange(mode)：改了設定（main.js 用新的設定重畫鏡頭畫面上的實測列）
export function setupTestCard(mode, onChange) {
    const toggle = document.getElementById('testToggle');
    const subject = document.getElementById('testSubject');
    const autoDownload = document.getElementById('testAutoDownload');
    const box = document.getElementById('testBox');
    const more = document.getElementById('testMore');
    const note = document.getElementById('testOnNote');
    let asked = false, lost = false;    // 是不是私密瀏覽（12/28）：分頁一關，錄製檔就不見。實測模式打開才問，只問一次
    const exam = document.getElementById('testExam');
    const examNote = document.getElementById('testExamHint');
    exam.replaceChildren(...Object.entries(EXAMS).map(([id, name]) => new Option(name, id)));
    exam.value = mode.exam;
    toggle.checked = mode.on;
    subject.value = mode.subject;
    autoDownload.checked = mode.autoDownload;
    function show() {
        box.classList.toggle('on', mode.on);
        more.hidden = !mode.on;
        note.hidden = !mode.on;
        document.documentElement.classList.remove('has-test');   // 主程式接手了：不用再留位置（js/ui/first-paint.js），關掉時才不會留一塊空白
        examNote.textContent = examHint(mode.exam, mode.subject);
        if (mode.on) {
            const small = document.createElement('small');
            small.textContent = '選動作後每一組自動錄製。實測做完記得到「設定」關掉「實測模式」';
            const warn = document.createElement('b');
            warn.textContent = lost ? '現在是私密瀏覽：分頁一關，錄好的就全部不見。換成一般的分頁再錄' : '';
            note.replaceChildren('實測模式開著 · 受測者 ' + mode.subject + (mode.exam === 'basic' ? '' : ' · ' + EXAMS[mode.exam]), ...(lost ? [warn] : []), small);
            if (!asked) {
                asked = true;
                isPrivate().then(yes => { lost = yes; if (yes) show(); });
            }
        }
    }
    function change() {
        mode = { on: toggle.checked, subject: cleanSubject(subject.value), autoDownload: autoDownload.checked, exam: exam.value };
        subject.value = mode.subject;
        saveTestMode(mode);
        show();
        onChange(mode);
    }
    show();
    // 鏡頭畫面上按「換下一位」（12/24）：和在這裡改代號一樣
    const setSubject = code => { subject.value = code; change(); };
    toggle.addEventListener('change', change);
    subject.addEventListener('change', change);
    exam.addEventListener('change', change);
    autoDownload.addEventListener('change', change);
    return { setSubject };
}
