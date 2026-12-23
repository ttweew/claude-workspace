# 簡報 12/23 新增（下次報告用）：真人資料檢查、改了什麼、走到定位、AI、新畫面、要問老師的
# 用法：python3 deck_dec.py <讀回來的 deck.json> <輸出資料夾> <圖片網址 json>
import json, sys, os
OLD, OUT, IMG = sys.argv[1], sys.argv[2], json.load(open(sys.argv[3]))
S = OUT + '/project/slides/'; os.makedirs(S, exist_ok=True)
MONO = "font-family:'JetBrains Mono', 'Courier New', monospace"; NUM = "font-family:'Chakra Petch', 'Trebuchet MS', sans-serif"
G, B, Y, R, MUTED, INK, SOFT = '#2EE6A6', '#4CC3FF', '#FFB547', '#FF5A5F', '#8299B2', '#F2F7FB', '#BFD0E0'
SEC = "background:#070C16;color:#E8F0F7;font-family:'Noto Sans TC', Arial, sans-serif;padding:128px 128px 160px;display:flex;flex-direction:column;gap:40px"
CARD = 'background:#0E1928;border:1px solid #1F3049;border-radius:20px'
TOTAL = 8
def foot(n):
    return ('<div style="position:absolute;left:128px;bottom:64px;width:1664px;display:flex;flex-direction:row;justify-content:space-between">'
            f'<p style="{MONO};font-size:24px;color:#5F7690">AI 智慧運動分析系統 · 12/23 新增（下次報告用）</p>'
            f'<p style="{MONO};font-size:24px;color:#5F7690">12 月成果 {n} / {TOTAL}</p></div>')
def head(eyebrow, title, sub=None, color=G):
    return ('<div style="display:flex;flex-direction:column;gap:16px">'
            f'<p style="{MONO};font-size:24px;letter-spacing:6px;color:{color}">{eyebrow}</p>'
            f'<h2 style="font-size:72px;font-weight:900;line-height:1.15;color:{INK}">{title}</h2>'
            + (f'<p style="font-size:32px;color:{SOFT};line-height:1.4">{sub}</p>' if sub else '') + '</div>')
def slide(n, sid, body, notes, transition='fade'):
    open(S + sid + '.html', 'w', encoding='utf-8').write(f'<section id="{sid}" data-transition="{transition}" style="{SEC}">\n{body}\n{foot(n)}\n<aside>{notes}</aside>\n</section>\n')
def p(text, size=28, color=SOFT, more=''): return f'<p style="font-size:{size}px;color:{color};line-height:1.5{more}">{text}</p>'
def h3(text, size=36, color=INK): return f'<h3 style="font-size:{size}px;font-weight:900;color:{color};line-height:1.3">{text}</h3>'

# 1 四個數字
def tile(value, label, of, color):
    return (f'<div style="{CARD};padding:32px 40px;display:flex;flex-direction:row;align-items:center;gap:36px">'
            f'<p style="{NUM};font-size:92px;font-weight:700;line-height:1;color:{color};width:310px">{value}</p>'
            f'<div style="flex:1;display:flex;flex-direction:column;gap:8px">{h3(label, 32)}{p(of, 26, MUTED)}</div></div>')
slide(1, 'dec', head('12 月 · 真人資料', '用五份真人資料，把網站檢查一遍', '91 位真人和 21 段健身錄影。都是別人拍的，丟進網站，用和鏡頭畫面同一套算法重算')
    + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:28px">'
    + tile('99.5%', '側面拍，剛好數到一下', '深蹲、弓箭步、棒式<br>663／666 段', G) + tile('97.9%', '連續做，整組次數全對', '深蹲、弓箭步、伏地挺身<br>187／191 組', G)
    + tile('73.7%', '做錯的，抓得到', '網站有在判的那幾種錯<br>123／167 下', Y) + tile('90.2%', '做對的，沒被說做錯', '四個動作<br>788／874 下', B) + '</div>'
    + p('資料：EC3D、MM-Fit、Zenodo、ALEX-GYM-1、Mendeley。每一個數字怎麼來的，網站的「研究成果」頁都有。', 28, MUTED),
    '第三次報告的時候，我們說最大的限制是沒有真人的準確率，因為組員實測只有兩位。所以十二月我們找了五份研究用的公開資料，總共九十一位真人，加上二十一段健身錄影，全部丟進網站，用和鏡頭畫面同一套算法重算。結果分四個數字看。側面拍的深蹲、弓箭步、棒式，剛好數到一下的有百分之九十九點五。連續做十下左右的，深蹲、弓箭步、伏地挺身加起來一百九十一組，有一百八十七組整組次數全對。做錯的動作抓得到百分之七十三點七，做對的動作有百分之九十點二沒有被說做錯。漏掉的多半是只差一點點的，例如腳跟只抬兩三公分。這些資料我們也先檢查過：有一份放錯了十三支影片，有的同一支又標做對又標做錯，拿掉以後才算的。')

# 2 改之前改之後
def row(name, small, a, b, of, unit):
    w = 620
    def bar(v, color, label):
        return (f'<div style="display:flex;flex-direction:row;align-items:center;gap:20px"><p style="font-size:24px;color:{MUTED};width:64px">{label}</p>'
                f'<div style="position:relative;width:{w}px;height:26px;background:#13243A;border-radius:4px"><div style="position:absolute;left:0px;top:0px;width:{max(4, round(w * v / of))}px;height:26px;background:{color};border-radius:4px"></div></div>'
                f'<p style="{NUM};font-size:32px;font-weight:700;color:{INK};width:170px">{v}<span style="color:{MUTED}">／{of}</span></p></div>')
    return (f'<div style="display:flex;flex-direction:row;align-items:center;gap:40px;border-top:1px solid #1F3049;padding:20px 0 0">'
            f'<div style="width:560px;display:flex;flex-direction:column;gap:2px">{h3(name, 34)}{p(small, 24, MUTED)}</div>'
            f'<div style="flex:1;display:flex;flex-direction:column;gap:10px">{bar(a, "#5F7690", "以前")}{bar(b, G, "現在")}</div></div>')
slide(2, 'dec-fix', head('12 月 · 改了什麼', '面對手機做，也數得準了', '以前只看關節的角度，從正面量不準；現在看身體往下多少')
    + '<div style="display:flex;flex-direction:column;gap:22px">'
    + row('深蹲，面對手機', 'MM-Fit，整組次數全對的組數', 0, 64, 64, '組') + row('弓箭步，各種角度', 'MM-Fit，整組次數全對的組數', 14, 59, 62, '組')
    + row('伏地挺身，哪個方向都可以', 'MM-Fit，整組次數全對的組數', 12, 64, 65, '組') + row('深蹲，斜前方拍', 'Zenodo，剛好數到一下的下數', 32, 224, 226, '下') + '</div>',
    '這些資料最有用的地方，是找得到網站哪裡不對。很多人會很自然地面對手機做，但是網站以前只看關節的角度，膝蓋、手肘從正面量不準，所以一下都不數。十二月我們換了一個看法，看身體往下多少：深蹲和弓箭步看屁股，伏地挺身看肩膀離手多高。圖上每一列是同一批影片，改之前、改之後各算一次。面對手機的深蹲，六十四組從零組變成全部數對；弓箭步六十二組，從十四組變成五十九組；伏地挺身六十五組，從十二組變成六十四組；另一份從斜前方拍的深蹲，兩百二十六下從三十二下變成兩百二十四下。面對手機只數得出次數，要看蹲多深、姿勢對不對，還是要側面拍。')

# 3 走到定位
person = lambda x, y, k, c: (f'<circle cx="{x}" cy="{y - 150 * k:.0f}" r="{20 * k:.0f}" fill="none" stroke="{c}" stroke-width="{9 * k:.1f}"/>'
    f'<path d="M{x} {y - 128 * k:.0f} L{x} {y - 70 * k:.0f} M{x - 34 * k:.0f} {y - 84 * k:.0f} L{x} {y - 118 * k:.0f} L{x + 34 * k:.0f} {y - 84 * k:.0f} M{x - 24 * k:.0f} {y} L{x} {y - 70 * k:.0f} L{x + 24 * k:.0f} {y}" fill="none" stroke="{c}" stroke-width="{9 * k:.1f}" stroke-linecap="round" stroke-linejoin="round"/>')
art = ('<svg viewBox="0 0 800 330" width="800" height="330" aria-label="手機立著，人從手機旁邊走到三公尺外再做" style="width:800px;height:330px">'
    '<path d="M40 300 L760 300" stroke="#24405E" stroke-width="4"/>'
    '<rect x="70" y="200" width="54" height="98" rx="10" fill="#0E1928" stroke="#F2F7FB" stroke-width="5"/><circle cx="97" cy="216" r="4" fill="#F2F7FB"/>'
    + person(210, 300, 1.45, '#5F7690') + person(660, 300, 1.45, G)
    + '<path d="M290 250 L560 250" stroke="#FFB547" stroke-width="6" stroke-dasharray="14 14"/><path d="M556 232 L588 250 L556 268" fill="none" stroke="#FFB547" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>')
def score(title, value, note, color):
    return (f'<div style="{CARD};flex:1;padding:22px 32px;display:flex;flex-direction:column;gap:6px">{p(title, 26, MUTED)}'
            f'<p style="{NUM};font-size:76px;font-weight:700;line-height:1.05;color:{color}">{value}</p>{p(note, 24)}</div>')
def card(title, text): return f'<div style="{CARD};flex:1;padding:18px 32px;display:flex;flex-direction:column;gap:6px;justify-content:center">{h3(title, 30)}{p(text, 24)}</div>'
ART = art.replace('width="800" height="330"', 'width="760" height="314"').replace('width:800px;height:330px', 'width:760px;height:314px')
slide(3, 'dec-walk', head('12 月 · 怎麼發現的', '照真的用法走一遍，才看到問題', '公開影片的人都是站好才開始錄。真的使用時，是在手機旁邊按開始，再走到 3 公尺外')
    + '<div style="display:flex;flex-direction:row;gap:40px;align-items:stretch">'
    + f'<div style="{CARD};width:824px;padding:28px 32px;display:flex;flex-direction:column;gap:16px;justify-content:space-between">{ART}'
    + p('寫一個模擬的人，照鏡頭的幾何關係算出他在畫面上的樣子。手機放地上、椅子上、桌上、櫃子上，站 2、3、4 公尺，從 11 個方向各做一次。', 26) + '</div>'
    + '<div style="flex:1;display:flex;flex-direction:column;gap:20px"><div style="display:flex;flex-direction:row;gap:20px">'
    + score('以前，次數全對的', '75%', '297／396 種放法', R) + score('現在，次數全對的', '99%', '392／396 種放法', G) + '</div>'
    + card('最大的一個：側身站 4 公尺外', '整場都是「未偵測到人體」。AI 找得到人，是網站怕畫錯，太小心把人藏起來。')
    + card('再用真人確認', '把真人影片縮小成站在 4 公尺外：弓箭步 72 下，以前數到 23 下，現在 74 下。')
    + '</div></div>',
    '這一頁是我們學到最重要的一件事。公開資料的人都是站好才開始錄，所以數字很漂亮。但是真的使用的時候，是在手機旁邊按開始，再走到三公尺外面做。我們寫了一個模擬的人，照鏡頭的幾何關係，算出他走過去、做動作的時候在畫面上的樣子。手機放地上、椅子上、桌上、櫃子上，站兩公尺、三公尺、四公尺，從十一個方向各做一次，深蹲、弓箭步、伏地挺身總共三百九十六種放法，以前只有百分之七十五次數全對，修好之後是百分之九十九。最大的一個問題是，側身站在四公尺外，整場都顯示未偵測到人體。其實 AI 找得到人，是我們自己的程式怕畫出不存在的骨架，太小心，把人藏起來了。組員十一月用捲尺量到三百九十五公分就找不到人，多半就是這個原因。最後我們再把真人的影片縮小，變成站在四公尺外的樣子，給真的 AI 看，弓箭步七十二下，以前只數到二十三下，現在數到七十四下，多的兩下是片段頭尾算不算的差別。所以同一個算法，除了要看好幾份資料，還要照真的使用的流程試。')

# 4 AI
def model(name, rows):
    w = 470; out = ''
    for label, v, color in rows:
        out += (f'<div style="display:flex;flex-direction:row;align-items:center;gap:20px;height:34px"><p style="font-size:24px;color:{SOFT};width:190px;line-height:34px">{label}</p>'
                f'<div style="position:relative;width:{w}px;height:24px;background:#13243A;border-radius:4px"><div style="position:absolute;left:0px;top:0px;width:{round(w * v / 100)}px;height:24px;background:{color};border-radius:4px"></div></div>'
                f'<p style="{NUM};font-size:32px;font-weight:700;color:{INK};width:90px;line-height:34px">{v}%</p></div>')
    return f'<div style="{CARD};padding:14px 28px;display:flex;flex-direction:column;gap:6px">{h3(name, 28)}{out}</div>'
slide(4, 'dec-ai', head('12 月 · AI 判斷', 'AI 改看真人之後，比較準', '判斷每一下是做對，還是哪一種錯。每次都考訓練時沒看過的人')
    + '<div style="display:flex;flex-direction:row;gap:48px;align-items:stretch"><div style="width:900px;display:flex;flex-direction:column;gap:14px">'
    + model('深蹲：猜對的比例', [('只看過火柴人', 69, '#5F7690'), ('加上真人', 76, G), ('規則（門檻）', 76, B)])
    + model('伏地挺身：猜對的比例', [('只看過火柴人', 92, '#5F7690'), ('加上真人', 96, G), ('規則（門檻）', 92, B)])
    + model('弓箭步：猜對的比例', [('只看過火柴人', 92, '#5F7690'), ('加上真人', 96, G), ('規則（門檻）', 89, B)])
    + '</div><div style="flex:1;display:flex;flex-direction:column;gap:20px">'
    + ''.join(f'<div style="{CARD};flex:1;padding:18px 28px;display:flex;flex-direction:column;gap:8px;justify-content:center">{h3(a, 32)}{p(b, 26)}</div>' for a, b in [
        ('以前只看過火柴人', '電腦畫的動作太整齊，看到真人就常說錯。現在加上真人的影片一起訓練。'),
        ('它說有幾成把握，可以相信', '說九成以上的，深蹲 95%、伏地挺身和弓箭步 99% 真的猜對；說五成多的，只有五、六成。'),
        ('還缺：真的做錯的例子', '現在做錯的是拿做對的動作改出來的。每一種錯都要組員故意做幾下，AI 才學得到。')]) + '</div></div>',
    '網站的 AI 是 Random Forest，看每一下的數字，判斷是做對還是哪一種錯。以前只用電腦畫的火柴人訓練，看到真人常常說錯。十二月加上公開資料的真人影片一起訓練，考試的時候只考訓練時沒看過的人：深蹲從百分之六十九變成七十六，伏地挺身和弓箭步都從九十二變成九十六。伏地挺身和弓箭步比我們自己訂的規則準，深蹲和規則一樣。另外我們也檢查了 AI 說的把握能不能相信：它說九成以上有把握的時候，真的有九成五到九成九是對的。還缺的是真的做錯的例子，現在做錯的是拿做對的動作改出來的，之後要請組員每一種錯故意做幾下。')

# 5 AI 評分
def points(name, small, a, b, good=True):
    w = 620
    def bar(v, color, label):
        return (f'<div style="display:flex;flex-direction:row;align-items:center;gap:20px"><p style="font-size:24px;color:{MUTED};width:64px">{label}</p>'
                f'<div style="position:relative;width:{w}px;height:26px;background:#13243A;border-radius:4px"><div style="position:absolute;left:0px;top:0px;width:{max(4, round(w * v / 100))}px;height:26px;background:{color};border-radius:4px"></div></div>'
                f'<p style="{NUM};font-size:32px;font-weight:700;color:{INK};width:170px">{v}<span style="color:{MUTED}"> 分</span></p></div>')
    return (f'<div style="display:flex;flex-direction:row;align-items:center;gap:40px;border-top:1px solid #1F3049;padding:18px 0 0">'
            f'<div style="width:560px;display:flex;flex-direction:column;gap:2px">{h3(name, 34)}{p(small, 24, MUTED)}</div>'
            f'<div style="flex:1;display:flex;flex-direction:column;gap:10px">{bar(a, "#5F7690", "以前")}{bar(b, G if good else R, "現在")}</div></div>')
slide(5, 'dec-score', head('12 月 · AI 評分', '做對的有高分，做錯的還是低分', '成績單上最大的數字。拿 AI 沒看過的真人來量，看一半的人拿到幾分以上')
    + '<div style="display:flex;flex-direction:column;gap:18px">'
    + points('做對的深蹲', 'EC3D，41 下', 66, 97) + points('做對的伏地挺身', 'Mendeley，245 下', 89, 95)
    + points('做對的弓箭步', 'EC3D，46 下', 53, 93) + points('做錯的弓箭步，膝蓋超過腳尖', 'EC3D，41 下', 16, 5, False) + '</div>'
    + p('以前蹲得越深分數越低，因為和示範不像就扣分。現在分數是三樣相乘：AI 有多確定做對、和示範有多像、夠不夠深。', 26, MUTED),
    '做完一組，成績單上最大的數字就是 AI 評分。這個數字以前我們只用火柴人試過，十二月拿真人來量才發現不合理：真的做對的深蹲，一半的人只有六十六分，弓箭步更低，只有五十三分，而且蹲得越深，分數反而越低。原因有三個，第一個是示範只蹲到八十五度，蹲得更深就被當成不像示範；第二個是真人的腳跟會抖，AI 再有把握也只有八成多，直接乘上去就不可能高分；第三個是弓箭步的 AI 從來沒看過真人。三個都修好以後，做對的都在九十分以上，做錯的，例如膝蓋超過腳尖，還是只有五分。')

# 6 AI 全自動
slide(6, 'dec-auto', head('12 月 · AI 全自動', '不用選動作，真人也認得了', '打開 AI 全自動，把真人的錄影從頭放一次，看 AI 會不會自己開始數。都是它沒看過的人')
    + '<div style="display:flex;flex-direction:column;gap:22px">'
    + row('深蹲', 'MM-Fit，自己開始數的組數', 0, 64, 64, '組') + row('弓箭步', 'MM-Fit，自己開始數的組數', 0, 62, 62, '組') + row('伏地挺身', 'MM-Fit，自己開始數的組數', 48, 65, 65, '組') + '</div>'
    + '<div style="display:flex;flex-direction:row;gap:28px">'
    + ''.join(f'<div style="{CARD};flex:1;padding:18px 28px;display:flex;flex-direction:column;gap:8px">{h3(a, 30)}{p(b, 24)}</div>' for a, b in [
        ('為什麼以前不行', '只看過電腦畫的火柴人，每一下都一樣，看到真人就一直不敢認。'),
        ('怎麼改', '用真人的動作和休息重新訓練，再看從哪個方向拍都看得到的，例如屁股離腳踝多高。'),
        ('休息時也不會亂換', '組和組之間走動、坐著、趴著的 209 段，以前有 35 段會自己換成別的動作，現在 3 段。')]) + '</div>',
    'AI 全自動是不用先選動作，AI 看最近三秒的骨架，認出你在做什麼就自己開始數。這個功能十一月就做好了，但是那時候只用電腦畫的火柴人測，都是一百分。十二月第一次拿真人的錄影來考，深蹲六十四組、弓箭步六十二組，一組都不會自己開始數。原因是火柴人每一下都一樣，而且都從側面拍，看到真人它只有四、五成把握，就一直說還不確定。我們用公開資料裡真人的動作，還有真人休息的樣子重新訓練，再加上從哪個方向拍都看得到的數字，例如屁股離腳踝多高、膝蓋的高低差變了多少。現在沒看過的人，深蹲、弓箭步、伏地挺身每一組都會自己開始數，休息的時候也不會亂換成別的動作。棒式還沒有真人的資料可以訓練，這個要請組員錄。')

# 7 新畫面
def shot(key, title, note):
    return (f'<div style="width:372px;display:flex;flex-direction:column;gap:12px"><img src="{IMG[key]}" alt="{title}：{note}" style="width:240px;height:520px;object-fit:cover;border-radius:24px;border:2px solid #24405E">'
            f'{h3(title, 30)}{p(note, 24)}</div>')
slide(7, 'dec-ui', head('12 月 · 新的畫面', '從開鏡頭到做完，都知道下一步')
    + '<div style="display:flex;flex-direction:row;justify-content:space-between">'
    + shot('place', '教人站好', '一次只說一件事，站好就變綠') + shot('live', '還差多少', '圈跟著往下蹲填滿，到位變綠')
    + shot('done', '做完先看成績', '幾下、幾分、下次先改哪一件') + shot('share', '分享一張圖', '只有數字和骨架，沒有影像') + '</div>',
    '十二月也把畫面整個重新設計過，目標是跟市面上的運動分析 App 一樣好用。第一張，開鏡頭之後一步一步教你站好，一次只說一件事，手機斜了、人太近、沒有側身都會說。第二張，運動的時候，次數外面有一圈，跟著你往下蹲慢慢填滿，蹲到位就變綠，站在三公尺外也看得到還差多少；紅色只留給做錯。第三張，按結束就直接看到成績單，做了幾下、AI 給幾分、下次先改哪一件事。第四張，可以把成績做成一張圖分享，上面只有數字和骨架線條，沒有自己的影像。這些畫面是用合成的火柴人截的。')

# 8 問老師
def deg(name, n, lo, mid, hi, good):
    w = 760; x = lambda d: round((d - 40) / 70 * w); c = G if good else Y
    return (f'<div style="display:flex;flex-direction:row;align-items:center;gap:24px"><p style="font-size:26px;color:{INK};width:250px">{name}<span style="color:{MUTED}">　{n} 下</span></p>'
            f'<div style="position:relative;width:{w}px;height:32px"><div style="position:absolute;left:0px;top:15px;width:{w}px;height:2px;background:#1F3049"></div>'
            f'<div style="position:absolute;left:{x(lo)}px;top:8px;width:{x(hi) - x(lo)}px;height:16px;background:{"#1B6B52" if good else "#7A5A2A"};border-radius:8px"></div>'
            f'<div style="position:absolute;left:{x(90) - 1}px;top:0px;width:3px;height:32px;background:{R}"></div>'
            f'<div style="position:absolute;left:{x(mid) - 13}px;top:3px;width:26px;height:26px;background:{c};border-radius:13px"></div></div>'
            f'<p style="{NUM};font-size:32px;font-weight:700;color:{c};width:80px">{mid}°</p></div>')
grp = lambda t: p(t, 24, MUTED)
slide(8, 'dec-ask', head('要請老師決定', '深蹲要蹲多深，才算到位？', '網站現在膝蓋 90° 以下算到位（紅線）。三份資料的分界都在 70° 左右：做對的大多更深，太淺的大多更淺', Y)
    + '<div style="display:flex;flex-direction:row;gap:48px;align-items:stretch">'
    + f'<div style="{CARD};padding:28px 32px;display:flex;flex-direction:column;gap:12px">'
    + grp('EC3D（4 位）') + deg('做對', 41, 50, 57, 65, True) + deg('太淺', 19, 72, 93, 98, False)
    + grp('Zenodo（3 位）') + deg('做對', 34, 40, 47, 54, True) + deg('太淺', 7, 95, 96, 100, False)
    + grp('ALEX-GYM-1（45 位）') + deg('屁股低於膝蓋', 51, 47, 56, 66, True) + deg('沒低於膝蓋', 244, 73, 79, 87, False)
    + p('圓點：一半的人比它深；橫條：中間一半的人。越左邊蹲越深', 24, MUTED) + '</div>'
    + '<div style="flex:1;display:flex;flex-direction:column;gap:20px">'
    + ''.join(f'<div style="{CARD};flex:1;padding:16px 24px;display:flex;flex-direction:column;gap:4px;justify-content:center">{h3(a, 30)}{p(b, 24)}</div>' for a, b in [
        ('維持 90°', '做對的全部到位，但太淺的也大多算到位'), ('改成 70°', '太淺的大多不算了，做對的也有一些要再低'), ('分兩級', '90° 入門、70° 標準')]) + '</div></div>',
    '最後這一頁想請老師幫我們決定。網站現在的標準是膝蓋彎到九十度以下就算到位，這是老師十月十二號訂的，圖上是紅色的線。我們用三份有標深度的真人資料來看，綠色是標做對的，黃色是標太淺的。做對的人，中間值在四十七到五十七度；標太淺的人，中間值在七十九到九十六度，分界都在七十度左右。教練多半說大腿要和地面平行，用我們量的角度大約是六十到七十度。所以有三個選擇：第一，維持九十度，做對的全部會算到位，但是太淺的也大多會算到位；第二，改成七十度，太淺的大多就不算了，但是做對的人也有一些會變成再低一點；第三，分成兩級，九十度是入門，七十度是標準。要用哪一個，想聽老師的意見。')

d = json.load(open(OLD, encoding='utf-8')); ids = ['dec', 'dec-fix', 'dec-walk', 'dec-ai', 'dec-score', 'dec-auto', 'dec-ui', 'dec-ask']
assert not any(i in d['order'] for i in ids); d['order'] += ids
d['sections']['s9'] = {'description': '12/23 新增（下次報告用）：五份真人資料的準確率、面對手機也數得準、照真的使用的流程才發現的問題、AI 加上真人訓練、AI 評分照真人改、AI 全自動認得真人、新的畫面、要請老師決定的深蹲深度', 'start': 'dec'}
json.dump(d, open(OUT + '/project/deck.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=2); print(len(d['order']), '頁')
