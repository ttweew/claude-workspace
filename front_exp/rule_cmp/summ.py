# 四種條件的結果整理：MM-Fit（有標次數）、Zenodo（每段 1 下）、Mendeley（和看屁股的高度比）
import sys, re, os
O = sys.argv[1]
rules = sys.argv[2].split(',')
def rows(path):
    return [[c.strip() for c in l.strip().strip('|').split('|')] for l in open(path, encoding='utf-8') if l.startswith('|') and not l.startswith('|---')]
for r in rules:
    print('=====', r)
    for ex in ['squats', 'lunges']:
        p = f'{O}/{r}_mmfit_{ex}.md'
        if not os.path.exists(p): continue
        text = open(p, encoding='utf-8').read()
        sec = text.split('## 1.')[1].split('## 2.')[0]
        for l in sec.splitlines():
            if l.startswith('| A') or l.startswith('| B'):
                c = [x.strip() for x in l.strip('|').split('|')]
                print(f'  mmfit {ex:7s} {c[0][:2]} {c[1][:4]:4s} sets {c[2]:>3s} exact {c[3]:16s} off1 {c[4]:>2s} off2+ {c[5]:>2s} truth {c[6]} got {c[7]}')
    p = f'{O}/{r}_zenodo.md'
    if os.path.exists(p):
        sec = open(p, encoding='utf-8').read().split('## 2.')[1].split('## 3.')[0]
        for l in sec.splitlines():
            if l.startswith('| ') and not l.startswith('| 資料集') and not l.startswith('|---'):
                c = [x.strip() for x in l.strip('|').split('|')]
                print(f'  zenodo {c[0]:4s} reps {c[3]} counted {c[4]} missed {c[5]} extra {c[6]}')
    p = f'{O}/{r}_mendeley.md'
    if os.path.exists(p):
        tally = {}
        for c in rows(p):
            if len(c) == 13 and re.match(r's\d{3}$', c[0]) and c[1] == '深蹲':
                for side, web, hip in (('A', c[7], c[8]), ('B', c[11], c[12])):
                    if not hip.isdigit() or not web.isdigit(): continue
                    d = int(web) - int(hip)
                    k = (side, c[3])
                    t = tally.setdefault(k, [0, 0, 0, 0, 0])
                    t[0] += 1; t[1 if d == 0 else 2 if abs(d) == 1 else 3 if d < 0 else 4] += 1
        for (side, phone), t in sorted(tally.items()):
            print(f'  mendeley {side} {phone:3s} n {t[0]:>2d} same {t[1]:>2d} off1 {t[2]:>2d} less2+ {t[3]:>2d} more2+ {t[4]:>2d}')
