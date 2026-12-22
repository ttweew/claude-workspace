# 打磨 3：首頁重排（把現有的區塊搬到新的位置；設定搬進「設定」那一層）。用法：python3 home_html.py <index.html>
import re,sys
p=sys.argv[1]; t=open(p,encoding='utf-8').read()
def cut(start,end,after=''):
    """從 start 開始到 end 結束（含 end）剪下來"""
    global t
    assert t.count(start)==1,(t.count(start),start[:80])
    i=t.index(start); i=t.rfind('\n',0,i)+1
    j=t.index(end,t.index(start))+len(end)
    s=t[i:j].strip('\n'); t=t[:i]+t[j:].lstrip('\n'); return s
def indent(s,n):
    lines=s.split('\n'); base=min(len(l)-len(l.lstrip(' ')) for l in lines if l.strip())
    return '\n'.join((' '*n+l[base:]) if l.strip() else '' for l in lines)
test_on=cut('<!-- 實測模式開著時，最上面一條黃色提醒','role="status" hidden></p>')
quick=cut('<!-- 選過動作之後回到首頁（做完一組、或網址','class="quick-line" hidden></p>')
free=cut('<p id="freeLine"','</p>')
clip=cut('<!-- 示範模式（10/26，js/platform/video-source.js）','</p>')
plan=cut('<!-- 智慧課表（11/14，js/analysis/plan.js','<p id="planHint" class="plan-hint" role="status" hidden></p>\n                </div>')
last=cut('<!-- 上次的成績（12/22，js/ui/score-card.js','</button>')
growth=cut('<!-- 成長曲線（11/1，js/ui/growth-chart.js）','</details>')
hist=cut('<details id="historyBox"','</details>')
lib=cut('<!-- 錄製檔（10/20，js/data/library.js','</details>')
goal=cut('<!-- 目標（10/25 組員回饋，js/ui/goal-pick.js','</fieldset>')
voice=cut('<!-- 語音提示（10/20，js/ui/speech-plan.js）','</fieldset>')
cloud=cut('<!-- 雲端同步（js/cloud/cloud.js）','刪除雲端的紀錄</button>\n                    </div>')
coach=cut('<!-- AI 教練（10/31，js/cloud/ai-coach.js','<p id="coachNote" class="cloud-status"></p>\n                    </div>')
gest=cut('<!-- 手勢控制（11/8，js/analysis/gesture.js）','</label>\n                    </div>')
auto=cut('<!-- AI 全自動（11/9，js/analysis/auto-mode.js）','</label>\n                    </div>')
testb=cut('<!-- 實測模式（10/20，js/data/test-mode.js）','20261021_153012.json</p>\n                        </div>\n                    </div>')
adv=cut('<!-- 進階設定：一般不用改','</details>')
status=cut('<!-- aria-live：狀態改變時，螢幕閱讀器會唸出來 -->','</noscript>')
cut('<!-- 設定（10/21 整理）：每一項一張卡片','</div>')
art=cut('<!-- 示意圖：側面深蹲的骨架與膝蓋角度','</svg>')
# 語音對話從語音那張卡片拿出來，放到「不用碰手機」
a=voice.index('<!-- 語音對話教練（12/1'); a=voice.rfind('\n',0,a)+1; b=voice.index('關鏡頭就不聽</p>')+len('關鏡頭就不聽</p>')
chat=voice[a:b]; voice=voice[:a].rstrip()+voice[b:]
i=t.index('<div class="page">'); j=t.index('<!-- 選好動作之後的轉場畫面（11/24')
old=t[i:j]
footer=old[old.index('<footer>'):old.index('</footer>')+9]
FIG={'squat':'<path d="M104.8 65.2L81.8 105.0L121.5 118.7L104.0 158.0L120.0 158.0M104.8 65.2L134.7 67.8L162.6 68.8"/>'}
page='''<div class="page home">
        <header class="hero">
            <h1>AI 智慧<span class="accent">運動分析</span>系統</h1>
            <p class="intro">用一支鏡頭，即時看見你的運動姿勢。影像只在你的裝置裡處理，不會上傳。</p>
@@ART@@
        </header>

        <main id="content" tabindex="-1">
@@TESTON@@
@@LAST@@

            <!-- 先選動作（10/19 組員回饋：很多人直接按「開啟鏡頭」，進了只看骨架的自由模式，不計次、沒有總結）：
                 四個大按鈕按了選好動作（js/ui/start-pick.js），轉場到選 AI 的畫面（#modelScreen，11/24）。
                 12/22 起按鈕直接寫在這裡（以前是程式放進來的，載入時下面的東西會往下跳）；火柴人是示範動畫蹲到底的樣子，
                 和 js/ui/demo.js 的姿勢一樣（tests/home.test.mjs 會比）；最後一行程式填「上次 10 下」，沒做過的寫網站算什麼
                 #startBtn 一直是「用目前選的動作開鏡頭」：選的是某個動作時放在 #quickLine（「開始深蹲 · MediaPipe lite」），自由模式時在「更多玩法」最下面 -->
            <section class="pick" aria-labelledby="pickTitle">
                <h2 id="pickTitle">今天要做什麼運動？</h2>
                <div id="workoutGrid" class="workout-grid" role="group" aria-labelledby="pickTitle">
@@BUTTONS@@
                </div>
@@QUICK@@
                <!-- AI 的狀態、開鏡頭失敗的原因：固定留兩行的高度，載入完下面的東西不會往上跳 -->
                <div class="start-status">
@@STATUS@@
                </div>
            </section>

@@PLAN@@

            <!-- 更多玩法（12/22）：影子跟練、3D 動作實驗室、雙人對戰以前藏在示範視窗、重播頁第四張卡、頁尾一行字，很多人不知道有 -->
            <section class="more" aria-labelledby="moreTitle">
                <h2 id="moreTitle">更多玩法</h2>
                <ul class="play-list">
                    <li><button id="playShadow" type="button" class="play-card">
                        <svg class="play-art" viewBox="0 0 96 72" aria-hidden="true"><g class="ghost"><path d="M50 22L38 40L58 46L50 64H58M50 22L64 23L78 24"/><circle cx="54" cy="13" r="5"/></g><g><path d="M40 19L30 38L50 45L44 64H52M40 19L54 22L68 24"/><circle cx="44" cy="10" r="5"/></g></svg>
                        <span class="play-text"><strong>影子跟練</strong><small>跟著淡藍色的影子一起做，每一下打同步分</small></span>
                    </button></li>
                    <li><a class="play-card" href="replay.html?demo#labCard">
                        <svg class="play-art" viewBox="0 0 96 72" aria-hidden="true"><path class="grid" d="M8 58L48 46L88 58L48 70ZM28 52L68 64M68 52L28 64"/><path class="left" d="M56 24L55 40L62 49L58 62M44 20L56 24M43 38L55 40"/><path class="right" d="M44 20L43 38L38 48L42 60"/><circle cx="50" cy="12" r="5"/></svg>
                        <span class="play-text"><strong>3D 動作實驗室</strong><small>把動作轉一圈，從每個角度看</small></span>
                    </a></li>
                    <li><a class="play-card" href="battle.html">
                        <svg class="play-art" viewBox="0 0 96 72" aria-hidden="true"><path class="grid" d="M48 8V64" stroke-dasharray="3 4"/><g class="left"><path d="M22 34L14 46L28 50L23 62H30M22 34L36 35"/><circle cx="25" cy="27" r="4.4"/></g><g class="right"><path d="M68 30L66 44L70 53L68 62H75M68 30L78 36"/><circle cx="69" cy="22" r="4.4"/></g></svg>
                        <span class="play-text"><strong>雙人對戰</strong><small>兩個人並排做，先做到目標的贏</small></span>
                    </a></li>
                </ul>
@@FREE@@
@@CLIP@@
            </section>

            <!-- 我的紀錄：三列都還沒有東西時整塊不出現（css/style.css） -->
            <section id="records" class="records" aria-labelledby="recordsTitle">
                <h2 id="recordsTitle">我的紀錄</h2>
@@GROWTH@@
@@HIST@@
@@LIB@@
            </section>

            <section class="place" aria-labelledby="stepsTitle">
                <h2 id="stepsTitle">手機怎麼擺</h2>
                <div class="place-card">
                    <svg class="place-art" viewBox="0 0 318 128" role="img" aria-label="手機放在腰的高度，離人 2 到 3 公尺，人側身站"><path class="floor" d="M8 112H310"/><path class="stand" d="M40 112V64"/><rect x="33" y="40" width="14" height="26" rx="3"/><path class="view" d="M56 50L252 10M56 56L252 110"/><path class="body" d="M264 36L262 64L266 86L264 110H274M264 36L272 52L282 64"/><circle cx="266" cy="22" r="8"/><path class="stand" d="M52 122H252"/><text x="152" y="104">2～3 公尺</text></svg>
                    <ol class="steps">
                        <li><strong>放在腰的高度</strong>離你 2～3 公尺，螢幕朝著你</li>
                        <li><strong>側身站</strong>從側面拍，角度最準</li>
                        <li><strong>頭到腳都拍到</strong>提示變成綠色「已偵測到全身」就開始</li>
                    </ol>
                </div>
                <p class="note"><a href="help.html">使用說明</a>有更完整的步驟和常見問題</p>
            </section>
        </main>

        @@FOOTER@@
    </div>

    <!-- 設定（第二輪打磨 3，12/22；js/ui/settings-screen.js）：以前八張卡片夾在首頁中間，手機首頁有五個半畫面長。
         收成一頁，照「什麼時候會用到」分五組；導覽列的「設定」打開（別的頁面連到 ./#settings），放在 .page 外面（打開時首頁設成 inert）
         每一項的 id 和以前一樣：程式照樣找得到 -->
    <div id="settingsScreen" class="settings-screen" role="dialog" aria-modal="true" aria-labelledby="settingsTitle" hidden>
        <div class="st-sheet">
            <div class="st-bar">
                <h2 id="settingsTitle" tabindex="-1">設定</h2>
                <button id="settingsDone" type="button">完成</button>
            </div>
            <div class="st-body">
                <section class="st-group" aria-labelledby="stGoal">
                    <h3 id="stGoal">目標</h3>
@@GOAL@@
                </section>
                <section class="st-group" aria-labelledby="stVoice">
                    <h3 id="stVoice">聲音</h3>
@@VOICE@@
                </section>
                <section class="st-group" aria-labelledby="stHands">
                    <h3 id="stHands">不用碰手機</h3>
@@AUTO@@
@@GEST@@
                    <div id="voiceChatBox" class="set-card">
@@CHAT@@
                    </div>
                </section>
                <section class="st-group" aria-labelledby="stNet">
                    <h3 id="stNet">會用到網路的，打開才會送資料</h3>
@@CLOUD@@
@@COACH@@
                </section>
                <section class="st-group" aria-labelledby="stMore">
                    <h3 id="stMore">進階</h3>
@@ADV@@
@@TESTB@@
                </section>
            </div>
        </div>
    </div>

    '''
def button(id,name,sub,body,arc,head):
    return ('''                    <button type="button" class="workout-btn" data-workout="%s" aria-haspopup="dialog">
                        <svg class="wb-art" viewBox="10 30 220 138" aria-hidden="true"><path class="floor" d="M20 163H220"/><path class="bones" d="%s"/>%s<circle cx="%s" cy="%s" r="9"/></svg>
                        <span class="wb-name">%s</span><span class="wb-sub">%s</span>
                    </button>''')%(id,body,('<path class="arc" d="%s"/>'%arc) if arc else '',head[0],head[1],name,sub)
import json,subprocess
figs=json.loads(sys.argv[2])
buttons='\n'.join(button(f['id'],f['name'],f['sub'],f['d'],f['arc'],f['head']) for f in figs)
chat=chat.replace('<label class="check-pick"><input type="checkbox" id="voiceChatToggle" aria-describedby="voiceChatNote"> 語音對話（實驗）：運動中叫「教練」，再說「幾下了」「開始錄影」「換伏地挺身」「打開影子」「我做得怎樣」「結束」</label>',
 '<label class="switch-pick"><input type="checkbox" id="voiceChatToggle" role="switch" aria-describedby="voiceChatNote"> <span>語音對話（實驗）<small>運動中叫「教練」，再說「幾下了」「開始錄影」「換伏地挺身」「打開影子」「我做得怎樣」「結束」</small></span></label>')
assert 'role="switch"' in chat
R={'ART':indent(art,12),'TESTON':indent(test_on,12),'LAST':indent(last,12),'BUTTONS':buttons,'QUICK':indent(quick,16),'STATUS':indent(status,20),'PLAN':indent(plan,12),'FREE':indent(free,16),'CLIP':indent(clip,16),
 'GROWTH':indent(growth,16),'HIST':indent(hist,16),'LIB':indent(lib,16),'FOOTER':footer.strip(),'GOAL':indent(goal,20),'VOICE':indent(voice,20),'AUTO':indent(auto,20),'GEST':indent(gest,20),'CHAT':indent(chat,24),
 'CLOUD':indent(cloud,20),'COACH':indent(coach,20),'ADV':indent(adv,20),'TESTB':indent(testb,20)}
for k,v in R.items():
    assert page.count('@@'+k+'@@')==1,k; page=page.replace('@@'+k+'@@',v)
assert '@@' not in page
t=t[:i]+page+t[j:]
open(p,'w',encoding='utf-8').write(t); print('ok',len(t))
left=[x for x in re.findall(r'id="([^"]+)"',open(p,encoding='utf-8').read())]
dup=[x for x in set(left) if left.count(x)>1]; print('dup',dup)
old_ids=set(re.findall(r'id="([^"]+)"',old)); print('missing',sorted(old_ids-set(left)))
