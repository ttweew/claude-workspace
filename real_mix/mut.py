# 故意把 tools/real-mix.mjs 改壞，看 tests/real-mix.test.mjs 抓不抓得到（改完一定還原檔案內容）
import subprocess, sys
root = sys.argv[1]
f = 'tools/real-mix.mjs'
muts = [
    ('const th = dir * deg * amount', 'const th = deg * amount', '前傾不看面向'),
    ('if (!amount) return raw;   // 站直的格子一個位元都不改', 'if (false) return raw;', '站直也改（不早退）'),
    ('export const squatAmount = (raw, W, H) => clamp01((160 - kneeOf(raw, W, H)) / 40);', 'export const squatAmount = (raw, W, H) => 1;', '站直也算蹲下去'),
    ('            return { ...p, y: p.y - up * Math.hypot', '            return { ...p, y: p.y + up * Math.hypot', '腳跟往下移'),
    ('        if (ny < 0) { nx = -nx; ny = -ny; }\n        return raw.map((p, j) => (HIP.includes', '        return raw.map((p, j) => (HIP.includes', '髖移動的方向不固定'),
    ("const wanted = info => info && info.quality === 'good' && info.camera === 'side' && info.side === 'A';", "const wanted = info => info && info.quality === 'good' && info.side === 'A';", '正面的也讀'),
    ("{ id: 'made', name: '火柴人＋真人做對＋做出來的錯', rows: (w, syn, real) => of(syn, w).concat(of(real, w)) }", "{ id: 'made', name: '火柴人＋真人做對＋做出來的錯', rows: (w, syn, real) => of(syn, w).concat(of(real, w).filter(r => r.condition === 'good')) }", '做出來的錯沒放進訓練'),
    ("{ condition: 'heel', make: p => heelRecording(p, 0.3) }", "{ condition: 'heel', make: p => heelRecording(p, 0.03) }", '腳跟只做 3%'),
    ("if (parsed.meta.workout !== workout || needsFrameSize(parsed.meta)) {", "if (needsFrameSize(parsed.meta)) {", '不檢查動作'),
    ("external: model && w === 'squat' ? external(externals", "external: model ? external(externals", '伏地挺身也比另外的資料'),
]
caught = 0
for old, new, name in muts:
    path = f'{root}/{f}'
    orig = open(path, encoding='utf-8').read()
    assert orig.count(old) == 1, name
    open(path, 'w', encoding='utf-8').write(orig.replace(old, new))
    try:
        r = subprocess.run(['node', '--test', 'tests/real-mix.test.mjs'], cwd=root, capture_output=True, text=True, timeout=900)
        ok = '# fail 0' in r.stdout
    finally:
        open(path, 'w', encoding='utf-8').write(orig)
    caught += not ok
    print(('抓到 ' if not ok else '沒抓到 ') + name)
print(f'{caught}/{len(muts)}')
