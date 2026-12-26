W='/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/wt_split/'
def edit(name, pairs):
    p=W+name; s=open(p,encoding='utf-8').read()
    for a,b in pairs:
        assert s.count(a)==1,(name,s.count(a),a[:70]); s=s.replace(a,b)
    open(p,'w',encoding='utf-8').write(s)
edit('docs/rehab24.md',[
 ("弓箭步側面只有 38.6% 認成弓箭步。分腿蹲這種做法 AI 沒看過。\n","弓箭步側面只有 38.6% 認成弓箭步，桌邊伏地挺身側面只有 15.6% 認成伏地挺身。這兩種做法 AI 沒看過（補了練習題以後見 [activity.md](activity.md)「分腿蹲、手撐桌子」）。\n"),
 ("- 會不會亂數：抬腿 420 下，選深蹲多算 12 下、選弓箭步多算 11 下（改好了，見下面）。抬手和桌邊伏地挺身的影片還在跑，跑完補在這裡。\n","- 會不會亂數：抬腿 420 下，選深蹲多算 12 下、選弓箭步多算 10 下（改好了，見下面）；選伏地挺身、選棒式都是 0。抬手（往旁邊抬、W 變 V）772 下，四個動作都沒有多算。\n- 桌邊伏地挺身：側面 107 下只剛好數到 39 下，正面一下都沒有（見下面「手撐桌子的伏地挺身」）。\n"),
 ("| REHAB24-6 抬腿 420 下，被算成深蹲、弓箭步的 | 12、11 下 | **3、1 下** |","| REHAB24-6 抬腿 420 下，被算成深蹲、弓箭步的 | 12、10 下 | **3、1 下** |"),
])
