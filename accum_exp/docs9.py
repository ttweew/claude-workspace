R='/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/'; W=R+'wt_split/'
def edit(p, pairs):
    s=open(p,encoding='utf-8').read()
    for a,b in pairs:
        assert s.count(a)==1,(p[-30:],s.count(a),a[:70]); s=s.replace(a,b)
    open(p,'w',encoding='utf-8').write(s)
t=open(R+'accum_exp/keep.md',encoding='utf-8').read().rstrip('\n')
edit(W+'docs/activity.md',[("@@KEEP@@",t+"""

- REHAB26 的 5 個人（三支 iPhone、每 10° 轉一次）：深蹲 165 組，自己開始數的 163.8 → 164.8 組；抬手 330 組一次都沒有誤認。
- 變差的有三個：YOLO 認 Mendeley 的伏地挺身少 3 段（那一份把臉模糊掉，YOLO 常常找不到人）；ALEX-GYM-1 用作者的骨架算，深蹲少 5 段（用網站自己的 AI 算沒有變差）；弓箭步拉筋停在下面不動，比較容易被當成弓箭步。
- 蹲下去撿東西，兩個版本都會當成深蹲（56 種放法都是）：看起來就是一下深蹲。"""),
 ("EC3D 的真人棒式認得六成，其他是「還不確定」","EC3D 的真人棒式只認得一半，其他是「還不確定」")])
edit(R+'act_exp/pr_223.md',[("@@KEEPPR@@","""沒看過的人（每個版本換亂數練五次的平均）：

| | 改之前 | 改之後 |
|---|---|---|
| MM-Fit 自己開始數：深蹲 64／伏地挺身 65／弓箭步 62 組（MediaPipe） | 63.8／65／62 | 64／65／62 |
| 同上（YOLO） | 63.6／65／62 | 64／65／62 |
| Mendeley 自己開始數：深蹲 150／伏地挺身 144 段（MediaPipe） | 141.2／129.4 | 145.6／129.4 |
| 組間休息，自己換成別的動作（418 段） | 9.2 | 8.8 |
| 模擬的人：繫鞋帶／往前撿東西／坐下再站起來，自己開始數（各 56 種放法） | 22／46／54 | 7／25／26 |

變差的也寫在文件裡：YOLO 認 Mendeley 的伏地挺身 91.6 → 88.6／144 段；弓箭步拉筋停住不動 26 → 35／56 種放法。""")])
