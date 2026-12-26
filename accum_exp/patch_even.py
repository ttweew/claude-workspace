import sys
W=sys.argv[1]; p=W+'/js/analysis/forest.js'; s=open(p,encoding='utf-8').read()
s=s.replace("features = null, seed = 1 } = {}) {\n    const rows = X.map(r => r.map(value));","features = null, seed = 1, even = 0 } = {}) {\n    const rows = X.map(r => r.map(value));")
old="        const idx = Array.from({ length: rows.length }, () => Math.floor(random() * rows.length));\n"
assert old in s
s=s.replace("    const forest = [];\n    for (let t = 0; t < trees; t++) {","    const forest = [];\n    const by = Array.from({ length: k }, () => []); y.forEach((c, i) => by[c].push(i)); const w = by.map(b => (b.length ? b.length ** (1 - even) : 0)), all = w.reduce((a, b) => a + b, 0);\n    const draw = () => { let u = random() * all, c = 0; while (c < k - 1 && (u -= w[c]) >= 0) c++; while (!by[c].length) c = (c + 1) % k; return by[c][Math.floor(random() * by[c].length)]; };\n    for (let t = 0; t < trees; t++) {")
s=s.replace(old,"        const idx = Array.from({ length: rows.length }, even ? draw : () => Math.floor(random() * rows.length));\n")
open(p,'w',encoding='utf-8').write(s)
