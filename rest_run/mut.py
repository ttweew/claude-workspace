# 故意改壞：每一項在自己的複本裡改、跑相關的測試，看抓不抓得到（同時跑 3 個）
import subprocess, shutil, sys, os
from concurrent.futures import ThreadPoolExecutor
SRC, TMP = '/home/user/claude-workspace', sys.argv[1]
M = [
 ('js/analysis/squat.js', 'STAND: 150,', 'STAND: 160,', '站直改回 160°', 'workouts calibrate mendeley'),
 ('js/analysis/squat.js', 'DOWN: 135,', 'DOWN: 145,', '有蹲下去改成 145°', 'workouts calibrate'),
 ('js/analysis/workouts.js', 'up: 140, down: 120,', 'up: 150, down: 120,', '伸直改回 150°', 'mmfit'),
 ('js/analysis/form.js', 'standKnee: 150,', 'standKnee: 160,', '腳跟基準改回 160°', 'form'),
 ('js/analysis/similarity.js', 'while (a < bottom && curve[a] > from) a++;', '', '標準曲線的開頭不剪', 'similarity'),
 ('js/analysis/similarity.js', 'while (b > bottom && curve[b] > to) b--;', '', '標準曲線的結尾不剪', 'similarity'),
 ('js/analysis/similarity.js', "Object.prototype.hasOwnProperty.call(CURVES, workoutId) ? CURVES[workoutId] : null", 'CURVES[workoutId]', '標準曲線不比對清單', 'similarity'),
 ('js/analysis/stability.js', 'squat: 1.6,', 'squat: 2.3,', '晃動的示範數字沒改', 'stability'),
 ('js/analysis/calibrate.js', 'up - 15', 'up - 5', '有蹲下去只比站直低 5°', 'calibrate'),
 ('tools/mendeley.mjs', 'export const STAND_TRIALS = [OLD_STAND];', 'export const STAND_TRIALS = [];', '報告不比以前的門檻', 'mendeley'),
]
def one(i):
    f, a, b, name, tests = M[i]
    d = f'{TMP}/m{i}'; shutil.rmtree(d, ignore_errors=True)
    shutil.copytree(SRC, d, ignore=shutil.ignore_patterns('.git', 'datasets', 'node_modules'), symlinks=True)
    p = f'{d}/{f}'; t = open(p, encoding='utf-8').read(); assert t.count(a) == 1, (name, t.count(a))
    open(p, 'w', encoding='utf-8').write(t.replace(a, b))
    r = subprocess.run(['nice', '-n', '5', 'node', '--test', *[f'tests/{x}.test.mjs' for x in tests.split()]], cwd=d, capture_output=True, text=True)
    shutil.rmtree(d, ignore_errors=True)
    return ('抓到   ' if r.returncode else '沒抓到 ') + name
with ThreadPoolExecutor(3) as ex:
    for line in ex.map(one, range(len(M))): print(line, flush=True)
