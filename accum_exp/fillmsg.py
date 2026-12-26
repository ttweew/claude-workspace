R='/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/act_exp/'
def edit(p, pairs):
    s=open(R+p,encoding='utf-8').read()
    for a,b in pairs:
        assert s.count(a)==1,(p,s.count(a),a[:70]); s=s.replace(a,b)
    open(R+p,'w',encoding='utf-8').write(s)
edit('msg_223.txt',[("怎麼測：@@TESTS@@","怎麼測：npm test 943 項（新增 15 項）；五份公開資料重算，八份報告和改之前一模一樣；沒看過的人每個版本練五次比平均，沒有明顯變差；全部瀏覽器測試（Chrome 和 Safari 的核心）；完整回歸測試。REHAB24-6、REHAB26 是非營利授權，只拿來考，不訓練、不放畫面")])
edit('pr_223.md',[("@@TESTSPR@@","""- `npm test`：943 項全過（新增 15 項：手撐桌子、手換位置的練習題、從地上站起來、日常動作不會自己開始數）。
- 五份公開資料用改之前、改之後各重算一次，八份報告一模一樣：計次、判斷錯誤的規則沒有動到別的動作。
- 改了兩項舊的測試：① 「站著彎手肘不算」的骨架其實斜著 15～23°、手撐在胸前，等於推牆壁，改成站直的；② 「AI 全自動認出來時補算 1 下」，新的模型早 1 秒認出來、第 1 下還沒做完，改成「那時已經做完的都有補算」，總數一樣是 10 下。
- 全部瀏覽器測試（Chrome 和 Safari 的核心）、完整回歸測試。""")])
