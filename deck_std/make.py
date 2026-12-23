# 簡報 dec-ask 這一頁：從「要請老師決定」改成「動作標準」（#202 合併後才換上去）
import re, sys
src, out = sys.argv[1], sys.argv[2]; t = open(src, encoding='utf-8').read()
W, LO, SPAN, LIMIT = 760, -30, 60, 5; x = lambda d: round((d - LO) / SPAN * W)
word = lambda v: '平行' if v == 0 else f'差 {v}°' if v > 0 else f'低 {-v}°'
def row(name, n, lo, hi, at, good):
    c, bar = ('#2EE6A6', '#1B6B52') if good else ('#FFB547', '#7A5A2A')
    return (f'<div style="display:flex;flex-direction:row;align-items:center;gap:24px"><p style="font-size:26px;color:#F2F7FB;width:250px">{name}<span style="color:#8299B2">　{n} 下</span></p>'
        f'<div style="position:relative;width:{W}px;height:32px"><div style="position:absolute;left:0px;top:15px;width:{W}px;height:2px;background:#1F3049"></div>'
        f'<div style="position:absolute;left:{x(lo)}px;top:8px;width:{x(hi) - x(lo)}px;height:16px;background:{bar};border-radius:8px"></div>'
        f'<div style="position:absolute;left:{x(LIMIT) - 1}px;top:0px;width:3px;height:32px;background:#FF5A5F"></div>'
        f'<div style="position:absolute;left:{x(at) - 13}px;top:3px;width:26px;height:26px;background:{c};border-radius:13px"></div></div>'
        f"<p style=\"font-family:'Chakra Petch', 'Trebuchet MS', sans-serif;font-size:32px;font-weight:700;color:{c};width:120px\">{word(at)}</p></div>")
group = lambda s: f'<p style="font-size:24px;color:#8299B2;line-height:1.5">{s}</p>'
chart = (group('EC3D（4 位）') + row('做對', 41, -21, -2, -17, 1) + row('太淺', 19, 9, 25, 18, 0) + group('Zenodo（3 位）') + row('做對', 34, -20, -15, -18, 1) + row('太淺', 7, 12, 22, 15, 0)
    + group('ALEX-GYM-1（45 位）') + row('屁股低於膝蓋', 51, -7, 2, -3, 1) + row('沒低於膝蓋', 244, 8, 23, 15, 0) + group('大腿離平行幾度。圓點：一半的人比它深；橫條：中間一半的人。越左邊蹲越深'))
card = lambda a, b: f'<div style="background:#0E1928;border:1px solid #1F3049;border-radius:20px;padding:24px;display:flex;flex-direction:column;gap:8px;flex:1;justify-content:center"><p style="font-size:30px;font-weight:700;color:#F2F7FB">{a}</p><p style="font-size:24px;color:#BFD0E0;line-height:1.5">{b}</p></div>'
head = t[t.index('<div style="display:flex;flex-direction:column;gap:16px">'):t.index('<div style="display:flex;flex-direction:row;gap:48px;align-items:stretch">')]
new_head = head
for a, b in [(r'(letter-spacing:6px;color:#FFB547">)[^<]*', r'\1動作標準'), (r'(<h2[^>]*>)[^<]*', r'\1蹲到大腿和地面平行，才算到位'), (r'(font-size:32px;color:#BFD0E0;line-height:1.4">)[^<]*', r'\1照美國肌力與體能協會（NSCA）期刊的標準。以前看膝蓋 90°，那時大腿還差 20° 左右才平行')]:
    new_head, n = re.subn(a, b, new_head); assert n == 1, a
i, j = t.index(head), t.index('<div style="position:absolute;left:128px')
old_cards = re.findall(r'<div style="[^"]*width:\d+px[^"]*;display:flex;flex-direction:column;gap:\d+px[^"]*">', t[i:j])
body = ('<div style="display:flex;flex-direction:row;gap:48px;align-items:stretch"><div style="background:#0E1928;border:1px solid #1F3049;border-radius:20px;padding:28px 32px;display:flex;flex-direction:column;gap:12px">' + chart
    + '</div><div style="display:flex;flex-direction:column;gap:20px;flex:1">' + card('太淺的，不再說到位', '270 下裡，算到位的從 222 變成 40 下') + card('夠深的，還是到位', '126 下裡，以前 125 下，現在 122 下') + card('另外三個動作', '伏地挺身、弓箭步、棒式查過論文，和網站一致，不用改') + '</div></div>\n')
t = t[:i] + new_head + body + t[j:]
t = re.sub(r'<aside>[\s\S]*?</aside>', '<aside>最後這一頁是動作的標準。蹲多深才算到位，我們照運動科學的標準：美國肌力與體能協會期刊寫，要蹲到大腿和地面平行。網站以前看膝蓋的夾角，彎到九十度就算到位；可是查論文、量真人影片才發現，膝蓋九十度的時候，大腿通常還差二十度左右才平行。所以十二月二十三號改成直接量大腿。圖上紅色的線是網站現在的標準，差五度以內算到位，這五度是 AI 量角度的誤差。三份有標深度的真人資料，綠色是夠深的，大多在線的左邊；黃色是太淺的，大多在右邊。太淺的兩百七十下，以前有兩百二十二下也算到位，現在剩四十下；夠深的一百二十六下，還有一百二十二下算到位。次數怎麼數沒有改，一下都沒有變。伏地挺身、弓箭步、棒式我們也查了論文和美國陸軍的測驗規定，和網站原本的標準一致。每一個出處都寫在研究成果頁。</aside>', t)
open(out, 'w', encoding='utf-8').write(t); print('ok', len(t))
