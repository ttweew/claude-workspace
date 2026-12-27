// 研究成果頁（results.html，12/22）：報告時直接打開的一頁，數字是整理好貼上去的。這裡核對：
//   長條、百分比和旁邊的「幾分之幾」一樣；合計是下面每一列加起來的；每個數字在出處（docs/public-data.md）都找得到
// 資料集不在 repo（有真人、有的沒授權），GitHub 上不能重算；重算的指令寫在 docs/public-data.md
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { scores, percentText } from '../js/data/metrics.js';
import { SQUAT, levelText } from '../js/analysis/squat.js';
import { PUSHUP_CONFIG, LUNGE_CONFIG } from '../js/analysis/workouts.js';
import { FORM_RULES, SAG, PIKE } from '../js/analysis/form.js';

const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const html = read('results.html');
const doc = read('docs/public-data.md');
const section = id => {
    const start = html.indexOf('<section id="' + id + '"');
    assert.ok(start > 0, '有這一節：' + id);
    return html.slice(start, html.indexOf('</section>', start));
};
const text = s => s.replace(/<[^>]+>/g, '');
// 百分比：一位小數（和長條、大數字的寫法一樣）；整數不寫「.0」
const percent = (n, of) => String(Math.round(n / of * 1000) / 10);

// 一張長條表的每一列：動作、小字、幾分之幾、長條有多長
function barRows(part) {
    return [...part.matchAll(/<tr><th scope="row">([^<]+)<small>([^<]+)<\/small><\/th><td><span class="meter"><span class="ratio">(\d+)／(\d+) [^<]+<\/span><span class="bar" aria-hidden="true"><span style="--v:([\d.]+)"><\/span><\/span><\/span><\/td><\/tr>/g)]
        .map(m => ({ name: m[1], small: m[2], n: Number(m[3]), of: Number(m[4]), bar: m[5] }));
}
const tables = [...section('public').matchAll(/<table class="result-table bar-table"[\s\S]*?<\/table>/g)].map(m => barRows(m[0]));
const sum = rows => [rows.reduce((s, r) => s + r.n, 0), rows.reduce((s, r) => s + r.of, 0)];

test('長條的長度和旁邊的幾分之幾一樣（改了數字忘了改長條會被抓到）', () => {
    assert.deepEqual(tables.map(t => t.length), [11, 7, 4, 6], '數次數、做對的、做錯的、面對手機看膝蓋的四張表都讀得到');
    for (const r of tables.flat()) {
        assert.ok(r.n <= r.of, r.name);
        assert.equal(r.bar, percent(r.n, r.of), r.name + ' ' + r.small);
    }
});

test('最上面的四個大數字：百分比算得對，而且就是下面每一列加起來的', () => {
    const stats = [...section('headline').matchAll(/<span class="stat-value">([\d.]+)%<\/span><span class="stat-label">([^<]+)<\/span><span class="stat-of">(\d+)／(\d+) /g)]
        .map(m => ({ value: m[1], label: m[2], n: Number(m[3]), of: Number(m[4]) }));
    assert.equal(stats.length, 4);
    for (const s of stats) assert.equal(s.value, percent(s.n, s.of), s.label);
    const [count, good, bad] = tables;
    const single = count.filter(r => /每段一[下次]$/.test(r.small) && !r.small.startsWith('Zenodo'));   // ALEX-GYM-1 的弓箭步一段兩下，不算在裡面
    assert.equal(single.length, 4);
    assert.deepEqual([stats[0].n, stats[0].of], sum(single), '側面剛好數到一下：EC3D 三個動作、ALEX-GYM-1 深蹲');
    const sets = count.filter(r => r.small.startsWith('MM-Fit'));
    assert.equal(sets.length, 5);
    assert.deepEqual([stats[1].n, stats[1].of], sum(sets), '整組次數全對：MM-Fit 的深蹲、弓箭步和三種方向的伏地挺身');
    assert.deepEqual([stats[2].n, stats[2].of], sum(bad), '做錯的抓得到');
    // 面對手機看膝蓋的那幾列（12/24）不加進來：只看一種錯，本來就比較不會說錯，加進去合計會變好看
    assert.deepEqual([stats[3].n, stats[3].of], sum(good), '做對的沒被說做錯');
});

test('頁面上的每一個「幾分之幾」，出處的總表都找得到', () => {
    const missing = [...new Set(tables.flat().map(r => r.n + '／' + r.of))].filter(x => !doc.includes(x + ' '));
    assert.deepEqual(missing, []);
    for (const x of ['369／371', '664／666', '188／191', '788／875', '122／167']) assert.ok(doc.includes(x), x);
});

// GitHub 首頁（README，12/26）也寫了這四個數字：老師點報告裡的連結會先看到那一頁
test('README 的四個大數字和研究成果頁一樣', () => {
    const rows = [...read('README.md').matchAll(/\| ([\d.]+)%（(\d+)／(\d+) [段組下]） \|/g)].map(m => [m[1], Number(m[2]), Number(m[3])]);
    const stats = [...section('headline').matchAll(/<span class="stat-value">([\d.]+)%<\/span><span class="stat-label">[^<]+<\/span><span class="stat-of">(\d+)／(\d+) /g)].map(m => [m[1], Number(m[2]), Number(m[3])]);
    assert.equal(rows.length, 4);
    assert.deepEqual([...rows].sort(), [...stats].sort());
});

// AI 判得準不準（12/28）：tools/ai-exam.mjs 印的數字，頁面、報告素材的表 2、docs/score.md 三個地方一樣
test('AI 的表：每一格和報告素材的表 2 一樣，現在的 AI 和規則也和 docs/score.md 一樣', () => {
    const page = [...section('fixed').match(/<table class="result-table ai-table">[\s\S]*?<\/table>/)[0].matchAll(/<tr><th scope="row">([^<]+)<small>(\d+) 下[^<]+<\/small><\/th>([\s\S]*?)<\/tr>/g)]
        .map(m => ({ name: m[1], n: m[2], cells: [...m[3].matchAll(/<td>(?:<strong>)?([\d.]+%)/g)].map(c => c[1]) }));
    const lines = f => read(f).split('\n').filter(l => l.startsWith('| ')).map(l => l.split('|').slice(1, -1).map(c => c.replace(/\*/g, '').trim()));
    const report = lines('docs/final-report.md'), score = lines('docs/score.md');
    assert.equal(page.length, 3);
    for (const { name, n, cells } of page) {
        assert.ok(report.some(c => c[1] === n && c.slice(2).join() === cells.join()), name + '：報告素材');
        assert.ok(score.some(c => c[1] === n && c.slice(2).join() === cells.slice(1).join()), name + '：score.md');
    }
});

// 和別人的做法比（12/27）：工具印的數字貼在 docs/baseline.md，頁面上的表、文字都要和那裡一樣
test('和別人的做法比：兩張表、文字裡的數字和 docs/baseline.md 一樣', () => {
    const base = read('docs/baseline.md'), part = section('compare');
    const cells = start => { const line = base.split('\n').find(l => l.startsWith('| ' + start)); assert.ok(line, start); return line.split('|').slice(2, -1).map(c => c.replace(/\*/g, '').trim()); };
    const [races, spans] = [...part.matchAll(/<tbody>([\s\S]*?)<\/tbody>/g)].map(m => [...m[1].matchAll(/<tr><th scope="row">([^<]+)(?:<small>([^<]+)<\/small>)?<\/th>([\s\S]*?)<\/tr>/g)]
        .map(r => ({ name: r[1], small: r[2], cells: [...r[3].matchAll(/<td>(?:<strong>)?([^<]+)/g)].map(c => c[1]), best: [...r[3].matchAll(/<td>(<strong>)?/g)].map(c => !!c[1]) })));
    const LINES = { 伏地挺身: '伏地挺身，MM-Fit，', 深蹲: '深蹲，MM-Fit，', '深蹲，側面': '深蹲，REHAB24-6，側面，', '深蹲，斜 45°': '深蹲，REHAB24-6，斜 45°，', '深蹲，面對手機': '深蹲，REHAB24-6，正面，',
        '選深蹲，人在休息': '選深蹲，在休息（99 段）', '選伏地挺身，人在休息': '選伏地挺身，在休息（110 段）' };
    assert.deepEqual(races.map(r => r.name).sort(), Object.keys(LINES).sort());
    for (const r of races) {
        const want = cells(LINES[r.name]).slice(0, 3);
        assert.deepEqual(r.cells, want.map(c => c.split('／')[0]), r.name);
        if (want[0].includes('／')) assert.ok(r.small.includes(' ' + want[0].match(/／(\d+)/)[1] + ' '), r.name + '：幾組、幾下');
        // 粗體是這一列最好的：輸的那一列不能把自己標成粗體
        const n = r.cells.map(Number), top = r.small.includes('越少越好') ? Math.min(...n) : Math.max(...n);
        assert.deepEqual(r.best, n.map(v => v === top), r.name + '：粗體標在最好的那一格');
    }
    const SPANS = { '側面，剛好數到一下': '側面，一段一下', '連續做約 10 下，整組全對': '連續做約 10 下，整組全對 | 188', '做對的，沒被說做錯': '做對的，沒被說做錯', '做錯的，網站抓得到': '做錯的，抓得到',
        'AI：做對的，沒被說做錯': 'AI：做對的，沒被說做錯', 'AI：做錯的，說得出是哪一種': 'AI：做錯的，說得出是哪一種', 'AI：物理治療師說做對的，沒被說做錯': 'AI：物理治療師說做對的' };
    assert.deepEqual(spans.map(r => r.name), Object.keys(SPANS));
    for (const r of spans) { const c = cells(SPANS[r.name]); assert.deepEqual(r.cells, [c[1], c[2].replace('%～', '～')], r.name); }
    // 文字：拿掉一步
    const off = name => cells(name), n = c => c.match(/(\d+)／(\d+)/).slice(1).map(Number), now = off('**網站現在的**').slice(0, 3).map(n), said = text(part);
    assert.ok(said.includes('整組全對的從 ' + now[0][0] + ' 組剩 ' + n(off('面對手機不換方法')[0])[0] + ' 組（共 ' + now[0][1] + ' 組）'));
    const hold = off('做錯不用持續 0.4 秒'), good = n(hold[1]), bad = n(hold[2]), was = now[1][1] - now[1][0], more = good[1] - good[0];
    assert.ok(said.includes('做錯的多抓到 ' + (bad[0] - now[2][0]) + ' 下（' + now[2][0] + ' → ' + bad[0] + ' 下），可是做對的多冤枉 ' + (more - was) + ' 下（' + was + ' → ' + more + ' 下）'), said);
    assert.ok(said.includes('做錯的從抓到 ' + now[2][0] + ' 下剩 ' + n(off('固定看左邊')[2])[0] + ' 下'));
    const [own, none] = off('手機歪 8°，人看起來更往前倒').map(n);
    assert.ok(said.includes('做對的深蹲被說錯的從 ' + (none[1] - none[0]) + ' 下變 ' + (own[1] - own[0]) + ' 下（約 ' + own[1] + ' 下）'));
});

// 沒看過的考題（12/27）：第一次考的成績照登，不能換成改了以後的
test('沒看過的考題：長條和幾分之幾一樣；每個數字在 docs/rehab24.md 都找得到，表上是第一次考的成績', () => {
    const part = section('exam'), rows = barRows(part), exam = read('docs/rehab24.md'), first = exam.slice(exam.indexOf('## 考試成績'), exam.indexOf('## 考完以後改了什麼'));
    assert.equal(rows.length, 7);
    for (const r of rows) {
        assert.equal(r.bar, percent(r.n, r.of), r.name);
        const n = r.name.startsWith('蹲多深') ? '| 98 下有 **' + r.n + ' 下一樣' : r.of + ' 下 | ' + r.n + '（';
        assert.ok(first.replace(/\*\*(\d+)（/g, '$1（').includes(n.replace(/^\| /, '')), r.name + ' ' + n);
    }
    const numbers = [...new Set(text(part + section('headline').split('組員實測')[0].split('沒看過的考題')[1]).match(/\d+／\d+|\d+\.\d°/g))];
    assert.ok(numbers.length >= 14, numbers.join(' '));
    assert.deepEqual(numbers.filter(x => !exam.includes(x) && !rows.some(r => r.n + '／' + r.of === x)), []);
});

test('改之前、改之後：長條照同一個總數畫，數字和總表一樣', () => {
    const cards = [...section('fixed').matchAll(/<li class="ba">[\s\S]*?<\/li>/g)].map(m => {
        const small = m[0].match(/<small>([^<]+)<\/small>/)[1];
        const rows = [...m[0].matchAll(/--v:([\d.]+)"><\/span><\/span><span class="ratio">(\d+) ([組下分段])</g)].map(r => ({ bar: r[1], n: Number(r[2]), unit: r[3] }));
        const of = small.match(/(\d+) [組下段]/);
        return { small, rows, of: of ? Number(of[1]) : null };
    });
    assert.equal(cards.length, 20);
    for (const c of cards) {
        assert.equal(c.rows.length, 2, c.small);
        // 沒寫總數的（休息時多算幾下）：以比較多的那次當 100%；分數（AI 評分，12/23）滿分就是 100
        const points = c.rows[0].unit === '分', of = points ? 100 : c.of ?? Math.max(...c.rows.map(r => r.n));
        for (const r of c.rows) assert.equal(r.bar, percent(r.n, of), c.small);
        const cell = r => (c.of === null || points ? r.n + ' ' + r.unit : r.n + '／' + of + ' ' + r.unit);
        assert.ok(doc.includes('| ' + cell(c.rows[0]) + ' | ' + cell(c.rows[1]) + ' |'), '總表有「以前 | 現在」：' + c.small);
    }
});

test('蹲多深的圖：圓點就是右邊寫的度數、在橫條裡面、不超出刻度；數字和總表一樣；虛線是網站現在的標準', () => {
    const part = section('depth');
    const rows = [...part.matchAll(/<div class="deg-row (good|shallow)"><span class="deg-name">([^<]+)<small>(\d+) 下<\/small><\/span><span class="deg-track" aria-hidden="true"><span class="deg-half" style="--from:(-?\d+);--to:(-?\d+)"><\/span><span class="deg-dot" style="--at:(-?\d+)"><\/span><\/span><span class="deg-value">([^<]+)<\/span><\/div>/g)]
        .map(m => ({ kind: m[1], name: m[2], n: Number(m[3]), from: Number(m[4]), to: Number(m[5]), at: Number(m[6]), text: m[7] }));
    assert.deepEqual(rows.map(r => r.kind), ['good', 'shallow', 'good', 'shallow', 'good', 'shallow']);
    const css = read('css/results.css'), at = name => Number(css.match(new RegExp('--' + name + ': (-?\\d+);'))[1]);
    const lo = at('lo'), hi = lo + at('span');
    for (const r of rows) {
        assert.equal(r.text, levelText(r.at), r.name + '：和提示同一種寫法（低 17°、平行、差 18°）');
        assert.ok(lo <= r.from && r.from <= r.at && r.at <= r.to && r.to <= hi, r.name);
        assert.ok(doc.includes('| ' + r.n + ' | ' + r.from + '°／' + r.at + '°／' + r.to + '° |'), r.name);
    }
    // 圖要說的事：每一份資料裡，夠深的那一半人都在線的左邊，太淺的都在右邊
    for (const r of rows) assert.ok(r.kind === 'good' ? r.to <= SQUAT.PARALLEL : r.from > SQUAT.PARALLEL, r.name + ' ' + r.from + '～' + r.to);
    assert.equal(at('limit'), SQUAT.PARALLEL, '網站的門檻改了的話，圖上的線、文字要一起改');
    assert.ok(text(part).includes('網站：差 ' + SQUAT.PARALLEL + '° 以內'));
    // 文字裡的「幾下有幾下」和總表的門檻試算一樣
    const total = name => { const c = doc.split('\n').find(l => l.startsWith('| ' + name)).split('|').map(s => s.trim()); return c.slice(-3, -1).map(s => s.split('／').map(Number)); };
    const [deepWas, shallowWas] = total('膝蓋 90° 以下（12/24 以前）'), [deep, shallow] = total('大腿差 ' + SQUAT.PARALLEL + '° 以內（現在）');
    assert.ok(text(part).includes(shallow[1] + ' 下裡，以前有 ' + shallowWas[0] + ' 下算到位，現在剩 ' + shallow[0] + ' 下'), text(part));
    assert.ok(text(part).includes(deep[1] + ' 下裡，以前 ' + deepWas[0] + ' 下，現在 ' + deep[0] + ' 下'));
    assert.equal(rows.filter(r => r.kind === 'good').reduce((a, r) => a + r.n, 0), deep[1]);
    assert.equal(rows.filter(r => r.kind === 'shallow').reduce((a, r) => a + r.n, 0), shallow[1]);
});

test('動作標準：網站怎麼判斷，和程式裡的門檻一樣；每個動作都有出處，文件裡也有', () => {
    const cards = Object.fromEntries([...section('standards').matchAll(/<li class="ba">([\s\S]*?)<\/li>/g)].map(m => [m[1].match(/<h3>([^<]+)<\/h3>/)[1], text(m[1].split('網站怎麼判斷')[1])]));
    assert.deepEqual(Object.keys(cards), ['深蹲', '伏地挺身', '弓箭步', '棒式']);
    assert.ok(cards['深蹲'].includes('差 ' + SQUAT.PARALLEL + '° 以內算到位，差 ' + SQUAT.HALF + '° 以內是「再低一點」'), cards['深蹲']);
    assert.ok(cards['伏地挺身'].includes('手肘 ' + PUSHUP_CONFIG.good + '° 以下算到位'));
    assert.ok(cards['弓箭步'].includes('都到 ' + LUNGE_CONFIG.good + '° 以下算到位；上半身前傾超過 ' + FORM_RULES.lunge.find(r => r.id === 'lean').why.limit + '° 會提醒'));
    // 棒式的門檻是「肩到腳踝的長度」的比例；大人側躺著約 130 公分
    assert.ok(cards['棒式'].includes('塌下去約 ' + Math.round(SAG * 130) + ' 公分、翹起來約 ' + Math.round(PIKE * 130) + ' 公分'), cards['棒式']);
    const standards = read('docs/standards.md');
    const links = [...section('standards').matchAll(/href="(https:[^"]+)"/g)].map(m => m[1]);
    assert.ok(links.length >= 6);
    for (const url of links) assert.ok(standards.includes(url), url);
});

test('公開資料的四個指標（弓箭步的膝蓋、深蹲的腳跟）：用上面兩張表的下數算出來一樣', () => {
    for (const [from, goodName, badName] of [['EC3D', '弓箭步', '弓箭步，前膝超過腳尖'], ['ALEX-GYM-1', '深蹲，只看腳跟', '深蹲，腳跟離地']]) {
        const pick = (rows, name) => rows.find(r => r.name === name && r.small.startsWith(from)), good = pick(tables[1], goodName), bad = pick(tables[2], badName);
        const s = scores({ tp: bad.n, fn: bad.of - bad.n, fp: good.of - good.n, tn: good.n });
        const line = '精確率 ' + percentText(s.precision) + '、召回率 ' + percentText(s.recall) + '、準確率 ' + percentText(s.accuracy) + '、F1 ' + percentText(s.f1);
        assert.ok(text(section('public')).includes(line), line);
        assert.ok(doc.includes(line), line);
        assert.ok(text(section('public')).includes(from + '，' + (good.of + bad.of) + ' 下'));
    }
});

test('手機放哪裡：模擬的人那張表，是 docs/phone-placement.md 每一格加起來的', () => {
    const place = read('docs/phone-placement.md');
    const page = [...section('distance').matchAll(/<tr><th scope="row">(深蹲|弓箭步|伏地挺身|棒式)(?:<small>[^<]*<\/small>)?<\/th><td>(\d+)／(\d+)<\/td><td><strong>(\d+)／(\d+)<\/strong><\/td><\/tr>/g)];
    assert.equal(page.length, 4);
    for (const [, name, before, of, after, of2] of page) {
        const cells = place.match(new RegExp('\\| ' + name + '(?:（計時）)? \\| (\\d+)／(\\d+) → (\\d+)／\\d+ \\| (\\d+)／(\\d+) → (\\d+)／\\d+ \\| (\\d+)／(\\d+) → (\\d+)／')).slice(1).map(Number);
        const add = k => cells[k] + cells[k + 3] + cells[k + 6];
        assert.deepEqual([before, after, of, of2].map(Number), [add(0), add(2), add(1), add(1)], name);
    }
});

test('目錄的每一項都連得到；有出處和授權', () => {
    const toc = html.slice(html.indexOf('<ul class="toc"'), html.indexOf('</ul>', html.indexOf('<ul class="toc"')));
    const ids = [...toc.matchAll(/href="#([^"]+)"/g)].map(m => m[1]);
    assert.ok(ids.length >= 10);
    assert.deepEqual(ids, [...html.matchAll(/<section id="([^"]+)"/g)].map(m => m[1]), '目錄的順序和頁面一樣、沒有漏');
    for (const url of ['zenodo.org/records/7672767', 'zenodo.org/records/18859797', 'doi.org/10.17632/kgbb3yn47p.3']) {
        assert.match(section('public'), new RegExp(url.replace(/[.]/g, '\\.') + '" target="_blank" rel="noopener">[^<]*CC BY 4\\.0'), url);
    }
    // 外面的連結都開新分頁、不把這一頁交給對方
    for (const m of html.matchAll(/<a href="https:[^>]*>/g)) if (!m[0].includes('mediapipe-assets')) assert.match(m[0], /target="_blank" rel="noopener"/, m[0]);
});

// 12/15 起深蹲、伏地挺身的 AI 加了真人訓練，報告工具卻到 12/22 還寫「用合成的火柴人訓練」：改成照網站現在的模型寫（modelSource），換模型時自己會變
test('公開資料的報告：AI 用什麼訓練照網站現在的模型寫，不寫死', () => {
    for (const f of ['ec3d', 'zenodo-squat', 'alexgym', 'mmfit', 'mendeley']) {
        const code = read('tools/' + f + '.mjs');
        assert.ok(code.includes('modelSource('), f);
        assert.ok(!/用合成的火柴人訓練|，合成資料訓練|（合成資料訓練/.test(code), f);
    }
    // Mendeley 是拿來訓練網站 AI 的那一份：報告要提醒「這些人它看過，數字會偏高」
    assert.match(read('tools/mendeley.mjs'), /這些人它看過，數字會偏高/);
});

test('慢的手機也數得準（每秒 5 格）：和 docs/mmfit.md 的表同一個數字', () => {
    const row = text(section('speed').match(/<tr><th scope="row">慢的手機也數得準<\/th>[\s\S]*?<\/tr>/)[0]);
    const cells = read('docs/mmfit.md').match(/^\| 5 \| (.+) \|$/m)[1].split('|').map(s => s.trim().replace(/\*/g, ''));
    const now = cells.map(c => Number(c.match(/(\d+) 組$/)[1]));      // 伏地挺身（MediaPipe、YOLO）、深蹲、弓箭步
    assert.deepEqual([...row.matchAll(/(深蹲|弓箭步|伏地挺身) (\d+)／(\d+) 組/g)].map(m => [m[1], +m[2], +m[3]]),
        [['深蹲', now[2], 64], ['弓箭步', now[3], 62], ['伏地挺身', now[0], 65]]);
});

const REVIEW = /\n## 三、文獻回顧[^]*?(?=\n## )/;

// 期末報告素材（docs/final-report.md，12/23）：組員直接複製到書面報告，數字要和研究成果頁一樣（改了一邊忘了另一邊會被抓到）
test('期末報告素材的每一個數字，研究成果頁都有', () => {
    // 第三節「文獻回顧」寫的是別人的數字，研究成果頁沒有：不比，另外檢查出處（下面那一項）
    const page = text(html).replace(/\s+/g, ''), report = read('docs/final-report.md').replace(REVIEW, '');
    const numbers = [...new Set(report.match(/\d+／\d+|\d+(?:\.\d+)?[%°]/g))];
    assert.ok(numbers.length > 30, '讀得到 ' + numbers.length + ' 個');
    assert.deepEqual(numbers.filter(n => !page.includes(n)), []);
    // 改之前、改之後的表：同一個項目在研究成果頁寫的是同樣的兩個數字
    const pairs = [...text(section('public') + html.slice(html.indexOf('</section>', html.indexOf('<section id="public"')))).replace(/\s+/g, '').matchAll(/以前(\d+)(組|分|下)現在(\d+)(?:組|分|下)/g)].map(m => m[1] + m[2] + '→' + m[3]);
    const rows = [...report.matchAll(/^\| [^|]+ \| [^|]+ \| (\d+) (組|分) \| (\d+) (?:組|分) \|$/gm)].map(m => m[1] + m[2] + '→' + m[3]);
    assert.equal(rows.length, 7);
    assert.deepEqual(rows.filter(r => !pairs.includes(r)), []);
    assert.match(read('docs/fatigue.md'), /\| 比得出來的 \| 52／191 組 \| 191／191 組 \|/);
});

// 文獻回顧（12/24）：別人的數字要查得到是誰說的。每個 [編號] 都有出處、每個出處都有用到、都點得開
test('文獻回顧：每個編號都有出處，出處都有連結、都有用到', () => {
    const report = read('docs/final-report.md'), review = report.match(REVIEW)[0];
    const refs = report.slice(report.indexOf('### 文獻回顧的出處')).split('\n## ')[0];
    const cited = [...new Set([...review.matchAll(/\[(\d+)\]/g)].map(m => +m[1]))].sort((a, b) => a - b);
    const listed = [...refs.matchAll(/^(\d+)\. (.+)$/gm)];
    assert.ok(cited.length > 10, '讀得到 ' + cited.length + ' 個');
    assert.deepEqual(cited, listed.map(m => +m[1]));
    for (const [, n, line] of listed) assert.match(line, /\]\(https:\/\/[^)]+\)/, '第 ' + n + ' 個沒有連結');
    // 表格裡每一列（產品、場合、研究）至少要有一個編號
    const rows = review.split('\n').filter(l => l.startsWith('| ') && !/^\| (產品|場合|研究) \|/.test(l));
    assert.equal(rows.length, 14);
    assert.deepEqual(rows.filter(l => !/\[\d+\]/.test(l)), []);
});
