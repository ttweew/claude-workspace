import json, sys, csv, os, re
S = sys.argv[1]
def load(p): return json.load(open(os.path.join(S, 'rest_run/trial', p)))
def table(title, rows, names):
    print('##', title); print('setting'.ljust(14), *[n.rjust(34) for n in rows])
    for g in names:
        out = []
        for key, items in rows.items():
            d = [(len(r['reps'][g]), t) for r, t in items]
            c = sum(a for a, _ in d); T = sum(t for _, t in d)
            out.append(f"{c}/{T} same {sum(a==t for a,t in d)} more {sum(a>t for a,t in d)}(+{sum(max(0,a-t) for a,t in d)}) few2 {sum(a<=t-2 for a,t in d)}/{len(d)}".rjust(34))
        print(g.ljust(14), *out)
m = load('g_mend_squat.json'); R = m['res']; rows = {}
for name, r in R.items():
    x = re.match(r'subject_(\d+)_squat_(good|bad)_side_([AB])$', name)
    if not x: continue
    ref = R.get(name[:-1] + 'B')
    if not ref or ref['found'] < 0.8 or not isinstance(ref.get('hip'), int): continue
    rows.setdefault(f"{'MP' if x[3]=='A' else 'YOLO'} {x[2]}", []).append((r, ref['hip']))
table('Mendeley squat side vs hip height (YOLO)', dict(sorted(rows.items())), m['grid'])
m = load('g_mmfit_pushup.json'); R = m['res']; rows = {}; lab = {}
for f in os.listdir(os.path.join(S, 'datasets/mmfit/labels')):
    for a, b, c, e in csv.reader(open(os.path.join(S, 'datasets/mmfit/labels', f))):
        if e.strip() == 'pushups': lab[(f[:3], a.strip())] = int(c)
for name, r in R.items():
    x = re.match(r'(w\d\d)_pushups_(\d+)_([AB])$', name)
    rows.setdefault(f"{'MP' if x[3]=='A' else 'YOLO'} {'front' if r['view']=='front' else 'side/obl'}", []).append((r, lab[(x[1], x[2])]))
table('MM-Fit push-ups vs labels', dict(sorted(rows.items())), m['grid'])
