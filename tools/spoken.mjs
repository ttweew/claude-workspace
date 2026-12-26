// 一整組看：網站會不會開口提醒（12/26）
// 研究、報告都是一下一下算「抓到幾成」；做的人聽到的是一整組：同一種錯連續兩下網站才講（js/ui/speech-plan.js 的 ErrorStreak，和網站用同一段程式），
//   偶爾一下看錯不會講，整組都做錯的，漏掉一兩下也還是會講
// items：同一組的每一下，照先後（js/data/replay-core.js 重算出來的）。面對手機、只數次數的那一下沒有錯誤代號，連續會重新算，和網站一樣
// 回傳這一組裡網站開口講過的錯誤代號（Set）
import { ErrorStreak } from '../js/ui/speech-plan.js';

export function spokenErrors(items) {
    const streak = new ErrorStreak(), said = new Set();
    for (const it of items) for (const id of streak.update(it.errors || [])) said.add(id);
    return said;
}
