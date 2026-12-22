# 組間休息：舊門檻、新門檻各多數幾下（做完那一組 1 秒以後、下一組開始後 0.5 秒以前結束的都算多數）
import json, sys, collections
S, sq, pu = sys.argv[1:4]
clips = {c['name']: c for c in json.load(open(S + '/rest_run/clips.json'))}
for ex, path, names in (('squats', sq, None), ('pushups', pu, None)):
    d = json.load(open(path)); tot = collections.defaultdict(lambda: [0, 0, 0]); sec = collections.Counter(); hits = collections.defaultdict(list); viewsec = collections.Counter()
    for k, r in d['res'].items():
        side = k[-1]; c = clips[k[:-2]]; a = c['rest'][0] - c['a'] + (0 if c['kind'] in ('lead', 'before') else 1.0); b = c['rest'][1] - c['a'] + (0.5 if c['kind'] in ('lead', 'rest', 'before') else 0)
        sec[side] += b - a
        for g, reps in r['reps'].items():
            n = [x for x in reps if a < x[1] - r['t0'] <= b]
            tot[(side, g)][0] += len(n); tot[(side, g)][1] += sum(1 for x in n if x[3]); tot[(side, g)][2] += 1 if n else 0
            if n: hits[(side, g)].append((k[:-2], [(round(x[0], 1), round(x[1], 1), x[2], 'F' if x[3] else '') for x in n]))
    print('##', ex, len(d['res']) // 2, 'clips; rest minutes', {s: round(v / 60, 1) for s, v in sec.items()})
    for g in d['grid']:
        print(g.ljust(14), '  '.join(f"{'MP' if s == 'A' else 'YOLO'}: {tot[(s, g)][0]} (front {tot[(s, g)][1]}, in {tot[(s, g)][2]} clips)" for s in 'AB'))
    if len(sys.argv) > 4:
        for g in sys.argv[4].split(';'):
            for s in 'AB':
                for h in hits.get((s, g), []): print('   ', g, s, h[0], h[1])
