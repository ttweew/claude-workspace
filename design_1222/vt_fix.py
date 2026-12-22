import glob,os,sys
R=sys.argv[1]; os.chdir(R)
line='''    <!-- 換頁時新的一頁淡入（12/22）：這一行要直接寫在每一頁裡。放在 css/style.css 時瀏覽器太早判斷「這一頁沒有開」，一次都不會淡入（量過） -->
    <style>@view-transition { navigation: auto; }</style>
'''
for p in sorted(glob.glob('*.html')):
    t=open(p,encoding='utf-8').read(); a='    <link rel="stylesheet" href="css/style.css">\n'
    assert t.count(a)==1 and '@view-transition' not in t,p
    open(p,'w',encoding='utf-8').write(t.replace(a,line+a))
p='css/style.css'; t=open(p,encoding='utf-8').read()
i=t.index('/* 換頁時新的一頁淡入，導覽列留在原位'); j=t.index('.site-nav {\n    view-transition-name: site-nav;',i)
t=t[:i]+'/* 換頁時新的一頁淡入，導覽列留在原位：以前整個畫面閃一下黑（瀏覽器不支援就照原本的換；開關那一行寫在每一頁的 <head>） */\n'+t[j:]
open(p,'w',encoding='utf-8').write(t)
p='tests/design.test.mjs'; t=open(p,encoding='utf-8').read()
a="test('每一頁都有：跳到主要內容、分享預覽（標題、一句話、圖）、按下去的反應', () => {"
assert t.count(a)==1
t=t.replace(a,"""test('換頁淡入的那一行直接寫在每一頁、在樣式表前面（放在 css 檔裡瀏覽器太早判斷，一次都不會淡入）', () => {
    for (const f of PAGES) {
        const html = read(f), at = html.indexOf('<style>@view-transition { navigation: auto; }</style>');
        assert.ok(at > 0 && at < html.indexOf('<link rel="stylesheet"'), f);
    }
    assert.ok(!CSS.some(f => /@view-transition/.test(read('css/' + f))));
});

"""+a)
open(p,'w',encoding='utf-8').write(t)
p='tests/browser/detail.test.mjs'; t=open(p,encoding='utf-8').read()
t=t.rstrip('\n')+"""

test('換頁：新的一頁真的有淡入（不是只寫在樣式表裡），沒有留下錯誤', async () => {
    const { context, page } = await open(browser, [], { width: 1440, height: 900 });
    await context.addInitScript(() => addEventListener('pagereveal', event => {
        window.__fade = event.viewTransition ? 'started' : 'none';
        if (event.viewTransition) event.viewTransition.finished.then(() => { window.__fade = 'finished'; }, err => { window.__fade = err.message; });
    }));
    await page.goto(site.base);
    // pagereveal 是比較新的功能（Chrome 123 起）；測試用的瀏覽器有
    assert.equal(await page.evaluate(() => 'onpagereveal' in window), true);
    for (const next of ['help.html', 'replay.html', './']) {
        await page.click('.nav-links a[href="' + next + '"]');
        await page.waitForFunction(() => window.__fade && window.__fade !== 'started', null, { timeout: 10000 });
        assert.equal(await page.evaluate(() => window.__fade), 'finished', next);
    }
    assert.deepEqual(page.errors, []);
    await context.close();
});
"""
open(p,'w',encoding='utf-8').write(t)
p='docs/devlog.md'; t=open(p,encoding='utf-8').read()
def sub(a,b):
    global t
    assert t.count(a)==1,(t.count(a),a); t=t.replace(a,b)
if '- 下拉選單、勾選框、捲軸換成深色；換頁淡入，不閃一下。' in t:
    sub('- 下拉選單、勾選框、捲軸換成深色；換頁淡入，不閃一下。','- 下拉選單、勾選框、捲軸換成深色；換頁淡入，不閃一下（一開始寫在樣式表裡，量了才發現一次都沒有淡入：瀏覽器太早判斷「這一頁沒有開」，要直接寫在每一頁）。')
    sub('- `npm test` 全過（共 584 項，新增 8 項）','- `npm test` 全過（共 585 項，新增 9 項）')
    sub('- 瀏覽器測試 97 項全過（新增 4 項：八頁 × 手機和電腦真的打開來量）','- 瀏覽器測試 98 項全過（新增 5 項：八頁 × 手機和電腦真的打開來量、換頁真的有淡入）')
    open(p,'w',encoding='utf-8').write(t); print('devlog ok')
print('ok')
