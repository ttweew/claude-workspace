# 要剪的片段：深蹲、伏地挺身的組間休息、第一組前面、最後一組後面
#   休息 40 秒以內：整段；更長：做完後 20 秒＋下一組開始前 20 秒（起身、走動、趴下都在這裡面）
#   前後都多包 3 秒的那一組（計次從「站直」開始，要看得到做完的那一下）
import csv, json, os, sys
d, out = sys.argv[1], sys.argv[2]
FPS = 30; PAD = 3; CAP = 20; LEAD = 12
clips = []
for f in sorted(os.listdir(d)):
    w = f[:3]; rows = sorted((int(a), int(b), int(c), e.strip()) for a, b, c, e in csv.reader(open(os.path.join(d, f))))
    for ex in ('squats', 'pushups'):
        idx = [i for i, r in enumerate(rows) if r[3] == ex]
        if not idx: continue
        S = [rows[i][0] / FPS for i in idx]; E = [rows[i][1] / FPS for i in idx]
        prev_end = rows[idx[0] - 1][1] / FPS if idx[0] > 0 else 0
        nxt = rows[idx[-1] + 1][0] / FPS if idx[-1] + 1 < len(rows) else E[-1] + LEAD
        def add(kind, a, b, rest):  # rest：[休息開始, 休息結束]（錄影的秒數），數到的「多數」只看這段
            a = max(0, a); clips.append({'name': f'{w}_{ex}_{kind}_{round(a * FPS)}', 'session': w, 'exercise': ex, 'kind': kind, 'a': round(a, 3), 'b': round(b, 3), 'rest': [round(max(rest[0], a), 3), round(rest[1], 3)]})
        add('lead', max(prev_end + 1, S[0] - LEAD), S[0] + PAD, [max(prev_end + 1, S[0] - LEAD), S[0]])
        for e, s in zip(E, S[1:]):
            if s - e <= 2 * CAP: add('rest', e - PAD, s + PAD, [e, s])
            else:
                add('after', e - PAD, e + CAP, [e, e + CAP]); add('before', s - CAP, s + PAD, [s - CAP, s])
        t = min(E[-1] + LEAD, nxt - 1)
        if t - E[-1] >= 3: add('tail', E[-1] - PAD, t, [E[-1], t])
json.dump(clips, open(out, 'w'))
tot = sum(c['b'] - c['a'] for c in clips); rest = sum(c['rest'][1] - c['rest'][0] for c in clips)
from collections import Counter
print(len(clips), 'clips', round(tot / 60, 1), 'min; rest', round(rest / 60, 1), 'min;', dict(Counter((c['exercise'], c['kind']) for c in clips)))
