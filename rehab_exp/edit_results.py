import re,sys
def edit(p, subs):
    s=open(p,encoding='utf8').read()
    for old,new in subs:
        n=s.count(old)
        assert n==1,(p,n,old[:100])
        s=s.replace(old,new)
    open(p,'w',encoding='utf8').write(s)
def bar(name,small,n,of,unit):
    v=round(n/of*1000)/10; v=int(v) if v==int(v) else v
    return f'                            <tr><th scope="row">{name}<small>{small}</small></th><td><span class="meter"><span class="ratio">{n}／{of} {unit}</span><span class="bar" aria-hidden="true"><span style="--v:{v}"></span></span></span></td></tr>\n'
def ba(title,small,was,now,of,unit,why):
    p=lambda n:(lambda v:int(v) if v==int(v) else v)(round(n/of*1000)/10)
    return f'''                    <li class="ba">
                        <h3>{title}<small>{small}</small></h3>
                        <p class="ba-row was"><span class="ba-when">以前</span><span class="bar" aria-hidden="true"><span style="--v:{p(was)}"></span></span><span class="ratio">{was} {unit}</span></p>
                        <p class="ba-row"><span class="ba-when">現在</span><span class="bar" aria-hidden="true"><span style="--v:{p(now)}"></span></span><span class="ratio">{now} {unit}</span></p>
                        <p class="ba-why">{why}</p>
                    </li>
'''
exam='''            <section id="exam" aria-labelledby="examTitle">
                <h2 id="examTitle">沒看過的考題（12/27）</h2>
                <p class="prose">上面五份資料，網站的門檻多少都看過才調的。所以另外找了兩份從來沒看過的：怎麼算先寫好，網站一個字都不改，才跑第一次。</p>
                <h3 id="mocap">和動作捕捉比：REHAB24-6</h3>
                <p class="prose">10 個人穿著動作捕捉衣，旁邊 16 台攝影機量出每個關節真正的位置，另外兩支攝影機同時拍影片。影片給網站看，和動作捕捉比。下面是考的那一次，還沒改之前：</p>
                <div class="bar-block">
                    <table class="result-table bar-table" aria-labelledby="mocap">
                        <tbody>
'''+bar('深蹲，側面','剛好數到',98,98,'下')+bar('深蹲，斜 45°','剛好數到',171,194,'下')+bar('深蹲，面對手機','剛好數到',85,98,'下')+bar('弓箭步，側面','剛好數到',67,88,'下')+bar('弓箭步，斜 45°','剛好數到',145,172,'下')+bar('弓箭步，面對手機','剛好數到',72,88,'下')+bar('蹲多深，側面','和動作捕捉判得一樣',90,98,'下')+'''                        </tbody>
                    </table>
                </div>
                <p class="prose">沒有一下是憑空多數的。蹲多深，不一樣的 8 下都只差一級，多半剛好在門檻邊上。角度差幾度，寫在<a href="#angle">角度準不準</a>。</p>
                <p class="prose"><strong>考出來的弱點是弓箭步和面對手機的深蹲。</strong>找到原因：蹲到底停一下的，網站以為人走到遠一點的地方站好了，那一下不算；弓箭步兩下之間膝蓋沒有完全站直的，好幾下併成一下。改了以後，深蹲斜 45° 189／194 下、面對手機 98／98 下；弓箭步側面 82／88 下、斜 45° 160／172 下、面對手機 78／88 下。改完的不算「沒看過」；只有弓箭步斜 45° 的 10 組，是改好才第一次看的：92／110 下變成 100／110 下。</p>
                <h3 id="phones">三支 iPhone 同時拍：REHAB26</h3>
                <p class="prose">5 個人做 554 下深蹲，三支 iPhone 從不同方向拍，物理治療師標了每一下錯在哪裡。這份看過成績以後拿來改了兩個門檻，改之前、改之後都寫：</p>
                <ul class="prose-list">
                    <li><strong>面對手機，蹲得淺的人也數得到：</strong>1,258 下裡，剛好數到的從 839 下變成 1,172 下。有兩個人蹲到膝蓋 107～113° 就起來，以前屁股往下得不夠多，不算。</li>
                    <li><strong>膝蓋內夾，說錯的變少：</strong>做對的被說內夾，從 182 下裡 50 下變成 270 下裡 5 下；故意內夾的 56 下抓到 33 下。站著的時候，大家的膝蓋本來就比腳踝窄兩成左右，以前沒想到。</li>
                    <li><strong>腳跟離地，側面拍：</strong>31 下抓到 16 下，做對的 151 下一下都沒說錯。</li>
                </ul>
                <p class="note"><strong>出處：</strong>REHAB24-6：Černek 等人，SISAP 2024（<a href="https://doi.org/10.1007/978-3-031-75823-2_2" target="_blank" rel="noopener">論文</a>、<a href="https://zenodo.org/records/13305826" target="_blank" rel="noopener">資料，CC BY-NC 4.0</a>）。REHAB26-ViewAngles：Jánošová 等人，2026（<a href="https://arxiv.org/abs/2609.35726" target="_blank" rel="noopener">論文</a>、<a href="https://zenodo.org/records/23018128" target="_blank" rel="noopener">資料，CC BY-NC 4.0</a>）。只准非營利使用，所以只拿來考試，沒有拿來訓練，也沒有放畫面。怎麼算、全部的數字見 GitHub 的 <a href="https://github.com/ttweew/claude-workspace/blob/main/docs/rehab24.md" target="_blank" rel="noopener">docs/rehab24.md</a>。</p>
            </section>

'''
R='results.html'
edit(R,[
("網站目前量到的數字（整理到 12/26）","網站目前量到的數字（整理到 12/27）"),
('                <li><a href="#fixed">改了什麼</a></li>\n','                <li><a href="#exam">沒看過的考題</a></li>\n                <li><a href="#fixed">改了什麼</a></li>\n'),
('<span class="stat-value">99.5%</span><span class="stat-label">側面的深蹲、弓箭步、棒式，剛好數到一下</span><span class="stat-of">663／666 段</span>','<span class="stat-value">99.7%</span><span class="stat-label">側面的深蹲、弓箭步、棒式，剛好數到一下</span><span class="stat-of">664／666 段</span>'),
('<span class="stat-value">97.9%</span><span class="stat-label">連續做約 10 下的深蹲、弓箭步、伏地挺身，整組次數全對</span><span class="stat-of">187／191 組</span>','<span class="stat-value">98.4%</span><span class="stat-label">連續做約 10 下的深蹲、弓箭步、伏地挺身，整組次數全對</span><span class="stat-of">188／191 組</span>'),
('                <h3>組員實測（10/20，2 位）</h3>\n                <div class="stat-grid">','''                <h3>沒看過的考題（12/27，10 位，和動作捕捉比）</h3>
                <div class="stat-grid">
                    <div class="stat"><span class="stat-value">98／98</span><span class="stat-label">側面拍的深蹲，剛好數到</span></div>
                    <div class="stat"><span class="stat-value">3.1°</span><span class="stat-label">大腿離水平幾度，一半的下數差在這個以內</span></div>
                    <div class="stat"><span class="stat-value">90／98</span><span class="stat-label">深蹲蹲多深，和動作捕捉判得一樣</span></div>
                    <div class="stat"><span class="stat-value">67／88</span><span class="stat-label">側面拍的弓箭步，剛好數到；改了以後 82 下</span></div>
                </div>
                <h3>組員實測（10/20，2 位）</h3>
                <div class="stat-grid">'''),
("用和鏡頭畫面同一套算法重算。下面都是 12/24 的網站","用和鏡頭畫面同一套算法重算。下面都是 12/27 的網站"),
('224／226 段</span><span class="bar" aria-hidden="true"><span style="--v:99.1">','226／226 段</span><span class="bar" aria-hidden="true"><span style="--v:100">'),
('126／127 段</span><span class="bar" aria-hidden="true"><span style="--v:99.2">','127／127 段</span><span class="bar" aria-hidden="true"><span style="--v:100">'),
('105／106 段</span><span class="bar" aria-hidden="true"><span style="--v:99.1">','106／106 段</span><span class="bar" aria-hidden="true"><span style="--v:100">'),
('59／62 組</span><span class="bar" aria-hidden="true"><span style="--v:95.2">','60／62 組</span><span class="bar" aria-hidden="true"><span style="--v:96.8">'),
("連續做的 191 組裡只數錯 4 組：2 組弓箭步多 1 下、1 組弓箭步少 2 下、1 組伏地挺身少 1 下。","連續做的 191 組裡只數錯 3 組：2 組弓箭步多 1 下、1 組伏地挺身少 1 下。"),
('                            <tr><th scope="row">故意內夾的，抓到<small>EC3D，4 位</small></th><td><span class="meter"><span class="ratio">22／23 下</span><span class="bar" aria-hidden="true"><span style="--v:95.7"></span></span></span></td></tr>\n',
 bar('故意內夾的，抓到','EC3D，4 位',18,23,'下')+bar('故意內夾的，抓到','REHAB26，5 位，用 iPhone 拍的',33,56,'下')),
('291／292 下</span><span class="bar" aria-hidden="true"><span style="--v:99.7">','292／292 下</span><span class="bar" aria-hidden="true"><span style="--v:100">'),
('                            <tr><th scope="row">沒標對錯的一般人，沒被說內夾<small>MM-Fit</small>',bar('做對的，沒被說內夾','REHAB26',265,270,'下')+'                            <tr><th scope="row">沒標對錯的一般人，沒被說內夾<small>MM-Fit</small>'),
("兩個膝蓋比兩隻腳窄 15% 以上才算內夾；站得太斜看不準，就不判斷。","兩個膝蓋比兩隻腳窄 25% 以上才算內夾（12/27 以前是 15%，用手機拍的真人常被冤枉）；站得太斜看不準，就不判斷。"),
("<li><strong>膝蓋內夾還沒有用手機拍的例子考過：</strong>EC3D 是好幾台相機算的骨架，比手機準；門檻也是看過這些資料以後才調好的。要等組員面對手機錄「故意膝蓋內夾」。</li>",
 "<li><strong>膝蓋內夾，輕微的抓不到：</strong>用 iPhone 拍的 5 個人故意做，3 個人的 33 下全部抓到，另外 2 個人的 23 下一下都沒抓到，他們往內得很少。門檻是看過這些資料以後才調好的，還要等組員面對手機錄「故意膝蓋內夾」。</li>"),
("屁股要往下腿長的四分之一（弓箭步五分之一）以上才算一下。側面拍數得到，還會提醒太淺。","屁股要往下腿長的 16% 以上才算一下（深蹲大約是膝蓋彎到 115～120°）。側面拍數得到，還會提醒太淺。"),
('            <section id="fixed" aria-labelledby="fixedTitle">\n',exam+'            <section id="fixed" aria-labelledby="fixedTitle">\n'),
('<span style="--v:99.1"></span></span><span class="ratio">224 下</span>','<span style="--v:100"></span></span><span class="ratio">226 下</span>'),
('<span style="--v:95.2"></span></span><span class="ratio">59 組</span>','<span style="--v:96.8"></span></span><span class="ratio">60 組</span>'),
('<span style="--v:94.7"></span></span><span class="ratio">195 下</span>','<span style="--v:94.2"></span></span><span class="ratio">194 下</span>'),
('                        <p class="ba-why">踢腿時屁股不會往下，就不算。剩下的是蹲下去撿東西、坐著往前彎。</p>\n                    </li>\n',
 '                        <p class="ba-why">踢腿時屁股不會往下，就不算。剩下的是蹲下去撿東西、坐著往前彎。</p>\n                    </li>\n'
 +ba('蹲到底停一下、蹲得淺，也數得到','REHAB24-6 面對手機的深蹲 98 下，剛好數到的',85,98,98,'下','停在下面時上身前傾，在畫面上看起來像站遠了。改成看腳：腳沒動，就是還蹲著。')
 +ba('弓箭步沒有完全站直，也數得到','REHAB24-6 側面的弓箭步 88 下，剛好數到的',67,82,88,'下','以前一直等膝蓋伸直到 150°，有人兩下之間最直只到 140° 左右，好幾下併成一下。現在屁股回到上面就算。')
 +ba('組間抬腿、拉大腿，不再算成深蹲','REHAB24-6 抬腿的影片，多算的',12,3,12,'下','側面拍時腿一抬，膝蓋在畫面上看起來像彎了。膝蓋彎多少，屁股就該往下多少，差太多就不算。')),
("正對手機時，兩膝比兩腳窄 15% 以上會提醒膝蓋內夾","正對手機時，兩膝比兩腳窄 25% 以上會提醒膝蓋內夾"),
('                <h3>真人的照片：和人工標的關節比</h3>\n','''                <h3 id="mocapAngle">和動作捕捉比（12/27，沒看過的資料）</h3>
                <p class="prose">10 個人穿動作捕捉衣做深蹲和弓箭步，側面拍的影片給網站看，每一下比最低的時候差幾度：</p>
                <div class="table-wrap">
                    <table class="result-table">
                        <thead><tr><th scope="col">比什麼</th><th scope="col">網站和動作捕捉差幾度</th></tr></thead>
                        <tbody>
                            <tr><th scope="row">深蹲，大腿</th><td>98 下，大腿離水平幾度（網站判斷深度看的）：一半差在 3.1° 以內，平均 3.9°；94.9% 差在 10° 以內。沒有固定偏大或偏小</td></tr>
                            <tr><th scope="row">深蹲，膝蓋</th><td>98 下：一半差在 10.1° 以內，平均 10.5°。每個人都偏大，看起來比真的直</td></tr>
                            <tr><th scope="row">弓箭步，膝蓋</th><td>71 下：一半差在 6.6° 以內，平均 7.8°</td></tr>
                        </tbody>
                    </table>
                </div>
                <p class="prose">膝蓋偏大，有一部分是量的點不同：動作捕捉的髖關節在身體裡面，AI 標的比較靠外面。12/24 起網站判斷深蹲改看大腿，不看膝蓋，這裡也看得出大腿準得多。做法和限制見 GitHub 的 <a href="https://github.com/ttweew/claude-workspace/blob/main/docs/rehab24.md" target="_blank" rel="noopener">docs/rehab24.md</a>。</p>
                <h3>一般人的照片：和人工標的關節比</h3>
'''),
("                <p class=\"prose\">角度用畫面上的位置算，不用 AI 猜的 3D 座標：","""                <p class="prose">真人也一樣（REHAB26，三支 iPhone 同時拍，5 個人做對的深蹲）。和同一個人在正側面量到的比，偏掉的中位數：</p>
                <div class="table-wrap">
                    <table class="result-table">
                        <thead><tr><th scope="col">離正側面</th><th scope="col">大腿離水平</th><th scope="col">膝蓋</th><th scope="col">膝蓋，用 AI 猜的 3D 算</th></tr></thead>
                        <tbody>
                            <tr><th scope="row">正側面</th><td>0°</td><td>0°</td><td>7.7°</td></tr>
                            <tr><th scope="row">偏 10°</th><td>3.1°</td><td>1.7°</td><td>6.4°</td></tr>
                            <tr><th scope="row">偏 20°</th><td>8.1°</td><td>8.3°</td><td>8.5°</td></tr>
                            <tr><th scope="row">偏 30°</th><td>13.0°</td><td>16.0°</td><td>7.8°</td></tr>
                            <tr><th scope="row">偏 45°</th><td>22.4°</td><td>26.4°</td><td>12.5°</td></tr>
                            <tr><th scope="row">面對手機</th><td>50.4°</td><td>65.6°</td><td>22.4°</td></tr>
                        </tbody>
                    </table>
                </div>
                <p class="prose">都是偏大，看起來比真的淺、比真的直。3D 不怕方向，但是連正側面都偏 7.7°。</p>
                <p class="prose">角度用畫面上的位置算，不用 AI 猜的 3D 座標："""),
("深蹲 64／64 組、弓箭步 58／62 組、伏地挺身 58／65 組（12/23）","深蹲 64／64 組、弓箭步 60／62 組、伏地挺身 58／65 組（12/27）"),
("<li>照網站說明拍的真人：組員實測只有 2 位、都用筆電；公開資料是別人用自己的方式拍的。</li>","<li>用自己的手機、照網站說明拍的真人：組員實測只有 2 位、都用筆電；公開資料是別人用自己的方式拍的，攝影機都固定好。</li>"),
("還沒有每一筆的數字；別人的生活照和人工標的比過了，見「角度準不準」）","還沒有每一筆的數字；別人的影片和動作捕捉、別人的照片和人工標的都比過了，見「角度準不準」）"),
])
