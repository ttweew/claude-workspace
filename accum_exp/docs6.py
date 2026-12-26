W='/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/wt_split/'
p=W+'docs/architecture.md'; s=open(p,encoding='utf-8').read()
i=s.index("| `tests/auto-segments.test.mjs`"); j=s.index("\n",i)+1
s=s[:j]+"| `tests/auto-daily.test.mjs` | AI 全自動碰到真的會遇到的情況（12/27，模擬的人）：做完伏地挺身單膝跪著站起來，不會換成弓箭步；走來走去、原地踏步、拉大腿不會自己開始數；側面拍的分腿蹲、手撐桌子的伏地挺身會自己開始數 |\n"+s[j:]
i=s.index("| `tests/real-activity.test.mjs`"); j=s.index("\n",i); print(s[i:j][-420:])
open(p,'w',encoding='utf-8').write(s)
