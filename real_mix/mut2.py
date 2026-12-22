import subprocess, sys
root = sys.argv[1]
muts = [
    ('js/analysis/ai-judge.js', "    if (AI_MODEL.synthetic && real) return '模型用火柴人和 '", "    if (false) return '模型用火柴人和 '", '括號不寫真人', ['tests/ai-judge.test.mjs']),
    ('js/analysis/ai-judge.js', "if (isWorkout(w) && r && Array.isArray(r.subjects) && r.subjects.length) out[w] = r.subjects.length;", "if (isWorkout(w) && r && Array.isArray(r.subjects) && r.subjects.length) out[w] = 1;", '人數寫錯', ['tests/ai-judge.test.mjs']),
    ('tools/train.mjs', "subjects: [...new Set(rows.filter(r => !real.includes(r)).map(r => r.subject))].sort()", "subjects: [...new Set(rows.map(r => r.subject))].sort()", '受測者混進公開資料的代號', ['tests/cv.test.mjs']),
    ('tools/train.mjs', "            if (real.length) file.real = realSources(real);\n", "", '模型檔不記真人', ['tests/cv.test.mjs']),
    ('tools/real-mix.mjs', "            if (v !== null && !isNum(v)) throw bad('的「' + key + '」不是數字');\n", "", '資料表不檢查數字', ['tests/real-mix.test.mjs']),
    ('tools/real-mix.mjs', "        if (!REAL_WORKOUTS.includes(w)) throw bad('的動作不認得');\n", "", '資料表不檢查動作', ['tests/real-mix.test.mjs']),
]
caught = 0
for f, old, new, name, tests in muts:
    path = f'{root}/{f}'
    orig = open(path, encoding='utf-8').read()
    assert orig.count(old) == 1, name
    open(path, 'w', encoding='utf-8').write(orig.replace(old, new))
    try:
        r = subprocess.run(['node', '--test', *tests], cwd=root, capture_output=True, text=True, timeout=900)
        ok = '# fail 0' in r.stdout
    finally:
        open(path, 'w', encoding='utf-8').write(orig)
    caught += not ok
    print(('抓到 ' if not ok else '沒抓到 ') + name)
print(f'{caught}/{len(muts)}')
