// 拿掉一步會差多少（12/27，docs/baseline.md）：把網站的一個步驟關掉，同一批真人資料重算一次
//   為什麼：報告寫了很多步驟（平滑、擋鬼點、面對手機換方法……），老師會問「每一步真的有用嗎」。關掉再算一次就知道值多少
//   怎麼做：把 js/、tools/ 複製到暫存資料夾，照 STEPS 換掉那一行，跑 tools/totals.mjs。網站自己的程式不動
//     換的那一行改寫了、找不到，就停下來說（tests/ablation.test.mjs 也會檢查），不會默默變成「沒有差」
// 用法（在專案資料夾，後面接 tools/totals.mjs 的資料路徑；一種約 1 分半，--jobs 3 一次跑三種）：
//   node tools/ablation.mjs --mmfit … --rehab24 … [--jobs 3] [--only smooth,front] [--out 報告.md]
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { percentText } from '../js/data/metrics.js';
import { TOTALS, SOURCES, parsePaths } from './totals.mjs';
import { sum } from './span.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
// 手機歪 deg 度：把每一格骨架繞畫面中間轉過去（縮小一點，腳才不會轉出畫面）
const tilted = deg => ['js/skeleton/pipeline.js', 'process(raw, timeMs, width, height) {', `process(given, timeMs, width, height) {
        const c = 0.85 * Math.cos(${deg} * Math.PI / 180), s = 0.85 * Math.sin(${deg} * Math.PI / 180);
        const raw = given && given.map(p => { const x = (p.x - 0.5) * width, y = (p.y - 0.5) * height; return { ...p, x: (x * c - y * s) / width + 0.5, y: (x * s + y * c) / height + 0.5 }; });`];
// 深蹲前先站好 2 秒（網站會請人這樣做，公開影片的人大多一開始就蹲）：前 6 秒裡站得最直的那一格停 2 秒
const standFirst = ['js/data/replay-core.js', 'const frames = parsed.frames;', `const t0 = parsed.frames[0].t, tall = f => (f.raw ? (f.raw[27].y + f.raw[28].y - f.raw[11].y - f.raw[12].y) / 2 : -1);
    const still = parsed.frames.filter(f => f.t - t0 < 6000).reduce((a, b) => (tall(b) > tall(a) ? b : a));
    const frames = workout !== 'squat' ? parsed.frames : [...Array.from({ length: 60 }, (_, i) => ({ ...still, t: i * 1000 / 30 })), ...parsed.frames.map(f => ({ ...f, t: f.t - t0 + 2000 }))];`];
// 每一步：[檔案, 網站現在的那一行, 換成什麼]
//   when：這一步是為了什麼情況做的，在那個情況下再比一次。公開影片的手機放得很正、人沒有先站好，看不出校正的用處：
//     只拿有完整影片的 Mendeley（側面、做對的深蹲），先站好 2 秒，再把手機往前、往後各歪 8°
export const STEPS = [
    { id: 'smooth', name: '骨架不平滑', edits: [['js/skeleton/pipeline.js', 'const landmarks = raw ? this.smoother.smooth(raw, timeMs) : null;', 'const landmarks = raw ? raw.map(p => ({ ...p })) : null;']] },
    { id: 'ghost', name: '不擋鬼點', edits: [['js/skeleton/pipeline.js', 'if (!this.ghosts.update(landmarks, timeMs, width, height)) {', 'if (false) {']] },
    { id: 'front', name: '面對手機不換方法，只看膝蓋、手肘的角度', edits: [
        ['js/analysis/reps.js', 'return this.config.front ? new FrontCounter(this.config.front) : null;', 'return null;'],
        ['js/analysis/workouts.js', 'create: () => new PushupCounter(PUSHUP_CONFIG),', 'create: () => new RepCounter({ ...PUSHUP_CONFIG, front: undefined }),']] },
    { id: 'side', name: '固定看左邊的手腳，不挑看得清楚的那一側', edits: [['js/skeleton/landmarks.js', 'return score(other) > score(current) + margin ? other : current;', "return 'LEFT';"]] },
    { id: 'own', name: '不照每個人站直的樣子校正', edits: [['js/analysis/tracker.js', "const CALIBRATED = ['squat', 'lunge'];", 'const CALIBRATED = [];']],
        when: { sources: ['mendeley'], ways: [['先站好 2 秒', [standFirst]], ['先站好 2 秒，手機歪 8°，人看起來更往前倒', [standFirst, tilted(-8)]], ['先站好 2 秒，手機歪 8°，人看起來比較直', [standFirst, tilted(8)]]] } },
    { id: 'hold', name: '做錯不用持續 0.4 秒，一格就算', edits: [['js/analysis/form.js', 'export const FORM_HOLD = { showMs: 400, hideMs: 600 };', 'export const FORM_HOLD = { showMs: 0, hideMs: 600 };']] },
    { id: 'aspect', name: '算角度時忘了畫面不是正方形', edits: [['js/analysis/angles.js', 'const px = p => ({ x: p.x * width, y: p.y * height, z: 0 });', 'const px = p => ({ x: p.x, y: p.y, z: 0 });']] }
];

// 換掉一行：剛好找到一次才換，不然就丟出錯誤
export function applyEdit(text, [file, from, to]) {
    const n = text.split(from).length - 1;
    if (n !== 1) throw new Error(file + '：要換的那一行找到 ' + n + ' 次，程式改寫過了，tools/ablation.mjs 的 STEPS 要跟著改');
    return text.replace(from, () => to);
}
export async function patchedCopy(step, root = ROOT) {
    const dir = await mkdtemp(join(tmpdir(), 'ablation-' + step.id + '-'));
    for (const name of ['js', 'tools']) await cp(join(root, name), join(dir, name), { recursive: true });
    await cp(join(root, 'package.json'), join(dir, 'package.json'));
    for (const edit of step.edits) await writeFile(join(dir, edit[0]), applyEdit(await readFile(join(dir, edit[0]), 'utf8'), edit));
    return dir;
}

const rate = c => c.ok / c.all;
const change = (a, b) => { const d = Math.round((rate(b) - rate(a)) * 1000) / 10; return d > 0 ? '＋' + d : d < 0 ? '−' + -d : '0'; };
// full：網站現在的 rows；results：[{ step, rows, when（step.when 的每一種情況：{ name, rows: [網站現在的, 拿掉這一步的] }） }]
export function reportText(full, results) {
    const totals = Object.keys(TOTALS).filter(t => full.some(r => r.total === t)), of = (rows, t) => sum(rows.filter(r => r.total === t)), cell = c => c.ok + '／' + c.all + '（' + percentText(rate(c)) + '）';
    const parts = rows => [...new Set(rows.map(r => r.line))].flatMap(line => totals.map(t => ({ line, t, c: sum(rows.filter(r => r.line === line && r.total === t)) }))).filter(p => p.c.all);
    const base = parts(full);
    const out = ['# 拿掉一步會差多少（`node tools/ablation.mjs` 印的）', '', '| | ' + totals.map(t => TOTALS[t]).join(' | ') + ' |', '|---|' + totals.map(() => '---').join('|') + '|',
        '| **網站現在的** | ' + totals.map(t => cell(of(full, t))).join(' | ') + ' |',
        ...results.map(r => '| ' + r.step.name + ' | ' + totals.map(t => { const c = of(r.rows, t); return c.all ? cell(c) + ' ' + change(of(full, t), c) : '—'; }).join(' | ') + ' |'),
        '', '後面的數字是比網站現在的多幾個百分點。每一下的合計「幾下」會不一樣：數不到的那幾下沒辦法判斷對錯。', '', '## 差 2 個百分點以上的是哪幾項', ''];
    for (const r of results) {
        const now = parts(r.rows), list = base.map(b => ({ b, n: now.find(p => p.line === b.line && p.t === b.t) })).filter(({ b, n }) => !n || Math.abs(rate(n.c) - rate(b.c)) >= 0.02);
        out.push('- **' + r.step.name + '**：' + (list.map(({ b, n }) => b.line + (b.t === 'good' ? '（做對的）' : '') + ' ' + cell(b.c) + ' → ' + (n ? cell(n.c) : '一下都沒有')).join('；') || '沒有'));
    }
    for (const r of results.filter(r => r.when)) {
        out.push('', '## 有沒有「' + r.step.name.replace(/^不/, '') + '」，在需要它的情況下', '', '| | 有 | 沒有 |', '|---|---|---|');
        for (const { name, rows: [a, b] } of r.when) for (const p of parts(a)) {
            const q = sum(b.filter(x => x.line === p.line && x.total === p.t));
            if (p.c.ok !== q.ok || p.c.all !== q.all) out.push('| ' + name + '：' + p.line + '，' + TOTALS[p.t] + ' | ' + cell(p.c) + ' | ' + cell(q) + ' ' + change(p.c, q) + ' |');
        }
    }
    return out.join('\n') + '\n';
}

export async function main(args) {
    const take = flag => { const i = args.indexOf(flag); return i < 0 ? null : args.splice(i, 2)[1]; };
    const out = take('--out'), jobs = Number(take('--jobs') || 1), only = take('--only');
    const steps = only ? only.split(',').map(id => STEPS.find(s => s.id === id)) : STEPS;
    if (!(jobs >= 1) || steps.includes(undefined)) throw new Error('--jobs 要是 1 以上；--only 只能是 ' + STEPS.map(s => s.id).join('、'));
    const paths = parsePaths(args);
    if (!Object.keys(paths).length || args.length) throw new Error('要接 tools/totals.mjs 的資料路徑：' + SOURCES.map(k => '--' + k + ' …').join(' '));
    const flags = keys => Object.entries(paths).filter(([k]) => !keys || keys.includes(k)).flatMap(([k, list]) => ['--' + k, ...list.map(p => resolve(p))]);
    const cases = steps.filter(s => s.when && flags(s.when.sources).length).flatMap(s => s.when.ways.flatMap(([, way], i) => [[s.id + '-with-' + i, way], [s.id + '-without-' + i, [...way, ...s.edits]]].map(([id, edits]) => ({ id, edits, sources: s.when.sources }))));
    const queue = [{ id: 'full', edits: [] }, ...steps, ...cases], done = new Map();
    const work = async () => {
        for (let step; (step = queue.shift());) {
            const dir = await patchedCopy(step);
            try {
                const { stdout } = await promisify(execFile)(process.execPath, [join(dir, 'tools', 'totals.mjs'), ...flags(step.sources), '--json'], { maxBuffer: 1e8 });
                done.set(step.id, JSON.parse(stdout));
            } finally {
                await rm(dir, { recursive: true, force: true });
            }
        }
    };
    await Promise.all(Array.from({ length: jobs }, work));
    const text = reportText(done.get('full'), steps.map(step => ({ step, rows: done.get(step.id),
        when: cases.some(c => c.id.startsWith(step.id + '-')) ? step.when.ways.map(([name], i) => ({ name, rows: [done.get(step.id + '-with-' + i), done.get(step.id + '-without-' + i)] })) : null })));
    if (out) await writeFile(out, text);
    return text;
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
    main(process.argv.slice(2)).then(t => process.stdout.write(t), err => { console.error(err.message); process.exitCode = 1; });
}
