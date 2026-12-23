# 進度地圖：#205 合併後的更新（在 #204 的版本上）。python3 -I map_205.py <地圖> <輸出>
import sys
t = open(sys.argv[1], encoding='utf-8').read()
def sub(a, b):
    global t
    assert t.count(a) == 1, (t.count(a), a[:80]); t = t.replace(a, b)
for what in ('2. 左腳、右腳比一比', '4. 下去、上來各幾秒，太快當場說', '13. 進步大過誤差才說進步', '14. 先提醒旁邊不要有鏡子、光線要夠'):
    sub(what + '</td><td><span class="chip doing">測試中</span></td>', what + '</td><td><span class="chip done">#205 完成</span></td>')
for what in ('6. 哪裡弱就給練那裡的動作', '8. 太難就換簡單的版本'):
    sub(what + '</td><td><span class="chip todo">未開始</span></td>', what + '</td><td><span class="chip doing">測試中</span></td>')
# 第 5、7 項：查過更新的研究，做法改了，照實寫
sub('5. 換成更好學的提示說法</td><td><span class="chip todo">未開始</span></td><td>運動學習的研究</td>', '5. 提醒了沒用就換一種說法，改好了說一聲</td><td><span class="chip doing">測試中</span></td><td>2024 年的研究重算，說哪一種說法平均都一樣好，所以不是全部換掉</td>')
sub('7. 開始前暖身、做完收操</td><td><span class="chip todo">未開始</span></td><td>大部分的運動 App</td>', '7. 課表開始前先暖身</td><td><span class="chip doing">測試中</span></td><td>大部分的運動 App。收操不做：研究說不會比較不痠</td>')
ROW = ('<tr><td class="stage">12/24（四）清晨</td><td><strong>下去、上來各幾秒，左右腳比一比，進步大過誤差才說</strong>：每一下的圖分成下去、停、上來三段，快到像掉下去才提醒；順便發現以前「每一下幾秒」少算了三成。'
    '弓箭步比左腳在前、右腳在前各蹲多深，差兩成以上才說，83 組一般人都沒有冤枉。同一個人連做兩組，AI 評分本來就會差到 20 分，所以差得不夠多就不再說「進步」。首頁也寫了旁邊不要有鏡子</td>'
    '<td><strong>怎麼試</strong>（約 3 分鐘）：<ol style="margin:4px 0;padding-left:1.2em"><li>選「深蹲」側面做 3 下，再做 3 下故意很快掉下去：要說「下去慢一點」</li>'
    '<li>選「弓箭步」，左右腳各做 4 下，右腳在前時故意蹲淺一點：成績單的「左右比一比」要說右腳比較淺</li></ol>回報：有沒有說錯</td>'
    '<td><span class="chip done">#205 完成</span></td></tr>')
a = '<span class="chip done">#204 完成</span></td></tr>\n          <tr><td class="stage">之後</td>'
b = '<span class="chip done">#204 完成</span></td></tr>\n          ' + ROW + '\n          <tr><td class="stage">之後</td>'
assert t.count(a) == 1, t.count(a); t = t.replace(a, b)
open(sys.argv[2], 'w', encoding='utf-8').write(t); print('205 ok')
