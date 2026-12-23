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
after(A,'| | `plan.js` |',['| | `checkup.js` | 2 分鐘動作體檢（12/24）：四項怎麼量、好不好、先練哪一個、和上次比（大過誤差才說）；`CheckRun` 是只量不教的課表。只有數字，存在這台裝置，不算一次運動 |'])
after(A,'| | `plan-card.js` |',['| | `check-card.js` | 動作體檢（12/24）：課表卡片裡的那一列、量完的四項結果 |'])
after(A,'| `tests/strict.test.mjs`',['| `tests/checkup.test.mjs`（用 `tests/checkup.mjs`） | 動作體檢（12/24）：模擬的人從頭做到尾，手機三種高度；做不好的四樣都量得到、忘了轉身的不算；差多少才說進步；被改過的紀錄；課表接著提醒 |'])
after(A,'| `tests/browser/strict.test.mjs`',['| `tests/browser/checkup.test.mjs` | 動作體檢（12/24）：一項接一項、不糾正、自動看結果、不存成一次運動、首頁和課表跟著換；做到一半按「結束」 |'])
D='docs/data-format.md'
s=open(D,encoding='utf-8').read()
i=s.index('## 運動紀錄的 CSV（10/25')
s=s[:i]+"""動作體檢（#210，12/24）另外存在 `checkups`（這台裝置，最多 30 次，不上傳）：`[{ "date": 毫秒, "rows": { "depth": { "n": 5, "good": 4, "level": -2, "errors": {} }, "knees": { "n": 5, "cave": 0 }, "sides": { "n": 6, "left": { "n": 3, "drop": 50 }, "right": { "n": 3, "drop": 48 }, "errors": {} }, "core": { "sec": 30, "errors": {} } } }]`。`level` 是大腿平均離水平幾度，`drop` 是屁股往下腿長的幾 %；沒做的那一項沒有。只存數字，好不好打開時才判斷。

"""+s[i:]
open(D,'w',encoding='utf-8').write(s)
L=open('docs/roadmap.md',encoding='utf-8').read().split('\n')
k=[i for i,l in enumerate(L) if l.startswith('| 138 |')]; assert len(k)==1
L[k[0]]=L[k[0]].replace('未開始（1/8 前）','完成（12/24，#210）：側面深蹲、面對手機深蹲、弓箭步、棒式，一項接一項約 90 秒；只量不教，自動看四項結果和先練哪一個，課表接著提醒；兩週後再測，差距大過誤差才說進步。等組員試')
open('docs/roadmap.md','w',encoding='utf-8').write('\n'.join(L))
edit('docs/benchmark.md',[("我們有智慧課表、成績單、成長曲線，少了「第一次先測」。","我們有智慧課表、成績單、成長曲線，少了「第一次先測」。✓ 12/24（#210）：智慧課表卡片裡的「開始體檢」。")])
edit('help.html',[("""                    <!-- 測驗 1 分鐘（12/24，js/analysis/strict.js） -->""","""                    <!-- 2 分鐘動作體檢（12/24，js/analysis/checkup.js） -->
                    <details id="checkFaq">
                        <summary>「2 分鐘動作體檢」在看什麼？</summary>
                        <p>先量再練。首頁「智慧課表」下面按「開始體檢」（12/24），站到 2～3 公尺外，照講的做：側面深蹲 5 下、轉過來面對手機深蹲 5 下、轉回側面弓箭步左右腳各 3 下、棒式最多 30 秒（撐不住就下來）。看四件事：蹲得夠不夠低、膝蓋有沒有往內夾、左右差多少、核心撐多久。量的時候只報次數、不糾正，要看你平常怎麼做。</p>
                        <p>做完自動看結果，只說「先練這一個」，按「怎麼練」有示範。接著開始課表，做到那一項會提醒你。過兩週再測一次：同一個人馬上再量一次，本來就會差一點（大腿約 10°、左右約 10%），差得比這個多才說進步。</p>
                        <p>不算一次運動，結果只存在這台裝置，按「清除紀錄」會一起刪掉。這是看動作，不是看病：研究說這種檢查猜不準誰會受傷。</p>
                    </details>
                    <!-- 測驗 1 分鐘（12/24，js/analysis/strict.js） -->"""),
])
V='docs/devlog.md'
s=open(V,encoding='utf-8').read()
i=s.index('## 12/24（四）測驗 1 分鐘')
s=s[:i]+"""## 12/24（四）2 分鐘動作體檢：先量，再練（#210）

**為什麼**：Hinge Health、Amazon Halo 都是先帶人做幾個動作、量完再排練習，過幾週重測（[benchmark.md](benchmark.md)）。我們有課表、成績單，少了第一步。

**做了什麼**
- 首頁「智慧課表」卡片多一列「開始體檢」：側面深蹲 5 下 → 轉過來面對手機深蹲 5 下 → 弓箭步左右腳各 3 下 → 棒式最多 30 秒。全程用講的，模擬的人做完約 90 秒。
- 看四件事：蹲得夠不夠低、膝蓋、左右、核心。**只說先練哪一個**，附上怎麼練。
- **量的時候不糾正**，只報次數：要看平常怎麼做。忘了轉身的那幾下不算，說「面對手機做才算」。
- **接著課表**：量到的弱點，課表開始那一項時會提醒。
- **兩週後再測，差得夠多才說進步**。先量了同一個人量兩次會差多少：
  - 大腿：Mendeley 22 人，單數下和雙數下的平均差 8°，手機擺的位置再差 5°，所以 10° 以上才說。
  - 左右：MM-Fit 同一個人連續兩組弓箭步 18 對，差 7%，所以 10% 以上才說。
- 不算一次運動：做 5 下是為了量，拿去和平常的比、排課表都不對。只存數字，在這台裝置。

**要注意的**
- 不給總分、不說會不會受傷：研究說這種檢查猜不準（[final-report.md](final-report.md) 的 [17]）。
- 棒式 30 秒、深蹲 5 下是為了兩分鐘做得完，不是標準；常練的人四項都會是綠的。
- 只用模擬的人測過，還沒有真人做過、也沒在真的手機上試過。

- 測試：`npm test`、全部瀏覽器測試、完整回歸測試。

"""+s[i:]
open(V,'w',encoding='utf-8').write(s)
