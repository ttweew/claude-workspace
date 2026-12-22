// 研究成果頁（results.html，12/22）：報告時直接打開的一頁，數字是整理好貼上去的。這裡核對：
//   長條、百分比和旁邊的「幾分之幾」一樣；合計是下面每一列加起來的；每個數字在出處（docs/public-data.md）都找得到
// 資料集不在 repo（有真人、有的沒授權），GitHub 上不能重算；重算的指令寫在 docs/public-data.md
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { scores, percentText } from '../js/data/metrics.js';
import { SQUAT_CONFIG } from '../js/analysis/squat.js';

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
    assert.deepEqual(tables.map(t => t.length), [9, 7, 4], '數次數、做對的、做錯的三張表都讀得到');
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
    const ec3d = count.filter(r => r.small.startsWith('EC3D'));
    assert.deepEqual([stats[0].n, stats[0].of], sum(ec3d), '側面剛好數到一下：EC3D 三個動作');
    const sets = count.filter(r => r.small.startsWith('MM-Fit'));
    assert.equal(sets.length, 5);
    assert.deepEqual([stats[1].n, stats[1].of], sum(sets), '整組次數全對：MM-Fit 的深蹲、弓箭步和三種方向的伏地挺身');
    assert.deepEqual([stats[2].n, stats[2].of], sum(bad), '做錯的抓得到');
    assert.deepEqual([stats[3].n, stats[3].of], sum(good), '做對的沒被說做錯');
});

test('頁面上的每一個「幾分之幾」，出處的總表都找得到', () => {
    const missing = [...new Set(tables.flat().map(r => r.n + '／' + r.of))].filter(x => !doc.includes(x + ' '));
    assert.deepEqual(missing, []);
    for (const x of ['368／371', '187／191', '773／894', '124／162']) assert.ok(doc.includes(x), x);
});

test('改之前、改之後：長條照同一個總數畫，數字和總表一樣', () => {
    const cards = [...section('fixed').matchAll(/<li class="ba">[\s\S]*?<\/li>/g)].map(m => {
        const small = m[0].match(/<small>([^<]+)<\/small>/)[1];
        const rows = [...m[0].matchAll(/--v:([\d.]+)"><\/span><\/span><span class="ratio">(\d+) ([組下分])</g)].map(r => ({ bar: r[1], n: Number(r[2]), unit: r[3] }));
        const of = small.match(/(\d+) [組下]/);
        return { small, rows, of: of ? Number(of[1]) : null };
    });
    assert.equal(cards.length, 11);
    for (const c of cards) {
        assert.equal(c.rows.length, 2, c.small);
        // 沒寫總數的（休息時多算幾下）：以比較多的那次當 100%；分數（AI 評分，12/23）滿分就是 100
        const points = c.rows[0].unit === '分', of = points ? 100 : c.of ?? Math.max(...c.rows.map(r => r.n));
        for (const r of c.rows) assert.equal(r.bar, percent(r.n, of), c.small);
        const cell = r => (c.of === null || points ? r.n + ' ' + r.unit : r.n + '／' + of + ' ' + r.unit);
        assert.ok(doc.includes('| ' + cell(c.rows[0]) + ' | ' + cell(c.rows[1]) + ' |'), '總表有「以前 | 現在」：' + c.small);
    }
});

test('蹲多深的圖：圓點就是右邊的度數、在橫條裡面、不超出刻度；數字和總表一樣；90° 是網站現在的標準', () => {
    const part = section('depth');
    const rows = [...part.matchAll(/<div class="deg-row (good|shallow)"><span class="deg-name">([^<]+)<small>(\d+) 下<\/small><\/span><span class="deg-track" aria-hidden="true"><span class="deg-half" style="--from:(\d+);--to:(\d+)"><\/span><span class="deg-dot" style="--at:(\d+)"><\/span><\/span><span class="deg-value">(\d+)°<\/span><\/div>/g)]
        .map(m => ({ kind: m[1], name: m[2], n: Number(m[3]), from: Number(m[4]), to: Number(m[5]), at: Number(m[6]), value: Number(m[7]) }));
    assert.deepEqual(rows.map(r => r.kind), ['good', 'shallow', 'good', 'shallow', 'good', 'shallow']);
    for (const r of rows) {
        assert.equal(r.at, r.value, r.name);
        assert.ok(40 <= r.from && r.from <= r.at && r.at <= r.to && r.to <= 110, r.name);
        assert.ok(doc.includes('| ' + r.n + ' | ' + r.from + '° | ' + r.at + '° | ' + r.to + '° |'), r.name);
    }
    // 圖要說的事：每一份資料裡，做對的都比太淺的深
    for (let i = 0; i < rows.length; i += 2) assert.ok(rows[i].at < rows[i + 1].at);
    assert.equal(SQUAT_CONFIG.good, 90, '網站的門檻改了的話，圖上的線、文字要一起改');
    assert.ok(text(part).includes('網站：90°'));
    // 文字裡的「幾下有幾下」和總表的門檻試算一樣
    for (const [limit, a, b, c, d] of [['90°（現在）', 41, 9, 35, 113], ['70°', 34, 2, 28, 43]]) {
        assert.match(doc, new RegExp('\\| ' + limit + ' \\| ' + a + '／41 \\| ' + b + '／19 \\|.*\\| ' + c + '／46 \\| ' + d + '／210 \\|'));
    }
    assert.match(text(part), /EC3D 41 下全部、ALEX-GYM-1 46 下有 35 下）.*19 下有 9 下、210 下有 113 下/);
    assert.match(text(part), /19 下剩 2 下、210 下剩 43 下）.*41 下剩 34 下、46 下剩 28 下/);
});

test('公開資料的四個指標（弓箭步）：用上面兩張表的下數算出來一樣', () => {
    const good = tables[1].find(r => r.name === '弓箭步'), bad = tables[2].find(r => r.name.startsWith('弓箭步'));
    const s = scores({ tp: bad.n, fn: bad.of - bad.n, fp: good.of - good.n, tn: good.n });
    const line = '精確率 ' + percentText(s.precision) + '、召回率 ' + percentText(s.recall) + '、準確率 ' + percentText(s.accuracy) + '、F1 ' + percentText(s.f1);
    assert.ok(text(section('public')).includes(line), line);
    assert.ok(doc.includes(line));
    assert.ok(text(section('public')).includes('EC3D，' + (good.of + bad.of) + ' 下'));
});

test('手機放哪裡：模擬的人那張表，是 docs/phone-placement.md 每一格加起來的', () => {
    const place = read('docs/phone-placement.md');
    const page = [...section('distance').matchAll(/<tr><th scope="row">(深蹲|弓箭步|伏地挺身|棒式)(?:<small>[^<]*<\/small>)?<\/th><td>(\d+)／(\d+)<\/td><td><strong>(\d+)／(\d+)<\/strong><\/td><\/tr>/g)];
    assert.equal(page.length, 4);
    for (const [, name, before, of, after, of2] of page) {
        const cells = place.match(new RegExp('\\| ' + name + '(?:（計時）)? \\| (\\d+)／(\\d+) → (\\d+)／\\d+ \\| (\\d+)／(\\d+) → (\\d+)／\\d+ \\| (\\d+)／(\\d+) → (\\d+)／')).slice(1).map(Number);
        const use = name === '棒式' ? 2 : 3;    // 棒式面對手機本來就不計時，頁面上只算側面、斜 30°
        const add = k => Array.from({ length: use }, (_, i) => cells[i * 3 + k]).reduce((a, b) => a + b, 0);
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

// 期末報告素材（docs/final-report.md，12/23）：組員直接複製到書面報告，數字要和研究成果頁一樣（改了一邊忘了另一邊會被抓到）
test('期末報告素材的每一個數字，研究成果頁都有', () => {
    const page = text(html).replace(/\s+/g, ''), report = read('docs/final-report.md');
    const numbers = [...new Set(report.match(/\d+／\d+|\d+(?:\.\d+)?[%°]/g))];
    assert.ok(numbers.length > 30, '讀得到 ' + numbers.length + ' 個');
    assert.deepEqual(numbers.filter(n => !page.includes(n)), []);
    // 改之前、改之後的表：同一個項目在研究成果頁寫的是同樣的兩個數字
    const pairs = [...text(section('public') + html.slice(html.indexOf('</section>', html.indexOf('<section id="public"')))).replace(/\s+/g, '').matchAll(/以前(\d+)(組|分|下)現在(\d+)(?:組|分|下)/g)].map(m => m[1] + m[2] + '→' + m[3]);
    const rows = [...report.matchAll(/^\| [^|]+ \| [^|]+ \| (\d+) (組|分) \| (\d+) (?:組|分) \|$/gm)].map(m => m[1] + m[2] + '→' + m[3]);
    assert.equal(rows.length, 6);
    assert.deepEqual(rows.filter(r => !pairs.includes(r)), []);
});
