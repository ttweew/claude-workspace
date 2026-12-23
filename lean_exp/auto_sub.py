# 認動作：拿掉重複的影片以後重新數。python3 -I auto_sub.py <act_exp> <前面的名字…>
import json,sys,re
D=sys.argv[1]; DROP={('005','squat','good','side'),('005','squat','bad','side'),('026','squat','bad','side'),('023','squat','bad','side'),('003','squat','bad','diagonal'),('013','push_up','good','side'),('014','push_up','bad','side'),('019','push_up','bad','side'),('023','push_up','bad','front')}
for p in sys.argv[2:]:
    R=[]
    for i in range(4):
        try: R+=json.load(open(f'{D}/{p}_{i}.json'))
        except FileNotFoundError: pass
    out=[p]
    for side in 'AB':
        for lab in ['squat','pushup']:
            rs=[]
            for r in R:
                if r['src']!='mendeley' or r['side']!=side or r['label']!=lab: continue
                m=re.search(r'subject_(\d{3})_(squat|push_up)_(good|bad)_(front|side|diagonal)',r['name'])
                if m and m.groups() in DROP: continue
                rs.append(r)
            ok=sum(1 for r in rs if r['switches'] and r['switches'][0][1]==lab); out.append(f'{side} {lab} {ok}/{len(rs)}')
    print(' | '.join(out))
