// 語音對話教練（12/1）的「聽」：瀏覽器的語音辨識（SpeechRecognition）一直聽，聽到叫「教練」的那一句交給 main.js
// 聽懂（一句話 → 要做的事）在 js/analysis/voice-intent.js；做、回答在 js/pages/main.js
//
// 隱私：辨識是瀏覽器做的，網站只拿到辨識出來的文字。但 Chrome 會把聲音送到 Google 的伺服器變成文字（Safari 送到 Apple 或在手機上做），
//   所以預設關，打開的地方（首頁「語音提示」卡片、使用說明）寫清楚；鏡頭關掉就不聽
// 一直聽：辨識一段時間沒聽到話會自己停（Chrome 約 5～10 秒），停了 0.3 秒後重新開始；
//   連續出錯 5 次（例如沒有網路，Chrome 的辨識要連網）就停下來、說明原因；沒允許麥克風馬上停
import { parseIntent } from '../analysis/voice-intent.js';

export function voiceChatSupported() {
    return typeof window !== 'undefined' && !!(window.SpeechRecognition || window.webkitSpeechRecognition);
}

const RESTART_MS = 300;
const MAX_ERRORS = 5;
// 不算錯的：沒聽到話（no-speech）、自己停的（aborted）
const QUIET = ['no-speech', 'aborted'];
const DENIED = ['not-allowed', 'service-not-allowed'];

export class VoiceChat {
    // onCommand(intent, text)：聽到叫「教練」的一句（intent 是 parseIntent 的結果）
    // onState(state, detail)：'listening' 開始聽、'stopped' 停了、'denied' 沒允許麥克風、'error' 一直出錯停下來（detail 是瀏覽器給的原因）
    // ignore()：回傳 true 時聽到的這一句不理（手機自己正在講話：聽到的是自己的聲音）
    constructor({ onCommand, onState = () => {}, ignore = () => false }) {
        this.onCommand = onCommand;
        this.onState = onState;
        this.ignore = ignore;
        this.running = false;
        this.errors = 0;
        this.rec = null;
        this.timer = null;
    }

    start() {
        if (this.running || !voiceChatSupported()) return false;
        this.running = true;
        this.errors = 0;
        this.begin();
        return true;
    }

    stop() {
        this.halt('stopped');
    }

    // 停下來：不再重新開始聽、關掉現在這一個（不等瀏覽器自己停），告訴 main.js 為什麼停（state、why）
    halt(state, why) {
        this.running = false;
        clearTimeout(this.timer);
        const rec = this.rec;
        this.rec = null;
        if (rec) {
            rec.onresult = rec.onerror = rec.onend = null;
            try { rec.abort(); } catch (err) { /* 已經停了 */ }
        }
        this.onState(state, why);
    }

    begin() {
        if (!this.running) return;
        const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        const rec = this.rec = new Recognition();
        rec.lang = 'zh-TW';
        rec.continuous = true;
        rec.interimResults = false;
        // 同一句給 3 種猜法：第一種沒聽到「教練」時，後面的猜法有聽到也算（「叫練」「教聯」常常排在後面）
        rec.maxAlternatives = 3;
        rec.onresult = e => this.heard(e);
        rec.onerror = e => {
            const why = e && e.error;
            if (DENIED.includes(why)) this.halt('denied', why);
            else if (!QUIET.includes(why) && ++this.errors >= MAX_ERRORS) this.halt('error', why);
        };
        rec.onend = () => {
            if (this.rec !== rec) return;
            this.rec = null;
            if (this.running) this.timer = setTimeout(() => this.begin(), RESTART_MS);
            else this.onState('stopped');
        };
        try {
            rec.start();
            this.onState('listening');
        } catch (err) {
            // 開不了（例如上一個還沒停乾淨）：等一下再試
            this.rec = null;
            if (this.running && ++this.errors < MAX_ERRORS) this.timer = setTimeout(() => this.begin(), RESTART_MS * 3);
        }
    }

    heard(e) {
        if (!e || !e.results) return;
        for (let i = e.resultIndex || 0; i < e.results.length; i++) {
            const result = e.results[i];
            if (!result || !result.isFinal) continue;
            // 有聽到話就不算一直出錯
            this.errors = 0;
            const texts = [];
            for (let k = 0; k < result.length; k++) if (result[k] && typeof result[k].transcript === 'string') texts.push(result[k].transcript);
            for (const text of texts) {
                const intent = parseIntent(text);
                if (!intent) continue;
                if (!this.ignore()) this.onCommand(intent, text.trim());
                break;
            }
        }
    }
}
