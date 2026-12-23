# #209 的文件：在專案資料夾裡跑
def edit(p, pairs):
    s=open(p,encoding='utf-8').read()
    for old,new in pairs:
        assert s.count(old)==1,(p,s.count(old),old[:90])
        s=s.replace(old,new)
    open(p,'w',encoding='utf-8').write(s)
def after(p, start, lines):
    L=open(p,encoding='utf-8').read().split('\n')
    k=[i for i,l in enumerate(L) if l.startswith(start)]
    assert len(k)==1,(p,start,len(k))
    L[k[0]+1:k[0]+1]=lines
    open(p,'w',encoding='utf-8').write('\n'.join(L))
A='docs/architecture.md'
after(A,'| | `score-card.js` | 成績單要寫什麼',[
 '| | `marks.js` | 每一下算哪一種（12/24 從 `score-card.js` 搬出來）：做對、再改一點、太淺、只數次數…一個字母；成績單的圓環和測驗用同一個 |',
 '| | `strict.js` | 測驗 1 分鐘（12/24）：站好才倒數、哪一下不算和為什麼、剩幾秒、時間到；和上次的測驗比。測驗和平常的一組分開比、分開排（`sameSort`） |'])
after(A,'| `tests/week.test.mjs`',['| `tests/strict.test.mjs`（用 `tests/person.mjs`） | 測驗 1 分鐘（12/24）：不到位、有錯誤、看不到姿勢的不算，說得出為什麼；站好才倒數、走掉重來、剩 10 秒和最後 3 秒提醒；開始以前就蹲下去的、時間到以後才站起來的不看；和平常的一組分開比，不拿來排課表 |'])
after(A,'| `tests/browser/teach.test.mjs`',['| `tests/browser/strict.test.mjs` | 測驗 1 分鐘（12/24）：站好 → 倒數 → 不到位的當場說「不算」→ 時間到自動看成績「幾下合格」→ 再考一次；棒式、影子跟練、實測模式沒有這顆按鈕；中途按「結束」是平常的一組 |'])
D='docs/data-format.md'
edit(D,[
("## 運動紀錄的 CSV（10/25","同一天（#209）起，考過「測驗 1 分鐘」的那一次另外有 `strict`：`{ \"seconds\": 60, \"valid\": 12 }`（考幾秒、合格幾下；`count` 是全部做了幾下）。只存在這台裝置：雲端上是平常的一筆。同一個 PR 起這台裝置留最近 300 次（以前 50 次）。\n\n## 運動紀錄的 CSV（10/25"),
])
L=open(D,encoding='utf-8').read().split('\n')
i=next(k for k,l in enumerate(L) if l.startswith('| 自己數的、計次準確率 |'))
j=i
while L[j+1].startswith('|'): j+=1
L[j+1:j+1]=['| 測驗合格 | 考「測驗 1 分鐘」（12/24）才有：合格幾下；平常的一組空著 |']
open(D,'w',encoding='utf-8').write('\n'.join(L))
L=open('docs/roadmap.md',encoding='utf-8').read().split('\n')
k=[i for i,l in enumerate(L) if l.startswith('| 139 |')]; assert len(k)==1
L[k[0]]=L[k[0]].replace('未開始（1/8 前）','完成（12/24，#209）：選好動作按「測驗 1 分鐘」，站好自動倒數，60 秒裡到位、沒有錯誤的才算，不算的當場說為什麼；時間到寫合格幾下，和上次的測驗比。深蹲、伏地挺身、弓箭步都有')
open('docs/roadmap.md','w',encoding='utf-8').write('\n'.join(L))
edit('docs/benchmark.md',[
("一分鐘內不到位不算；算一下就響一聲。我們太淺也照樣算一下。","一分鐘內不到位不算；算一下就響一聲。我們太淺也照樣算一下。✓ 12/24（#209）：選好動作按「測驗 1 分鐘」。"),
])
H='help.html'
edit(H,[
("""                    <!-- 成長曲線（11/1，""","""                    <!-- 測驗 1 分鐘（12/24，js/analysis/strict.js） -->
                    <details id="strictFaq">
                        <summary>「測驗 1 分鐘」怎麼考？</summary>
                        <p>選好深蹲、伏地挺身或弓箭步，「開始」下面有「測驗 1 分鐘」（12/24）。側面站好（伏地挺身是側面趴好、手撐好）就自動倒數 3、2、1，不用碰手機。60 秒裡到位、也沒有錯誤的才算，會報「5 下」；不算的當場說為什麼，例如「不算，不夠低」。剩 10 秒會提醒，最後 3 秒每秒嗶一聲，時間到自動看成績：合格幾下、不算幾下，和上次的測驗比。</p>
                        <p>面對手機看不到姿勢，做了也不算，所以要側身。中途按「結束」就當成平常的一組。平常的一組不和測驗比，課表排幾下也只看平常的：一分鐘拼出來的下數，拿來天天練太多了。</p>
                    </details>
                    <!-- 成長曲線（11/1，"""),
("「和示範動作相似」（照下數平均）；棒式看","「和示範動作相似」（照下數平均），考過測驗的多一個「測驗合格幾下」；棒式看"),
])
V='docs/devlog.md'
s=open(V,encoding='utf-8').read()
i=s.index('## 12/24（四）證據：專家評分頁')
s=s[:i]+"""## 12/24（四）測驗 1 分鐘：不到位的不算（#209）

**為什麼**：哈爾濱 2026 年的中考體育用 AI 計數，沒做到位就不算（[benchmark.md](benchmark.md)「測驗模式」）。我們平常練習，太淺也照樣算一下；考一次才知道「做得好的」有幾下。

**做了什麼**
- 選好動作，「開始」下面多一顆「測驗 1 分鐘」：側面站好就自動倒數，60 秒，時間到自動看成績。
- **怎樣才算**：到位，而且沒有錯誤，和成績單圓環的綠色一樣。不算的當場說為什麼：「不算，不夠低」「不算，上身前傾」。
- 成績單寫「12 下合格」、做了幾下、不算幾下，和上次的測驗比；按「再考一次」就再來。成長曲線、CSV 也有。
- **測驗和平常的一組分開**：寫文件的時候想到，考完隔天練 10 下，成績單會說「比上次少 15 下」，課表也會照一分鐘拼出來的下數排。改成測驗只和測驗比，課表只看平常的。
- **紀錄從留 50 次改成 300 次**：課表做 3 輪，一天就是 12 次，50 次只留得住四天，下禮拜再考就沒有上次可以比。

**要注意的**
- 平常練習不受影響，太淺照樣數，只有測驗才不算。
- 不算的標準是網站的門檻（[standards.md](standards.md)），還沒和真人裁判比過。
- 還沒在真的手機上試過。

- 測試：`npm test`、全部瀏覽器測試、完整回歸測試。

"""+s[i:]
open(V,'w',encoding='utf-8').write(s)
