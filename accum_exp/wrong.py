# 把 rule1.mjs 改成印出誤認的明細
s=open('/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/accum_exp/rule1.mjs').read()
a=s.index('const RULES =')
s=s[:a]+'''const tally = {}, names = {}; const put = (k, l, n) => { (tally[k] ??= {})[l] = (tally[k][l] || 0) + 1; ((names[k] ??= {})[l] ??= []).push(n); };
for (const c of clips) { if (c.src === 'rest') { const v = play(c, {}, c.label); if (v && v[0] >= c.span[0] && v[0] <= c.span[1] + 1) put('休息 ' + c.side, v[1], c.name.replace('.json', '')); const z = play(c, {}, 'free'); if (z && z[0] <= c.span[1] && z[1] !== c.label) put('準備 ' + c.side, z[1], c.name.replace('.json', '')); }
  else if (c.src !== 'rehab24') { const v = play(c, {}, 'free'); if (v && v[1] !== c.label) put('先認錯', c.label + '→' + v[1], c.name.replace('.json', '')); } }
console.log(M, JSON.stringify(tally)); if (process.env.NAMES) console.log(JSON.stringify(names));
'''
open('/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/accum_exp/wrong.mjs','w').write(s)
