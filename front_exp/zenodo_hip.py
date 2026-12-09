# 12/9：Zenodo 深蹲（每一下一個檔、17 人、大多斜前方拍；選門檻時沒看過）用同一個做法數：每個檔應該剛好 1 下
# 和 tools/zenodo-squat.mjs 一樣前後各補 1.5 秒的第一格、最後一格（站直不動）；做法、門檻照 PREREG.md（深蹲 0.75／0.90）
import csv, glob, os, sys, collections
Z = sys.argv[1]
MIN_VIS = 0.65; PAD = 45; DOWN, UP = 0.75, 0.90
def heights(path):
    out = []
    with open(path, newline='') as f:
        for row in csv.DictReader(f):
            try:
                y = {j: float(row['y_%d' % j]) for j in (23, 24, 27, 28)}
                v = {j: float(row['v_%d' % j]) for j in (23, 24, 27, 28)}
            except (KeyError, ValueError, TypeError):
                out.append(None); continue
            if min(v.values()) < MIN_VIS: out.append(None); continue
            out.append((y[27] + y[28]) / 2 - (y[23] + y[24]) / 2)
    return out
def smooth(h, k=5):
    o = []
    for i in range(len(h)):
        w = [x for x in h[max(0, i - k // 2): i + k // 2 + 1] if x is not None]
        o.append(sum(w) / len(w) if h[i] is not None and w else None)
    return o
def count(h):
    s = smooth(h); g = sorted(x for x in s if x is not None)
    if len(g) < 30: return None, None
    h0 = g[int(len(g) * 0.95)]
    if not h0 > 0: return None, None
    n, low = 0, False
    for x in s:
        if x is None: continue
        q = x / h0
        if not low and q < DOWN: low = True
        elif low and q > UP: low = False; n += 1
    return n, min(x for x in s if x is not None) / h0
res = collections.defaultdict(collections.Counter); qmins = collections.defaultdict(list)
for path in sorted(glob.glob(os.path.join(Z, 'data', '*', '*.csv'))):
    cls = os.path.basename(os.path.dirname(path))
    h = heights(path)
    if not h: res[cls]['empty'] += 1; continue
    h = [h[0]] * PAD + h + [h[-1]] * PAD
    n, qmin = count(h)
    res[cls][n] += 1
    if qmin is not None: qmins[cls].append(round(qmin, 2))
for cls in sorted(res):
    q = sorted(qmins[cls])
    print(cls, dict(res[cls]), '最低的 q：中位數', q[len(q) // 2] if q else '-', '範圍', (q[0], q[-1]) if q else '-')
