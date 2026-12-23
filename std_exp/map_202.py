# 進度地圖：#202 合併後的更新（先跑過 map_197.py 201）。python3 map_202.py <地圖> <輸出>
import sys
t = open(sys.argv[1], encoding='utf-8').read()
def sub(a, b):
    global t
    assert t.count(a) == 1, (t.count(a), a[:80]); t = t.replace(a, b)
PR = lambda n: f'<a href="https://github.com/ttweew/claude-workspace/pull/{n}">#{n}</a>'
ROW = ('<tr><td class="stage">12/24（四）凌晨</td><td><strong>深蹲、棒式的標準照專業的來</strong>：你說照學術界、體育界的指標。查了 9 篇論文和美國陸軍的測驗規定，'
    '<strong>深蹲要蹲到大腿和地面平行</strong>。網站以前看膝蓋 90°，那時大腿還差 20° 左右，太淺的也算到位。現在直接量大腿：三份真人資料裡，太淺的 270 下，算到位的從 222 變成 <strong>40 下</strong>；夠深的 126 下還有 <strong>122 下</strong>。'
    '數幾下完全沒變。棒式、伏地挺身、弓箭步查過和專業的一致，不用改。示範動畫、首頁的圖也蹲到平行</td>'
    '<td><strong>怎麼試</strong>（約 2 分鐘）：<ol style="margin:4px 0;padding-left:1.2em"><li>手機放平、放側面，做 5 下深蹲，蹲到大腿和地面平行：要說「蹲到位」</li>'
    '<li>再做 5 下只蹲到膝蓋 90° 左右：會說「再低 20°」左右</li></ol>回報：有沒有蹲平了還說再低。<strong>跟老師說一聲</strong>：10/12 說的膝蓋 90° 換成專業的標準了，出處在<a href="https://ttweew.github.io/claude-workspace/results.html#standards">研究成果頁「動作標準」</a></td>'
    '<td><span class="chip done">#202 完成</span></td></tr>')
a = '<span class="chip done">#201 完成</span></td></tr>'; sub(a, a + '\n          ' + ROW)
sub('照最上面的「先自己試 5 分鐘」做一次；問老師深蹲要蹲多深才算到位。</p>', '照最上面的「先自己試 5 分鐘」做一次；第 2 週錄組員的影片。</p>')
sub('棒式的屁股多高要等老師決定</td>', '深蹲、棒式的標準照專業的訂好了（' + PR(202) + '）</td>')
sub('<li>問老師：深蹲要蹲多深、棒式屁股多高才算太高</li>', '<li>跟老師說一聲：深蹲改成蹲到大腿和地面平行，給他看<a href="https://ttweew.github.io/claude-workspace/results.html#standards">出處</a></li>')
sub('<strong>用你們的錄影檢查、修</strong>：次數、對錯、AI 各準幾成；老師決定的標準改進網站</td>', '<strong>用你們的錄影檢查、修</strong>：次數、對錯、AI 各準幾成</td>')
sub('<li><strong>深蹲、伏地挺身的深度（帶去問老師，12/5）</strong>：', '<li><strong>深蹲、伏地挺身的深度（12/5）</strong>：<span class="ok">✓</span> 12/23 決定照專業的標準（' + PR(202) + '）：深蹲蹲到大腿和地面平行，伏地挺身手肘 90° 左右。下面是以前整理的：')
sub('要不要分「入門」「標準」兩級，還是維持現在、說明寫 90° 是入門標準？</li>', '最後改成直接量大腿，比看膝蓋分得更開。</li>')
open(sys.argv[2], 'w', encoding='utf-8').write(t); print('202 ok')
