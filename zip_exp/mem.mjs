// 錄影日那麼多段一次壓縮，記憶體最多用到多少：node mem.mjs <專案> <幾段> <每段幾 MB> <all|one>
//   all：現在的做法（全部讀進來再壓縮）；one：一段一段讀
import { readdirSync, readFileSync } from 'node:fs';
const [root, count, mb, mode] = process.argv.slice(2);
const H = await import(root + '/tests/browser/harness.mjs');
const site = await H.serve(), browser = await H.launch();
const { context, page } = await H.open(browser, [], { width: 390, height: 844, mobile: true });
await page.goto(site.base + 'help.html');
const mine = new Set();   // 這支程式開的瀏覽器
const rss = () => {
    let total = 0; const kids = new Map();
    for (const pid of readdirSync('/proc').filter(x => /^\d+$/.test(x))) try { const s = readFileSync('/proc/' + pid + '/stat', 'utf8'), ppid = +s.slice(s.lastIndexOf(')') + 2).split(' ')[1]; if (!kids.has(ppid)) kids.set(ppid, []); kids.get(ppid).push(+pid); } catch (e) {}
    const walk = pid => { try { total += +(/VmRSS:\s+(\d+)/.exec(readFileSync('/proc/' + pid + '/status', 'utf8')) || [0, 0])[1]; } catch (e) {} for (const k of kids.get(pid) || []) walk(k); };
    for (const k of kids.get(process.pid) || []) walk(k);
    return total / 1024;
};
// 存 count 段：數字和真的錄製檔差不多（壓縮後約剩 1/5）
await page.evaluate(async ([count, mb]) => {
    const { saveRecording } = await import('./js/data/library.js');
    for (let i = 0; i < count; i++) {
        const parts = ['{"frames":['];
        let n = 0;
        while (n < mb * 1e6) { const s = Array.from({ length: 400 }, () => '{"x":' + Math.random().toFixed(4) + ',"y":' + Math.random().toFixed(4) + ',"z":-0.1,"visibility":0.99},').join(''); parts.push(s); n += s.length; }
        parts.push('{}]}');
        await saveRecording({ name: 'test_A_squat_try1_' + i, meta: { workout: 'squat' }, seconds: 40, frames: 1200, blob: new Blob(parts) });
    }
}, [+count, +mb]);
await page.waitForTimeout(2500);
const base = rss(); let peak = base; const timer = setInterval(() => { peak = Math.max(peak, rss()); }, 60);
const t0 = Date.now();
const out = await page.evaluate(async mode => {
    const { listRecordings, getRecordingFile } = await import('./js/data/library.js'), { makeZip } = await import('./js/data/zip.js');
    const items = await listRecordings(), files = [];
    if (mode === 'all') for (const item of items) files.push({ name: item.name + '.json', blob: await getRecordingFile(item.id), date: new Date() });
    else for (const item of items) files.push({ name: item.name + '.json', read: () => getRecordingFile(item.id), date: new Date() });
    const zip = await makeZip(files);
    return { n: items.length, raw: items.reduce((s, i) => s + i.size, 0) / 1e6, zip: zip.size / 1e6 };
}, mode);
clearInterval(timer);
console.log(H.BROWSER, mode, out.n + ' 段', out.raw.toFixed(0) + ' MB → zip ' + out.zip.toFixed(0) + ' MB', '｜本來', base.toFixed(0), 'MB，最多', peak.toFixed(0), 'MB，多用', (peak - base).toFixed(0), 'MB｜', ((Date.now() - t0) / 1000).toFixed(1), '秒');
await browser.close(); await site.close();
