import re
s=open('/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/accum_exp/rule.mjs').read()
a=s.index('function play('); b=s.index('const med =')
play='''function play(c, { K = 0, T = 1, HOLD = 1.5, SW = 3, KEEP = false }, cur) { let shown = null, pend = null, cnt = 0, cand = null, since = 0, run = [], top = -1;
  for (const [t, p] of c.g) { if (!p) { shown = null; pend = null; cnt = 0; run = []; top = -1; cand = null; continue; }
    let b = 0; for (let i = 1; i < p.length; i++) if (p[i] > p[b]) b = i; if (b !== top) { top = b; run = []; } run.push([t, p[b]]); if (run.length > K) run.shift();
    let lab = p[b] >= .6 ? C[b] : null, long = false; if (!lab && K && run.length === K && run.reduce((s, q) => s + q[1], 0) / K >= T) { lab = C[b]; long = true; }
    if (shown !== null && shown.l === lab) { pend = null; cnt = 0; } else { cnt = pend === String(lab) ? cnt + 1 : 1; pend = String(lab); if (shown === null || cnt >= 2 || long) { shown = { l: lab }; pend = null; cnt = 0; } }
    const l = shown.l; if (!l || l === 'stand' || l === cur) { cand = null; continue; } if (cand !== l) { cand = l; since = long && !KEEP ? run[0][0] : t; } if (t - since >= (cur === 'free' ? HOLD : SW) - .01) return [t, l]; } return null; }
'''
s=s[:a]+play+s[b:]
s=re.sub(r'const RULES = \[.*\];', "const RULES = [{}, { K: 12, T: .5 }, { K: 14, T: .5 }, { K: 16, T: .5 }, { K: 18, T: .5 }, { K: 20, T: .5 }, { K: 14, T: .45 }, { K: 16, T: .45 }, { K: 20, T: .45 }, { K: 12, T: .5, KEEP: true }];", s)
open('/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/accum_exp/rule3.mjs','w').write(s)
