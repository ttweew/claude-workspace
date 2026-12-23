p='js/analysis/sets.js'; t=open(p,encoding='utf8').read()
def rep(a,b,n=1):
    global t
    assert t.count(a)==n,(t.count(a),a[:70]); t=t.replace(a,b)
rep("""const HOLD_STEP = 5;                                          // 棒式以 5 秒為一格：數字好記、倒數也整齊
""","""// 建議的範圍：一組最多排到 30 下、120 秒（自己多做沒關係，只是不會叫人再加）；棒式最少 10 秒：最後 5 秒要倒數，太短倒數講不完
export const SET_RANGE = { reps: [3, 30], hold: [10, 120] };
const HOLD_STEP = 5;                                          // 棒式以 5 秒為一格：數字好記、倒數也整齊
const upTo = (n, more, kind) => Math.max(n, Math.min(more, SET_RANGE[kind][1]));
""")
rep("""    if (WORKOUTS[s.workout].kind === 'hold') return down5(s.best) + (form !== 'good' || effort === 'hard' ? 0 : effort === 'easy' ? 2 * HOLD_STEP : HOLD_STEP);
""","""    if (WORKOUTS[s.workout].kind === 'hold') {
        const n = down5(s.best);
        return form !== 'good' || effort === 'hard' ? n : upTo(n, n + (effort === 'easy' ? 2 : 1) * HOLD_STEP, 'hold');
    }
""")
rep("""    return s.count + (effort === 'easy' ? tenth(s.count, 0.2, 2) : tenth(s.count, 0.1, 1));
""","""    return upTo(s.count, s.count + (effort === 'easy' ? tenth(s.count, 0.2, 2) : tenth(s.count, 0.1, 1)), 'reps');
""")
rep("""    const least = hold ? 2 * HOLD_STEP : 1;                   // 棒式最少 10 秒：最後 5 秒要倒數，太短倒數講不完
""","""    const least = hold ? SET_RANGE.hold[0] : 1;
""")
rep("""goal: hold ? n + 2 * HOLD_STEP : n + tenth(n, 0.2, 2), why: '還有力氣，多一點' };""","""goal: hold ? upTo(n, n + 2 * HOLD_STEP, 'hold') : upTo(n, n + tenth(n, 0.2, 2), 'reps'), why: '還有力氣，多一點' };""")
open(p,'w',encoding='utf8').write(t)
