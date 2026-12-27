// 研究成果頁（12/22）：在瀏覽器裡量，長條真的照比例畫、深度的圖圓點和「差 5°」的虛線在對的位置；印出來是白底黑字、長條和圖都在
// 數字對不對（和出處的總表一樣）在 tests/results.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { launch, serve, open } from './harness.mjs';

let browser, site;
test.before(async () => {
    site = await serve();
    browser = await launch();
});
test.after(async () => {
    await browser.close();
    await site.close();
});

// 在網頁裡量：每一條長條（該多長、真的多長）、每一個圓點（該在哪、真的在哪）、網站標準的虛線（刻度的左邊、寬度、標準寫在 css/results.css 的 --lo、--span、--limit）
function measure() {
    const box = e => e.getBoundingClientRect();
    const bars = [...document.querySelectorAll('.bar')].map(b => {
        const fill = b.firstElementChild;
        return { want: Number(getComputedStyle(fill).getPropertyValue('--v')), got: box(fill).width / box(b).width * 100, width: box(b).width };
    });
    const scale = name => Number(getComputedStyle(document.querySelector('.deg-plot')).getPropertyValue('--' + name)), lo = scale('lo'), span = scale('span'), limit = scale('limit');
    const at = (track, deg) => box(track).left + (deg - lo) / span * box(track).width;
    const tracks = [...document.querySelectorAll('.deg-row.good .deg-track, .deg-row.shallow .deg-track')];
    const dots = tracks.map(t => {
        const d = t.querySelector('.deg-dot'), h = t.querySelector('.deg-half'), css = getComputedStyle(h);
        return {
            off: (box(d).left + box(d).right) / 2 - at(t, Number(getComputedStyle(d).getPropertyValue('--at'))),
            from: box(h).left - at(t, Number(css.getPropertyValue('--from'))), to: box(h).right - at(t, Number(css.getPropertyValue('--to'))),
            width: box(t).width
        };
    });
    // 虛線是 .deg-plot 的 ::before：位置照樣式算出來的 left
    const plot = document.querySelector('.deg-plot'), line = parseFloat(getComputedStyle(plot, '::before').left);
    const label = document.querySelector('.deg-limit');
    return {
        bars, dots, line: tracks.map(t => box(plot).left + line - at(t, limit)),
        label: (box(label).left + box(label).right) / 2 - at(tracks[0], limit),
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
    };
}

test('長條照比例、圓點和「差 5° 以內」的虛線在對的位置（手機最窄 320 到電腦）', async () => {
    for (const [width, height] of [[320, 640], [390, 844], [768, 1024], [1280, 900]]) {
        const { page, context } = await open(browser, [], { width, height, mobile: width < 500 });
        await page.goto(site.base + 'results.html');
        const m = await page.evaluate(measure);
        const at = width + ' 寬：';
        // 數次數 11 條（12/26 補上 ALEX-GYM-1 的弓箭步）、做對的沒被說做錯 7 條、做錯的抓得到 4 條、面對手機看膝蓋 6 條（12/27 加 REHAB26）、
        //   沒看過的考題 7 條（12/27）、「改了什麼」以前和現在 40 條（12/28 加上弓箭步的 AI 判斷）
        assert.equal(m.bars.length, 11 + 7 + 4 + 6 + 7 + 40, at + '每一條都有');
        for (const b of m.bars) {
            assert.ok(b.want === 0 ? b.got === 0 : Math.abs(b.got - b.want) < 1, at + JSON.stringify(b));
            assert.ok(b.width >= 90, at + '長條夠長，看得出高低：' + JSON.stringify(b));
        }
        assert.equal(m.dots.length, 6);
        for (const d of m.dots) {
            assert.ok(Math.abs(d.off) < 1.5 && Math.abs(d.from) < 1.5 && Math.abs(d.to) < 1.5, at + JSON.stringify(d));
            assert.ok(d.width >= 200, at + '刻度夠寬');
        }
        for (const off of m.line) assert.ok(Math.abs(off) < 1.5, at + '虛線差 ' + off + ' 像素');
        assert.ok(Math.abs(m.label) < 1.5, at + '「網站：差 5° 以內」在虛線上面，差 ' + m.label);
        assert.equal(m.overflow, 0, at + '不用左右捲動');
        assert.deepEqual(page.errors, []);
        await context.close();
    }
});

test('印出來（存成 PDF）：白底黑字、長條和圖照印、只留內容；動作標準和蹲多深自己一頁', async () => {
    const { page, context } = await open(browser, [], { width: 720, height: 1000 });
    await page.goto(site.base + 'results.html');
    // 螢幕上：深色底，有教人怎麼存成 PDF 的那一句
    const look = () => page.evaluate(() => {
        const css = (s, p) => getComputedStyle(document.querySelector(s))[p];
        const shown = s => document.querySelector(s).getClientRects().length > 0;
        return {
            page: css('body', 'backgroundColor'), text: css('.results h2', 'color'), prose: css('.prose', 'color'), bar: css('.ba-row:not(.was) .bar > span', 'backgroundColor'),
            exact: ['.bar', '.bar > span', '.deg-half', '.deg-dot'].map(s => css(s, 'printColorAdjust')),
            shown: ['.site-nav', '.toc', '.results footer', '.screen-only', '.stat-grid', '.deg-chart'].map(shown),
            breaks: css('#standards', 'breakBefore')
        };
    });
    const light = c => { const [r, g, b] = c.match(/\d+/g).map(Number); return (r + g + b) / 3; };
    const screen = await look();
    assert.ok(light(screen.page) < 60 && light(screen.text) > 200);
    assert.deepEqual(screen.shown, [true, true, true, true, true, true]);
    await page.emulateMedia({ media: 'print' });
    const paper = await look();
    assert.equal(paper.page, 'rgb(255, 255, 255)');
    for (const c of [paper.text, paper.prose, paper.bar]) assert.ok(light(c) < 110, '紙上的字和長條要夠深：' + c);
    assert.deepEqual(paper.exact, ['exact', 'exact', 'exact', 'exact'], '沒寫的話瀏覽器會把底色拿掉，長條就不見了');
    assert.deepEqual(paper.shown, [false, false, false, false, true, true], '導覽列、目錄、頁尾、怎麼存 PDF 不印');
    assert.equal(paper.breaks, 'page');
    await context.close();
});
