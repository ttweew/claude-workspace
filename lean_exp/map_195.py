# 進度地圖：#195、#196 合併後的更新。python3 map_195.py <地圖> <輸出 edits.json> <195|196>
import sys, json
t = open(sys.argv[1], encoding='utf-8').read(); which = sys.argv[3]; E = []
def add(a, b): assert t.count(a) == 1, (t.count(a), a[:80]); E.append({'old_str': a, 'new_str': b})
PR = lambda n: f'<a href="https://github.com/ttweew/claude-workspace/pull/{n}">#{n}</a>'
ROW195 = ('<tr><td class="stage">12/23（三）下午</td><td><strong>腳跟離地：抓得到更多，也沒有那麼常冤枉人</strong>：一直以為網站常把腳跟踩好的人說成「腳跟離地」（205 下說錯 58 下）。把影片的畫面下載來看才發現，那份資料附的骨架是<strong>作者自己算的，不是網站的 AI</strong>。用網站的 AI 重算，說錯的只有 6%；真正的問題是腳跟真的抬起來時只抓到一半。門檻從 14% 改成 12%：真的抬起來的 56 下，抓到 29 → <strong>38 下</strong>；踩好的 239 下，說錯 15 → 21 下。也看清楚了深蹲的分界在 <strong>70°</strong>：做對的大多比它深，太淺的大多比它淺</td>'
    '<td><strong>怎麼試</strong>（約 1 分鐘）：<ol style="margin:4px 0;padding-left:1.2em"><li>側身做 5 下深蹲，腳跟踩好：不要出現「腳跟離地」</li><li>再做 5 下，故意把腳跟抬起來：要出現</li></ol>回報：有沒有說錯</td><td><span class="chip done">#195 完成</span></td></tr>')
ROW196 = ('<tr><td class="stage">12/23（三）下午</td><td><strong>公開資料自己放錯了 13 支影片，拿掉全部重算</strong>：查「上身前傾」時看到兩個人的數字一模一樣，比對檔案才知道 294 支影片裡有 9 對是同一個檔案，有的同一支又標做對又標做錯。拿掉以後報告全部重算、兩個 AI 重新訓練。結論沒變：做對的沒被說做錯 90.6% → 90.2%；深蹲的 AI 猜對 79% → 76%，和固定規則一樣。<strong>上身前傾</strong>也看完了：同一個人做對約 40°、做錯約 50°，現在的 50° 剛好分得開，不用改</td>'
    '<td>沒有要你做的。<a href="https://ttweew.github.io/claude-workspace/results.html">研究成果頁</a>的數字都換好了，報告照那一頁講就好</td><td><span class="chip done">#196 完成</span></td></tr>')
if which == '195':
    add('側面拍剛好數到一下 <strong>99.2%</strong>', '側面拍剛好數到一下 <strong>99.5%</strong>')
    add('做錯的抓得到 <strong>76.5%</strong>，做對的沒被說錯 <strong>86.5%</strong>。', '做錯的抓得到 <strong>73.7%</strong>，做對的沒被說錯 <strong>90.6%</strong>。')
    add('90° 讓一半沒蹲到屁股低於膝蓋的也算到位。', '90° 讓一半沒蹲到屁股低於膝蓋的也算到位。<strong>12/23 用網站自己的 AI 重算</strong>，低於膝蓋的約 56°、沒有的約 79°，三份資料的分界都在 <strong>70°</strong>。')
    a = '<span class="chip done">#194 完成</span></td></tr>'; add(a, a + '\n          ' + ROW195)
    add('<strong>把最常說錯的改好</strong>：蹲很深時，腳跟明明踩著卻說「腳跟離地」（教練說腳掌貼地的 205 下，網站報了 58 下）。之後看上身前傾、棒式', '<strong>把最常說錯的改好</strong>：腳跟離地改好了（' + PR(195) + '）。接著看上身前傾、棒式')
else:
    add('做對的沒被說錯 <strong>90.6%</strong>。', '做對的沒被說錯 <strong>90.2%</strong>。')
    a = '<span class="chip done">#195 完成</span></td></tr>'; add(a, a + '\n          ' + ROW196)
    add('<strong>把最常說錯的改好</strong>：腳跟離地改好了（' + PR(195) + '）。接著看上身前傾、棒式', '<strong>把最常說錯的改好</strong>：腳跟離地改好了（' + PR(195) + '）；上身前傾看過，不用改；公開資料放錯的影片拿掉重算了（' + PR(196) + '）。接著再照真的用法走幾遍，找還會出錯的地方；棒式的屁股多高要等老師決定')
json.dump(E, open(sys.argv[2], 'w', encoding='utf-8'), ensure_ascii=False)
new = t
for e in E: new = new.replace(e['old_str'], e['new_str'])
open(sys.argv[2].replace('.json', '.html'), 'w', encoding='utf-8').write(new); print(which, len(E), 'ok')
