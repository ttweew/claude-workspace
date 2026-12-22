# 進度地圖：最上面的現況改成一眼看得完；以前那一大段收起來（一個字都沒刪）；五個研究目標補 12 月的數字
import sys, re
src = sys.argv[1]; t = open(src, encoding='utf-8').read()
i = t.index('<h2 id="nowTitle">'); j = t.index('</h2>', i) + 5
a = t.index('<p>', j); b = t.index('</p>', a) + 4; old_title = re.sub(r'<[^>]+>', '', t[i:j]); old = t[a:b]
assert t[j:a].strip() == '' and len(old) > 5000, len(old)
new = ('<h2 id="nowTitle">一句話現況：功能都做好了，也用真人的影片檢查過；最缺的是在真的手機上試、組員錄的影片</h2>\n'
 '      <p style="color:var(--ink)">四個動作會計次、抓六種錯誤、每一下給分數、做完說下次先改哪一件事；不用選動作，AI 也會自己認。12 月用五份公開資料的真人（91 位和 21 段健身錄影）檢查：側面拍剛好數到一下 <strong>99.2%</strong>，連續做約 10 下整組全對 <strong>97.9%</strong>；做錯的抓得到 <strong>76.5%</strong>，做對的沒被說錯 <strong>86.5%</strong>。</p>\n'
 '      <p style="color:var(--ink)"><strong>接下來最需要你們的</strong>：打開網站的「使用說明」，照最上面的「先自己試 5 分鐘」做一次；問老師深蹲要蹲多深才算到位。</p>\n'
 '      <details class="history"><summary>10/18 到 12/10 每一步做了什麼（很長，要查的時候再打開）</summary>\n      <p><strong>' + old_title + '</strong></p>\n      ' + old + '\n      </details>')
t = t[:i] + new + t[b:]
css = '.sec-head p { color: var(--muted); font-size: 15px; max-width: 65ch; }'; assert t.count(css) == 1
t = t.replace(css, css + '\n.history { font-size: 15px; }\n.history summary { cursor: pointer; padding: 10px 0; color: var(--accent); font-weight: 700; }\n.history p { margin-top: 6px; }')
rows = [
 ('<td>手機、筆電即時偵測；延遲已調整到原本的一半</td>', '<td>手機、筆電即時偵測；延遲已調整到原本的一半；可以選 MediaPipe 或 YOLO（11/21）</td>'),
 ('Random Forest 訓練好了（11/3，合成資料：AI 模型 98%、規則 86%），放進網站（11/4：重播分析每一下的 AI 判斷）；真人的準確率等實測檔</td><td><span class="chip doing">規則式＋相似度＋建議＋AI 模型（示範）</span></td>',
  'Random Forest 12 月改用公開資料的真人訓練，考的是沒看過的人：猜對深蹲 79%、伏地挺身 96%、弓箭步 96%（規則 77%、92%、89%）；每一下 0～100 分；不用選動作，AI 自己認（深蹲 64 組認得 63 組）</td><td><span class="chip doing">完成，真的做錯的例子待補</span></td>'),
 ('<td>即時數據面板、運動總結和紀錄完成；雲端同步 10/18 上線；成長曲線完成（11/1，雲端上的也算）；老師看全班的資料還沒做</td><td><span class="chip doing">即時、總結、成長曲線完成</span></td>',
  '<td>即時數據面板、運動總結和紀錄完成；雲端同步 10/18 上線；成長曲線完成（11/1，雲端上的也算）；成績單、分享圖、重播分析先看結論（12 月）；老師看全班的資料還沒做</td><td><span class="chip doing">完成，全班的頁面還沒做</span></td>'),
]
for x, y in rows:
    assert t.count(x) == 1, x[:50]; t = t.replace(x, y)
open(src, 'w', encoding='utf-8').write(t); print('ok')
