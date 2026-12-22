# 研究成果頁（#38）：把 12 月用公開資料的真人量的數字放進去。只改 results.html；每一段都要剛好找到一次
import sys
p = sys.argv[1]
t = open(p, encoding='utf-8').read()

def rep(old, new, n=1):
    global t
    c = t.count(old)
    assert c == n, (c, old[:80])
    t = t.replace(old, new)

def between(start, end, new):
    """把 start（含）到 end（不含）換成 new"""
    global t
    i = t.index(start); assert t.count(start) == 1, start[:60]
    j = t.index(end, i)
    t = t[:i] + new + t[j:]

def bar(n, of):
    v = round(n / of * 1000) / 10
    s = ('%g' % v)
    return f'<span class="bar" aria-hidden="true"><span style="--v:{s}"></span></span>'

def row(name, small, n, of, unit, extra=''):
    return (f'                            <tr><th scope="row">{name}<small>{small}</small></th>'
            f'<td><span class="meter"><span class="ratio">{n}／{of} {unit}{extra}</span>{bar(n, of)}</span></td></tr>\n')

def table(cap, rows, by=None):
    return (f'                <div class="bar-block">\n'
            + (f'                    <table class="result-table bar-table" aria-labelledby="{by}">\n' if by else
               f'                    <table class="result-table bar-table">\n                        <caption>{cap}</caption>\n')
            +
            f'                        <tbody>\n{rows}                        </tbody>\n'
            f'                    </table>\n'
            f'                </div>\n')

def ba(title, small, unit, of, before, after, why):
    return (f'                    <li class="ba">\n'
            f'                        <h3>{title}<small>{small}</small></h3>\n'
            f'                        <p class="ba-row was"><span class="ba-when">以前</span>{bar(before, of)}<span class="ratio">{before} {unit}</span></p>\n'
            f'                        <p class="ba-row"><span class="ba-when">現在</span>{bar(after, of)}<span class="ratio">{after} {unit}</span></p>\n'
            f'                        <p class="ba-why">{why}</p>\n'
            f'                    </li>\n')

def deg(cls, name, n, lo, mid, hi):
    return (f'                        <div class="deg-row {cls}"><span class="deg-name">{name}<small>{n} 下</small></span>'
            f'<span class="deg-track" aria-hidden="true"><span class="deg-half" style="--from:{lo};--to:{hi}"></span><span class="deg-dot" style="--at:{mid}"></span></span>'
            f'<span class="deg-value">{mid}°</span></div>\n')

# ---------- 開頭 ----------
rep('研究成果：次數、錯誤抓得到幾下、角度準不準、速度、各裝置的實測數字', '研究成果：用公開資料的真人和組員實測，量次數、錯誤、角度準不準，還有速度和各種裝置', 2)
rep('<!-- 研究成果（10/28 提案）：第三次報告直接打開這一頁。只有文字和數字，沒有程式（數字是整理好的，不是即時算的）',
    '<!-- 研究成果（10/28 提案）：報告時直接打開這一頁。只有文字和數字，沒有程式（數字是整理好的，不是即時算的）\n'
    '         12/22 加上 12 月用五份公開資料的真人量的數字：出處、怎麼重算在 docs/public-data.md，tests/results.test.mjs 核對兩邊一樣、百分比和長條沒算錯')
rep('網站目前量到的數字（整理到 11/14）：次數算得對不對、做錯抓不抓得到、角度準不準、跑得快不快、各種手機能不能用。每個數字都寫了怎麼量的；還沒有數字的，最後一節也寫出來。',
    '網站目前量到的數字（整理到 12/22）：次數算得對不對、做錯抓不抓得到、角度準不準、跑得快不快、各種手機能不能用。每個數字都寫了怎麼量的；還不夠好的、還沒有的，也寫出來。')
between('                <li><a href="#headline">一眼看完</a></li>', '                <li><a href="#angle">', '''                <li><a href="#headline">一眼看完</a></li>
                <li><a href="#public">公開資料的真人</a></li>
                <li><a href="#fixed">改了什麼</a></li>
                <li><a href="#depth">蹲多深（問老師）</a></li>
                <li><a href="#count">組員實測</a></li>
''')
rep('''                <li><a href="#todo">還沒有的數字</a></li>
            </ul>
''', '''                <li><a href="#todo">還沒有的數字</a></li>
            </ul>
            <p class="note screen-only">要放進書面報告：按 <kbd>Ctrl</kbd> + <kbd>P</kbd>，選「另存為 PDF」，會自動換成白底黑字，長條和圖都會印出來。</p>
''')

# ---------- 一眼看完 ----------
between('            <section id="headline"', '            <section id="count"', '''            <section id="headline" aria-labelledby="headlineTitle">
                <h2 id="headlineTitle">一眼看完</h2>
                <h3>公開資料的真人（12 月，91 位和 21 段健身錄影）</h3>
                <div class="stat-grid">
                    <div class="stat"><span class="stat-value">99.2%</span><span class="stat-label">側面的深蹲、弓箭步、棒式，剛好數到一下</span><span class="stat-of">368／371 段</span></div>
                    <div class="stat"><span class="stat-value">98.4%</span><span class="stat-label">面對手機做的深蹲，整組次數全對</span><span class="stat-of">63／64 組</span></div>
                    <div class="stat"><span class="stat-value">75.5%</span><span class="stat-label">做錯的動作，網站抓得到</span><span class="stat-of">123／163 下</span></div>
                    <div class="stat"><span class="stat-value">86.5%</span><span class="stat-label">做對的動作，沒被說做錯</span><span class="stat-of">740／855 下</span></div>
                </div>
                <h3>組員實測（10/20，2 位）</h3>
                <div class="stat-grid">
                    <div class="stat"><span class="stat-value">15／15</span><span class="stat-label">知道正確次數的組，次數全對</span></div>
                    <div class="stat"><span class="stat-value">49／50</span><span class="stat-label">故意做錯的下數，抓到 49 下</span></div>
                    <div class="stat"><span class="stat-value">4／4</span><span class="stat-label">棒式故意腰塌、屁股太高的組，都抓到</span></div>
                    <div class="stat"><span class="stat-value">7／50</span><span class="stat-label">做對的下數，被報錯 7 下（都是 A，要看影片）</span></div>
                </div>
                <p class="note">組員是照網站的說明拍、故意做得很明顯；公開資料是別人隨便拍的，比較難，也比較接近大家真的使用的樣子。</p>
            </section>

''' + '''            <section id="public" aria-labelledby="publicTitle">
                <h2 id="publicTitle">用公開資料的真人檢查（12 月）</h2>
                <p class="prose">組員實測只有 2 位，所以另外找了五份研究用的公開資料，把別人拍的真人動作丟進網站，用和鏡頭畫面同一套算法重算。下面都是 12/22 的網站、預設的 AI（MediaPipe）算的。</p>
                <div class="table-wrap">
                    <table class="result-table source-table">
                        <thead><tr><th scope="col">資料</th><th scope="col">有什麼、標了什麼答案</th></tr></thead>
                        <tbody>
                            <tr><th scope="row">EC3D</th><td>4 位，371 段深蹲、弓箭步、棒式。每一段都標了做對，或哪一種錯。骨架是好幾台相機一起算的，比手機準</td></tr>
                            <tr><th scope="row">MM-Fit</th><td>21 段健身錄影，深蹲 64 組、弓箭步 62 組、伏地挺身 65 組。每一組標了做幾下</td></tr>
                            <tr><th scope="row">Zenodo</th><td>17 位、226 下深蹲，標了標準或太淺。大多從斜前方拍</td></tr>
                            <tr><th scope="row">ALEX-GYM-1</th><td>45 位、深蹲 295 下，教練替每一下評分：腳掌有沒有貼地、屁股有沒有低於膝蓋</td></tr>
                            <tr><th scope="row">Mendeley</th><td>25 位、294 段深蹲和伏地挺身，標了做對或做錯。三支手機同時拍</td></tr>
                        </tbody>
                    </table>
                </div>
                <h3 id="countRate">數得準不準：剛好數對的比例</h3>
''' + table(None, 
        row('深蹲，側面', 'EC3D，每段一下', 139, 141, '段')
      + row('深蹲，面對手機', 'MM-Fit，每組約 10 下', 63, 64, '組')
      + row('深蹲，斜前方', 'Zenodo，每段一下', 196, 226, '段')
      + row('弓箭步，側面', 'EC3D，每段一下', 126, 127, '段')
      + row('弓箭步，各種角度', 'MM-Fit，每組約 10 下', 51, 62, '組')
      + row('棒式，側面', 'EC3D，每段一次', 103, 103, '段')
      + row('伏地挺身，側面', 'MM-Fit，每組約 10 下', 18, 28, '組')
      + row('伏地挺身，斜側面', 'MM-Fit，每組約 10 下', 3, 14, '組'), by='countRate') + '''                <p class="prose">數錯的幾乎都是漏掉，不是多算：上面這些裡，多算的只有 1 組深蹲、2 組弓箭步，都是多 1 下。</p>
                <h3>判得對不對</h3>
                <div class="bar-cols">
''' + table('做對的，沒被說做錯',
        row('深蹲', 'EC3D', 41, 41, '下') + row('深蹲', 'Zenodo', 26, 26, '下') + row('深蹲', 'Mendeley', 218, 253, '下')
      + row('深蹲，只看腳跟', 'ALEX-GYM-1，教練說腳掌貼地', 155, 209, '下')
      + row('弓箭步', 'EC3D', 46, 46, '下') + row('伏地挺身', 'Mendeley', 246, 247, '下')
      + row('棒式', 'EC3D，標準和我們不同', 8, 33, '次'))
  + table('做錯的，網站抓得到',
        row('棒式，屁股太高', 'EC3D', 40, 40, '次') + row('深蹲，腳跟離地', 'ALEX-GYM-1', 38, 52, '下')
      + row('弓箭步，前膝超過腳尖', 'EC3D', 29, 41, '下') + row('棒式，腰塌', 'EC3D', 16, 30, '次')) + '''                </div>
                <p class="prose">只算網站有在判的錯。用老師的四個指標看弓箭步（EC3D，87 下）：精確率 100%、召回率 70.7%、準確率 86.2%、F1 82.9%。漏掉的都是前膝只超過腳尖一點點的。</p>
                <h3 id="weak">還不夠好的地方</h3>
                <ul class="prose-list">
                    <li><strong>伏地挺身拍歪了會漏數：</strong>正側面拍 28 組對 18 組，從頭那一側斜著拍 14 組只對 3 組。手腕被擋住、手肘沒伸直的那幾下數不到。</li>
                    <li><strong>蹲很深時常說「腳跟離地」：</strong>教練說腳掌貼地的 209 下，網站有 54 下說腳跟離地（26%）。看影片，腳掌是平的，是 AI 把腳跟的點估高了。</li>
                    <li><strong>做對的深蹲偶爾被說「上身前傾」：</strong>Mendeley 253 下裡有 22 下（9%）。</li>
                    <li><strong>棒式的標準和 EC3D 不一樣：</strong>他們說做對的，屁股比我們的直線高約 20°，33 次有 25 次被說屁股太高。要用誰的標準，得問老師。</li>
                </ul>
                <p class="note"><strong>出處：</strong>EC3D：Zhao 等人，ACCV 2022（<a href="https://senakicir.github.io/projects/exercise_feedback" target="_blank" rel="noopener">專案網頁</a>）。MM-Fit：Strömbäck 等人，IMWUT 2020（<a href="https://zenodo.org/records/7672767" target="_blank" rel="noopener">影片，CC BY 4.0</a>）。Zenodo 深蹲：Dai Zhiqiang，2026（<a href="https://zenodo.org/records/18859797" target="_blank" rel="noopener">資料，CC BY 4.0</a>）。ALEX-GYM-1：Hassan 等人，ICINCO 2025（<a href="https://github.com/AhmedYasserrr/ALEX-GYM-1" target="_blank" rel="noopener">程式庫</a>）。Mendeley：Sai Prashanth 等人，2026（<a href="https://doi.org/10.17632/kgbb3yn47p.3" target="_blank" rel="noopener">資料，CC BY 4.0</a>）。每個數字怎麼算出來的，在專案的<a href="https://github.com/ttweew/claude-workspace/blob/main/docs/public-data.md" target="_blank" rel="noopener">公開資料總表</a>。</p>
            </section>

            <section id="fixed" aria-labelledby="fixedTitle">
                <h2 id="fixedTitle">量到問題，改了什麼</h2>
                <p class="prose">真人資料最有用的地方，是找得到網站哪裡不對。下面每一項都是同一批影片，改之前、改之後各算一次。</p>
                <ul class="ba-list">
''' + ba('面對手機做深蹲，數得到了', 'MM-Fit 64 組，整組全對的', '組', 64, 0, 63, '膝蓋的角度從正面量不準，改看屁股離腳踝多高。')
    + ba('換一份沒用來調整的資料，也數得到', 'Zenodo 226 下，剛好數到一下的', '下', 226, 32, 196, '新算法的門檻是用 MM-Fit 訂的，這份是第一次用，不是背答案。')
    + ba('弓箭步也一樣', 'MM-Fit 62 組，整組全對的', '組', 62, 14, 51, '一樣改看屁股的高度。左右腳輪流做、腳踝被擋住的時候還會漏。')
    + ba('伏地挺身少漏數', 'MM-Fit 42 組，整組全對的', '組', 42, 12, 21, '手肘以前要伸到 150° 才算一下，很多真人沒伸那麼直，改成 140°。')
    + ba('深蹲連續做，少漏數', 'Mendeley 做對的 202 下，數到的', '下', 202, 157, 177, '膝蓋以前要站到 160° 才算一下，改成 150°。')
    + ba('做對的深蹲，AI 比較不會說錯', 'Mendeley 223 下，AI 說做對的', '下', 223, 133, 187, 'AI 以前只看過電腦畫的火柴人，加上 23 位真人重新訓練。')
    + ba('跪姿伏地挺身，不再說腰塌', 'MM-Fit 27 下，說錯的', '下', 27, 27, 0, '認得跪姿，改看肩膀、髖部到膝蓋是不是一直線。現在有 11 下說屁股太高，看截圖是真的偏高。')
    + ba('休息時踢腿，不再多算', 'MM-Fit 休息 29 分鐘，多算的', '下', 14, 14, 4, '改看踩在地上的那隻腳。剩下的是真的蹲下去撿東西。') + '''                </ul>
                <h3>AI 判斷：用真人訓練之後</h3>
                <p class="prose">網站的 AI（Random Forest）看每一下的數字，判斷是做對、還是哪一種錯。考試時只考訓練時沒看過的人：</p>
                <div class="table-wrap">
                    <table class="result-table ai-table">
                        <thead><tr><th scope="col">猜對的比例</th><th scope="col">只看過火柴人</th><th scope="col">加上真人</th><th scope="col">規則</th></tr></thead>
                        <tbody>
                            <tr><th scope="row">深蹲</th><td>68%</td><td><strong>80%</strong></td><td>78%</td></tr>
                            <tr><th scope="row">伏地挺身</th><td>95%</td><td><strong>97%</strong></td><td>97%</td></tr>
                        </tbody>
                    </table>
                </div>
                <ul class="prose-list">
                    <li>做錯的例子是拿真人做對的動作改出來的（例如把上半身多轉 35°），不是真的有人做錯。真的做錯的例子，還要組員錄。</li>
                    <li><strong>多找幾個人，比同一個人多做幾下有用：</strong>用 EC3D 試，訓練時看過 1 位猜對 82%、2 位 84%、3 位 87%；同一群人每種做超過 4 下，就不再變準。</li>
                </ul>
            </section>

            <section id="depth" aria-labelledby="depthTitle">
                <h2 id="depthTitle">要問老師的：深蹲要蹲多深才算到位？</h2>
                <p class="prose">網站現在膝蓋彎到 90° 以下就算蹲到位（老師 10/12 定的）。三份資料裡，標「做對」的人都蹲得更深，標「太淺」的人反而就在 90° 附近。</p>
                <figure class="deg-chart">
                    <figcaption>蹲到最低時，膝蓋彎到幾度（圓點：一半的人比它深；橫條：中間一半的人）</figcaption>
                    <div class="deg-plot">
                        <div class="deg-row deg-head" aria-hidden="true"><span class="deg-name"></span><span class="deg-track"><span class="deg-limit">網站：90°</span></span><span class="deg-value"></span></div>
                        <p class="deg-group">EC3D（4 位）</p>
''' + deg('good', '做對', 41, 50, 57, 65) + deg('shallow', '太淺', 19, 72, 93, 98)
    + '                        <p class="deg-group">Zenodo（側面的 3 位）</p>\n'
    + deg('good', '做對', 26, 41, 47, 70) + deg('shallow', '太淺', 6, 95, 96, 100)
    + '                        <p class="deg-group">ALEX-GYM-1（45 位）</p>\n'
    + deg('good', '屁股低於膝蓋', 47, 54, 67, 95) + deg('shallow', '沒低於膝蓋', 209, 74, 88, 100) + '''                        <div class="deg-row deg-axis" aria-hidden="true"><span class="deg-name">越左邊蹲越深</span><span class="deg-track"><span style="--at:40">40°</span><span style="--at:60">60°</span><span style="--at:80">80°</span><span style="--at:100">100°</span></span><span class="deg-value"></span></div>
                    </div>
                </figure>
                <ul class="prose-list">
                    <li><strong>維持 90°：</strong>做對的大多算到位（EC3D 41 下全部、ALEX-GYM-1 47 下有 34 下），但是太淺的也有一半算到位（19 下有 9 下、209 下有 110 下）。</li>
                    <li><strong>改成 70°：</strong>太淺的少很多（19 下剩 2 下、209 下剩 43 下），代價是做對的也變少（41 下剩 34 下、47 下剩 26 下）。</li>
                    <li><strong>分兩級：</strong>90° 以下算「入門」，70° 以下算「標準」。教練影片多數說大腿要和地面平行，用我們的算法大約是 60～70°。</li>
                </ul>
            </section>

''')

# ---------- 組員實測 ----------
rep('<h2 id="countTitle">次數和錯誤（驗證實驗 B）</h2>\n',
    '<h2 id="countTitle">組員實測：次數和錯誤（10/20，驗證實驗 B）</h2>\n'
    '                <p class="prose">受測者 A、B 各用自己的筆電，四個動作每一組都錄：做對 10 下（棒式撐 30 秒），每種錯誤故意做 5 下（棒式撐 10 秒），共 23 個檔案。</p>\n')

# ---------- 角度：正面拍 12/14 起數得到次數，以前寫「不計算」 ----------
rep('<td>中位數 24°、最大 116°（不計算，提示側身）</td>', '<td>中位數 24°、最大 116°（不看角度；深蹲、弓箭步改看屁股的高度，只數次數）</td>')
rep('所以網站只在側面、斜側面拍時算次數和深度。真人的角度', '所以網站只在側面、斜側面拍時判斷深度和姿勢。真人的角度')

# ---------- 其他量到的：三段擠在一起，改成條列 ----------
rep('<p class="prose">重心比腳踝往前多少', '<ul class="prose-list">\n                    <li><strong>平衡與重心：</strong>重心比腳踝往前多少')
rep('（A 站得比較遠）。目前只顯示、不判斷對錯。</p>', '（A 站得比較遠）。目前只顯示、不判斷對錯。</li>')
rep('                <p class="prose">動作流暢度：每一下', '                    <li><strong>動作流暢度：</strong>每一下')
rep('A 弓箭步做對那組中間 3 下慢下來，寫「忽快忽慢」。</p>', 'A 弓箭步做對那組中間 3 下慢下來，寫「忽快忽慢」。</li>')
rep('                <p class="prose">動作穩定度：深蹲', '                    <li><strong>動作穩定度：</strong>深蹲')
rep('10/20 的實測檔要重新拿到才能算，目前只顯示、不判斷。</p>', '10/20 的實測檔要重新拿到才能算，目前只顯示、不判斷。</li>\n                </ul>')

# ---------- 還沒有的數字 ----------
rep('<li>只有 2 個受測者、都用筆電：門檻是照這兩個人和網路教練影片訂的，人越多、身材越不一樣，門檻越可靠。</li>',
    '<li><strong>真的做錯的真人例子：</strong>深蹲「上身前傾」、伏地挺身「腰塌」「屁股太高」，公開資料都沒有標得清楚的。組員每一種錯故意做 5 下，最能補上。</li>\n'
    '                    <li>照網站說明拍的真人：組員實測只有 2 位、都用筆電；公開資料是別人用自己的方式拍的。</li>')
rep('<li>AI 模型（Random Forest，11/3）的真人準確率：重播分析、實測報表已經有「AI 判斷」，但模型是用合成資料（示範動畫的火柴人）訓練的，合成資料的交叉驗證（AI 模型 98%、規則 86%）只證明流程跑得通；10/20 的實測檔重新傳來後重新訓練、重算。</li>',
    '<li>弓箭步、棒式的 AI 判斷：深蹲、伏地挺身 12/15 起加了真人訓練，這兩個還是只看過火柴人。在 EC3D 的真人身上，弓箭步猜對 71%（規則 86%）、棒式 60%（規則 62%），先看規則就好。</li>')
open(p, 'w', encoding='utf-8').write(t)
print('ok', len(t))
