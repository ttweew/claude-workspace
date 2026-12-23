import json,sys
D=sys.argv[1]; rd=lambda n:[json.loads(l) for l in open(f'{D}/g_{n}.jsonl')]
fr=rd('front_A')+rd('front_B'); di=rd('diagonal_A')+rd('diagonal_B'); mm=rd('mm_A')+rd('mm_B'); ec=rd('ec3d')
good=lambda R:[r for r in R if 'good' in r['f']]; bad=lambda R:[r for r in R if 'bad' in r['f']]
cave=[r for r in ec if r['label']==3]; ok=[r for r in ec if r['label'] in (1,10)]; oth=[r for r in ec if r['label'] in (2,4,5)]
def row(k,L):
    p=lambda R:[r for r in R if (r[k] or 0)>=L and r['knees']]
    f=lambda R:f"{sum(r['cave'] for r in p(R))}/{len(p(R))}/{len(R)}"
    y=lambda R,a:[r for r in R if r['yaw']==a]
    print(f"{k} ≥{L:.2f} | 正對 做對 {f(good(fr))} 做錯 {f(bad(fr))} | 斜45 做對 {f(good(di))} 做錯 {f(bad(di))} | MM {f(mm)} | EC3D 內夾 0° {f(y(cave,0))} 15° {f(y(cave,15))} 30° {f(y(cave,30))} 45° {f(y(cave,45))} 做對全部 {f(ok)} 其他錯 {f(oth)}")
print('報內夾 / 有判斷 / 全部')
for L in (0,.30,.34,.36,.38,.40,.42,.43,.44): row('last',L)
for L in (.30,.32,.34,.36,.38): row('low',L)
for L in (.22,.24,.25,.26): row('hipLow',L)
