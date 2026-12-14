# 正面也數第 2 步：故意改壞一個地方，看測試抓不抓得到（每次只改一個，跑完改回來）
import subprocess, sys, os
W = sys.argv[1]
M = [
 ('js/analysis/session.js', "if (!list.length && !it.front) clean++;", "if (!list.length) clean++;", ['session', 'cloud', 'coach']),
 ('js/analysis/session.js', "export const judgedCount = s => s.count - frontCount(s);", "export const judgedCount = s => s.count;", ['session', 'growth', 'plan', 'coach']),
 ('js/analysis/session.js', "    if (s.clean > s.count - front) return false;\n", "", ['session', 'cloud']),
 ('js/analysis/session.js', "return front === s.count ? s.best === undefined && s.average === undefined :", "return front === s.count ? true :", ['session', 'cloud']),
 ('js/analysis/session.js', "if (angled.length < items.length) s.front = items.length - angled.length;", "if (angled.length < items.length - 1) s.front = items.length - angled.length;", ['session', 'cloud', 'coach']),
 ('js/analysis/session.js', ": front && front === s.count ? '正面看不到姿勢，沒有判斷錯誤'", ": false ? '正面看不到姿勢，沒有判斷錯誤'", ['session']),
 ('js/cloud/sync.js', "if (front) Object.assign(out, { v: SCHEMA, front });", "if (front) Object.assign(out, { front });", ['cloud', 'growth']),
 ('js/cloud/sync.js', "    const out = { v: 1, workout", "    const out = { v: SCHEMA, workout", ['cloud']),
 ('js/analysis/coach.js', "const total = Math.max(0, (f.count || 0) - (f.front || 0));", "const total = f.count || 0;", ['coach']),
 ('js/analysis/coach.js', "if (f.front && f.front / f.count >= COACH.FRONT_SHARE) {", "if (false) {", ['coach']),
 ('js/cloud/ai-coach.js', "if (f.lowest !== null && f.lowest !== undefined) Object.assign", "if (true) Object.assign", ['coach']),
 ('js/analysis/plan.js', "if (!judged) return {", "if (false) return {", ['plan']),
 ('js/analysis/plan.js', "const good = last.clean / judged >= GOOD && last.good / judged >= GOOD;", "const good = last.clean / done >= GOOD && last.good / done >= GOOD;", ['plan']),
 ('js/analysis/growth.js', "const judged = sum(list, judgedCount);", "const judged = sum(list, s => s.count);", ['growth']),
 ('js/analysis/ai-judge.js', "if (!hasAiModel(workoutId) || (rep && rep.front)) return null;", "if (!hasAiModel(workoutId)) return null;", ['ai-judge']),
 ('js/analysis/ai-judge.js', "+ (skipped ? '；正面數的 ' + skipped + ' ' + unit + '沒判斷' : '');", ";", ['ai-judge']),
 ('js/analysis/tracker.js', "item.errors = item.front ? [] : [...this.errors].map(e => e.id);", "item.errors = [...this.errors].map(e => e.id);", ['fluency']),
 ('js/data/test-report.js', "c.tn += r.counted - frontOf(r) - r.falseAlarms;", "c.tn += r.counted - r.falseAlarms;", ['report']),
 ('js/data/test-report.js', "const judgedExpected = r => Math.max(r.caught, r.expected - frontOf(r));", "const judgedExpected = r => r.expected;", ['report']),
 ('js/data/test-report.js', "of: goodReps.reduce((s, r) => s + r.counted - frontOf(r), 0),", "of: goodReps.reduce((s, r) => s + r.counted, 0),", ['report']),
 ('js/data/dataset.js', "if (it && it.front === true) return [];", "", ['dataset']),
 ('js/data/report-core.js', "front: it.front === true,", "", ['report', 'dataset', 'ai-judge']),
 ('js/analysis/voice-reply.js', "if (good !== null) parts.push(good === judged ?", "if (good !== null) parts.push(good === list.length ?", ['voice-reply']),
 ('js/analysis/voice-reply.js', "if (front) parts.push('正面數的 ' + front + ' 下只數次數');", "", ['voice-reply']),
 ('js/ui/speech-plan.js', "    if (depth === 'front') return { kind: 'count', text: count };\n", "", ['speech']),
 ('js/analysis/workouts.js', "const frontToast = (rep, angled) => (rep.front ? '第 ' + rep.n + ' 下 · ' + FRONT_REP_TEXT : angled(rep));", "const frontToast = (rep, angled) => angled(rep);", ['workouts']),
 ('js/analysis/workouts.js', "    front: HIP_RULES.lunge,\n", "", ['workouts', 'front-count']),
 ('js/analysis/squat.js', "    front: HIP_RULES.squat,\n", "", ['workouts', 'front-count', 'analysis']),
 ('js/data/history-csv.js', "reps ? frontCount(s) : '',", "'',", ['history-csv']),
 ('js/analysis/model-compare.js', "fronts: items.map(item => item.front === true),", "fronts: items.map(() => false),", ['model-compare']),
]
def run(files):
    args = ['node', '--test'] + ['tests/%s.test.mjs' % f for f in files]
    r = subprocess.run(args, cwd=W, capture_output=True, text=True, timeout=900)
    return r.returncode != 0
missed = []
ONLY = set(int(x) for x in sys.argv[2].split(',')) if len(sys.argv) > 2 else None
for i, (path, old, new, files) in enumerate(M, 1):
    if ONLY and i not in ONLY: continue
    p = os.path.join(W, path)
    orig = open(p, encoding='utf-8').read()
    assert orig.count(old) == 1, (path, old)
    try:
        open(p, 'w', encoding='utf-8').write(orig.replace(old, new))
        caught = run(files)
        if not caught:
            r = subprocess.run(['npm', 'test'], cwd=W, capture_output=True, text=True, timeout=1200)
            caught = r.returncode != 0
    finally:
        open(p, 'w', encoding='utf-8').write(orig)
    print(i, 'CAUGHT' if caught else 'MISSED', path, '|', old[:60], flush=True)
    if not caught: missed.append(i)
n = len(ONLY) if ONLY else len(M)
print('caught', n - len(missed), '/', n, 'missed', missed)
