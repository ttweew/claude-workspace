# 哪幾組沒有自己開始數（MM-Fit）：python3 -I missed.py auto_fin auto_obase …
import json,sys
S='/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/act_exp/'
for t in sys.argv[1:]:
    R=[]
    for i in range(4): R+=json.load(open(f'{S}{t}_{i}.json'))
    m=[r for r in R if r['src']=='mmfit' and not (r['switches'] and r['switches'][0][1]==r['label'])]
    print(t,'；'.join(f"{r['name']} {r['label']} {r['side']} 第{r['fold']}份 換:{r['switches'][:2]} 數:{r['parts']}" for r in m) or '沒有')
