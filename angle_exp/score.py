# 網站算的角度 − 人工標註的角度：python3 -I score.py <people.json> <標題> <輸出 1.json> [2.json …]（算法寫在 datasets/coco_kp/PREREG.md，跑之前寫好的）
import json, sys, math
P = {str(p['id']): p for p in json.load(open(sys.argv[1]))}; R = {}
for f in sys.argv[3:]: R.update(json.load(open(f))['out'])
KP = {n: i for i, n in enumerate('nose left_eye right_eye left_ear right_ear left_shoulder right_shoulder left_elbow right_elbow left_wrist right_wrist left_hip right_hip left_knee right_knee left_ankle right_ankle'.split())}
def stats(d):
    if not d: return '沒有'
    a = sorted(abs(x) for x in d); n = len(a); q = lambda p: a[min(n - 1, int(p * n))]; s = sorted(d)
    return f'{n:4d} 筆：中位數差 {q(.5):4.1f}°　平均差 {sum(a)/n:4.1f}°　九成在 {q(.9):4.1f}° 以內　10° 以內 {sum(x <= 10 for x in a)/n*100:3.0f}%　偏 {s[n//2]:+.1f}°'
none = other = 0; rows = []
for k, p in P.items():
    if k not in R: continue
    r = R[k]
    if r is None: none += 1; continue
    ds = []
    for s in ('left', 'right'):
        for j in ('shoulder', 'hip'):
            i = KP[f'{s}_{j}'] * 3; x, y, v = p['kp'][i:i+3]
            if v: a = r['pts'][f'{s}_{j}'.upper()]; ds.append(math.hypot(a[0]-x, a[1]-y))
    if sum(ds) / len(ds) > .15 * p['bbox'][3]: other += 1; continue
    for s, l in p['legs'].items():
        for j, t in l.items():
            a = r['angles'][f'{s}_{j}'.upper()]
            rows.append({'id': k, 's': s, 'j': j, 't': t, 'a': a, 'view': r['view']['view'], 'near': r['near'] == s.upper(), 'h': p['bbox'][3], 'file': p['file']})
seen = [x for x in rows if x['a'] is not None]
print(f"== {sys.argv[2]}：{len(R)} 人；AI 沒找到人 {none}，找到別人 {other}")
kn = [x for x in rows if x['j'] == 'knee']; print(f"   膝蓋 {len(kn)} 條腿，網站自己說看不清楚 {sum(x['a'] is None for x in kn)}")
d = lambda f: [x['a'] - x['t'] for x in seen if f(x)]
side = lambda x: x['view'] in ('side', 'oblique')
print('主要　膝蓋，靠近鏡頭那一側，側面或斜側面 ', stats(d(lambda x: x['j'] == 'knee' and x['near'] and side(x))))
print('　　　其中只看側面　　　　　　　　　　　 ', stats(d(lambda x: x['j'] == 'knee' and x['near'] and x['view'] == 'side')))
print('　　　膝蓋彎的（人工 < 120°）　　　　　　 ', stats(d(lambda x: x['j'] == 'knee' and x['near'] and side(x) and x['t'] < 120)))
print('　　　膝蓋直的（人工 ≥ 120°）　　　　　　 ', stats(d(lambda x: x['j'] == 'knee' and x['near'] and side(x) and x['t'] >= 120)))
print('　　　膝蓋，所有方向、兩條腿　　　　　　 ', stats(d(lambda x: x['j'] == 'knee')))
print('　　　髖，靠近鏡頭、側面或斜側面　　　　 ', stats(d(lambda x: x['j'] == 'hip' and x['near'] and side(x))))
print('　　　手肘，靠近鏡頭、側面或斜側面　　　 ', stats(d(lambda x: x['j'] == 'elbow' and x['near'] and side(x))))
json.dump(rows, open('/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/angle_exp/out/rows_' + sys.argv[2] + '.json', 'w'))
