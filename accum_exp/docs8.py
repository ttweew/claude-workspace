R='/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/'; W=R+'wt_split/'
def edit(p, pairs):
    s=open(p,encoding='utf-8').read()
    for a,b in pairs:
        assert s.count(a)==1,(p[-30:],s.count(a),a[:70]); s=s.replace(a,b)
    open(p,'w',encoding='utf-8').write(s)
edit(W+'docs/activity.md',[("| 站著抬腿（不該數）| 36 組 | 0 下 | 0 下 |\n","| 站著抬腿（不該數）| 36 組 | 0 下 | 0 下 |\n\n一段一段看，有把握而且猜對的時間：側面的分腿蹲 38.6% → **81.7%**、斜 45° 39.9% → 76.4%、面對手機 26% → 45.6%；手撐桌子側面 15.6% → **79.9%**。抬手、抬腿 100% 說是休息。\n")])
edit(R+'act_exp/pr_223.md',[("## AI 自己認得分腿蹲、手撐桌子\n\n看的 22 個數字、0.6 的門檻都沒改，只補練習題。\n","## AI 自己認得分腿蹲、手撐桌子\n\n看的 22 個數字、0.6 的門檻都沒改，只補練習題。有把握而且猜對的時間：側面的分腿蹲 38.6% → **81.7%**、手撐桌子 15.6% → **79.9%**。\n")])
edit(R+'act_exp/msg_223.txt',[("AI 自己數到的：分腿蹲側面 32 → 83／88","側面的分腿蹲有把握而且猜對的時間 38.6% → 81.7%，AI 自己數到 32 → 83／88")])
