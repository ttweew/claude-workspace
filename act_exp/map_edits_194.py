# 進度地圖：加上 #194（棒式）；用法：python3 -I map_edits_194.py <地圖> testing|done
import sys
src, mode = sys.argv[1], sys.argv[2]
t = open(src, encoding='utf-8').read()
row = ('          <tr><td class="stage">12/23（三）早上</td><td><strong>棒式：撐起來才計時，跪著做、面對手機也計時</strong>：撐完累了直接趴下來休息，網站的時間沒有停：撐 10 秒、趴著 10 秒，會算成 22 秒，因為以前只看身體直不直。改成看肩膀有沒有比手肘高一截，一趴下來就停。教練最推薦初學先做的<strong>跪姿棒式</strong>以前一直是 0:00，現在也計時；面對手機也計時，但是看不出腰有沒有塌，所以寫「只計時」、不判斷姿勢。用真人的影片檢查，每一格判對 99% 左右</td>'
       '<td><strong>怎麼試</strong>（約 2 分鐘）：<ol style="margin:4px 0;padding-left:1.2em"><li>手機放地上，選「棒式」，側面撐 20 秒，累了直接趴下來 10 秒：時間要停在 20 秒左右</li><li>膝蓋著地再撐 10 秒：也會計時，提示寫「（跪姿）」</li><li>面對手機撐 10 秒：圈是藍色的</li></ol>回報：時間有沒有停、撐著的時候有沒有中斷。<strong>Firebase 的規則要再發布一次</strong>（步驟在 <a href="https://github.com/ttweew/claude-workspace/blob/main/docs/firebase-setup.md">Firebase 文件</a>第 5 步），面對手機的棒式才傳得上雲端</td>'
       '<td><span class="chip doing">測試中</span></td></tr>\n')
if mode == 'testing':
    k = '<strong>慢的手機，伏地挺身第一下也數得到；期末報告素材</strong>'
    assert t.count(k) == 1; j = t.index('</tr>', t.index(k)) + 6
    t = t[:j] + row + t[j:]
else:
    k = '<strong>棒式：撐起來才計時，跪著做、面對手機也計時</strong>'; assert t.count(k) == 1
    i = t.index(k); j = t.index('</tr>', i) + 6; old = t[i:j]; assert old.count('<span class="chip doing">測試中</span>') == 1
    t = t[:i] + old.replace('<span class="chip doing">測試中</span>', '<span class="chip done">#194 完成</span>') + t[j:]
open(src, 'w', encoding='utf-8').write(t); print('ok', mode)
