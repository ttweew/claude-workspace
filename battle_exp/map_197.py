# 進度地圖：#197～#201 合併後的更新。python3 map_197.py <地圖> <輸出 html> <197|198|199|200|201>
import sys
t = open(sys.argv[1], encoding='utf-8').read(); which = sys.argv[3]
def add(a, b):
    global t
    assert t.count(a) == 1, (t.count(a), a[:80]); t = t.replace(a, b)
PR = lambda n: f'<a href="https://github.com/ttweew/claude-workspace/pull/{n}">#{n}</a>'
OL = '<ol style="margin:4px 0;padding-left:1.2em">'
ROW197 = ('<tr><td class="stage">12/23（三）晚上</td><td><strong>雙人對戰：站好才開始，畫面佔滿整個螢幕</strong>：用真人影片兩個兩個拼起來考計次，44 人次有 43 人次剛好。但是照真的用法走一遍，發現兩個人還在走就開始比、腳在畫面外一下都沒數。'
    '現在兩個人都站好不動才倒數，差哪一步會寫在畫面上、也會用講的；比完在原地<strong>舉起一隻手 2 秒</strong>就再比一次；同時做到算平手。還沒有真的兩個人試過</td>'
    '<td><strong>怎麼試</strong>（兩個人，約 3 分鐘）：' + OL + '<li>手機橫放在椅子上，打開<a href="https://ttweew.github.io/claude-workspace/battle.html">雙人對戰</a>，選 5 下，按「開鏡頭、準備比賽」</li><li>兩個人走到約 3 公尺外並排側身站好，看會不會等你們站好才倒數</li>'
    '<li>比完舉起一隻手 2 秒，看會不會再比一次</li></ol>回報：次數對不對、有沒有把兩個人認錯</td><td><span class="chip done">#197 完成</span></td></tr>')
ROW198 = ('<tr><td class="stage">12/23（三）晚上</td><td><strong>影子跟練：等你站好才開始，面對手機也能跟</strong>：以前伏地挺身趴下去時影子就自己先動、先嗶；真人好好跟也只有七八十分；跟練要看螢幕，卻叫人側身。'
    '現在站好停一下、你往下做，影子才一起開始；面對手機會換成正面的影子；分數看節奏和深度，跟得上的真人 90 分以上，照自己速度做的大約 45 分，差得多時說差在哪（慢幾秒、再低一點）。還沒有真的人跟過</td>'
    '<td><strong>怎麼試</strong>（約 2 分鐘）：' + OL + '<li><a href="https://ttweew.github.io/claude-workspace/">首頁</a>「更多玩法」按「影子跟練」，按「開始」</li><li>面對手機站好停一下，往下蹲，跟著淡藍色的影子做 5 下</li>'
    '<li>停下來休息，看影子會不會也停下來等你</li></ol>回報：跟不跟得上、每一下幾分</td><td><span class="chip done">#198 完成</span></td></tr>')
ROW199 = ('<tr><td class="stage">12/23（三）晚上</td><td><strong>3D 動作實驗室：伏地挺身的公分數不會再因為手機放的位置差很多</strong>：公開資料每次動作有三支手機同時拍，同一下應該算出一樣的距離。'
    '深蹲三支手機差 4～6 公分；伏地挺身原本算出 20、30、34 公分，差到 1.8 倍，因為用腳當起點，腳離鏡頭最遠、AI 猜不準。改用撐地的手當起點以後是 22、25、23 公分</td>'
    '<td><strong>怎麼試</strong>（約 2 分鐘）：' + OL + '<li>選「伏地挺身」開鏡頭，按「錄影」、做 5 下、再按一次停止</li><li>打開<a href="https://ttweew.github.io/claude-workspace/replay.html">重播分析</a>，選剛才那一段，往下滑到「3D 動作實驗室」</li>'
    '<li>用手指轉一轉，看最下面那一行寫「肩膀移動：上下幾公分」</li></ol>回報：公分數和你感覺的差很多嗎</td><td><span class="chip done">#199 完成</span></td></tr>')
ROW200 = ('<tr><td class="stage">12/23（三）晚上</td><td><strong>智慧課表：人一到位就開始數，先說下一個做什麼</strong>：做完一項換下一項時，以前固定等 6 秒才開始數，馬上做的人伏地挺身、弓箭步每次少 1～2 下，棒式少算 3～5 秒；語音也要聽 4 秒的成績才知道下一個是什麼。'
    '現在趴好、站好就開始數，想先休息也沒關係；語音先說「下一個：伏地挺身 8 下，趴好就開始」。用真人的弓箭步檢查，624 下以前數到 503 下，現在全部數到</td>'
    '<td><strong>怎麼試</strong>（約 4 分鐘，<strong>開聲音</strong>）：' + OL + '<li>首頁「智慧課表」按「開始課表」，走到 3 公尺外側身站好</li><li>照它說的做：深蹲、伏地挺身、棒式、弓箭步，中間不用碰手機</li>'
    '<li>換動作時不用等，趴好就做；其中一次故意先休息 20 秒再做</li></ol>回報：有沒有少數、哪一句聽不懂</td><td><span class="chip done">#200 完成</span></td></tr>')
ROW201 = ('<tr><td class="stage">12/23（三）晚上</td><td><strong>實測那天：錄的時候網站不講話，拍得不好當場說</strong>：下週要錄組員，所以先把「實測模式」從頭走一遍。以前錄的時候網站會報數、糾正動作，受測者會照網站數的做，故意做錯的也會跟著改正，資料就不準了。'
    '現在錄的時候只由主持人數；按「這組做完」時，如果腳沒拍到、人不是側面，會寫黃字請你當場重錄</td>'
    '<td><strong>錄組員那天</strong>：打開<a href="https://ttweew.github.io/claude-workspace/help.html#testday">使用說明的「實測任務卡」</a>，你照主持人卡做，組員照受測者卡做。每一組<strong>你大聲數「1、2、3…」</strong>，看到黃字就再錄一次。每人約 20 分鐘</td>'
    '<td><span class="chip done">#201 完成</span></td></tr>')
if which == '197':
    a = '<span class="chip done">#196 完成</span></td></tr>'; add(a, a + '\n          ' + ROW197)
    add('公開資料放錯的影片拿掉重算了（' + PR(196) + '）。接著再照真的用法走幾遍，找還會出錯的地方；', '公開資料放錯的影片拿掉重算了（' + PR(196) + '）。<strong>首頁的亮點照真的用法走一遍</strong>：雙人對戰修好了（' + PR(197) + '），接著影子跟練；')
elif which == '198':
    a = '<span class="chip done">#197 完成</span></td></tr>'; add(a, a + '\n          ' + ROW198)
    add('雙人對戰修好了（' + PR(197) + '），接著影子跟練；', '雙人對戰（' + PR(197) + '）、影子跟練（' + PR(198) + '）修好了，接著看 3D 動作實驗室；')
elif which == '199':
    a = '<span class="chip done">#198 完成</span></td></tr>'; add(a, a + '\n          ' + ROW199)
    add('雙人對戰（' + PR(197) + '）、影子跟練（' + PR(198) + '）修好了，接著看 3D 動作實驗室；', '雙人對戰（' + PR(197) + '）、影子跟練（' + PR(198) + '）、3D 動作實驗室（' + PR(199) + '）都修好了，接著是課表；')
elif which == '200':
    a = '<span class="chip done">#199 完成</span></td></tr>'; add(a, a + '\n          ' + ROW200)
    add('3D 動作實驗室（' + PR(199) + '）都修好了，接著是課表；', '3D 動作實驗室（' + PR(199) + '）、智慧課表（' + PR(200) + '）都修好了；')
else:
    a = '<span class="chip done">#200 完成</span></td></tr>'; add(a, a + '\n          ' + ROW201)
    add('智慧課表（' + PR(200) + '）都修好了；', '智慧課表（' + PR(200) + '）都修好了；下週錄組員用的實測模式也先走過一遍（' + PR(201) + '）；')
open(sys.argv[2], 'w', encoding='utf-8').write(t); print(which, 'ok')
