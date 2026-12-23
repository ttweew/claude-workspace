# 簡報多一頁「一圈一圈練」（#206～#210 都合併之後才放）。python3 -I make.py <project 資料夾>
import sys, json, re, glob, os
P = sys.argv[1]
MONO = "font-family:'JetBrains Mono', 'Courier New', monospace"
CARD = 'background:#0E1928;border:1px solid #1F3049;border-radius:20px'
steps = [
    ('量', '2 分鐘動作體檢', '蹲多低、膝蓋、左右、核心。量的時候不糾正，做完只說先練哪一個', '向 Hinge Health、Halo 學'),
    ('練', '智慧課表', '先暖身再開始，全程用講的。做完問還能再做幾下，下一組跟著調', '向 Tempo、Freeletics 學'),
    ('教', '換一種說法', '講了沒用就換句話，改好了說一聲。做完給一個在家能做的練習', '向 Amazon Halo 學'),
    ('再量', '測驗 1 分鐘', '不到位的不算，當場說為什麼。兩週後再體檢一次', '向哈爾濱的中考體育學'),
]
cards = []
for i, (word, name, text, who) in enumerate(steps):
    cards.append('<div style="' + CARD + ';flex:1;padding:28px 28px;display:flex;flex-direction:column;gap:14px"><div style="display:flex;flex-direction:row;align-items:center;justify-content:space-between"><p style="font-size:64px;font-weight:900;line-height:1.1;color:#2EE6A6">' + word + '</p><p style="' + MONO + ';font-size:28px;color:#5F7690">' + str(i + 1) + '</p></div>'
        + '<h3 style="font-size:32px;font-weight:900;color:#F2F7FB;line-height:1.3">' + name + '</h3><p style="font-size:26px;color:#BFD0E0;line-height:1.5">' + text + '</p><p style="font-size:24px;color:#8299B2;line-height:1.5;margin-top:auto">' + who + '</p></div>')
noise = [('大腿角度', '8°'), ('弓箭步左右', '7%'), ('AI 評分', '20 分')]
band = '<div style="' + CARD + ';padding:24px 36px;display:flex;flex-direction:row;align-items:center;gap:48px"><div style="flex:1;display:flex;flex-direction:column;gap:6px"><h3 style="font-size:32px;font-weight:900;color:#F2F7FB;line-height:1.3">差得夠多，才說進步</h3><p style="font-size:26px;color:#BFD0E0;line-height:1.5">同一個人馬上再量一次，本來就會差這麼多。比這個大才算真的進步。</p></div>' + ''.join(
    '<div style="display:flex;flex-direction:column;gap:4px"><p style="font-size:24px;color:#8299B2;line-height:1.5">' + a + '</p><p style="font-family:\'Chakra Petch\', \'Trebuchet MS\', sans-serif;font-size:60px;font-weight:700;line-height:1.05;color:#FFB547">' + b + '</p></div>' for a, b in noise) + '</div>'
note = '這一頁是這個月最後加的，也是我們覺得最完整的一段。我們把市面上做得最成功的產品一個一個看過，發現他們都不是只有數次數，而是接成一圈：先量你哪裡弱，再帶你練，練的時候教你，過一陣子再量一次。以前我們只有中間的練。所以先加了兩分鐘動作體檢，側面深蹲、面對手機深蹲、弓箭步、棒式，一項接一項做完，只說先練哪一個。課表會先帶你暖身，做完問你還能再做幾下，下一組跟著調整。同一種錯講了一次沒有用，第二次會換一種說法，改好了會說改好了。最後可以考一次一分鐘測驗，不到位的不算。右下角這三個數字是用公開資料的真人量出來的：同一個人馬上再做一組，不可能真的進步，可是分數本來就會差到二十分；大腿的八度，是同一組深蹲裡單數下和雙數下的差別。所以要差得比這個多，網站才說你進步了。這一整圈到底有沒有用，一月初會找組員用不提示、有提示、不提示三組來考。'
html = ('<section id="dec-loop" data-transition="fade" style="background:#070C16;color:#E8F0F7;font-family:\'Noto Sans TC\', Arial, sans-serif;padding:128px 128px 160px;display:flex;flex-direction:column;gap:36px">\n'
    '<div style="display:flex;flex-direction:column;gap:16px"><p style="' + MONO + ';font-size:24px;letter-spacing:6px;color:#2EE6A6">12 月 · 一圈一圈練</p><h2 style="font-size:72px;font-weight:900;line-height:1.15;color:#F2F7FB">先量，再練，教完再量一次</h2><p style="font-size:32px;color:#BFD0E0;line-height:1.4">做得最成功的產品都接成一圈；以前我們只有中間的「練」</p></div>'
    '<div style="display:flex;flex-direction:row;gap:24px;align-items:stretch">' + ''.join(cards) + '</div>' + band +
    '\n<div style="position:absolute;left:128px;bottom:64px;width:1664px;display:flex;flex-direction:row;justify-content:space-between"><p style="' + MONO + ';font-size:24px;color:#5F7690">AI 智慧運動分析系統 · 12/24 新增（下次報告用）</p><p style="' + MONO + ';font-size:24px;color:#5F7690">12 月成果 9 / 9</p></div>\n<aside>' + note + '</aside>\n</section>\n')
open(P + '/slides/dec-loop.html', 'w', encoding='utf-8').write(html)
d = json.load(open(P + '/deck.json', encoding='utf-8'))
if 'dec-loop' not in d['order']: d['order'].append('dec-loop')
sec = d.get('sections')
print('sections', json.dumps(sec, ensure_ascii=False)[-400:] if sec else None)
json.dump(d, open(P + '/deck.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
n = 0
for f in glob.glob(P + '/slides/dec*.html'):
    t = open(f, encoding='utf-8').read(); u = re.sub(r'12 月成果 (\d) / 8', r'12 月成果 \1 / 9', t)
    if u != t: open(f, 'w', encoding='utf-8').write(u); n += 1
print('頁碼改了', n, '頁；order', d['order'][-3:])
