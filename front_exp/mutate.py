import subprocess, sys
W = '/home/user/claude-workspace'
M = {
 'js/analysis/front-count.js': [
  ('if (!pts.every(seen)) return null;', 'if (!pts.some(seen)) return null;'),
  ('q.visibility >= MIN_VISIBILITY', 'q.visibility >= 0.5'),
  ('&& q.x >= 0 && q.x <= 1 && q.y >= 0 && q.y <= 1;', ';'),
  ('percentile(this.history.map(x => x.h).sort((a, b) => a - b), 0.95)', 'percentile(this.history.map(x => x.h).sort((a, b) => a - b), 0.5)'),
  ('if (this.history.length < MIN_SAMPLES) return null;', 'if (this.history.length < 1) return null;'),
  ('while (this.history.length && this.history[0].t < timeMs - STAND_WINDOW_MS) this.history.shift();', ''),
  ('if (ratio < this.low.minRatio) {', 'if (ratio > this.low.minRatio) {'),
  ('if (timeMs - low.start >= MIN_REP_MS)', 'if (timeMs - low.start >= 0)'),
  ('} else if (ratio < down) {', '} else if (ratio < up) {'),
  ('        this.low = null;\n        this.waitUp = true;', '        this.low = null;\n        this.waitUp = false;'),
  ('            if (ratio > up) {\n                this.waitUp = false;', '            if (true) {\n                this.waitUp = false;'),
  ('this.low = { start: this.lastUp ?? timeMs, bottom: timeMs, minRatio: ratio };', 'this.low = { start: timeMs, bottom: timeMs, minRatio: ratio };'),
  ('        if (this.recent.length > SMOOTH) this.recent.shift();\n', ''),
 ],
 'js/analysis/reps.js': [
  ('if (fr && fr.rep && !out.rep && !(this.current && this.current.reachedDown)) {', 'if (fr && fr.rep && !out.rep) {'),
  ('        if (this.front) this.front.clearLow();\n', ''),
  ("out.promptKind = this.front ? '' : 'warn';", "out.promptKind = 'warn';"),
  ("out.prompt = this.front ? c.frontInfo || c.frontPrompt : c.frontPrompt;", "out.prompt = c.frontPrompt;"),
  ('        this.offSince = null;\n        if (this.front) this.front.reset();\n    }\n}', '        this.offSince = null;\n    }\n}'),
  ('            front: true,\n', '            front: false,\n'),
  ('        this.current = null;\n        this.state = \'stand\';\n        return rep;', '        this.state = \'stand\';\n        return rep;'),
 ],
}
for f, ms in M.items():
    path = W + '/' + f; orig = open(path, encoding='utf-8').read()
    try:
        for old, new in ms:
            assert orig.count(old) == 1, (f, old[:50], orig.count(old))
            open(path, 'w', encoding='utf-8').write(orig.replace(old, new))
            r = subprocess.run(['node', '--test', 'tests/front-count.test.mjs', 'tests/analysis.test.mjs'], cwd=W, capture_output=True, text=True)
            print('CAUGHT ' if r.returncode else 'MISSED ', f.split('/')[-1], repr(old[:60]))
    finally:
        open(path, 'w', encoding='utf-8').write(orig)
