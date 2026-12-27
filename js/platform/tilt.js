// 手機有沒有立直（第二輪打磨 4，12/22）：手機裡的方向感測器直接量，不用猜
//   原本想用骨架看「手機放太高」：12/22 用公開影片量過，從骨架看不準——MM-Fit 同一台鏡頭不同場次、Mendeley 同一個人連拍兩次，
//   換算回來就差 30～60 公分，拿來提醒會一直誤報
//   用針孔相機算過，人站正側面時，影響角度的不是放多高，是斜不斜：手機立直時，放高放低看到的角度都一樣（畫面和身體平行）；
//   人站歪一點，放高就會差了，所以叫人放在椅子的高度（12/27，docs/phone-placement.md「放多高」）；
//   往下斜 15° 膝蓋少量 4～5°、20° 少 6～7°；往上仰 25° 以內只差 2° 以內（距離 2～3 公尺，深蹲）
//   12/24 起深蹲的深度看大腿，往上仰、往下斜幾乎不影響（差 1° 左右），會影響的是左右歪（squat.js 的「捷徑」）；弓箭步的膝蓋、上身前傾還是會差
//   做法和數字：docs/design-plan.md「第二輪」打磨 4
// Android 的瀏覽器直接給；iPhone 要使用者按了同意才給（needsAsk）；電腦沒有感測器（一直沒有數字，這一項就不出現）
import { isPhone } from './support.js';

// 螢幕朝哪裡：0 是立直，正的是往上仰（躺平朝天是 90），負的是往下斜（beta、gamma 是瀏覽器給的角度；手機直拿橫拿都適用）
export function screenPitch(beta, gamma) {
    if (typeof beta !== 'number' || typeof gamma !== 'number' || !Number.isFinite(beta) || !Number.isFinite(gamma)) return null;
    const rad = d => d * Math.PI / 180;
    return Math.asin(Math.max(-1, Math.min(1, Math.cos(rad(beta)) * Math.cos(rad(gamma))))) * 180 / Math.PI;
}
// 鏡頭往上拍幾度（往下是負的）：前鏡頭和螢幕同一面，後鏡頭相反
export const cameraPitch = (pitch, front) => (pitch === null ? null : front ? pitch : -pitch);

// 畫面左右歪幾度（12/24）：畫面裡真正的「上」往右倒是正的，和站直時用身體量的（calibrate.js 的 phoneTilt）同一個方向，可以直接比
//   beta、gamma → 「上」在手機座標裡的方向（x 往右、y 往頂端）；手機橫拿時畫面跟著轉了 angle 度（screen.orientation.angle）；
//   前鏡頭拍到的原始畫面（還沒鏡像），左右和螢幕相反
// 捷徑：先只記進錄製檔，不拿來改判斷。方向、正負號是照規格算的，要等組員在真的手機上錄過、和站直時身體量的對得起來，才拿來扣（路線圖 133）：
//   方向弄反的話，會把歪 5° 的手機算成歪 10°，比不扣還糟
export function cameraRoll(beta, gamma, angle, front) {
    if (![beta, gamma].every(v => typeof v === 'number' && Number.isFinite(v))) return null;
    const rad = d => d * Math.PI / 180, x = -Math.cos(rad(beta)) * Math.sin(rad(gamma)), y = Math.sin(rad(beta));
    if (Math.hypot(x, y) < 0.35) return null;      // 躺得太平（約 70° 以上）：分不出左右歪
    const a = rad(Number.isFinite(angle) ? angle : 0), right = x * Math.cos(a) - y * Math.sin(a), up = x * Math.sin(a) + y * Math.cos(a);
    return Math.atan2(front ? -right : right, up) * 180 / Math.PI;
}

export const TILT = {
    down: 15,   // 往下拍超過這麼多：膝蓋角度少 4° 以上
    up: 30      // 往上拍超過這麼多：前傾多算 3～4°
};
// 立直了沒：true／false；還沒有數字是 null
export function upright(pitch) {
    if (pitch === null) return null;
    return pitch >= -TILT.down && pitch <= TILT.up;
}

const REMEMBER_KEY = 'tiltAllowed';   // iPhone 同意過：下次開鏡頭直接要，不用再按一次（localStorage，只存 '1'）

// 瀏覽器的感測器。value：最近的 screenPitch（還沒有、超過 2 秒沒更新是 null）
export class TiltSensor {
    constructor(win = window, phone = isPhone()) {
        this.win = win;
        this.phone = phone;
        this.asked = false;     // 問過了（使用者按了同意或不同意）
        this.granted = false;
        this.last = null;
        this.at = 0;
        this.onEvent = event => {
            const p = screenPitch(event.beta, event.gamma);
            if (p === null) return;
            this.last = p;
            this.beta = event.beta;
            this.gamma = event.gamma;
            this.at = win.performance.now();
        };
    }
    // 要不要出現「檢查手機立直」的按鈕：手機、還沒有數字、瀏覽器說要先問（iPhone）；問過了（同意或不同意）就不再問
    // 電腦版 Chrome 也有 requestPermission（12/22 看 Chromium 158），但沒有感測器，問了也沒用，所以只看手機
    get needsAsk() {
        const E = this.win.DeviceOrientationEvent;
        return this.phone && !!E && typeof E.requestPermission === 'function' && !this.asked && this.value === null;
    }
    get remembered() {
        try { return this.win.localStorage.getItem(REMEMBER_KEY) === '1'; } catch (err) { return false; }
    }
    // ask：iPhone 要在使用者按下去的那一下裡面問
    async start({ ask = false } = {}) {
        const E = this.win.DeviceOrientationEvent;
        if (!E || !this.phone) return;
        // 先聽再問：不用問的瀏覽器（Android）馬上就有數字；要問的（iPhone）同意之後同一個監聽就會開始收到
        this.win.addEventListener('deviceorientation', this.onEvent);
        if (!ask || typeof E.requestPermission !== 'function' || this.granted) return;
        let answer = '';
        try { answer = await E.requestPermission(); } catch (err) { return; }   // 不是使用者按下去的（例如換鏡頭）：當作還沒問
        if (answer !== 'granted' && answer !== 'denied') return;                // 還沒決定（關掉詢問視窗）：按鈕留著
        this.asked = true;
        this.granted = answer === 'granted';
        try {
            if (this.granted) this.win.localStorage.setItem(REMEMBER_KEY, '1');
            else this.win.localStorage.removeItem(REMEMBER_KEY);
        } catch (err) { /* 存不了：下次再按一次 */ }
    }
    stop() {
        this.win.removeEventListener('deviceorientation', this.onEvent);
        this.last = null;
    }
    get value() {
        return this.last !== null && this.win.performance.now() - this.at < 2000 ? this.last : null;
    }
    // 手機現在擺得多歪：{ pitch（鏡頭往上仰幾度）, roll（畫面左右歪幾度，見 cameraRoll） }；沒有數字是 null。front：前鏡頭
    phonePose(front) {
        if (this.value === null) return null;
        const { screen, orientation } = this.win, round = v => (v === null ? null : Math.round(v * 10) / 10);
        const angle = screen && screen.orientation && Number.isFinite(screen.orientation.angle) ? screen.orientation.angle : orientation;     // 舊的 iPhone 只有 window.orientation
        return { pitch: round(cameraPitch(this.value, front)), roll: round(cameraRoll(this.beta, this.gamma, angle, front)) };
    }
}
