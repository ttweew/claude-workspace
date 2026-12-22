import re
def edit(p, pairs):
    t=open(p,encoding='utf-8').read()
    for a,b in pairs:
        assert t.count(a)==1,(p,t.count(a),a[:90]); t=t.replace(a,b)
    open(p,'w',encoding='utf-8').write(t)
t=open('docs/architecture.md',encoding='utf-8').read()
line=next(l for l in t.split('\n') if l.startswith('| `tests/placing.test.mjs` |'))
new=line+'\n| `tests/results.test.mjs` | 研究成果頁（12/22）：長條、百分比和旁邊的幾分之幾一樣、最上面的合計是下面每一列加起來的、每個數字在 `docs/public-data.md` 都找得到、深度的圖沒有超出刻度、目錄沒有漏、外面的連結和授權；公開資料的報告照網站現在的模型寫 AI 用什麼訓練 |\n| `tests/squat-depth.test.mjs` | 深蹲蹲多深的試算（12/22，`tools/squat-depth.mjs`）：四分之一、中位數、四分之三和 ALEX-GYM-1 的報告同一種算法，門檻「以下」含剛好等於，讀不到資料不當掉 |'
assert t.count(line)==1; t=t.replace(line,new); open('docs/architecture.md','w',encoding='utf-8').write(t)
r=open('docs/roadmap.md',encoding='utf-8').read()
row=next(l for l in r.split('\n') if l.startswith('| 113 |'))
r=r.replace(row,row+'\n| 114 | 研究成果頁加上公開資料的真人 | 12 月用五份公開資料量了很多數字，散在五份文件裡，研究成果頁還停在 11/14；期末報告會直接打開這一頁 | 完成（12/22，#185）：五份資料用同一天的網站全部重算（[public-data.md](public-data.md)）；頁面加上數得準不準、判得對不對、改之前改之後、還不夠好的地方；「深蹲要蹲多深才算到位」畫成一張圖，帶去問老師（90°、70°，還是分兩級）。測試會核對頁面和總表的數字一樣 |')
open('docs/roadmap.md','w',encoding='utf-8').write(r)
d=open('docs/devlog.md',encoding='utf-8').read()
head='## 12/22（二）第二輪打磨 1～6：成績單、深度計、首頁、教人站好、分享圖、出狀況時（#184）'
assert d.count(head)==1
para='''## 12/22（二）研究成果頁：加上公開資料的真人（#185）

**為什麼**：研究成果頁是報告時直接打開的一頁，數字卻停在 11/14；12 月用五份公開資料（91 位真人和 21 段健身錄影）量的都還在各自的文件裡，有些還是計次門檻放寬之前量的。

**做了什麼**
- 用今天的網站把五份資料全部重算一次，整理成一份總表（[public-data.md](public-data.md)），之後改了規則照著重跑約 1 分半。
- 研究成果頁新增：
  - 一眼看完：側面剛好數到一下 99.2%、面對手機的深蹲整組全對 98.4%、做錯的抓得到 75.5%、做對的沒被說做錯 86.5%。有標答案的全部算進來，不是只挑好看的。
  - 每個動作、每份資料的長條，還有「還不夠好的地方」：伏地挺身拍歪會漏數、蹲很深時常說腳跟離地、棒式的標準和 EC3D 不一樣。
  - 量到問題、改了什麼：八項，同一批影片改之前、改之後各算一次。
  - 要問老師的：深蹲要蹲多深才算到位。三份資料畫在一起，做對的中位數 47～67°，太淺的 88～96°，網站的 90° 剛好落在太淺那一群（新工具 `tools/squat-depth.mjs`）。
- 順手修的：角度那一節還寫正面拍「不計算」（12/14 起數次數）；表格的動作名稱是綠色字，不符合「綠色只留給做對」；公開資料的報告工具還寫「AI 用合成的火柴人訓練」，深蹲、伏地挺身 12/15 起已經加了真人。

**測了什麼**
- 新增 12 項測試：長條和數字一樣、合計是每一列加起來的、每個數字總表都找得到。故意改壞 15 個地方都抓得到。
- 手機 320、390 寬、電腦 1280 寬截圖看過。

**還要組員做的**：把「要問老師的」那張圖給老師看，決定深度的標準（維持 90°、改 70°，還是分兩級）。

'''
d=d.replace(head,para+head); open('docs/devlog.md','w',encoding='utf-8').write(d)
