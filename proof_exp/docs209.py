import re
def edit(p, pairs):
    s=open(p,encoding='utf-8').read()
    for old,new in pairs:
        assert s.count(old)==1,(p,s.count(old),old[:90])
        s=s.replace(old,new)
    open(p,'w',encoding='utf-8').write(s)
def line(p, start, fn):
    L=open(p,encoding='utf-8').read().split('\n')
    k=[i for i,l in enumerate(L) if l.startswith(start)]
    assert len(k)==1,(p,start,len(k))
    out=fn(L[k[0]]); L[k[0]:k[0]+1]=out if isinstance(out,list) else [out]
    open(p,'w',encoding='utf-8').write('\n'.join(L))
A='docs/architecture.md'
line(A,'├── compare.html ',lambda l:[l,'├── rate.html           專家評分（12/24，實測報表底下）：請懂運動的人看影片，每做完一下按做對或哪裡錯，存成評分檔；影片只在自己的電腦上播放'])
line(A,'| | `compare.js` |',lambda l:[l,'| | `rate.js` | 專家評分頁（12/24）：選影片、照代號打亂順序、不寫檔名、沒有聲音；按鈕或鍵盤按每一下，可以改、刪、取消；評到一半關掉可以接著評；下載評分檔 |'])
line(A,'| | `exam-report.js` |',lambda l:[l,'| | `expert-card.js` | 實測報表的「專家怎麼看」（12/24）：網站和專家、專家彼此的一致程度，四個指標，照專家看的「提示有沒有用」 |','| | `metrics-table.js` | 四個指標的表（12/24 從 `report.js` 搬出來，專家怎麼看也用） |'])
line(A,'| | `place-report.js` |',lambda l:[l,
 '| | `ratings.js` | 專家評分的評分檔（12/24）：每個動作按得到哪些、看檔名是誰的第幾組、每位專家的順序、讀寫檔案（被改過的不收） |',
 '| | `expert-report.js` | 專家和網站比（12/24）：兩邊的每一下照時間差對起來、看法一樣的比例和 kappa、過半數、四格，照專家看的重算「提示有沒有用」 |'])
line(A,'| `tests/exam-report.test.mjs`',lambda l:[l,'| `tests/ratings.test.mjs` | 專家評分（12/24）：看檔名是誰的、順序、被改過的評分檔不收；漏按、多按、網站漏數時對得起來；kappa 和教科書的例子一樣；從錄製檔和三份評分檔算到結論 |'])
line(A,'| `tests/browser/exam.test.mjs` |',lambda l:[l,'| `tests/browser/rate.test.mjs` | 專家評分頁（12/24）：看不到檔名、沒有聲音、按鈕和鍵盤、改刪取消、接著評、下載；實測檔和評分檔一起選，報表和 node 算的一樣 |'])
s=open(A,encoding='utf-8').read()
s=s.replace('12/22 起九頁','12/22 起九頁、12/24 起十頁',1)
open(A,'w',encoding='utf-8').write(s)

D='docs/data-format.md'
s=open(D,encoding='utf-8').read()
i=s.index('## 兩種格式，用途不同')
s=s[:i]+'''專家評分頁（`rate.html`，12/24）下載的評分檔 `ratings_<代號>_<動作>_<日期>_<時間>.json`：`{ "format": "ai-sport-ratings", "version": 1, "rater": "T1", "workout": "squat", "videos": [{ "name": "A1.mp4", "size": 位元組, "marks": [{ "t": 按的時候影片第幾秒, "label": "good" }] }] }`。`label` 是 `good`、`shallow`（太淺）、網站的錯誤代號或 `other`；影片是誰的第幾組看檔名（`A1`＝受測者 A 第 1 組）。沒有影像。讀檔時每一欄都比對，不對的不收（`js/data/ratings.js` 的 `readRatings`）。

'''+s[i:]
open(D,'w',encoding='utf-8').write(s)

line('docs/roadmap.md','| 136 |',lambda l:re.sub(r'未開始（1/1 前做好）：.*$','工具做好了（12/24，#209），等 1/1～1/8 錄影片、請 2～3 位懂運動的人評：[專家評分](https://ttweew.github.io/claude-workspace/rate.html)頁順序打亂、看不到檔名、沒有聲音，影片只在自己的電腦。評分檔和實測檔一起放進實測報表，算網站和專家、專家彼此的一致程度，也照專家看的重算「提示有沒有用」 |',l))
edit('docs/benchmark.md',[('先比專家彼此，再比網站。','先比專家彼此，再比網站。**工具做好了**（#209）：[專家評分](https://ttweew.github.io/claude-workspace/rate.html)頁。')])
edit('docs/final-report.md',[('### 表 6：手機怎麼擺','''### 表 7：網站和專家看法一不一樣（照 [15] 的做法）

請〔　〕位懂運動的人〔寫資歷，例如教練幾年〕看第 1、3 組的影片，不知道是誰、第幾組。數字從「實測報表」的「專家怎麼看」抄過來。

| 誰和誰 | 比了幾下 | 看法一樣 | 一致程度（kappa） |
|---|---|---|---|
| 網站和專家（過半數） | 〔　〕 | 〔　〕 | 〔　〕 |
| 專家彼此 | 〔　〕 | 〔　〕 | 〔　〕 |

- 那篇研究：App 和專家看法一樣的 56.5%；三位專家彼此的 kappa 是 0.27～0.32。
- 照專家看的，「提示有沒有用」：〔　〕

### 表 6：手機怎麼擺''')])
s=open('docs/final-report.md',encoding='utf-8').read()
a=s.index('### 表 7：網站和專家'); b=s.index('### 表 6：手機怎麼擺')
seven=s[a:b]; s=s[:a]+s[b:]
c=s.index('## 六、討論')
s=s[:c].rstrip('\n')+'\n\n'+seven.rstrip('\n')+'\n\n'+s[c:]
open('docs/final-report.md','w',encoding='utf-8').write(s)

edit('help.html',[("""有第二支手機：從旁邊把三組都錄成影片，之後請懂運動的人看影片評分<small>影片的檔名寫代號和第幾組，例如 A1、A2、A3</small>""","""有第二支手機：從旁邊把三組都錄成影片，一組一個檔案<small>影片的檔名寫代號和第幾組，例如 A1、A2、A3；之後給懂運動的人評分用</small>"""),
 ("""馬上看得到結果。檔案和影片放到 Google Drive 共用資料夾</span></label></li>
                    </ul>
                    <p class="task-progress" id="trialProgress" role="status"></p>""","""馬上看得到結果。檔案和影片放到 Google Drive 共用資料夾</span></label></li>
                        <li><label><input type="checkbox" data-task="trial-expert"> <span>請 2～3 位體育老師、教練或物理治療師，各自用電腦打開<a href="rate.html">專家評分</a>，看第 1 組和第 3 組的影片（每人約 15～20 分鐘），把評分檔傳回來<small>實測報表把實測檔和評分檔一起選，就看得到「專家怎麼看」。對錯由專家說，結果才站得住</small></span></label></li>
                    </ul>
                    <p class="task-progress" id="trialProgress" role="status"></p>""")])
edit('css/report.css',[("#expertTables .table-wrap + .table-wrap {","#expertFacts {\n    margin-top: 12px;\n}\n#expertTables .table-wrap + .table-wrap {")])
V='docs/devlog.md'
s=open(V,encoding='utf-8').read()
i=s.index('## 12/24（四）證據：提示有沒有用')
s=s[:i]+'''## 12/24（四）專家評分頁（#209）

**為什麼**：「提示有沒有用」的對錯是網站自己算的，等於自己考、自己改考卷。Kaia 的研究也是請 3 位專家看影片當標準答案（[benchmark.md](benchmark.md)「證據：三種考法」第 2 種）。

**做了什麼**
- 新的一頁[專家評分](https://ttweew.github.io/claude-workspace/rate.html)：選影片，每做完一下按一次「做對」或哪裡錯。按鈕和鍵盤都可以，按錯可以改、刪、取消；評到一半關掉，下次接著評。
- **不知道是誰的第幾組**：順序照代號打亂、不寫檔名、沒有聲音。評的人才不會因為「這是後測」就給高分。
- 影片只在專家自己的電腦上播放，不上傳；下載的評分檔只有時間和對錯。
- 實測報表把實測檔和評分檔一起選，多一張「專家怎麼看」：
  - 網站和專家看法一樣的有幾成、專家彼此幾成、一致程度（kappa）、老師的四個指標。
  - 照專家看的，再算一次「提示有沒有用」。
- **影片和網站不是同時按開始**，所以試各種時間差，挑對得到最多下的；有人漏按、網站漏數，後面的也不會跟著錯。

**要注意的**
- 還沒有真的專家用過；都是用模擬的評分測的。
- 專家彼此的看法本來就常常不一樣（那篇研究的 kappa 只有 0.27～0.32），所以要請兩位以上，數字低不代表網站差。

- 測試：`npm test`、全部瀏覽器測試、完整回歸測試。

'''+s[i:]
s=s.replace('要請懂運動的人看影片評分（下一個 PR），結果才站得住。','要請懂運動的人看影片評分（#209），結果才站得住。')
open(V,'w',encoding='utf-8').write(s)
