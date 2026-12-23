def edit(p, pairs):
    t=open(p,encoding='utf8').read()
    for a,b in pairs:
        assert t.count(a)==1,(p,t.count(a),a[:80]); t=t.replace(a,b)
    open(p,'w',encoding='utf8').write(t)
edit('index.html',[
("""        <div class="rs-foot">
            <p id="rsStatus" class="rs-status" role="status"></p>
""","""        <div class="rs-foot">
            <!-- 還能再做幾下（12/24，js/ui/next-set.js）：剛做完才問；選了就寫下一組做幾下、休息倒數。倒數每秒在變，不給螢幕閱讀器唸 -->
            <div id="rsNext" class="rs-next" hidden>
                <div id="rsAsk" class="rs-ask" role="group" aria-labelledby="rsAskText"><p id="rsAskText"></p><div id="rsPicks" class="rs-picks"></div></div>
                <div id="rsPlan" class="rs-plan" hidden>
                    <p role="status"><strong id="rsPlanLine"></strong><small id="rsPlanWhy"></small></p>
                    <p id="rsRest" class="rs-rest" aria-hidden="true"><small>休息</small><span id="rsRestTime"></span></p>
                    <button id="rsRepick" type="button">重選</button>
                </div>
            </div>
            <p id="rsStatus" class="rs-status" role="status"></p>
"""),
])
edit('css/score.css',[
(""".rs-status {
    flex: 1 1 100%;
""","""/* 還能再做幾下（12/24）：一行問完、一行答完，換過去高度一樣，下面兩顆按鈕不會跳 */
.rs-next {
    flex: 1 1 100%;
}
.rs-ask, .rs-plan {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 44px;
}
.rs-ask p {
    flex: 1 1 auto;
    margin: 0;
    font-size: 15px;
    white-space: nowrap;
}
.rs-picks {
    display: flex;
    gap: 6px;
}
.rs-picks button {
    min-width: 56px;
    min-height: 44px;
    padding: 0 10px;
    border: 1px solid rgba(255, 255, 255, 0.28);
    border-radius: 12px;
    background: var(--surface);
    color: var(--text);
    font: inherit;
    font-size: 15px;
    font-weight: 600;
    white-space: nowrap;
    cursor: pointer;
}
@media (hover: hover) {
    .rs-picks button:hover { background: var(--surface-2); }
}
.rs-plan > p:first-child {
    display: grid;
    flex: 1 1 auto;
    margin: 0;
    line-height: 1.35;
}
.rs-plan strong {
    font-size: 16px;
}
.rs-plan small {
    color: var(--muted-2);
    font-size: 13px;
}
.rs-plan small:empty {
    display: none;
}
.rs-rest {
    display: grid;
    flex: none;
    justify-items: end;
    margin: 0;
    line-height: 1.2;
}
.rs-rest span {
    font-size: 20px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
}
.rs-rest.done small {
    display: none;
}
.rs-rest.done span {
    color: var(--accent);
    font-size: 16px;
}
#rsRepick {
    flex: none;
    min-width: 44px;
    min-height: 44px;
    padding: 0 4px;
    border: 0;
    background: none;
    color: var(--muted-2);
    font: inherit;
    font-size: 14px;
    text-decoration: underline;
    text-underline-offset: 3px;
    cursor: pointer;
}
.rs-status {
    flex: 1 1 100%;
"""),
])
