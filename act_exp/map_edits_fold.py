# 進度地圖：最近的工作表放前面，以前的收起來（內容一個字都沒刪）；第三張卡片的字改成現在的
import sys, re
src = sys.argv[1]; t = open(src, encoding='utf-8').read(); before = re.sub(r'\s+', '', re.sub(r'<[^>]+>', '', t))
i = t.index('id="planTitle"'); a = t.rfind('<section', 0, i); b = t.index('</section>', i) + 10; sec = t[a:b]
h = re.search(r'<h2 id="planTitle">(.*?)</h2>', sec, re.S); p = re.search(r'</h2>\s*(<p>.*?</p>)', sec, re.S)
tb = re.search(r'<table>\s*(<thead>.*?</thead>)\s*<tbody>(.*?)</tbody>\s*</table>', sec, re.S); head, body = tb.group(1), tb.group(2)
# 12/22 第一列以前的收起來
k = body.index('放寬計次的門檻'); cut = body.rfind('<tr', 0, k); old, new = body[:cut], body[cut:]
assert old.count('<tr') > 80 and 10 < new.count('<tr') < 25, (old.count('<tr'), new.count('<tr'))
plan = ('<section aria-labelledby="planTitle">\n    <div class="sec-head">\n      <h2 id="planTitle">最近做了什麼、怎麼試</h2>\n'
 '      <p>12/22 之後的，越下面越新。每一項右邊寫「怎麼試」，試完把看到的告訴我就好。</p>\n    </div>\n'
 '    <div class="table-box">\n      <table>\n        ' + head + '\n        <tbody>\n          ' + new.strip() + '\n        </tbody>\n      </table>\n    </div>\n'
 '    <details class="history"><summary>以前的工作表（10/18～12/14，都做完了）</summary>\n      <p><strong>' + h.group(1) + '</strong></p>\n      ' + p.group(1) + '\n'
 '      <div class="table-box">\n      <table>\n        ' + head + '\n        <tbody>' + old.rstrip() + '\n        </tbody>\n      </table>\n      </div>\n    </details>\n  </section>')
rest = sec[tb.end():]; rest = rest[rest.index('</div>') + 6:]      # 表格後面還有的東西（說明、清單）放回去
extra = rest[:rest.rindex('</section>')].strip()
if extra: plan = plan.replace('\n    <details class="history"><summary>以前的工作表', '\n    ' + extra + '\n    <details class="history"><summary>以前的工作表', 1)
t = t[:a] + plan + t[b:]
# 已經過去的兩段：標題留著，內容收起來
for title, words in [('11/16 報告準備', '第三次報告的準備（11/18 報告完了）'), ('第三次報告到目前完成的', '10/12～10/18 完成的（PR #61～#80）')]:
    m = re.search(r'<h2[^>]*>[^<]*' + title, t); s = t.rfind('<section', 0, m.start()); e = t.index('</section>', s)
    gt = t.index('>', s) + 1; inner = t[gt:e]
    t = t[:gt] + '\n    <details class="history"><summary>' + words + '</summary>' + inner + '</details>\n  ' + t[e:]
c = '<span class="chip doing">計次、錯誤、相似度、校正、疲勞分析、建議（AI 教練）完成；AI 模型放進網站了（合成資料訓練的示範，真人實測檔來了重新訓練），11/7 起運動中每一下也有 AI 判斷和 0～100 分、AI 解釋為什麼，自由模式 AI 會猜你在做哪個動作、AI 全自動幫你開始數</span>'
assert t.count(c) == 1; t = t.replace(c, '<span class="chip doing">完成；真的做錯的例子待補</span>')
c = '<span class="chip done">角度、拍攝方向、3D 穩定化、平衡與重心、流暢度、穩定度完成（平衡、穩定度的門檻等實測資料）</span>'
assert t.count(c) == 1; t = t.replace(c, '<span class="chip done">完成；兩項的門檻等實測</span>')
t = t.replace('aria-label="大部分完成，待真人驗證"><span style="width:85%">', 'aria-label="大部分完成，待組員實測"><span style="width:92%">')
after = re.sub(r'\s+', '', re.sub(r'<[^>]+>', '', t)); print('ok', len(before), '→', len(after), 'tr', t.count('<tr'))
open(src, 'w', encoding='utf-8').write(t)
