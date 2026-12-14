# 正面也數第 2 步（計次再改一處）：故意改壞，看測試抓不抓得到
import subprocess, sys, os
W = '/home/user/claude-workspace'
M = [
 ('js/analysis/reps.js', "&& this.frontFrames(fr.rep) > 0) {", ") {"),
 ('js/analysis/reps.js', "&& this.frontFrames(fr.rep) > 0) {", "&& this.frontFrames(fr.rep) > 5) {"),
 ('js/analysis/reps.js', "if (fr && fr.rep && !out.rep && !(this.current", "if (fr && fr.rep && !(this.current"),
 ('js/analysis/reps.js', "&& !(this.current && this.current.reachedDown) && this.frontFrames", "&& this.frontFrames"),
 ('js/analysis/reps.js', "if (view) this.views.push({ t: timeMs, front: view === 'front' });", "if (view) this.views.push({ t: timeMs, front: true });"),
 ('js/analysis/reps.js', "        while (this.views.length && timeMs - this.views[0].t > VIEW_KEEP_MS) this.views.shift();\n", ""),
 ('js/analysis/reps.js', "        this.offSince = null;\n        this.views = [];\n", "        this.offSince = null;\n"),
 ('js/analysis/reps.js', "for (const v of this.views) if (v.front && v.t >= rep.start && v.t <= rep.end) n++;", "for (const v of this.views) if (v.front) n++;"),
 ('js/analysis/reps.js', "            out.state = this.state;\n        }\n        return out;\n    }\n\n    // 正面也數：記下", "        }\n        return out;\n    }\n\n    // 正面也數：記下"),
 ('js/analysis/reps.js', "        if (this.front) this.noteView(pose, timeMs);\n", ""),
]
def run(files):
    r = subprocess.run(['node', '--test'] + files, cwd=W, capture_output=True, text=True, timeout=900)
    return r.returncode != 0
missed = []
ONLY = set(int(x) for x in sys.argv[1].split(',')) if len(sys.argv) > 1 else None
for i, (path, old, new) in enumerate(M, 1):
    if ONLY and i not in ONLY: continue
    p = os.path.join(W, path)
    orig = open(p, encoding='utf-8').read()
    assert orig.count(old) == 1, (i, old)
    try:
        open(p, 'w', encoding='utf-8').write(orig.replace(old, new))
        caught = run(['tests/front-count.test.mjs', 'tests/analysis.test.mjs', 'tests/workouts.test.mjs'])
        if not caught:
            caught = subprocess.run(['npm', 'test'], cwd=W, capture_output=True, text=True, timeout=1200).returncode != 0
    finally:
        open(p, 'w', encoding='utf-8').write(orig)
    print(i, 'CAUGHT' if caught else 'MISSED', '|', old[:70].replace('\n', ' '), flush=True)
    if not caught: missed.append(i)
print('caught', len(M) - len(missed), '/', len(M), 'missed', missed)
