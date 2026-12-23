# 進度地圖：#203 合併後的更新（在 #202 的版本上）。python3 -I map_203.py <地圖> <輸出>
#   主角是「前輩有、我們沒有的 14 個細節」（使用者 12/24：不是為了申請，是不要只求及格）；補助、比賽只在文件裡順便記
import sys
t = open(sys.argv[1], encoding='utf-8').read()
def sub(a, b):
    global t
    assert t.count(a) == 1, (t.count(a), a[:80]); t = t.replace(a, b)
PR = lambda n: f'<a href="https://github.com/ttweew/claude-workspace/pull/{n}">#{n}</a>'
DOC = 'https://github.com/ttweew/claude-workspace/blob/main/docs/'
chip = lambda kind, text: f'<span class="chip {kind}">{text}</span>'
# 一個月的表
sub('<p>前兩週把網站弄準，後兩週專心做報告。確定是哪一天報告就告訴我，我把日期排得更準。</p>',
    '<p>前兩週把網站弄準、向做得最好的前輩學細節、找證據，後兩週專心做報告。確定是哪一天報告就告訴我，我把日期排得更準。</p>')
sub('深蹲、棒式的標準照專業的訂好了（' + PR(202) + '）</td><td>',
    '深蹲、棒式的標準照專業的訂好了（' + PR(202) + '）。<strong>向前輩學 14 個細節</strong>（下一張表），一項一項做。<strong>1/1 前準備好三種考法</strong>：用了有沒有變好、和專家比、照論文的 12 種手機擺法</td><td>')
sub('<li>照使用說明的「先自己試 5 分鐘」做一次，和寫的不一樣就把錄製檔傳給我</li>',
    '<li>照使用說明的「先自己試 5 分鐘」做一次，和寫的不一樣就把錄製檔傳給我</li><li>找一位體育老師、教練或物理治療師，問願不願意幫忙看影片評分</li>')
sub('<strong>用你們的錄影檢查、修</strong>：次數、對錯、AI 各準幾成</td><td>組員現場錄影：每人每個動作做對 10 下、每種錯故意做 5 下（照主持人卡、受測者卡）</td>',
    '<strong>用你們的錄影檢查、修</strong>：次數、對錯、AI 各準幾成。新功能只加兩個：<strong>2 分鐘動作體檢</strong>、<strong>測驗模式</strong>（不到位不算）</td><td>組員現場錄影：每人每個動作做對 10 下、每種錯故意做 5 下（照主持人卡、受測者卡）。同一天多做：三組深蹲，看提示有沒有用；一個人照 12 種擺法做</td>')
sub('補書面報告〔　〕的地方（分工、文獻回顧、老師的意見）；', '補書面報告〔　〕的地方（分工、研究動機、老師的意見），文獻回顧的網頁出處點開看過；')
# 新的一張表：14 個細節
ROWS = [
    ('看得更準', [
        ('面對手機看膝蓋有沒有往內夾', '教練最常講的錯之一', 'doing', '測試中'),
        ('左腳、右腳比一比', 'Tonal、Hinge Health', 'doing', '測試中'),
        ('站起來沒站直、身體偏一邊', '專家會說、市面上的 App 看不到。看過資料：斜站 15° 就像偏了，分不出來', 'hold', '不做'),
        ('下去、上來各幾秒，太快當場說', 'Kaia、Tempo', 'doing', '測試中')]),
    ('教得更好', [
        ('換成更好學的提示說法', '運動學習的研究', 'todo', '未開始'),
        ('哪裡弱就給練那裡的動作', 'Amazon Halo', 'todo', '未開始'),
        ('開始前暖身、做完收操', '大部分的運動 App', 'todo', '未開始'),
        ('太難就換簡單的版本', 'Hinge Health、Freeletics', 'todo', '未開始')]),
    ('練得下去', [
        ('做完問「還能再做幾下」', 'Tempo、Freeletics', 'todo', '未開始'),
        ('分組、休息倒數', 'Peloton', 'todo', '未開始'),
        ('破紀錄當場說', 'Tonal', 'todo', '未開始'),
        ('每週的目標', '不做「連續幾天」：斷一天就歸零，反而不想再來', 'todo', '未開始')]),
    ('說得老實', [
        ('進步大過誤差才說進步', 'Hinge Health', 'doing', '測試中'),
        ('先提醒旁邊不要有鏡子、光線要夠', 'Tonal', 'doing', '測試中')])
]
n, body = 0, []
for group, items in ROWS:
    for i, (what, who, kind, state) in enumerate(items):
        n += 1
        head = f'<td class="stage" rowspan="{len(items)}">{group}</td>' if i == 0 else ''
        body.append(f'          <tr>{head}<td>{n}. {what}</td><td>{chip(kind, state)}</td><td>{who}</td></tr>')
a = '  <!-- 11/16 前的規劃：每天的工作表（11/7 改期，原本 11/9） -->'
sub(a, f'''  <!-- 向前輩學的 14 個細節（12/24） -->
  <section aria-labelledby="proTitle">
    <div class="sec-head">
      <h2 id="proTitle">前輩有、我們沒有的 14 個細節</h2>
      <p>你 12/24 說的：不要只求及格。把做得很成功的產品一個一個看過，再對我們的程式，找到這 14 個，一項一項做進網站。前輩是誰、出處、還要做的三種考法，都在<a href="{DOC}benchmark.md">這份文件</a>。</p>
    </div>
    <div class="table-box">
      <table style="min-width:560px">
        <thead><tr><th>哪一類</th><th>細節</th><th>狀態</th><th>誰這樣做</th></tr></thead>
        <tbody>
{chr(10).join(body)}
        </tbody>
      </table>
    </div>
  </section>

''' + a)
# 最近做了什麼
ROW = ('<tr><td class="stage">12/24（四）凌晨</td><td><strong>期末報告加上「文獻回顧」</strong>：6 個成功的產品、4 個專業場合、4 篇論文（全文讀過）。'
    '最有用的一篇：市面上的 App 判斷深蹲對不對，和多數專家一樣的只有 56.5%；三位專家自己看法完全一樣的也只有 49%。也排好要向前輩學的 14 個細節（上一張表）</td>'
    f'<td>打開<a href="{DOC}final-report.md">期末報告素材</a>第三節看一遍，不懂的地方問我</td>'
    '<td><span class="chip done">#203 完成</span></td></tr>')
a = '<span class="chip done">#202 完成</span></td></tr>'; sub(a, a + '\n          ' + ROW)
open(sys.argv[2], 'w', encoding='utf-8').write(t); print('203 ok')
