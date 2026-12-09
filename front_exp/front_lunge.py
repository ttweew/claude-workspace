# 12/9 實驗（不改網站）：面對鏡頭的深蹲，只看「屁股離腳踝多高」能不能數次數
# 每一格：h = 腳踝的 y − 屁股的 y（兩邊平均，畫面高度的比例；點的可見度要 0.65 以上）
# 站直的高度 h0 = 這一組 h 的第 95 百分位；q = h / h0（站直 1，蹲下變小）
# 數法：q 先低於 down 再回到 up 以上算一下（和網站的角度計次一樣是兩個門檻，中間不算）
import json, sys, glob, os, statistics
D = sys.argv[1]
MIN_VIS = 0.65
def load(path):
    r = json.load(open(path))
    out = []
    for f in r['frames']:
        L = f.get('landmarks')
        if not L: out.append(None); continue
        try:
            hips = [L[23], L[24]]; ank = [L[27], L[28]]
        except Exception: out.append(None); continue
        if min(p[3] for p in hips + ank) < MIN_VIS: out.append(None); continue
        out.append((ank[0][1] + ank[1][1]) / 2 - (hips[0][1] + hips[1][1]) / 2)
    return out
def count(q, down, up):
    n, low = 0, False
    for v in q:
        if v is None: continue
        if not low and v < down: low = True
        elif low and v > up: low = False; n += 1
    return n
def smooth(h, k=5):
    out = []
    for i in range(len(h)):
        w = [x for x in h[max(0, i - k // 2): i + k // 2 + 1] if x is not None]
        out.append(sum(w) / len(w) if h[i] is not None and w else None)
    return out
labels = {}
for lab in glob.glob(os.path.join(D, 'labels', 'w*_labels.csv')):
    w = os.path.basename(lab)[:3]
    for line in open(lab):
        s, e, n, ex = line.strip().split(',')
        if ex == 'lunges': labels[(w, int(s))] = int(n)
rows = []
for path in sorted(glob.glob(os.path.join(D, 'rec2', 'w*_lunges_*_' + sys.argv[2] + '.json'))):
    b = os.path.basename(path).split('_')
    key = (b[0], int(b[2]))
    if key not in labels or not os.path.exists(path.replace('_' + sys.argv[2] + '.json', '_run.json')): continue
    h = smooth(load(path))
    good = sorted(x for x in h if x is not None)
    if len(good) < 30: rows.append((key, labels[key], None, None, None)); continue
    h0 = good[int(len(good) * 0.95)]
    q = [None if x is None else x / h0 for x in h]
    qmin = min(x for x in q if x is not None)
    rows.append((key, labels[key], q, qmin, sum(x is None for x in h) / len(h)))
print('組數', len(rows))
for down, up in [(0.85, 0.95), (0.80, 0.92), (0.75, 0.90), (0.90, 0.96)]:
    exact = off1 = off2 = 0; tot = cnt = 0
    for key, truth, q, qmin, miss in rows:
        c = count(q, down, up) if q else 0
        d = abs(c - truth); tot += truth; cnt += c
        exact += d == 0; off1 += d == 1; off2 += d >= 2
    print(f'down<{down} up>{up}: 剛好 {exact}/{len(rows)}  差1 {off1}  差2+ {off2}  標註 {tot} 數到 {cnt}')
print('每組最低的 q：', ' '.join(f'{r[0][0]}:{r[3]:.2f}' for r in rows if r[3] is not None))
print('看不到的格子比例（中位數）：', statistics.median(r[4] for r in rows if r[4] is not None))
