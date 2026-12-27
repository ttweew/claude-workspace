// 錄製關鍵點資料，匯出成 CSV（給 Excel、Python 分析）或 JSON（給之後的後端 AI）
// 欄位與座標的說明在 docs/data-format.md

import { LANDMARKS, isVisible } from '../skeleton/landmarks.js';

// 錄製上限：使用者可以選 5、10、15、20 分鐘（老師 10/12 回饋），預設 5 分鐘
// 錄越久檔案越大、錄製中佔的記憶體越多（每分鐘約 7 MB JSON、8 MB 記憶體）：
// 手機的瀏覽器記憶體不夠時會直接重新整理網頁，整段就不見了，所以手機選 15、20 分鐘時會提醒
export const LIMIT_MINUTES = [5, 10, 15, 20];
export const MAX_SECONDS = 300;            // 預設上限（5 分鐘）
export const JSON_MB_PER_MINUTE = 6.8;     // 真實錄影：5 分鐘的 JSON 約 34 MB
const FORMAT_VERSION = 1;

// 小數位數：比例座標到小數第 5 位（640 像素寬時約 0.006 像素），公尺到 0.1 公釐
const round = (v, digits) => (v === undefined || v === null || Number.isNaN(v) ? '' : Number(v.toFixed(digits)));

// 錄製中每一格只存成一整塊數字陣列（Float64Array），不是 66 個小陣列：
// 記憶體少一半以上，手機也不用一直回收大量小物件，錄製時畫面比較不會偶爾卡一下
// 匯出時才轉成小數位數固定的格式，匯出的檔案內容和以前完全一樣
const POINTS = LANDMARKS.length;
function pack(points, fields) {
    const data = new Float64Array(POINTS * fields.length);
    points.forEach((p, i) => fields.forEach((f, j) => {
        data[i * fields.length + j] = p[f] === undefined || p[f] === null ? NaN : p[f];
    }));
    return data;
}
function unpack(data, digits) {
    const points = [];
    for (let i = 0; i < data.length; i += digits.length) points.push(digits.map((d, j) => round(data[i + j], d)));
    return points;
}
const LANDMARK_DIGITS = [5, 5, 5, 3];  // x、y、z、visibility
const SMOOTH_DIGITS = [5, 5, 5, 3, 0];   // 平滑後的 x、y、z、visibility、seen（畫面上有沒有畫出來：1／0）
const WORLD_DIGITS = [4, 4, 4];        // 3D 座標 x、y、z

// 運動中就用錄製檔存得下的時間、位置算，拿同一個檔案去重播才會一模一樣（12/24）
//   以前運動中用完整的小數、重播用檔案裡的：剛好在四捨五入邊上的一下，運動中寫 1.8 秒、重播寫 1.9 秒，AI 的把握跟著差 3%
//   時間取到 1/4 毫秒：二進位剛好存得下，不管開網頁多久了，兩格相減都一模一樣；往前取，不會變成還沒發生的時間
export const recordedTime = ms => Math.floor(ms * 4) / 4;
const cut = (v, digits) => (Number.isFinite(v) ? Number(v.toFixed(digits)) : v);
export const recordedPoints = points => (points ? points.map(p => {
    const [x, y, z, visibility] = LANDMARK_DIGITS;
    return { ...p, x: cut(p.x, x), y: cut(p.y, y), z: cut(p.z, z), visibility: cut(p.visibility, visibility) };
}) : points);

export class PoseRecorder {
    constructor() {
        this.frames = [];
        this.recording = false;
        this.meta = null;
        this.maxSeconds = MAX_SECONDS;   // 這次錄製的上限（秒）
        this.pausedAt = null;
        this.pausedMs = 0;
        this.pauses = [];
    }

    // 開始錄製；meta：裝置與設定資訊（運算方式、鏡頭解析度…），會寫進 JSON
    // maxSeconds：這次最多錄幾秒（使用者選的上限）
    start(meta, maxSeconds = MAX_SECONDS) {
        this.maxSeconds = maxSeconds;
        this.frames = [];
        this.meta = { ...meta, startedAt: new Date().toISOString() };
        this.startTime = null;
        this.recording = true;
        this.pausedAt = null;     // 暫停中：從什麼時候開始暫停（偵測時間）
        this.pausedMs = 0;        // 已經暫停了多久（不算在已錄時間、錄製上限裡）
        this.pauses = [];         // 每一次暫停 { from, to }（毫秒，和每一格的 t 同一個起點），寫進 meta.pauses
    }

    // 暫停中按停止：最後那段暫停沒有畫面，不用記
    stop() {
        this.pausedAt = null;
        this.recording = false;
    }

    // 暫停、繼續（10/20 使用者要求：像手機錄影一樣可以暫停）
    // 暫停中的畫面不錄；每一格的 t 還是真實的時間（中間空一段），重播分析看得出停了多久，
    // 不會把暫停前後的姿勢接在一起（像是一瞬間從站著變成蹲著）；已錄時間和錄製上限不算暫停的時間
    get paused() {
        return this.pausedAt !== null;
    }

    pause(timeMs) {
        if (!this.recording || this.pausedAt !== null) return;
        this.pausedAt = timeMs;
    }

    resume(timeMs) {
        if (this.pausedAt === null) return;
        const ms = Math.max(0, timeMs - this.pausedAt);
        // 還沒錄到第一格就暫停：開始的時間往後移就好，不用記成一次暫停
        if (this.startTime === null) {
            this.pausedAt = null;
            return;
        }
        this.pauses.push({ from: Math.round(this.pausedAt - this.startTime), to: Math.round(timeMs - this.startTime) });
        this.meta.pauses = this.pauses;
        this.pausedMs += ms;
        this.pausedAt = null;
    }

    // 錄下一格；timeMs：偵測時間，landmarks：33 點原始比例座標，world：33 點 3D 座標（可能沒有）
    // smoothed：平滑後的 33 點（和畫面上的骨架相同；沒有人或被擋鬼點擋掉時為 null）
    // stableWorld：處理過的 3D 座標（js/skeleton/world.js：平滑＋骨頭長度限制；沒有時為 null）
    // 沒偵測到人的格子也記錄（landmarks 為 null），才看得出中間斷掉多久
    // 回傳 false 表示已達時間上限、自動停止
    add(timeMs, landmarks, world, smoothed = null, stableWorld = null) {
        if (!this.recording) return false;
        if (this.pausedAt !== null) return true;   // 暫停中：不錄這一格，但還在錄製中
        if (this.startTime === null) this.startTime = timeMs;
        const t = timeMs - this.startTime;
        if (t - this.pausedMs > this.maxSeconds * 1000) {
            this.stop();
            return false;
        }
        // 時間存到小數第 2 位（0.01 毫秒，11/1 保養）：以前四捨五入到整數毫秒，重播的平滑、棒式每 2 秒一段的切法和運動時差一點點，
        // 一位小數的數字偶爾差 0.1（同一串棒式模擬 60 次有 2 次：首頁「往下彎 0.2°」、重播「0.1°」）；
        // 存到第 1、2 位都 60 次全部一樣，取第 2 位多留一點；一格只多 3 個字（一格約 2000 個字）
        this.frames.push({
            t: Math.round(t * 100) / 100,
            landmarks: landmarks ? pack(landmarks, ['x', 'y', 'z', 'visibility']) : null,
            world: world ? pack(world, ['x', 'y', 'z']) : null,
            smoothed: smoothed ? pack(smoothed.map(p => ({ ...p, seen: isVisible(p) ? 1 : 0 })), ['x', 'y', 'z', 'visibility', 'seen']) : null,
            stableWorld: stableWorld ? pack(stableWorld, ['x', 'y', 'z']) : null
        });
        return true;
    }

    // 錄製中才校正好（12/23，js/analysis/calibrate.js）：記下結果和時間，重播在同一格才套用
    //   以前只記開始錄製時的（還沒校正就是空的），重播要自己從錄影裡再校正一次，手機傾斜差 0.1～2°，AI 評分有時差 1 分
    //   只記第一次（中途鏡頭斷掉會重新校正，結果差不多）；沒在錄的時候不記。暫停時校正好的照記：繼續之後的第一格就套用
    calibrated(baseline, timeMs) {
        if (!this.recording || !baseline || this.meta.calibration) return;
        this.meta.calibration = { knee: baseline.knee, tilt: baseline.tilt };
        this.meta.calibratedAt = this.startTime === null ? 0 : Math.round((timeMs - this.startTime) * 100) / 100;
    }

    get frameCount() {
        return this.frames.length;
    }

    // 已錄幾秒（不算暫停的時間）
    get seconds() {
        return this.frames.length ? (this.frames[this.frames.length - 1].t - this.pausedMs) / 1000 : 0;
    }

    // 匯出用的每一格：{ t, landmarks: [[x, y, z, visibility], …], world: [[x, y, z], …], smoothed: [[x, y, z, visibility, seen], …],
    //                  stableWorld: [[x, y, z], …] }
    exportFrame(f) {
        return {
            t: f.t,
            landmarks: f.landmarks ? unpack(f.landmarks, LANDMARK_DIGITS) : null,
            world: f.world ? unpack(f.world, WORLD_DIGITS) : null,
            smoothed: f.smoothed ? unpack(f.smoothed, SMOOTH_DIGITS) : null,
            stableWorld: f.stableWorld ? unpack(f.stableWorld, WORLD_DIGITS) : null
        };
    }

    exportFrames() {
        return this.frames.map(f => this.exportFrame(f));
    }

    // CSV：一列一格畫面，欄位為 frame、time_ms、detected，接著每個點的 x、y、z、visibility，然後是 3D 座標、平滑後的點，最後是處理過的 3D 座標
    // 一小段一小段產生（每段 CHUNK 格），匯出時中間可以讓畫面喘口氣
    *csvChunks() {
        const frames = this.frames;
        const names = LANDMARKS.map(([key]) => key.toLowerCase());
        const header = ['frame', 'time_ms', 'detected']
            .concat(...names.map(n => [n + '_x', n + '_y', n + '_z', n + '_vis']))
            .concat(...names.map(n => [n + '_wx', n + '_wy', n + '_wz']))
            // 平滑後的點（加在最後面，前面的欄位和以前完全相同，舊的分析程式不用改）
            .concat(...names.map(n => [n + '_sx', n + '_sy', n + '_sz', n + '_svis', n + '_seen']))
            // 處理過的 3D 座標（平滑＋骨頭長度限制）
            .concat(...names.map(n => [n + '_swx', n + '_swy', n + '_swz']));
        const empty = n => new Array(n).fill('');
        // 開頭加 BOM，Excel 打開才不會亂碼
        yield '\ufeff' + header.join(',') + '\r\n';
        for (let start = 0; start < frames.length; start += CHUNK) {
            let text = '';
            for (let i = start; i < Math.min(frames.length, start + CHUNK); i++) {
                const f = this.exportFrame(frames[i]);
                text += [i, f.t, f.landmarks ? 1 : 0]
                    .concat(f.landmarks ? f.landmarks.flat() : empty(33 * 4))
                    .concat(f.world ? f.world.flat() : empty(33 * 3))
                    .concat(f.smoothed ? f.smoothed.flat() : empty(33 * 5))
                    .concat(f.stableWorld ? f.stableWorld.flat() : empty(33 * 3))
                    .join(',') + '\r\n';
            }
            yield text;
        }
    }

    // JSON：之後上傳後端用的格式，包含裝置資訊與每一格的資料（內容和整個一起 JSON.stringify 完全相同）
    *jsonChunks() {
        const frames = this.frames;
        const head = JSON.stringify({
            format: 'ai-sport-pose',
            version: FORMAT_VERSION,
            meta: this.meta,
            landmarkNames: LANDMARKS.map(([key]) => key),
            fields: { landmarks: ['x', 'y', 'z', 'visibility'], world: ['x', 'y', 'z'], smoothed: ['x', 'y', 'z', 'visibility', 'seen'], stableWorld: ['x', 'y', 'z'] },
            frames: null
        });
        yield head.slice(0, -'null}'.length) + '[';
        for (let start = 0; start < frames.length; start += CHUNK) {
            const part = [];
            for (let i = start; i < Math.min(frames.length, start + CHUNK); i++) part.push(JSON.stringify(this.exportFrame(frames[i])));
            yield (start ? ',' : '') + part.join(',');
        }
        yield ']}';
    }

    toCSV() {
        return [...this.csvChunks()].join('');
    }

    toJSON() {
        return [...this.jsonChunks()].join('');
    }
}

const CHUNK = 50;

// 把一段一段的內容組成檔案；每算一小段（約 12 毫秒）就讓畫面喘口氣，
// 5 分鐘的錄製在較慢的手機上要算 2～3 秒，一次算完畫面會整個停住（骨架、按鈕都不動）
// 直接組成 Blob，不先接成一個十幾 MB 的大字串，也比較省記憶體
export async function buildFile(chunks, mimeType) {
    const parts = [];
    let last = performance.now();
    for (const part of chunks) {
        parts.push(part);
        if (performance.now() - last > 12) {
            await new Promise(resolve => setTimeout(resolve, 0));
            last = performance.now();
        }
    }
    return new Blob(parts, { type: mimeType });
}

// 讓瀏覽器下載文字檔（手機上會出現「儲存到檔案」或分享選單）
export function downloadText(filename, text, mimeType) {
    downloadBlob(filename, new Blob([text], { type: mimeType }));
}

// 檔案的網址 10 分鐘後才收回（12/28；以前 10 秒）：iPhone 會先問「要下載嗎？」，想一下才按，網址可能已經收回，下載不到（WebKit 的錯誤紀錄 211234）
//   keepMs：一次下載很多個檔案的時候留短一點，不然幾十個檔案同時佔著記憶體
export function downloadBlob(filename, blob, keepMs = 10 * 60000) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), keepMs);
}

// 檔名用錄製開始的時間，例如 pose_20261001_153012
export function recordingName(meta) {
    const d = new Date(meta.startedAt);
    const pad = n => String(n).padStart(2, '0');
    return 'pose_' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '_'
        + pad(d.getHours()) + pad(d.getMinutes()) + pad(d.getSeconds());
}
