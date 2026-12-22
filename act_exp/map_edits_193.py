# 進度地圖：#192 完成、加上 #193；用法：python3 -I map_edits_193.py <地圖> testing|done
import sys
src, mode = sys.argv[1], sys.argv[2]
t = open(src, encoding='utf-8').read()
def sub(a, b):
    global t
    assert t.count(a) == 1, (t.count(a), a[:70])
    t = t.replace(a, b)
row = ('          <tr><td class="stage">12/23（三）早上</td><td><strong>慢的手機，伏地挺身第一下也數得到；期末報告素材</strong>：到現在都是用每秒 30 格的錄影檢查，慢的手機選 YOLO 時每秒只有 5～10 格。把真人的 191 組錄影抽成那麼慢再數一次：深蹲、弓箭步、AI 評分都不受影響，伏地挺身每秒 6 格時 65 組只對 35 組，都少第一下。修好後 <strong>63 組</strong>。另外寫好一份<strong>期末報告素材</strong>：摘要、五個目標、方法、四張結果的表、討論、限制、資料來源，可以直接複製到書面報告，每一個數字都用測試核對過</td>'
       '<td><strong>要你們做的</strong>：<ol style="margin:4px 0;padding-left:1.2em"><li>拿手邊比較慢的手機，選 YOLO，走到定位馬上做 5 下伏地挺身，看有沒有少第一下</li><li>打開 <a href="https://github.com/ttweew/claude-workspace/blob/main/docs/final-report.md">期末報告素材</a>，把〔　〕的地方補上你們自己的；報告哪一天要交跟我說</li></ol></td>'
       '<td><span class="chip doing">測試中</span></td></tr>\n')
if mode == 'testing':
    k = '<strong>重播分析、實測報表：打開檔案，第一眼就是結論</strong>'
    i = t.index(k); j = t.index('</tr>', i) + 6
    old = t[i:j]; assert old.count('<span class="chip doing">測試中</span>') == 1
    t = t[:i] + old.replace('<span class="chip doing">測試中</span>', '<span class="chip done">#192 完成</span>') + row + t[j:]
elif mode == 'done':
    k = '<strong>慢的手機，伏地挺身第一下也數得到；期末報告素材</strong>'
    i = t.index(k); j = t.index('</tr>', i) + 6
    old = t[i:j]; assert old.count('<span class="chip doing">測試中</span>') == 1
    t = t[:i] + old.replace('<span class="chip doing">測試中</span>', '<span class="chip done">#193 完成</span>') + t[j:]
open(src, 'w', encoding='utf-8').write(t); print('ok', mode)
