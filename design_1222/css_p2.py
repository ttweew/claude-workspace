# 打磨 2 的樣式：工具列 44 高＋「更多」、深度計、左右兩組、提示的層級
p='css/style.css'
t=open(p,encoding='utf-8').read()
def sub(a,b,n=1):
    global t
    assert t.count(a)==n,(t.count(a),a[:110]); t=t.replace(a,b)
# --- 工具列 ---
sub('''#toolbar button, #toolbar select {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 36px;
    padding: 0 12px;''','''#toolbar button, #toolbar select {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-width: 44px;
    min-height: 44px;
    padding: 0 12px;''')
sub('''/* 功能按鈕靠右，和「結束」分開，不會誤按（有鏡頭選單時，選單在中間佔剩下的寬度） */
#labelBtn {
    margin-left: auto;
}
''','''/* 寬的畫面：「更多」裡的那幾顆直接排在工具列（外面那一層當作不存在），「更多」不出現
   功能按鈕靠右，和「結束」分開，不會誤按（有鏡頭選單時，選單在中間佔剩下的寬度） */
.tool-menu {
    display: contents;
}
#toolbar #moreBtn {
    display: none;
}
#toolbar #moreBtn svg circle {
    fill: currentColor;
    stroke: none;
}
#labelBtn {
    margin-left: auto;
}
''')
a=t.index('/* 窄螢幕：功能按鈕只留文字（圖示佔空間），一行才放得下；「結束」保留 ✕'); b=t.index('/* 手機、平板（用手指操作）：按鈕加高到 40px，比較好按 */')
t=t[:a]+'''/* 窄的畫面（手機直拿、小手機橫拿）：工具列只留結束、錄影、音量、更多，每顆 44×44；編號、數據、全螢幕、選鏡頭在「更多」裡
   （12/22 第二輪打磨 2。以前一行擠六顆，字縮到兩個、320 寬連「結束」的 ✕ 都放不下） */
@media (max-width: 600px) {
    #toolbar #moreBtn {
        display: inline-flex;
        padding: 0;
    }
    #stopBtn {
        margin-right: auto;
    }
    #toolbar .tool-menu {
        position: absolute;
        top: 100%;
        right: max(8px, env(safe-area-inset-right));
        display: none;
        width: min(248px, calc(100% - 16px));
        gap: 4px;
        margin-top: 4px;
        padding: 8px;
        border: 1px solid rgba(255, 255, 255, 0.16);
        border-radius: 16px;
        background: #1B1D20;
        box-shadow: var(--shadow);
        z-index: 3;   /* 蓋過狀態列、「示範」按鈕 */
    }
    #toolbar.menu-open .tool-menu {
        display: grid;
        animation: menu-in var(--t-move) var(--ease);
        transform-origin: top right;
    }
    #toolbar .tool-menu button, #toolbar .tool-menu select {
        width: 100%;
        max-width: none;
        min-height: 48px;
        justify-content: flex-start;
        gap: 12px;
        border-color: transparent;
        background: transparent;
        font-size: 16px;
    }
    #toolbar .tool-menu select {
        border-color: rgba(255, 255, 255, 0.18);
    }
    #toolbar .tool-menu .tool[aria-pressed="true"] {
        background: rgba(61, 201, 138, 0.16);
    }
    /* 音量留喇叭圖示和「中」一個字；錄影只留圖示（字留給螢幕閱讀器） */
    .sound-word {
        display: none;
    }
    #toolbar #soundBtn {
        gap: 3px;
        padding: 0 8px;
    }
    #toolbar #recModeBtn {
        padding: 0;
    }
    #recModeBtn .btn-text {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
    }
    /* 錄製中：數據面板收在「更多」裡，看不到「數據 ●」，紅點改放在「更多」上 */
    #toolbar.recording #moreBtn::after {
        position: absolute;
        width: 8px;
        height: 8px;
        margin: -24px 0 0 24px;
        border-radius: 50%;
        background: var(--danger);
        content: "";
    }
}
@keyframes menu-in {
    from { opacity: 0; scale: 0.96; }
}
'''+t[b:]
sub('''/* 手機、平板（用手指操作）：按鈕加高到 40px，比較好按 */
@media (pointer: coarse) {
    #toolbar button, #toolbar select {
        min-height: 40px;
    }
    .panel-head button {
        min-height: 36px;
    }
}
''','')
a=t.index('/* 手機：工具列多了「錄影」，「錄影」和「全螢幕」只留圖示'); b=t.index('#recModeBtn .rec-dot {')
t=t[:a]+t[b:]
# 狀態列、示範按鈕：看起來一樣小（不擋畫面），按得到的範圍往外多 6 像素（44 高）
sub('''/* 運算方式與 FPS：點一下可展開或收合詳細資訊 */
#perfBtn {
    font: inherit;
    cursor: pointer;
}''','''/* 運算方式與 FPS：點一下可展開或收合詳細資訊
   看起來和旁邊的標籤一樣高（不擋畫面），按得到的範圍上下各多 6 像素（44 高）；右上角的「示範」也是 */
#perfBtn {
    position: relative;
    font: inherit;
    cursor: pointer;
}
#perfBtn::after, #demoBtn::after {
    position: absolute;
    inset: -6px 0;
    content: "";
}''')
# --- 深度計和左右兩組 ---
a=t.index('/* 側面拍時，離鏡頭遠、被身體擋住的那一側數字比較不可靠：變淡'); b=t.index('.metric {\n    display: flex;')
t=t[:a]+'''/* 側面拍時，離鏡頭遠、被身體擋住的那一側數字比較不可靠：變淡，但不藏起來（次數不分左右，不跟著變淡） */
.hud-side .metric {
    transition: opacity var(--t-move);
}
.hud-side.dim .metric:not(#hudRepsBox) {
    opacity: 0.4;
}
'''+t[b:]
a=t.index('@media (orientation: landscape) {\n    .hud-side {') if '@media (orientation: landscape) {\n    .hud-side {' in t else -1
assert a==-1
a=t.index('/* 深蹲實驗功能（?lab=squat）：每完成一下，短暫顯示這一下的深度 */')
t=t[:a]+'''/* 橫拿：左右兩組放在影像兩側的黑邊，上下置中（自由模式；選了動作時見下面「深度計」） */
@media (orientation: landscape) {
    .hud-side {
        top: 50%;
        bottom: auto;
        transform: translateY(-50%);
    }
    .hud-side:first-child {
        left: max(14px, env(safe-area-inset-left));
    }
    .hud-side + .hud-side {
        right: max(14px, env(safe-area-inset-right));
    }
}

/* ---------- 深度計（第二輪打磨 2，12/22；js/ui/gauge.js）：次數放在圈裡，圈跟著你往下蹲填滿 ----------
   以前手機上次數是五格裡最小的一格（40 像素），站在 2～3 公尺外最想看的反而最小；現在放在正中間、大約兩倍大
   --ring：圈的直徑；圈裡的字都照圈的大小算（1em＝直徑的十分之一） */
#hud {
    --vh: 100vh;
    --ring: min(42.5vw, 340px);   /* 直拿：左組 24%、圈 42.5%、右組 24%，中間剛好各留一點縫 */
}
@supports (height: 100dvh) {
    #hud { --vh: 100dvh; }
}
#hudRepsBox[hidden] {
    display: none;
}
#hud #hudRepsBox {
    position: relative;
    flex: none;
    justify-content: center;
    width: var(--ring);
    min-width: 0;
    height: var(--ring);
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: rgba(19, 20, 22, 0.82);
    font-size: calc(var(--ring) / 10);
}
.gauge-ring {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    fill: none;
    stroke-width: 8.5;
    transform: rotate(-90deg);   /* 從正上方開始填 */
}
.gauge-track {
    stroke: rgba(255, 255, 255, 0.16);
}
/* 圈的長度是比例（整圈＝1）；AI 每秒只算 10～60 格，用 0.12 秒的直線接起來，不會一格一格跳
   填 0 的時候整條藏起來：圓頭的線長度是 0 也會畫出一個點 */
.gauge-fill {
    opacity: min(1, calc(var(--fill, 0) * 100));
    stroke: var(--text);
    stroke-dasharray: var(--fill, 0) 1;
    stroke-linecap: round;
    transition: stroke-dasharray var(--t-press) linear, stroke var(--t-fast);
}
.gauge-flash {
    opacity: 0;
    stroke: var(--accent);
}
.gauge-flash[data-depth="close"] { stroke: var(--attn); }
.gauge-flash[data-depth="shallow"] { stroke: var(--danger); }
.gauge-flash[data-depth="front"] { stroke: var(--info); }
#hudRepsBox[data-tone="close"] .gauge-fill { stroke: var(--attn); }
#hudRepsBox[data-tone="good"] .gauge-fill { stroke: var(--accent); }
#hudRepsBox[data-tone="front"] .gauge-fill { stroke: var(--info); }
#hud #hudRepsBox .metric-label {
    position: relative;
    color: var(--muted-2);
    font-size: 0.95em;
    font-weight: 700;
}
#hud #hudRepsBox .metric-value {
    position: relative;
    font-size: 4.5em;
    line-height: 0.96;
}
#hud #hudRepsBox[data-len="3"] .metric-value { font-size: 3.4em; line-height: 1.2; }
#hud #hudRepsBox[data-len="4"] .metric-value { font-size: 3em; line-height: 1.35; }
#hud #hudRepsBox[data-len="5"] .metric-value { font-size: 2.4em; line-height: 1.6; }
.gauge-word {
    position: relative;
    min-height: 1.25em;
    color: #FFFFFF;
    font-size: 1.12em;
    font-weight: 800;
    line-height: 1.25;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
}
#hudRepsBox[data-tone="close"] .gauge-word { color: var(--attn); }
#hudRepsBox[data-tone="good"] .gauge-word { color: var(--accent); }
#hudRepsBox[data-tone="front"] .gauge-word { color: var(--info); }
/* 直拿：左組、圈、右組排成一排，三個一樣高 */
@media (orientation: portrait) {
    #hud.lab .hud-side {
        width: 24vw;
        height: var(--ring);
    }
    #hud.lab .metric:not(#hudRepsBox) {
        flex: 1;
        justify-content: center;
        min-width: 0;
        padding: 0;
        font-size: min(clamp(18px, 5.5vmin, 34px), 3.9vw);   /* 24% 的寬度剛好放得下「180°」 */
    }
    #hud #hudRepsBox {
        position: fixed;
        bottom: max(14px, env(safe-area-inset-bottom));
        left: 50%;
        transform: translateX(-50%);
    }
}
/* 橫拿：左右兩組從狀態列下面開始排，圈在右邊那一組的最下面；字和圈照螢幕高度分，三個剛好排滿，不會蓋到工具列、「示範」按鈕 */
@media (orientation: landscape) {
    #hud {
        --m: min(clamp(18px, 5.5vmin, 34px), max(13px, calc((var(--vh) - 130px) / 19)));   /* 角度那兩格的字 */
        --ring: clamp(100px, calc(var(--vh) - 162px - 9.2 * var(--m)), 260px);
    }
    #hud.lab .hud-side {
        top: calc(max(8px, env(safe-area-inset-top)) + 104px);
        transform: none;
    }
    #hud.lab .metric:not(#hudRepsBox) {
        font-size: var(--m);
    }
    #hud.lab #hudRepsBox {
        align-self: center;
    }
}
/* 手機橫拿（矮）：角度那兩格改成名稱、數字排同一行，高度留給圈 */
@media (orientation: landscape) and (max-height: 560px) {
    #hud {
        --m: clamp(13px, calc((var(--vh) - 120px) / 18), 18px);
        --ring: clamp(92px, calc(var(--vh) - 138px - 6 * var(--m)), 200px);
    }
    #hud.lab .hud-side {
        gap: 8px;
    }
    #hud.lab .metric:not(#hudRepsBox) {
        flex-direction: row;
        gap: 0.4em;
        justify-content: space-between;
        min-width: 9em;
        padding: 0.2em 0.7em;
    }
}

/* 每完成一下，短暫顯示這一下的深度 */
#repToast[hidden] {
    display: none;
}
'''+t[a:]
sub('''/* 深蹲實驗功能（?lab=squat）：每完成一下，短暫顯示這一下的深度 */
#hudRepsBox[hidden], #repToast[hidden] {
    display: none;
}
''','')
# 舊的三格排法拿掉
a=t.index('/* 多了次數（或棒式秒數），直式手機下方要排三格'); b=t.index('/* ---------- 數據面板 ---------- */')
t=t[:a]+t[b:]
# 提示：第一行大字（第幾下、多深），錯誤第二行，其他小字一行
sub('''/* AI 判斷（11/7）：提示的第二行''','''/* 一眼先看到「第幾下、到不到位」；做錯了什麼排第二行，相似度、AI 判斷是最小的一行（12/22；字都一樣，只是分行）
   行和行中間的「 · 」畫面上不用，留著給螢幕閱讀器和測試 */
#repToast .t-err, #repToast .t-more {
    display: block;
    font-size: 0.78em;
}
#repToast .t-more {
    color: var(--muted-2);
    font-size: 0.6em;
    font-weight: 700;
}
#repToast .t-dot {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
}
/* AI 判斷（11/7）：提示的第二行''')
open(p,'w',encoding='utf-8').write(t); print('css ok', len(t.split('\n')))
