// 看不到手肘的格子：是點的可信度不夠（visibility），還是手臂在畫面上太短（shortSegments），還是被擋鬼點擋掉
// 用法：node unseen_why.mjs <repo> 錄製檔...
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const [repo, ...files] = process.argv.slice(2);
const imp = p => import(pathToFileURL(join(repo, p)).href);
const { parseRecording, analyzeRecording, ANGLE_KEYS } = await imp('js/data/replay-core.js');
const { P } = await imp('js/skeleton/landmarks.js');
const A = ANGLE_KEYS.length, eL = ANGLE_KEYS.indexOf('LEFT_ELBOW'), eR = ANGLE_KEYS.indexOf('RIGHT_ELBOW');
const POINTS = 33;
for (const f of files) {
    const parsed = parseRecording(await readFile(f, 'utf8'));
    const m = parsed.meta;
    const r = await analyzeRecording(parsed, m.videoWidth, m.videoHeight, { workout: 'pushup' });
    let present = 0, unseen = 0, rawLowVis = 0, smoothHidden = 0, rawAngleOk = 0;
    const visSum = { s: 0, e: 0, w: 0 }; let visN = 0;
    for (let i = 0; i < r.n; i++) {
        if (!r.present[i]) continue;
        present++;
        const none = !Number.isFinite(r.angles[i * A + eL]) && !Number.isFinite(r.angles[i * A + eR]);
        if (!none) continue;
        unseen++;
        // 原始資料：兩邊的肩、肘、腕的可信度
        const raw = parsed.frames[i] && parsed.frames[i].raw;
        if (raw) {
            const best = side => Math.min(raw[P[side + '_SHOULDER']].visibility, raw[P[side + '_ELBOW']].visibility, raw[P[side + '_WRIST']].visibility);
            const v = Math.max(best('LEFT'), best('RIGHT'));
            if (v < 0.5) rawLowVis++;
            visSum.s += Math.max(raw[P.LEFT_SHOULDER].visibility, raw[P.RIGHT_SHOULDER].visibility);
            visSum.e += Math.max(raw[P.LEFT_ELBOW].visibility, raw[P.RIGHT_ELBOW].visibility);
            visSum.w += Math.max(raw[P.LEFT_WRIST].visibility, raw[P.RIGHT_WRIST].visibility);
            visN++;
        }
        // 平滑、擋鬼點之後：肘看不看得到
        const hid = ['LEFT', 'RIGHT'].every(side => !r.smoothVis[i * POINTS + P[side + '_ELBOW']] || !r.smoothVis[i * POINTS + P[side + '_WRIST']] || !r.smoothVis[i * POINTS + P[side + '_SHOULDER']]);
        if (hid) smoothHidden++;
        if (Number.isFinite(r.rawAngles[i * A + eL]) || Number.isFinite(r.rawAngles[i * A + eR])) rawAngleOk++;
    }
    const pc = x => (present ? Math.round(x / Math.max(unseen, 1) * 100) + '%' : '-');
    console.log([f.split('/').pop().replace('.json', ''), 'unseen=' + Math.round(unseen / present * 100) + '%', 'of which: rawVis<0.5=' + pc(rawLowVis),
        'hiddenAfterSmooth=' + pc(smoothHidden), 'rawAngleOk=' + pc(rawAngleOk),
        'meanVis(s/e/w)=' + (visN ? [visSum.s, visSum.e, visSum.w].map(x => (x / visN).toFixed(2)).join('/') : '-')].join('\t'));
}
