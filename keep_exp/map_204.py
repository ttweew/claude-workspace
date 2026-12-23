# 進度地圖：#204 合併後的更新（在 #203 的版本上）。python3 -I map_204.py <地圖> <輸出>
import sys
t = open(sys.argv[1], encoding='utf-8').read()
def sub(a, b):
    global t
    assert t.count(a) == 1, (t.count(a), a[:80]); t = t.replace(a, b)
DOC = 'https://github.com/ttweew/claude-workspace/blob/main/docs/'
sub('四個動作會計次、抓六種錯誤、每一下給分數', '四個動作會計次、抓七種錯誤、每一下給分數')
sub('1. 面對手機看膝蓋有沒有往內夾</td><td><span class="chip doing">測試中</span></td>', '1. 面對手機看膝蓋有沒有往內夾</td><td><span class="chip done">#204 完成</span></td>')
for what in ('9. 做完問「還能再做幾下」', '10. 分組、休息倒數', '11. 破紀錄當場說', '12. 每週的目標'):
    sub(what + '</td><td><span class="chip todo">未開始</span></td>', what + '</td><td><span class="chip doing">測試中</span></td>')
ROW = ('<tr><td class="stage">12/24（四）清晨</td><td><strong>面對手機的深蹲，看膝蓋有沒有往內夾</strong>：教練最常講的錯之一，從側面看不到；以前面對手機只數次數，姿勢一句話都沒說。'
    '現在膝蓋夾進來會跳紅字，連續兩下用講的；做完看得到每一下膝蓋打開多少。用公開資料考：故意內夾的 23 下抓到 <strong>22 下</strong>，做對的 763 下說錯 2 下。'
    '另外修好：同一下，運動中寫「AI：做對（76%）」、重播卻寫 79%，現在每一個數字都一樣</td>'
    '<td><strong>怎麼試</strong>（約 2 分鐘）：<ol style="margin:4px 0;padding-left:1.2em"><li>選「深蹲」，手機放椅子上，<strong>正對手機</strong>站 2～3 公尺外，好好做 5 下：要說「膝蓋沒有內夾」</li>'
    '<li>再做 5 下，故意把兩邊膝蓋往內夾：要跳紅字</li></ol>回報：有沒有說錯。'
    f'<strong>Firebase 的規則要再發布一次</strong>（<a href="{DOC}firebase-setup.md">步驟</a>第 5 步），有內夾的那幾筆才傳得上雲端</td>'
    '<td><span class="chip done">#204 完成</span></td></tr>')
a = '<span class="chip done">#203 完成</span></td></tr>'; sub(a, a + '\n          ' + ROW)
open(sys.argv[2], 'w', encoding='utf-8').write(t); print('204 ok')
