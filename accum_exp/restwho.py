# 休息時換錯的是哪幾段（完整流程）：python3 -I restwho.py <代號…>
import json,sys,collections as C
S='/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/act_exp/'
for t in sys.argv[1:]:
    who=C.Counter()
    for k in range(1,6):
        base=f'{S}auto_{t}_s{k}' if not (t=='obase' and k==1) else f'{S}auto_obase'
        for i in range(4):
            for r in json.load(open(f'{base}_{i}.json')):
                if r['src']!='rest': continue
                sw=[s for s in r['switches'] if r['span'][0]<=s[0]<=r['span'][1]+1]
                if sw: who[(r['name'][:-5], sw[0][1])]+=1
    print(t, sum(who.values())/5); 
    for (n,l),c in sorted(who.items(), key=lambda q:(-q[1],q[0])): print('  ',c,'次/5',n,'→',l)
