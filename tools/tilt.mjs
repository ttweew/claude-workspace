// 手機左右歪幾度：感測器量的（meta.phone.roll，js/platform/tilt.js）和站直時用身體量的（meta.calibration.tilt，js/analysis/calibrate.js）對不對得起來（12/24）
//   為什麼要對：感測器的方向、正負號是照規格算的，沒有在真的手機上試過。弄反的話，拿來扣會把歪 5° 變成歪 10°（路線圖 133）
//   對得起來（方向都一樣、差得不多）才把自動扣打開。手機都放得很正的話看不出正負號，所以要有故意放歪的（往左、往右各一段，使用說明的主持人卡）
// 用法（在專案資料夾）：node tools/tilt.mjs <錄製檔或資料夾…>   （.json、錄製檔清單下載的 .zip 都可以）
import { readFile, readdir, stat } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readZip } from '../js/data/unzip.js';

const LEAN = 3;           // 感測器說歪這麼多以上，才看得出方向一不一樣
const LEAST = 4;          // 至少這麼多段歪的，而且左右都要有
const APART = 6;          // 兩個平均差這麼多以上：不是同一件事（人站直時身體本來就會斜，多半在 6° 以內）
const isNum = v => typeof v === 'number' && Number.isFinite(v);

// list：[{ name, roll, tilt }] → { rows, leaned, same（方向一樣的）, gap（感測器減身體，平均）, verdict: 'ok' | 'flipped' | 'apart' | 'few', text }
export function compareTilt(list) {
    const rows = list.filter(r => isNum(r.roll) && isNum(r.tilt)), leaned = rows.filter(r => Math.abs(r.roll) >= LEAN);
    const same = leaned.filter(r => Math.sign(r.roll) === Math.sign(r.tilt)).length, both = new Set(leaned.map(r => Math.sign(r.roll))).size === 2;
    const gap = rows.length ? rows.reduce((a, r) => a + r.roll - r.tilt, 0) / rows.length : 0, far = rows.filter(r => Math.abs(r.roll - r.tilt) > APART).length;
    const out = (verdict, text) => ({ rows, leaned: leaned.length, same, gap, verdict, text });
    if (leaned.length < LEAST || !both) return out('few', '看不出來：要有往左歪、往右歪各 2 段以上（現在歪 ' + LEAN + '° 以上的有 ' + leaned.length + ' 段）');
    if (same === 0) return out('flipped', '方向全部相反：cameraRoll 的正負號要反過來');
    if (same < leaned.length || far > rows.length * 0.2) return out('apart', '對不起來：' + leaned.length + ' 段歪的有 ' + same + ' 段方向一樣，' + far + ' 段差超過 ' + APART + '°。先不要打開');
    return out('ok', '方向都一樣，平均差 ' + gap.toFixed(1) + '°：可以打開自動扣');
}

async function* files(path) {
    if ((await stat(path)).isDirectory()) for (const f of (await readdir(path)).sort()) yield* files(join(path, f));
    else if (/\.json$/i.test(path)) yield { name: basename(path), text: await readFile(path, 'utf8') };
    else if (/\.zip$/i.test(path)) for (const f of (await readZip(new Blob([await readFile(path)]), n => /\.json$/i.test(n))).files) yield { name: f.name, text: await f.blob.text() };
}
export async function collect(paths) {
    const list = [];
    for (const p of paths) for await (const { name, text } of files(p)) {
        let meta;
        try { meta = JSON.parse(text).meta; } catch (err) { continue; }     // 不是錄製檔：跳過
        if (meta) list.push({ name, roll: meta.phone ? meta.phone.roll : null, tilt: meta.calibration ? meta.calibration.tilt : null });
    }
    return list;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
    const paths = process.argv.slice(2);
    if (!paths.length) { console.error('用法：node tools/tilt.mjs <錄製檔或資料夾…>'); process.exit(1); }
    const list = await collect(paths), r = compareTilt(list);
    console.log('| 錄製檔 | 感測器 | 身體 | 差 |\n|---|---|---|---|');
    for (const x of r.rows) console.log('| ' + x.name + ' | ' + x.roll + '° | ' + x.tilt + '° | ' + (x.roll - x.tilt).toFixed(1) + '° |');
    console.log('\n' + list.length + ' 個檔案，兩個數字都有的 ' + r.rows.length + ' 個。' + r.text);
}
