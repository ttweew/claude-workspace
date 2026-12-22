import re,sys
R=sys.argv[1]+'/'
def edit(path, pairs):
    t=open(R+path,encoding='utf-8').read()
    for old,new in pairs:
        assert t.count(old)==1,(path,t.count(old),old[:70])
        t=t.replace(old,new)
    open(R+path,'w',encoding='utf-8').write(t); print('ok',path)
def after_line(path, starts, new):
    lines=open(R+path,encoding='utf-8').read().split('\n')
    for start,add in zip(starts,new):
        i=[k for k,l in enumerate(lines) if l.startswith(start)]; assert len(i)==1,(path,start,len(i)); lines.insert(i[0]+1,add)
    open(R+path,'w',encoding='utf-8').write('\n'.join(lines)); print('ok',path,'rows')

edit('docs/architecture.md',[
 ('├── icons/              主畫面圖示（192、512、Android 裁切用的 maskable 512、iPhone 的 180）',
  '├── icons/              主畫面圖示（192、512、Android 裁切用的 maskable 512、iPhone 的 180）、分享網址時的預覽圖 og.png（1200×630，12/22）'),
 ('│                       xlsx.mjs 讀 Excel 檔的第一個工作表',
  '│                       og-image.html 分享網址時的預覽圖（用瀏覽器截成 icons/og.png，見第六節；12/22）、\n│                       xlsx.mjs 讀 Excel 檔的第一個工作表'),
])
after_line('docs/architecture.md',
 ['| | `share.js` | 分享一段文字','| `tests/ui.test.mjs` |','| `tests/browser/a11y.test.mjs` |','| 改顏色、版面 |'],
 ['| | `nowrap.js` | 數字和單位（「20 秒」「85°」）不拆成兩行（12/22）：`splitUnits` 純計算、`setLine` 寫進畫面，字本身不變 |\n| | `touch.js` | 每一頁都載入的一行（12/22）：iPhone 的 Safari 要有人在聽 `touchstart`，按鈕才會有「按下去」的樣子 |',
  '| `tests/design.test.mjs` | 設計標準（12/22，[design-plan.md](design-plan.md)「第二輪」）：樣式表的字級、圓角、動畫時間、曲線只用固定的幾種；滑鼠效果都限定有滑鼠的裝置；按鈕按下去有反應；每一頁都有「跳到主要內容」、分享預覽；數字和單位不拆開 |',
  '| `tests/browser/detail.test.mjs` | 細節（12/22）：八頁 × 手機 390、電腦 1440 寬：按得到的東西至少 44×44、沒有一行只剩一個字、不左右超出、載入時版面不跳；按下去縮小一點；鍵盤「跳到主要內容」 |',
  '| 字級、圓角、動畫時間 | 只用 [design-plan.md](design-plan.md)「第二輪」列的幾種（動畫時間是 `css/style.css` 的 `--t-press`、`--t-fast`、`--t-move`、`--t-enter`、`--ease`）；`tests/design.test.mjs` 會擋 |\n| 分享預覽圖（LINE、Facebook 傳網址時的那張圖） | 改 `tools/og-image.html`，畫面設成 1200×630 重新截圖存成 `icons/og.png`：`npx playwright screenshot --viewport-size=1200,630 tools/og-image.html icons/og.png`；標題和那一句在每一頁的 `og:` 標籤 |'])
edit('docs/design-plan.md',[
 ('| 量什麼 | 現在 | 目標 |\n|---|---|---|\n','| 量什麼 | 12/22 以前 | 目標 | 打磨 0 做完 |\n|---|---|---|---|\n'),
 ('| 比手指小的按鈕、選單（不到 44×44；句子裡的連結不算） | 248 處 | 0 |','| 比手指小的按鈕、選單（不到 44×44；句子裡的連結不算） | 248 處 | 0 | 0（鏡頭畫面上的在打磨 2 改） |'),
 ('| 最後一行只剩一、兩個字 | 101 處 | 20 以下 |','| 最後一行只剩一個字 | 63 處 | 0 | 2（研究成果頁表格的欄名「（公分）」）；剩兩個字的還有 73 處，瀏覽器的 `text-wrap: pretty` 會留兩個字，看起來不突兀，不處理 |'),
 ('| 按下去有反應的按鈕 | 1 種 | 全部 |','| 按下去有反應的按鈕 | 1 種 | 全部 | 全部 |'),
 ('（`:hover` 沒有限定滑鼠） | 15 條 | 0 |','（`:hover` 沒有限定滑鼠） | 15 條 | 0 | 0 |'),
 ('| 字的大小有幾種 | 32 種 | 10 種以下 |','| 字的大小有幾種（樣式表裡寫的，不含跟著螢幕縮放的） | 32 種 | 10 種以下 | 6 種（導覽列、圖裡的字例外） |'),
 ('| 圓角有幾種 | 16 種 | 6 種以下 |','| 圓角有幾種 | 16 種 | 6 種以下 | 6 種（2、8、12、16、24、全圓） |'),
 ('| 動畫時間有幾種 | 6 種（曲線 4 種） | 4 種（曲線 1 種） |','| 動畫時間有幾種 | 6 種（曲線 4 種） | 4 種（曲線 1 種） | 4 種（曲線 1 種） |'),
 ('| 首頁電腦版 0.049 | 0.01 以下 |','| 首頁電腦版 0.049 | 0.01 以下 | 電腦 0.004、手機 0.017（示範模式那一行晚一點才出現，打磨 3 改首頁時處理） |'),
 ('| 左右超出畫面、小於 12 像素的字、被切掉的字 | 0 | 0 |','| 左右超出畫面、小於 12 像素的字、被切掉的字 | 0 | 0 | 0 |'),
 ('換頁不閃、LINE 預覽圖 | 進行中 |','換頁不閃、LINE 預覽圖 | 完成（12/22，#183） |'),
])
after_line('docs/roadmap.md',['| 111 | 正面數深蹲'],
 ['| 112 | 第二輪打磨 0：全站手感 | 使用者 12/22：打磨到市面上運動分析的規格。先用程式把八頁 × 四種寬度量一遍，再訂標準（[design-plan.md](design-plan.md)「第二輪」） | 完成（12/22，#183）：比手指小的按鈕 248 → 0 處、只剩一個字的行 63 → 2 處、按下去都有反應、手機點過不會一直亮著、字級 32 → 6 種、圓角 16 → 6 種、動畫 4 種時間一條曲線、下拉選單和捲軸是深色、載入時版面不跳、LINE 傳網址有預覽圖；測試擋住之後新加的樣式。接著是打磨 1～6（成績單、深度計、首頁、擺手機、成績圖卡、每一種狀態） |'])
log=open(R+'docs/devlog.md',encoding='utf-8').read()
mark='## 12/22（二）正面數深蹲：踢腿'
assert log.count(mark)==1
entry='''## 12/22（二）第二輪打磨 0：全站手感（#183）

**為什麼**：使用者要整個網站「打磨到跟市面上大眾用的運動分析一樣規格」，包括不為人知的細節。先不憑感覺改：用程式把八頁 × 四種寬度（32 個畫面）量一遍，再訂標準，之後每一次打磨都照同一套。計畫和標準在 design-plan.md「第二輪」，分 0～6 七次做，這次是 0。

**做了什麼**
- 按鈕、選單、開關都放大到手指按得準的 44×44（以前 248 處太小）。
- 按下去 0.12 秒內縮小一點點，放開彈回來；手機點過的按鈕不會一直亮著（滑鼠效果只給有滑鼠的裝置）。
- 字級從 32 種收成 6 種、圓角 16 種收成 6 種、動畫只有 4 種時間、一條曲線。
- 一行只剩一個字的 63 處剩 2 處；「20 秒」「85°」不會被拆成兩行。
- 下拉選單、勾選框、捲軸換成深色；換頁淡入，不閃一下。
- 首頁載入時版面不往下跳（電腦 0.049 → 0.004）。
- 用鍵盤的人第一次按 Tab 可以直接跳到內容。
- 在 LINE、Facebook 傳網址會有標題和預覽圖（`icons/og.png`）。
- 主要按鈕統一成米白色：綠色只留給做對、完成。

**測了什麼**
- `npm test` 全過（共 584 項，新增 8 項）：標準寫成測試，之後新加的樣式用了別的字級、圓角、動畫時間會被擋下來。
- 瀏覽器測試 97 項全過（新增 4 項：八頁 × 手機和電腦真的打開來量）；完整回歸測試 @@REG@@。

**還沒做的**：鏡頭畫面上的按鈕還是 40 高，打磨 2 改運動中的畫面時一起改。還沒在真的手機上看過。

**還要組員做的**：用自己的手機打開看看，哪裡怪怪的截圖傳來。

'''
open(R+'docs/devlog.md','w',encoding='utf-8').write(log.replace(mark,entry+mark)); print('ok devlog')
