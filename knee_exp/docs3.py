import re
def edit(p, pairs):
    t=open(p,encoding='utf-8').read()
    for a,b in pairs:
        assert t.count(a)==1,(p,t.count(a),a[:100]); t=t.replace(a,b)
    open(p,'w',encoding='utf-8').write(t)
def line_edit(p, start, fn):
    L=open(p,encoding='utf-8').read().split('\n'); hit=[i for i,x in enumerate(L) if x.startswith(start)]
    assert len(hit)==1,(p,start,len(hit)); r=fn(L[hit[0]]); L[hit[0]:hit[0]+1]= r if isinstance(r,list) else [r]
    open(p,'w',encoding='utf-8').write('\n'.join(L))
A='docs/architecture.md'
line_edit(A,'| | `form.js` | 動作錯誤判斷',lambda s:s[:-2].rstrip()+'；正對手機才看得到的規則標 `front`（12/24 膝蓋內夾，`kneesIn`，見 [knees.md](knees.md)），`sideRules` 是 AI 模型看的那幾條、`canSee` 這一下看得到這種錯嗎（報表、模型對照用） |')
line_edit(A,'| | `front-count.js` | 正面也數',lambda s:s[:-2].rstrip()+'；`facing` 有沒有正對手機（12/24，看膝蓋用）、`frontText` 這一下寫「只數次數」還是「膝蓋沒有內夾」 |')
line_edit(A,'| | `set-check.js` |',lambda s:s.replace('不是側面，按','不是側面（要面對手機做的那一組看有沒有正對，12/24），按'))
line_edit(A,'| | `rep-pick.js` |',lambda s:[s[:-2].rstrip()+'；面對手機做的深蹲（12/24）長條改畫膝蓋打開多少，骨架從正面畫 |','| | `front-figure.js` | 面對手機的那一下從正面畫的骨架（12/24）：照肩膀寬縮放、左右像照鏡子（`userFront`），標準的樣子是同樣的腳寬、膝蓋朝腳尖打開（`standardFront`） |'])
line_edit(A,'| `tests/set-check.test.mjs` |',lambda s:[s,'| `tests/knees.test.mjs`（用 `tests/person.mjs`） | 正對手機看膝蓋有沒有內夾（12/24）：手機四種高度、站 2～4 公尺、偏 30° 以內，內夾每一下都抓到、正常都沒有報；斜 45° 不判斷、側面不看膝蓋；膝蓋交叉、背對、腳併著、看不清楚；持續 0.4 秒才說；提示、總結、成績單、建議、語音、課表、給 Gemini 的字、成績圖卡都說看了膝蓋；紀錄被改過整筆不用；正面的骨架；實測那一組、報表的分母；AI 不會多一種標記；`tools/knees.mjs` 的投影和報告 |'])
line_edit(A,'| `tests/browser/front.test.mjs` |',lambda s:[s.replace('後 3 下寫「只數次數」沒有 AI 那一行','後 3 下寫「膝蓋沒有內夾」（12/24）沒有 AI 那一行'),'| `tests/browser/knees.test.mjs` | 正對手機的深蹲（12/24，模擬的人）：2 下正常、3 下內夾：蹲下去才跳紅字、說窄多少；兩側的度數收起來；連續第二下才講；成績單的圓環、「下次先改」、每一下的膝蓋、正面的骨架和紅線、存下來的紀錄；同一段拿去重播分析結果一樣 |'])
line_edit(A,'| 用公開資料集（EC3D）算網站在真人身上準不準 |',lambda s:[s,'| 改膝蓋內夾的門檻，或重考一次 | `js/analysis/form.js` 的 `CAVE`、`js/analysis/front-count.js` 的 `FACING`；`node tools/knees.mjs datasets`（四份資料約 25 秒，[knees.md](knees.md)），總表和研究成果頁一起改 |'])
edit(A,[("ec3d-export.py、ec3d-convert.mjs、ec3d.mjs 公開資料集 EC3D（4 位真人）算網站的規則、AI 模型準不準（12/5，見 ec3d.md）、","ec3d-export.py、ec3d-convert.mjs、ec3d.mjs 公開資料集 EC3D（4 位真人）算網站的規則、AI 模型準不準（12/5，見 ec3d.md）、\n│                       knees.mjs 正對手機看膝蓋內夾：四份公開資料一起考（12/24，見 knees.md）、")])
line_edit('docs/roadmap.md','| 140 |',lambda s:'| 140 | 面對手機的深蹲也看姿勢：膝蓋往內夾 | 同上：教練最常講的錯之一，我們面對手機只數次數 | 完成（12/24，#204）：兩膝比兩腳窄 15% 以上、持續 0.4 秒算內夾，要正對手機才看。EC3D 故意內夾的 23 下抓到 22 下，標「做對」的 292 下說錯 1 下（[knees.md](knees.md)）。等組員用手機錄「故意膝蓋內夾」再考一次 |')
edit('docs/benchmark.md',[
("| 面對手機只數次數 | 做到一半：公開資料考過了 |","| 12/24 以前面對手機只數次數 | ✓ 12/24（#204）：深蹲做好了，故意內夾的 23 下抓到 22 下（[knees.md](knees.md)）；弓箭步還沒有 |"),
])
t=open('docs/devlog.md',encoding='utf-8').read(); mark='## 12/24（四）文獻回顧、向前輩學（#203）'
assert t.count(mark)==1
t=t.replace(mark,"""## 12/24（四）正對手機的深蹲，看膝蓋有沒有往內夾（#204）

**為什麼**：[benchmark.md](benchmark.md) 第 1 項，前輩有、我們沒有的細節裡最大的洞。膝蓋內夾是教練影片最常講的錯之一，從側面看不到；網站面對手機只數次數，姿勢一句話都沒說。

**做了什麼**
- 兩膝比兩腳窄 15% 以上、持續 0.4 秒算內夾，正對手機（偏 30° 以內）才看。怎麼訂的、中途改過三次、限制都在 [knees.md](knees.md)。
- 蹲下去時跳紅字、兩條腿變紅；做完一下說「膝蓋內夾」或「膝蓋沒有內夾」；連續兩下才用講的。成績單畫每一下膝蓋打開多少，點一條看從正面畫的骨架，和標準動作疊在一起。
- 總結、教練建議、語音問答、智慧課表、給 Gemini 的字、成績圖卡，都改成說「看了膝蓋」，不再說「只數次數」。
- 實測模式多一組「故意膝蓋內夾 5 下（面對手機）」，沒有正對會當場說要重錄；實測報表、模型對照的四個指標把「這個方向看不到的錯」扣掉。
- 面對手機時不再顯示膝蓋、髖部幾度：人蹲到底了，畫面上還寫 170 幾度。
- 影子跟練面對手機的影子，蹲到底時膝蓋張太開（每邊腿長的 0.16），照真人改成 0.1。

**考了多準**：EC3D 故意內夾的 23 下抓到 22 下；Mendeley 正面的手機標「做對」的 292 下說錯 1 下；MM-Fit 一般人 369 下都沒有報（`node tools/knees.mjs datasets`，約 25 秒）。

**要注意的**
- 誤報率是看過這些資料以後調出來的，不算沒看過的考試；沒有手機拍到真的有人內夾的影片。組員錄影時請加錄這一組。
- 放進網站重跑才發現斜 45° 的影片會冤枉人（302 下裡 13 下），才加上「要正對手機」。只考一種角度看不出來。
- `firestore.rules` 多認得一種錯誤（`cave`）：Firebase 的規則要再發布一次，不然有內夾的那幾筆傳不上雲端（留在手機裡，發布後會補傳）。

"""+mark); open('docs/devlog.md','w',encoding='utf-8').write(t)
edit('docs/firebase-setup.md',[
("  - 還沒發布時：沒有正面數的照常上傳；","  - 12/24 起多認得一種錯誤 `cave`（深蹲正對手機的膝蓋內夾）：還沒發布時，有內夾的那幾筆上傳不了，一樣留在這台裝置上，發布後補傳。\n  - 還沒發布時：沒有正面數的照常上傳；"),
])
edit('docs/final-report.md',[
("| 弓箭步，整組全對 | MM-Fit 62 組 | 14 組 | 59 組 |","| 面對手機做深蹲，故意膝蓋內夾的抓得到 | EC3D 23 下 | 不判斷 | 22 下 |\n| 弓箭步，整組全對 | MM-Fit 62 組 | 14 組 | 59 組 |"),
("- **腳跟只抬一點點時會漏掉。**","- **膝蓋內夾還沒有用手機拍的例子考過。** EC3D 是好幾台相機算的骨架，比手機準；沒有內夾、被說內夾的比例，是看過這些資料以後才調好的。只看深蹲，而且要正對手機。\n- **腳跟只抬一點點時會漏掉。**"),
])
print('ok')
