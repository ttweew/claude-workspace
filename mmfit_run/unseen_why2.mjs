// 看不到手肘的格子（原始的點）：是哪一條規則擋掉的
//   vis：肩、肘、腕有一個可信度 < 0.65（MIN_VISIBILITY）；short：上臂或前臂在畫面上太短（shortSegments）
// 用法：node unseen_why2.mjs <repo> 錄製檔...
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const [repo, ...files] = process.argv.slice(2);
const imp = p => import(pathToFileURL(join(repo, p)).href);
const { parseRecording } = await imp('js/data/replay-core.js');
const { P, isVisible } = await imp('js/skeleton/landmarks.js');
const { shortSegments } = await imp('js/analysis/angles.js');
for (const f of files) {
    const parsed = parseRecording(await readFile(f, 'utf8'));
    const W = parsed.meta.videoWidth, H = parsed.meta.videoHeight;
    let frames = 0, ok = 0;
    const why = { vis: 0, short: 0, both: 0 };
    const lens = [];
    for (const fr of parsed.frames) {
        if (!fr.raw) continue;
        frames++;
        const short = shortSegments(fr.raw, W, H);
        const sideOk = side => {
            const vis = ['SHOULDER', 'ELBOW', 'WRIST'].every(k => isVisible(fr.raw[P[side + '_' + k]]));
            const sh = short.has(side + '_upperArm') || short.has(side + '_forearm');
            return { vis, sh };
        };
        const L = sideOk('LEFT'), R = sideOk('RIGHT');
        if ((L.vis && !L.sh) || (R.vis && !R.sh)) { ok++; continue; }
        const visBad = !L.vis && !R.vis, shortBad = (L.vis && L.sh) || (R.vis && R.sh);
        if (visBad) why.vis++; else if (shortBad) why.short++; else why.both++;
        // 看得到的那一側的上臂、前臂長度（像素）
        for (const s of ['LEFT', 'RIGHT']) {
            const p = k => fr.raw[P[s + '_' + k]];
            if (!isVisible(p('SHOULDER')) || !isVisible(p('ELBOW')) || !isVisible(p('WRIST'))) continue;
            const d = (a, b) => Math.hypot((a.x - b.x) * W, (a.y - b.y) * H);
            lens.push([Math.round(d(p('SHOULDER'), p('ELBOW'))), Math.round(d(p('ELBOW'), p('WRIST')))]);
        }
    }
    const med = a => (a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : '-');
    console.log([f.split('/').pop().replace('.json', ''), 'frames=' + frames, 'ok=' + ok, 'blocked: vis=' + why.vis + ' short=' + why.short + ' other=' + why.both,
        'blockedArm(px) upper/fore median=' + med(lens.map(x => x[0])) + '/' + med(lens.map(x => x[1]))].join('\t'));
}
